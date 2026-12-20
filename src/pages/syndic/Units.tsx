import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Pencil, Trash2, DoorOpen, Check, X } from 'lucide-react';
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
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Input } from '@/components/ui/Input';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';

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

export function Units() {
    const { activeCondoId } = useCondo();
    const [blocks, setBlocks] = useState<BackendBlock[]>([]);
    const [units, setUnits] = useState<BackendUnit[]>([]);
    /** Active residents' names per unit; null while loading or on error. */
    const [residentsByUnit, setResidentsByUnit] = useState<Map<string, string[]> | null>(null);
    const [residentsError, setResidentsError] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [refreshToken, setRefreshToken] = useState(0);

    const [filterBlockId, setFilterBlockId] = useState('');
    const [filterNumber, setFilterNumber] = useState('');
    const [filterFloor, setFilterFloor] = useState('');
    const number = useDebouncedValue(filterNumber.trim());
    const floor = useDebouncedValue(filterFloor.trim());
    const [page, setPage] = useState(1);

    const [newBlockId, setNewBlockId] = useState('');
    const [newNumber, setNewNumber] = useState('');
    const [newFloor, setNewFloor] = useState('');
    const [creating, setCreating] = useState(false);
    const [createError, setCreateError] = useState<string | null>(null);

    const [editingId, setEditingId] = useState<string | null>(null);
    const [editNumber, setEditNumber] = useState('');
    const [editFloor, setEditFloor] = useState('');
    const [saving, setSaving] = useState(false);
    const [editError, setEditError] = useState<string | null>(null);

    const [deleteTarget, setDeleteTarget] = useState<BackendUnit | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    useEffect(() => {
        if (!activeCondoId) return;
        let cancelled = false;
        blockService
            .listBlocks(activeCondoId, 100)
            .then((result) => {
                if (!cancelled) setBlocks([...result.items].sort((a, b) => naturalCompare(a.name, b.name)));
            })
            .catch(() => {
                if (!cancelled) setBlocks([]);
            });
        return () => {
            cancelled = true;
        };
    }, [activeCondoId]);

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

    async function handleCreate(e: FormEvent) {
        e.preventDefault();
        if (!activeCondoId || !newBlockId || !newNumber.trim() || !newFloor.trim()) return;
        setCreating(true);
        setCreateError(null);
        try {
            await unitService.createUnit(activeCondoId, {
                block_id: newBlockId,
                number: newNumber.trim(),
                floor: newFloor.trim(),
            });
            setNewNumber('');
            setNewFloor('');
            setRefreshToken((t) => t + 1);
        } catch (err) {
            setCreateError(err instanceof ApiError ? err.message : 'Não foi possível criar a unidade.');
        } finally {
            setCreating(false);
        }
    }

    function startEdit(unit: BackendUnit) {
        setEditingId(unit.id);
        setEditNumber(unit.number);
        setEditFloor(unit.floor ?? '');
        setEditError(null);
    }

    function cancelEdit() {
        setEditingId(null);
        setEditError(null);
    }

    async function handleSaveEdit(unit: BackendUnit) {
        if (!activeCondoId || !editNumber.trim() || !editFloor.trim()) return;
        setSaving(true);
        setEditError(null);
        try {
            await unitService.updateUnit(activeCondoId, unit.id, {
                number: editNumber.trim(),
                floor: editFloor.trim(),
            });
            setEditingId(null);
            setRefreshToken((t) => t + 1);
        } catch (err) {
            setEditError(err instanceof ApiError ? err.message : 'Não foi possível salvar.');
        } finally {
            setSaving(false);
        }
    }

    async function handleDelete() {
        if (!activeCondoId || !deleteTarget) return;
        setDeleting(true);
        setDeleteError(null);
        try {
            await unitService.deleteUnit(activeCondoId, deleteTarget.id);
            setDeleteTarget(null);
            setRefreshToken((t) => t + 1);
        } catch (err) {
            setDeleteError(err instanceof ApiError ? err.message : 'Não foi possível excluir a unidade.');
        } finally {
            setDeleting(false);
        }
    }

    return (
        <div className="flex flex-col gap-6 h-full p-4 md:p-6 bg-background overflow-y-auto custom-scrollbar">
            <div>
                <h1 className="text-h1 text-foreground">Unidades</h1>
                <p className="text-muted-foreground mt-0.5 text-sm">Gerencie as unidades deste condomínio.</p>
            </div>

            <form
                onSubmit={handleCreate}
                className="flex flex-col sm:flex-row flex-wrap gap-3 bg-card border border-border rounded-xl p-4 shadow-sm"
            >
                <Select
                    aria-label="Bloco da nova unidade"
                    value={newBlockId}
                    onChange={(e) => setNewBlockId(e.target.value)}
                    className="sm:w-48 sm:shrink-0"
                >
                    <option value="">Selecione o bloco</option>
                    {blocks.map((b) => (
                        <option key={b.id} value={b.id}>
                            {b.name}
                        </option>
                    ))}
                </Select>
                <Input
                    aria-label="Número da nova unidade"
                    value={newNumber}
                    onChange={(e) => setNewNumber(e.target.value)}
                    placeholder="Número (ex.: 101)"
                    className="sm:flex-1 sm:min-w-36"
                />
                <Input
                    aria-label="Andar da nova unidade"
                    value={newFloor}
                    onChange={(e) => setNewFloor(e.target.value)}
                    placeholder="Andar (ex.: 1)"
                    className="sm:flex-1 sm:min-w-36"
                />
                <Button
                    type="submit"
                    disabled={!newBlockId || !newNumber.trim() || !newFloor.trim()}
                    loading={creating}
                    leftIcon={<Plus aria-hidden="true" />}
                >
                    {creating ? 'Criando...' : 'Adicionar unidade'}
                </Button>
            </form>
            {createError && <p className="text-xs text-destructive -mt-4">{createError}</p>}
            {blocks.length === 0 && (
                <p className="text-xs text-muted-foreground -mt-4">
                    Nenhum bloco cadastrado ainda — crie um bloco antes de adicionar unidades.
                </p>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
                <Select
                    aria-label="Filtrar por bloco"
                    value={filterBlockId}
                    onChange={(e) => {
                        setFilterBlockId(e.target.value);
                        setPage(1);
                    }}
                    className="sm:w-48 sm:shrink-0"
                >
                    <option value="">Todos os blocos</option>
                    {blocks.map((b) => (
                        <option key={b.id} value={b.id}>
                            {b.name}
                        </option>
                    ))}
                </Select>
                <SearchInput
                    aria-label="Buscar por número"
                    value={filterNumber}
                    onChange={(e) => {
                        setFilterNumber(e.target.value);
                        setPage(1);
                    }}
                    placeholder="Buscar por número..."
                    className="sm:flex-1"
                />
                <SearchInput
                    aria-label="Buscar por andar"
                    value={filterFloor}
                    onChange={(e) => {
                        setFilterFloor(e.target.value);
                        setPage(1);
                    }}
                    placeholder="Buscar por andar..."
                    className="sm:flex-1"
                />
            </div>

            {loadError && <ErrorState message={loadError} onRetry={() => setRefreshToken((t) => t + 1)} />}
            {residentsError && (
                <p className="text-xs text-muted-foreground -mt-4">
                    Não foi possível carregar os moradores de cada unidade.
                </p>
            )}

            <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
                {isLoading ? (
                    <div className="flex items-center justify-center py-16 text-muted-foreground text-sm">
                        Carregando...
                    </div>
                ) : items.length === 0 ? (
                    <EmptyState icon={<DoorOpen size={24} />} message="Nenhuma unidade encontrada." />
                ) : (
                    <div className="divide-y divide-border">
                        {items.map((unit) => {
                            const isEditing = editingId === unit.id;
                            return (
                                <div key={unit.id} className="flex items-center gap-3 px-6 py-4">
                                    {isEditing ? (
                                        <>
                                            <Input
                                                aria-label={`Número da unidade ${unit.number}`}
                                                value={editNumber}
                                                onChange={(e) => setEditNumber(e.target.value)}
                                                autoFocus
                                                invalid={!editNumber.trim()}
                                                className="w-28"
                                            />
                                            <Input
                                                aria-label={`Andar da unidade ${unit.number}`}
                                                value={editFloor}
                                                onChange={(e) => setEditFloor(e.target.value)}
                                                invalid={!editFloor.trim()}
                                                className="w-28"
                                            />
                                            <span className="flex-1 text-xs text-muted-foreground truncate">
                                                {blockName(unit.block_id)}
                                            </span>
                                            {editError && <p className="text-xs text-destructive shrink-0">{editError}</p>}
                                            <IconButton
                                                variant="success"
                                                onClick={() => handleSaveEdit(unit)}
                                                disabled={!editNumber.trim() || !editFloor.trim()}
                                                loading={saving}
                                                title="Salvar"
                                                aria-label="Salvar"
                                                icon={<Check className="size-5" />}
                                            />
                                            <IconButton
                                                onClick={cancelEdit}
                                                disabled={saving}
                                                title="Cancelar"
                                                aria-label="Cancelar"
                                                icon={<X className="size-5" />}
                                            />
                                        </>
                                    ) : (
                                        <>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-semibold text-foreground truncate">
                                                    Unidade {unit.number}
                                                    {unit.floor ? ` · ${unit.floor}º andar` : ''}
                                                </p>
                                                <p className="text-xs text-muted-foreground truncate">
                                                    {blockName(unit.block_id)}
                                                    {residentsByUnit &&
                                                        ` · ${residentsLabel(residentsByUnit.get(unit.id) ?? [])}`}
                                                </p>
                                            </div>
                                            <IconButton
                                                onClick={() => startEdit(unit)}
                                                title="Editar"
                                                aria-label="Editar"
                                                icon={<Pencil />}
                                            />
                                            <IconButton
                                                variant="danger"
                                                onClick={() => setDeleteTarget(unit)}
                                                title="Excluir"
                                                aria-label="Excluir"
                                                icon={<Trash2 />}
                                            />
                                        </>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}

                <div className="flex items-center justify-between px-6 py-4 border-t border-border">
                    <p className="text-xs text-muted-foreground">
                        Página <span className="font-semibold text-foreground">{currentPage}</span> de{' '}
                        <span className="font-semibold text-foreground">{lastPage}</span> —{' '}
                        {sorted.length.toLocaleString()} resultados
                    </p>
                    <div className="flex items-center gap-2">
                        <Button
                            variant="secondary"
                            onClick={() => setPage(Math.max(1, currentPage - 1))}
                            disabled={currentPage <= 1}
                        >
                            Anterior
                        </Button>
                        <Button
                            variant="secondary"
                            onClick={() => setPage(Math.min(lastPage, currentPage + 1))}
                            disabled={currentPage >= lastPage}
                        >
                            Próxima
                        </Button>
                    </div>
                </div>
            </div>

            <ConfirmDialog
                open={!!deleteTarget}
                title="Excluir unidade"
                message={`Tem certeza que deseja excluir a unidade "${deleteTarget?.number}"? Essa ação não pode ser desfeita.`}
                confirmLabel="Excluir"
                danger
                loading={deleting}
                onConfirm={handleDelete}
                onCancel={() => {
                    setDeleteTarget(null);
                    setDeleteError(null);
                }}
            />
            {deleteError && <p className="text-xs text-destructive text-right">{deleteError}</p>}
        </div>
    );
}
