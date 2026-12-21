import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { useOverlayPresence } from '@/components/ui/useOverlayPresence';
import { Alert } from '@/components/ui/Alert';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, DoorOpen, Layers } from 'lucide-react';
import { useCondo } from '../../contexts/CondoContext';
import { ApiError } from '../../services/apiClient';
import * as unitService from '../../services/unitService';
import type { BackendUnit } from '../../services/unitService';
import * as blockService from '../../services/blockService';
import type { BackendBlock } from '../../services/blockService';
import * as residentService from '../../services/residentService';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { naturalCompare } from '../../lib/sort';
import { toast } from '../../lib/toast';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { UnitFormDrawer } from '@/components/units/UnitFormDrawer';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Card } from '@/components/ui/Card';
import { Pagination } from '@/components/ui/Pagination';
import { SkeletonList } from '@/components/ui/Skeleton';

const PAGE_SIZE = 20;
/** Names shown in a unit's row before "+N". */
const MAX_NAMES = 3;

/** "Ana Souza, João Lima e mais 2", or a note when nobody lives there. */
function residentsLabel(names: string[]) {
    if (names.length === 0) return 'sem morador cadastrado';
    const shown = names.slice(0, MAX_NAMES).join(', ');
    const rest = names.length - MAX_NAMES;
    return rest > 0 ? `${shown} e mais ${rest}` : shown;
}

export interface UnitsProps {
    /**
     * Lugar das ações no cabeçalho da página ("Adicionar unidade"). O cabeçalho e as abas ficam em
     * `UnitsAndBlocks` e não remontam ao trocar de aba; a ação desta aba entra por portal.
     */
    actionsSlot: HTMLElement | null;
}

