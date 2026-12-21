import { useEffect, useState, type ReactNode } from 'react';
import { useOverlayPresence } from '@/components/ui/useOverlayPresence';
import { Alert } from '@/components/ui/Alert';
import { Plus, Pencil, Trash2, Layers } from 'lucide-react';
import { useCondo } from '../../contexts/CondoContext';
import { ApiError } from '../../services/apiClient';
import * as blockService from '../../services/blockService';
import type { BackendBlock } from '../../services/blockService';
import * as unitService from '../../services/unitService';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { naturalCompare } from '../../lib/sort';
import { toast } from '../../lib/toast';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { BlockFormDrawer } from '@/components/blocks/BlockFormDrawer';
import { Card } from '@/components/ui/Card';
import { TabsContent } from '@/components/ui/Tabs';
import { SkeletonList } from '@/components/ui/Skeleton';

export interface BlocksProps {
    /** Cabeçalho da página com abas, que recebe a ação desta aba ("Adicionar bloco"). */
    header: (actions: ReactNode) => ReactNode;
}

/** Aba "Blocos" da página "Unidades e blocos" (FRONT #60). */
export function Blocks({ header }: BlocksProps) {
    const { activeCondoId } = useCondo();
    const [items, setItems] = useState<BackendBlock[]>([]);
    /** Units per block; null while loading or if the units did not load. */
    const [unitCounts, setUnitCounts] = useState<Map<string, number> | null>(null);
    const [unitCountsError, setUnitCountsError] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [refreshToken, setRefreshToken] = useState(0);

    /** undefined: fechado; null: novo bloco. */
    const [formTarget, setFormTarget] = useState<BackendBlock | null | undefined>(undefined);
    const form = useOverlayPresence(formTarget, formTarget !== undefined);

    const [deleteTarget, setDeleteTarget] = useState<BackendBlock | null>(null);
    const [deleting, setDeleting] = useState(false);

    useEffect(() => {
        if (!activeCondoId) return;
        let cancelled = false;
        blockService
            .listBlocks(activeCondoId, 100)
            .then((result) => {
                if (cancelled) return;
                setItems([...result.items].sort((a, b) => naturalCompare(a.name, b.name)));
                setLoadError(null);
            })
            .catch((err) => {
                if (cancelled) return;
                setLoadError(err instanceof ApiError ? err.message : 'Não foi possível carregar os blocos.');
            })
            .finally(() => {
                if (!cancelled) setIsLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [activeCondoId, refreshToken]);

    useEffect(() => {
        if (!activeCondoId) return;
        let cancelled = false;
        unitService
            .listAllUnits(activeCondoId)
            .then((units) => {
                if (cancelled) return;
                const counts = new Map<string, number>();
                for (const unit of units) {
                    if (unit.block_id) counts.set(unit.block_id, (counts.get(unit.block_id) ?? 0) + 1);
                }
                setUnitCounts(counts);
                setUnitCountsError(false);
            })
            .catch(() => {
                if (cancelled) return;
                setUnitCounts(null);
                setUnitCountsError(true);
            });
        return () => {
            cancelled = true;
        };
    }, [activeCondoId, refreshToken]);

    function unitCountLabel(blockId: string) {
        const count = unitCounts?.get(blockId) ?? 0;
        if (count === 0) return 'Nenhuma unidade';
        return count === 1 ? '1 unidade' : `${count} unidades`;
    }

    async function handleDelete() {
        if (!activeCondoId || !deleteTarget) return;
        setDeleting(true);
        try {
            await blockService.deleteBlock(activeCondoId, deleteTarget.id);
            toast.success(`Bloco ${deleteTarget.name} excluído`);
            setDeleteTarget(null);
            setRefreshToken((t) => t + 1);
        } catch (err) {
            setDeleteTarget(null);
            toast.error(err instanceof ApiError ? err.message : 'Não foi possível excluir o bloco.');
        } finally {
            setDeleting(false);
        }
    }

    return (
        <>
            {header(
                <Button onClick={() => setFormTarget(null)} leftIcon={<Plus aria-hidden="true" />}>
                    Adicionar bloco
                </Button>
            )}

            <TabsContent value="blocks" className="flex flex-col gap-6">
                {loadError && <ErrorState message={loadError} onRetry={() => setRefreshToken((t) => t + 1)} />}
                {unitCountsError && !loadError && (
                    <Alert tone="warning">
                        <p>Não foi possível carregar o nº de unidades de cada bloco.</p>
                    </Alert>
                )}

                <Card padding="none">
                    {isLoading ? (
                        <SkeletonList label="Carregando blocos..." />
                    ) : items.length === 0 ? (
                        <EmptyState
                            icon={Layers}
                            title="Nenhum bloco cadastrado"
                            description="Blocos agrupam as unidades (torres, prédios ou alas). Comece por eles e depois cadastre as unidades."
                            action={
                                <Button onClick={() => setFormTarget(null)} leftIcon={<Plus aria-hidden="true" />}>
                                    Adicionar bloco
                                </Button>
                            }
                        />
                    ) : (
                        <div className="divide-y divide-border">
                            {items.map((block) => (
                                <div key={block.id} className="flex items-center gap-3 px-4 py-4 sm:px-6">
                                    <div className="flex-1 min-w-0">
                                        <p className="text-body-sm font-semibold text-foreground truncate">{block.name}</p>
                                        {unitCounts && (
                                            <p className="text-caption text-muted-foreground">{unitCountLabel(block.id)}</p>
                                        )}
                                    </div>
                                    <IconButton
                                        onClick={() => setFormTarget(block)}
                                        title="Editar"
                                        aria-label={`Editar ${block.name}`}
                                        icon={<Pencil />}
                                    />
                                    <IconButton
                                        variant="danger"
                                        onClick={() => setDeleteTarget(block)}
                                        title="Excluir"
                                        aria-label={`Excluir ${block.name}`}
                                        icon={<Trash2 />}
                                    />
                                </div>
                            ))}
                        </div>
                    )}
                </Card>

                {activeCondoId && form.mounted && (
                    <BlockFormDrawer
                        key={form.value?.id ?? 'new'}
                        open={form.open}
                        condominiumId={activeCondoId}
                        block={form.value ?? null}
                        onClose={() => setFormTarget(undefined)}
                        onSaved={() => {
                            setFormTarget(undefined);
                            setRefreshToken((t) => t + 1);
                        }}
                    />
                )}

                <ConfirmDialog
                    open={!!deleteTarget}
                    title={`Excluir ${deleteTarget?.name ?? 'bloco'}?`}
                    message="O bloco é apagado e essa ação não pode ser desfeita."
                    confirmLabel="Excluir"
                    danger
                    loading={deleting}
                    onConfirm={handleDelete}
                    onCancel={() => setDeleteTarget(null)}
                />
            </TabsContent>
        </>
    );
}
