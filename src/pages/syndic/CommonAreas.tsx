import { useEffect, useState } from 'react';
import { useOverlayPresence } from '@/components/ui/useOverlayPresence';
import { Plus, Pencil, Trash2, MapPin, Users, Clock } from 'lucide-react';
import { useCondo } from '../../contexts/CondoContext';
import { ApiError } from '../../services/apiClient';
import * as commonAreaService from '../../services/commonAreaService';
import type { BackendCommonArea, BookingRules } from '../../services/commonAreaService';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EditCommonAreaDrawer } from '../../components/common-areas/EditCommonAreaDrawer';
import { formatDate } from '../../lib/format';
import { toast } from '../../lib/toast';
import { COMMON_AREA_STATUS } from '../../lib/status';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { AddCommonAreaDrawer } from '@/components/common-areas/AddCommonAreaDrawer';
import { Card } from '@/components/ui/Card';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/PageHeader';
import { SkeletonList } from '@/components/ui/Skeleton';

/** One item per rule, shown as chips: they wrap instead of making a paragraph on the phone (FRONT #43). */
function rulesSummary(rules: BookingRules | null): string[] {
    if (!rules) return [];
    const parts: string[] = [];
    if (rules.slots && rules.slots.length > 0) {
        parts.push(...rules.slots.map((slot) => `${slot.label} ${slot.start}–${slot.end}`));
    } else if (rules.opens_at && rules.closes_at) {
        parts.push(`${rules.opens_at}–${rules.closes_at}`);
    }
    if (rules.min_advance_hours) parts.push(`${rules.min_advance_hours}h de antecedência`);
    if (rules.max_advance_days) parts.push(`até ${rules.max_advance_days} dias antes`);
    if (rules.max_reservations_per_unit_per_month) parts.push(`${rules.max_reservations_per_unit_per_month}x/mês por unidade`);
    parts.push(rules.requires_approval ? 'aprovação manual' : 'aprovação automática');
    if (rules.fee) parts.push(`R$ ${rules.fee.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
    return parts;
}

export function CommonAreas() {
    const { activeCondoId } = useCondo();
    const [items, setItems] = useState<BackendCommonArea[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [refreshToken, setRefreshToken] = useState(0);

    const [createOpen, setCreateOpen] = useState(false);
    const createPresence = useOverlayPresence(true, createOpen);
    const [editTarget, setEditTarget] = useState<BackendCommonArea | null>(null);

    const [deleteTarget, setDeleteTarget] = useState<BackendCommonArea | null>(null);
    const [deleting, setDeleting] = useState(false);

    useEffect(() => {
        if (!activeCondoId) return;
        let cancelled = false;
        commonAreaService
            .listCommonAreas(activeCondoId, 100)
            .then((result) => {
                if (cancelled) return;
                setItems(result.items);
                setLoadError(null);
            })
            .catch((err) => {
                if (cancelled) return;
                setLoadError(err instanceof ApiError ? err.message : 'Não foi possível carregar as áreas comuns.');
            })
            .finally(() => {
                if (!cancelled) setIsLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [activeCondoId, refreshToken]);

    async function handleSaveEdit(payload: { name: string; capacity: number | null; booking_rules: BookingRules }) {
        if (!activeCondoId || !editTarget) return;
        await commonAreaService.updateCommonArea(activeCondoId, editTarget.id, payload);
        toast.success(`Área comum ${payload.name} salva`);
        setEditTarget(null);
        setRefreshToken((t) => t + 1);
    }

    async function handleDelete() {
        if (!activeCondoId || !deleteTarget) return;
        setDeleting(true);
        try {
            await commonAreaService.deleteCommonArea(activeCondoId, deleteTarget.id);
            toast.success(`Área comum ${deleteTarget.name} excluída`);
            setDeleteTarget(null);
            setRefreshToken((t) => t + 1);
        } catch (err) {
            setDeleteTarget(null);
            toast.error(err instanceof ApiError ? err.message : 'Não foi possível excluir a área comum.');
        } finally {
            setDeleting(false);
        }
    }

    return (
        <PageContainer>
            <PageHeader
                title="Áreas comuns"
                description="Gerencie as áreas comuns e as regras de reserva deste condomínio."
                actions={
                    <Button onClick={() => setCreateOpen(true)} leftIcon={<Plus aria-hidden="true" />}>
                        Adicionar área comum
                    </Button>
                }
            />

            {loadError && <ErrorState message={loadError} onRetry={() => setRefreshToken((t) => t + 1)} />}

            <Card padding="none">
                {isLoading ? (
                    <SkeletonList label="Carregando áreas comuns..." />
                ) : items.length === 0 ? (
                    <EmptyState
                        icon={MapPin}
                        title="Nenhuma área comum cadastrada"
                        description="Cadastre salão de festas, churrasqueira e outros espaços para os moradores reservarem pelo WhatsApp."
                        action={
                            <Button onClick={() => setCreateOpen(true)} leftIcon={<Plus aria-hidden="true" />}>
                                Adicionar área comum
                            </Button>
                        }
                    />
                ) : (
                    <div className="divide-y divide-border">
                        {items.map((area) => {
                            const summary = rulesSummary(area.booking_rules);
                            return (
                                <div key={area.id} className="relative flex items-center gap-3 px-4 sm:px-6 py-4">
                                    <div className="flex-1 min-w-0">
                                        {/* On the phone the buttons sit at the top right and the rules take the whole width (FRONT #43). */}
                                        {/* eslint-disable-next-line design/spacing-scale -- pr-24 reserva o lugar dos dois IconButton absolutos (2 × 44 px + 8 px) no celular. */}
                                        <div className="flex items-center gap-2 flex-wrap min-h-11 sm:min-h-0 pr-24 sm:pr-0">
                                            <p className="text-body-sm font-semibold text-foreground truncate">{area.name}</p>
                                            {area.capacity !== null && (
                                                <Badge tone="neutral" title="Capacidade">
                                                    <Users aria-hidden="true" />
                                                    <span className="sr-only">Capacidade: </span>
                                                    {area.capacity}
                                                </Badge>
                                            )}
                                            {!area.is_active && (
                                                <Badge tone={COMMON_AREA_STATUS.inactive.tone} dot>
                                                    {COMMON_AREA_STATUS.inactive.label}
                                                </Badge>
                                            )}
                                        </div>
                                        {summary.length > 0 ? (
                                            <div className="flex items-start gap-2 mt-2 mb-1">
                                                <Clock size={12} className="shrink-0 mt-1 text-muted-foreground" aria-hidden="true" />
                                                <ul aria-label="Regras de reserva" className="flex flex-wrap gap-2">
                                                    {summary.map((rule, i) => (
                                                        <Badge key={`${i}-${rule}`} tone="neutral" asChild>
                                                            <li>{rule}</li>
                                                        </Badge>
                                                    ))}
                                                </ul>
                                            </div>
                                        ) : (
                                            <p className="text-caption text-muted-foreground mt-1">Sem regras de reserva configuradas.</p>
                                        )}
                                        <p className="text-caption text-muted-foreground">Criado em {formatDate(area.created_at)}</p>
                                    </div>
                                    <div className="absolute top-4 right-2 sm:static flex sm:gap-3 shrink-0">
                                        <IconButton
                                            onClick={() => setEditTarget(area)}
                                            title="Editar"
                                            aria-label={`Editar ${area.name}`}
                                            icon={<Pencil />}
                                        />
                                        <IconButton
                                            variant="danger"
                                            onClick={() => setDeleteTarget(area)}
                                            title="Excluir"
                                            aria-label={`Excluir ${area.name}`}
                                            icon={<Trash2 />}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </Card>

            <EditCommonAreaDrawer area={editTarget} onClose={() => setEditTarget(null)} onSubmit={handleSaveEdit} />

            {activeCondoId && createPresence.mounted && (
                <AddCommonAreaDrawer
                    open={createPresence.open}
                    condominiumId={activeCondoId}
                    onClose={() => setCreateOpen(false)}
                    onCreated={(area) => {
                        setCreateOpen(false);
                        setRefreshToken((t) => t + 1);
                        // Em seguida, capacidade e regras de reserva da área nova.
                        setEditTarget(area);
                    }}
                />
            )}

            <ConfirmDialog
                open={!!deleteTarget}
                title={`Excluir ${deleteTarget?.name ?? 'área comum'}?`}
                message="A área comum é apagada e essa ação não pode ser desfeita."
                confirmLabel="Excluir"
                danger
                loading={deleting}
                onConfirm={handleDelete}
                onCancel={() => setDeleteTarget(null)}
            />
        </PageContainer>
    );
}
