import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Users, Layers, MapPin, DoorOpen } from 'lucide-react';
import * as condominiumService from '../../services/condominiumService';
import type { BackendCondominium } from '../../services/condominiumService';
import * as blockService from '../../services/blockService';
import * as unitService from '../../services/unitService';
import * as commonAreaService from '../../services/commonAreaService';
import { describeApiError } from '../../lib/apiErrors';
import { formatDate } from '../../lib/format';
import { toast } from '../../lib/toast';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { ErrorState } from '@/components/ui/ErrorState';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/PageHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatCard } from '@/components/ui/StatCard';

function useResourceCount(id: string | undefined, fetcher: (condominiumId: string) => Promise<{ meta: { total: number } }>) {
    const [count, setCount] = useState<number | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        if (!id) return;
        let cancelled = false;
        setCount(null);
        setFailed(false);
        fetcher(id)
            .then((result) => {
                if (!cancelled) setCount(result.meta.total);
            })
            .catch(() => {
                if (!cancelled) setFailed(true);
            });
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id]);

    return { count, failed };
}

function CountCard({ label, icon, tone, state }: {
    label: string;
    icon: ReactNode;
    tone: 'brand' | 'success' | 'info';
    state: { count: number | null; failed: boolean };
}) {
    return (
        <StatCard
            label={label}
            value={state.failed ? '—' : state.count?.toLocaleString('pt-BR')}
            detail={state.failed ? 'Não foi possível consultar.' : undefined}
            loading={!state.failed && state.count === null}
            icon={icon}
            tone={tone}
        />
    );
}

export function CondominiumDetail() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const actionsHintId = useId();
    const [condominium, setCondominium] = useState<BackendCondominium | null>(null);
    const [name, setName] = useState('');
    const [addressFull, setAddressFull] = useState('');
    const [loadError, setLoadError] = useState<string | null>(null);
    const [reloadToken, setReloadToken] = useState(0);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);

    const blocks = useResourceCount(id, (condoId) => blockService.listBlocks(condoId, 1));
    const units = useResourceCount(id, (condoId) => unitService.listUnits(condoId, { perPage: 1 }));
    const commonAreas = useResourceCount(id, (condoId) => commonAreaService.listCommonAreas(condoId, 1));

    useEffect(() => {
        if (!id) return;
        let cancelled = false;
        condominiumService
            .getCondominium(id)
            .then((data) => {
                if (cancelled) return;
                setCondominium(data);
                setName(data.name);
                setAddressFull(data.address_full);
                setLoadError(null);
            })
            .catch((err) => {
                if (!cancelled) setLoadError(describeApiError(err, 'Não foi possível carregar o condomínio.'));
            });
        return () => {
            cancelled = true;
        };
    }, [id, reloadToken]);

    function retryLoad() {
        setLoadError(null);
        setReloadToken((t) => t + 1);
    }

    const hasChanges = !!condominium && (name !== condominium.name || addressFull !== condominium.address_full);
    const nameError = name.trim() ? undefined : 'Informe o nome do condomínio.';

    async function handleSave(event: FormEvent) {
        event.preventDefault();
        if (!id || !hasChanges || nameError) return;
        setSaving(true);
        setSaveError(null);
        try {
            const updated = await condominiumService.updateCondominium(id, { name: name.trim(), address_full: addressFull.trim() });
            setCondominium(updated);
            setName(updated.name);
            setAddressFull(updated.address_full);
            toast.success('Alterações salvas', { description: updated.name });
        } catch (err) {
            setSaveError(describeApiError(err, 'Não foi possível salvar as alterações.'));
        } finally {
            setSaving(false);
        }
    }

    const backButton = (
        <Button
            variant="ghost"
            size="sm"
            className="w-fit -ml-2"
            onClick={() => navigate('/admin/condos')}
            leftIcon={<ArrowLeft aria-hidden="true" />}
        >
            Voltar para condomínios
        </Button>
    );

    if (!condominium) {
        return (
            <PageContainer>
                <PageHeader title="Condomínio" breadcrumb={backButton} />
                {loadError ? (
                    <ErrorState message={loadError} onRetry={retryLoad} />
                ) : (
                    <Card role="status" aria-label="Carregando condomínio..." className="flex flex-col gap-4">
                        <Skeleton className="h-6 w-1/2" />
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-10 w-full" />
                    </Card>
                )}
            </PageContainer>
        );
    }

    return (
        <PageContainer>
            <PageHeader
                title={condominium.name}
                description={condominium.address_full || undefined}
                breadcrumb={backButton}
            />

            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
                <div className="flex flex-col gap-6 xl:col-span-2">
                    <Card as="section" aria-labelledby="condo-edit-title">
                        <form onSubmit={handleSave} className="flex flex-col gap-6" noValidate>
                            <CardHeader title="Editar informações" titleId="condo-edit-title" />

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <FormField label="Nome" error={nameError}>
                                    <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={255} />
                                </FormField>
                                <FormField label="Endereço" optional>
                                    <Input value={addressFull} onChange={(e) => setAddressFull(e.target.value)} maxLength={255} />
                                </FormField>
                            </div>

                            {saveError && (
                                <p role="alert" className="text-caption text-destructive">
                                    {saveError}
                                </p>
                            )}

                            <div className="flex border-t border-border pt-4">
                                <Button type="submit" disabled={!hasChanges || !!nameError} loading={saving} className="w-full sm:w-auto">
                                    {saving ? 'Salvando...' : 'Salvar alterações'}
                                </Button>
                            </div>
                        </form>
                    </Card>

                    <section aria-label="Cadastros do condomínio" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <CountCard label="Blocos" icon={<Layers strokeWidth={1.75} />} tone="brand" state={blocks} />
                        <CountCard label="Unidades" icon={<DoorOpen strokeWidth={1.75} />} tone="success" state={units} />
                        <CountCard label="Áreas comuns" icon={<MapPin strokeWidth={1.75} />} tone="info" state={commonAreas} />
                    </section>
                </div>

                <div className="flex flex-col gap-6">
                    <Card as="section" aria-labelledby="condo-details-title" className="flex flex-col gap-4">
                        <CardHeader title="Detalhes" titleId="condo-details-title" />
                        <dl className="flex flex-col gap-3 text-body-sm">
                            <div className="flex items-baseline justify-between gap-4">
                                <dt className="text-muted-foreground">Criado em</dt>
                                <dd className="tabular-nums text-foreground">{formatDate(condominium.created_at)}</dd>
                            </div>
                            <div className="flex items-baseline justify-between gap-4">
                                <dt className="text-muted-foreground">Atualizado em</dt>
                                <dd className="tabular-nums text-foreground">{formatDate(condominium.updated_at)}</dd>
                            </div>
                            <div className="flex flex-col gap-1">
                                <dt className="text-muted-foreground">Identificador</dt>
                                <dd className="break-all text-caption text-foreground">{condominium.id}</dd>
                            </div>
                        </dl>
                    </Card>

                    <Card as="section" aria-labelledby="condo-actions-title" className="flex flex-col gap-4">
                        <CardHeader title="Ações" titleId="condo-actions-title" />
                        <Button
                            variant="secondary"
                            className="w-full"
                            disabled
                            aria-describedby={actionsHintId}
                            leftIcon={<Users aria-hidden="true" />}
                        >
                            Gerenciar como síndico
                        </Button>
                        <p id={actionsHintId} className="text-caption text-muted-foreground">
                            Em breve: abrir o painel deste condomínio como síndico.
                        </p>
                    </Card>
                </div>
            </div>
        </PageContainer>
    );
}