/** Aba "Unidades" da página "Unidades e blocos" (FRONT #60). */
export function Units({ actionsSlot }: UnitsProps) {
    const { activeCondoId } = useCondo();
    const [blocks, setBlocks] = useState<BackendBlock[]>([]);
    /** Blocks answered for this condominium: null while loading, false when the request failed. */
    const [blocksLoaded, setBlocksLoaded] = useState<{ condoId: string; ok: boolean } | null>(null);
    const [units, setUnits] = useState<BackendUnit[]>([]);
    /** Whether `units` was fetched with any filter: decides the empty-state variant of the list on screen. */
    const [unitsFiltered, setUnitsFiltered] = useState(false);
    /** Active residents' names per unit; null while loading or on error. */
    const [residentsByUnit, setResidentsByUnit] = useState<Map<string, string[]> | null>(null);
    const [residentsError, setResidentsError] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [refreshToken, setRefreshToken] = useState(0);
    const [blocksRetry, setBlocksRetry] = useState(0);

    // ?bloco=<id>&numero=402 (a unit picked in the global search, FRONT #62) opens the list filtered
    // to it. Read once and then taken off the URL (the tab stays), as the other pages do.
    const [searchParams, setSearchParams] = useSearchParams();
    const [filterBlockId, setFilterBlockId] = useState(() => searchParams.get('bloco') ?? '');
    const [filterNumber, setFilterNumber] = useState(() => searchParams.get('numero') ?? '');
    useEffect(() => {
        if (searchParams.has('bloco') || searchParams.has('numero')) {
            const rest = new URLSearchParams(searchParams);
            rest.delete('bloco');
            rest.delete('numero');
            setSearchParams(rest, { replace: true });
        }
    }, [searchParams, setSearchParams]);
    const [filterFloor, setFilterFloor] = useState('');
    const number = useDebouncedValue(filterNumber.trim());
    const floor = useDebouncedValue(filterFloor.trim());
    const [page, setPage] = useState(1);
    const blocksState = blocksLoaded?.condoId === activeCondoId ? blocksLoaded : null;
    // Only says "cadastre um bloco primeiro" when the API answered that there is none.
    const noBlocks = !!blocksState?.ok && blocks.length === 0;
    // Follows the filters the displayed list was fetched with, not the inputs: right after
    // "Limpar filtros" the old (empty) list stays until the new one arrives (DS-19 review).
    const hasFilters = unitsFiltered;

    function clearFilters() {
        setFilterBlockId('');
        setFilterNumber('');
        setFilterFloor('');
        setPage(1);
    }

    /** undefined: fechado; null: nova unidade. */
    const [formTarget, setFormTarget] = useState<BackendUnit | null | undefined>(undefined);
    const form = useOverlayPresence(formTarget, formTarget !== undefined);

    const [deleteTarget, setDeleteTarget] = useState<BackendUnit | null>(null);
    const [deleting, setDeleting] = useState(false);

    useEffect(() => {
        if (!activeCondoId) return;
        let cancelled = false;
        blockService
            .listBlocks(activeCondoId, 100)
            .then((result) => {
                if (cancelled) return;
                setBlocks([...result.items].sort((a, b) => naturalCompare(a.name, b.name)));
                setBlocksLoaded({ condoId: activeCondoId, ok: true });
            })
            .catch(() => {
                if (cancelled) return;
                setBlocks([]);
                setBlocksLoaded({ condoId: activeCondoId, ok: false });
            });
        return () => {
            cancelled = true;
        };
    }, [activeCondoId, blocksRetry]);

    useEffect(() => {
        if (!activeCondoId) return;
        let cancelled = false;
        // The whole list comes at once so it can be ordered by block and
        // number (the API orders by number only) and paged here (FRONT #27).
        unitService
            .listAllUnits(activeCondoId, {
                blockId: filterBlockId || undefined,
                number: number || undefined,
                floor: floor || undefined,
            })
            .then((result) => {
                if (cancelled) return;
                setUnits(result);
                setUnitsFiltered(!!filterBlockId || !!number || !!floor);
                setLoadError(null);
            })
            .catch((err) => {
                if (cancelled) return;
                setLoadError(err instanceof ApiError ? err.message : 'Não foi possível carregar as unidades.');
            })
            .finally(() => {
                if (!cancelled) setIsLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [activeCondoId, filterBlockId, number, floor, refreshToken]);

    useEffect(() => {
        if (!activeCondoId) return;
        let cancelled = false;
        residentService
            .listAllResidents(activeCondoId, { role: 'resident', status: 'active' })
            .then((residents) => {
                if (cancelled) return;
                const byUnit = new Map<string, string[]>();
                for (const resident of residents) {
                    if (!resident.unit_id) continue;
                    byUnit.set(resident.unit_id, [...(byUnit.get(resident.unit_id) ?? []), resident.full_name]);
                }
                setResidentsByUnit(byUnit);
                setResidentsError(false);
            })
            .catch(() => {
                if (cancelled) return;
                setResidentsByUnit(null);
                setResidentsError(true);
            });
        return () => {
            cancelled = true;
        };
    }, [activeCondoId, refreshToken]);

    function blockName(blockId: string | null) {
        return blocks.find((b) => b.id === blockId)?.name ?? '—';
    }

    // By block, then number ("101" before "1001"); units without a block last.
    const sorted = [...units].sort((a, b) => {
        const blockA = blocks.find((block) => block.id === a.block_id)?.name;
        const blockB = blocks.find((block) => block.id === b.block_id)?.name;
        if (blockA !== blockB) {
            if (blockA === undefined) return 1;
            if (blockB === undefined) return -1;
            const byBlock = naturalCompare(blockA, blockB);
            if (byBlock !== 0) return byBlock;
        }
        return naturalCompare(a.number, b.number) || naturalCompare(a.floor ?? '', b.floor ?? '');
    });
    const lastPage = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
    const currentPage = Math.min(page, lastPage);
    const items = sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

    async function handleDelete() {
        if (!activeCondoId || !deleteTarget) return;
        setDeleting(true);
        try {
            await unitService.deleteUnit(activeCondoId, deleteTarget.id);
            toast.success(`Unidade ${deleteTarget.number} excluída`);
            setDeleteTarget(null);
            setRefreshToken((t) => t + 1);
        } catch (err) {
            setDeleteTarget(null);
            toast.error(err instanceof ApiError ? err.message : 'Não foi possível excluir a unidade.');
        } finally {
            setDeleting(false);
        }
    }

    return (
        <>
            {actionsSlot &&
                createPortal(
                    <Button onClick={() => setFormTarget(null)} leftIcon={<Plus aria-hidden="true" />}>
                        Adicionar unidade
                    </Button>,
                    actionsSlot,
                )}

            {/* Filtros com rótulo visível e larguras iguais; no celular, número e andar lado a lado (FRONT #43). */}
            <div role="search" aria-label="Filtrar unidades" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <FormField label="Bloco" className="col-span-2 sm:col-span-1">
                    <Select
                        value={filterBlockId}
                        onChange={(e) => {
                            setFilterBlockId(e.target.value);
                            setPage(1);
                        }}
                    >
                        <option value="">Todos os blocos</option>
                        {blocks.map((b) => (
                            <option key={b.id} value={b.id}>
                                {b.name}
                            </option>
                        ))}
                    </Select>
                </FormField>
                <FormField label="Número">
                    <Input
                        type="search"
                        value={filterNumber}
                        onChange={(e) => {
                            setFilterNumber(e.target.value);
                            setPage(1);
                        }}
                        placeholder="Ex.: 101"
                    />
                </FormField>
                <FormField label="Andar">
                    <Input
                        type="search"
                        value={filterFloor}
                        onChange={(e) => {
                            setFilterFloor(e.target.value);
                            setPage(1);
                        }}
                        placeholder="Ex.: 1"
                    />
                </FormField>
            </div>

            {loadError && <ErrorState message={loadError} onRetry={() => setRefreshToken((t) => t + 1)} />}
            {residentsError && (
                <Alert tone="warning">
                    <p>Não foi possível carregar os moradores de cada unidade.</p>
                </Alert>
            )}

            <Card padding="none">
                {isLoading || !blocksState ? (
                    <SkeletonList label="Carregando unidades..." />
                ) : items.length === 0 ? (
                    hasFilters ? (
                        <EmptyState
                            variant="no-results"
                            title="Nenhuma unidade encontrada"
                            description="Nenhuma unidade combina com os filtros de bloco, número e andar escolhidos."
                            onClearFilters={clearFilters}
                        />
                    ) : noBlocks ? (
                        <EmptyState
                            icon={Layers}
                            title="Cadastre um bloco primeiro"
                            description="Toda unidade pertence a um bloco. Crie os blocos do condomínio e volte para cadastrar as unidades."
                            action={
                                <Button asChild>
                                    <Link to="/syndic/units-blocks?tab=blocks">
                                        <Plus aria-hidden="true" />
                                        Adicionar bloco
                                    </Link>
                                </Button>
                            }
                        />
                    ) : (
                        <EmptyState
                            icon={DoorOpen}
                            title="Nenhuma unidade cadastrada"
                            description="Cadastre os apartamentos ou casas de cada bloco. Depois, vincule os moradores a eles."
                            action={
                                <Button onClick={() => setFormTarget(null)} leftIcon={<Plus aria-hidden="true" />}>
                                    Adicionar unidade
                                </Button>
                            }
                        />
                    )
                ) : (
                    <div className="divide-y divide-border">
                        {items.map((unit) => {
                            const label = `Unidade ${unit.number}`;
                            return (
                                <div key={unit.id} className="flex items-center gap-3 px-4 py-4 sm:px-6">
                                    <div className="flex-1 min-w-0">
                                        <p className="text-body-sm font-semibold text-foreground truncate">
                                            {label}
                                            {unit.floor ? ` · ${unit.floor}º andar` : ''}
                                        </p>
                                        <p className="text-caption text-muted-foreground truncate">
                                            {blockName(unit.block_id)}
                                            {residentsByUnit && ` · ${residentsLabel(residentsByUnit.get(unit.id) ?? [])}`}
                                        </p>
                                    </div>
                                    <IconButton
                                        onClick={() => setFormTarget(unit)}
                                        title="Editar"
                                        aria-label={`Editar ${label} (${blockName(unit.block_id)})`}
                                        icon={<Pencil />}
                                    />
                                    <IconButton
                                        variant="danger"
                                        onClick={() => setDeleteTarget(unit)}
                                        title="Excluir"
                                        aria-label={`Excluir ${label} (${blockName(unit.block_id)})`}
                                        icon={<Trash2 />}
                                    />
                                </div>
                            );
                        })}
                    </div>
                )}

                <Pagination page={currentPage} lastPage={lastPage} total={sorted.length} onChange={setPage} />
            </Card>

            {activeCondoId && form.mounted && (
                <UnitFormDrawer
                    key={form.value?.id ?? 'new'}
                    open={form.open}
                    condominiumId={activeCondoId}
                    unit={form.value ?? null}
                    blocks={blocks}
                    blocksStatus={!blocksState ? 'loading' : blocksState.ok ? 'ready' : 'error'}
                    onRetryBlocks={() => {
                        setBlocksLoaded(null);
                        setBlocksRetry((t) => t + 1);
                    }}
                    onClose={() => setFormTarget(undefined)}
                    onSaved={() => {
                        setFormTarget(undefined);
                        setRefreshToken((t) => t + 1);
                    }}
                />
            )}

            <ConfirmDialog
                open={!!deleteTarget}
                title={
                    deleteTarget
                        ? `Excluir a unidade ${deleteTarget.number} (${blockName(deleteTarget.block_id)})?`
                        : 'Excluir unidade?'
                }
                message="A unidade é apagada e essa ação não pode ser desfeita."
                confirmLabel="Excluir"
                danger
                loading={deleting}
                onConfirm={handleDelete}
                onCancel={() => setDeleteTarget(null)}
            />
        </>
    );
}
