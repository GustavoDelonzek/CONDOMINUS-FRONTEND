import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useOverlayPresence } from '@/components/ui/useOverlayPresence';
import { ChevronRight, Megaphone, Plus, RefreshCw, Users } from 'lucide-react';
import { useCondo } from '../../contexts/CondoContext';
import * as announcementService from '../../services/announcementService';
import type { AnnouncementListMeta, AnnouncementRecipient, BackendAnnouncement } from '../../services/announcementService';
import { describeApiError } from '../../lib/apiErrors';
import { formatDateTime } from '../../lib/format';
import { toast } from '../../lib/toast';
import { lazyModal } from '../../lib/lazyModal';
import { ANNOUNCEMENT_RECIPIENT_STATUS } from '../../lib/status';
import {
    GRADUAL_SENDING_NOTICE,
    announcementMessage,
    audienceLabel,
    recipientErrorLabel,
} from '../../lib/announcements';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { WhatsAppPreview } from '../../components/whatsapp/WhatsAppPreview';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Sheet, SheetBody, SheetContent, SheetHeader } from '@/components/ui/Sheet';
import { Card } from '@/components/ui/Card';
import { DataList, type DataListColumn } from '@/components/ui/DataList';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/PageHeader';
import { SkeletonList } from '@/components/ui/Skeleton';

// Loaded on open: it brings react-hook-form and zod, kept out of the main bundle.
const AnnouncementFormDrawer = lazyModal(() =>
    import('../../components/announcements/AnnouncementFormDrawer').then((m) => m.AnnouncementFormDrawer),
);

const PER_PAGE = 15;

function plural(count: number, one: string, many: string) {
    return `${count} ${count === 1 ? one : many}`;
}

/** Toast description after a creation: how many will receive it (the API tells only then). */
function createdNotice(announcement: BackendAnnouncement) {
    const { total, opted_out: optedOut } = announcement.counts;
    const receiving = total - optedOut;
    const parts = [`${plural(receiving, 'pessoa vai receber', 'pessoas vão receber')}.`];
    if (optedOut > 0) {
        parts.push(`${plural(optedOut, 'pessoa pediu', 'pessoas pediram')} para não receber comunicados.`);
    }
    parts.push('O envio é gradual e acontece entre 8h e 20h; acompanhe aqui o andamento.');
    return parts.join(' ');
}

function countColumn(
    id: string,
    header: string,
    value: (a: BackendAnnouncement) => number,
    tone: string,
): DataListColumn<BackendAnnouncement> {
    return {
        id,
        header,
        align: 'right',
        cell: (announcement) => {
            const n = value(announcement);
            return <span className={`tabular-nums font-semibold ${n > 0 ? tone : 'text-muted-foreground'}`}>{n}</span>;
        },
    };
}

export function Announcements() {
    const { activeCondoId } = useCondo();

    const [page, setPage] = useState(1);
    const [refreshToken, setRefreshToken] = useState(0);
    const [list, setList] = useState<{ key: string; items: BackendAnnouncement[]; meta: AnnouncementListMeta } | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [formOpen, setFormOpen] = useState(false);
    // ?id=<uuid> (a notification of the bell, FRONT #58) opens that announcement's deliveries. Read
    // once and removed from the URL, as the inbox does with its links.
    const [searchParams, setSearchParams] = useSearchParams();
    const [detailId, setDetailId] = useState<string | null>(() => searchParams.get('id'));
    useEffect(() => {
        if (searchParams.has('id')) setSearchParams({}, { replace: true });
    }, [searchParams, setSearchParams]);
    const formPresence = useOverlayPresence(true, formOpen);
    const detailPresence = useOverlayPresence(detailId, detailId !== null);

    // Another condominium: nothing of the previous one stays on screen.
    const [listedCondoId, setListedCondoId] = useState(activeCondoId);
    if (activeCondoId !== listedCondoId) {
        setListedCondoId(activeCondoId);
        setList(null);
        setFormOpen(false);
        setDetailId(null);
        setPage(1);
    }

    const listKey = `${activeCondoId}|${refreshToken}|${page}`;

    useEffect(() => {
        if (!activeCondoId) return;
        let cancelled = false;
        const key = `${activeCondoId}|${refreshToken}|${page}`;
        announcementService
            .listAnnouncements(activeCondoId, { page, perPage: PER_PAGE })
            .then((result) => {
                if (cancelled) return;
                if (result.meta.current_page > result.meta.last_page && result.meta.last_page >= 1) {
                    setPage(result.meta.last_page);
                    return;
                }
                setList({ key, ...result });
                setLoadError(null);
            })
            .catch((err) => {
                if (!cancelled) setLoadError(describeApiError(err, 'Não foi possível carregar os comunicados.'));
            });
        return () => {
            cancelled = true;
        };
    }, [activeCondoId, page, refreshToken]);

    const isFetching = !!list && list.key !== listKey && !loadError;
    const items = list?.items ?? [];
    const meta = list?.meta;

    function refresh() {
        setRefreshToken((t) => t + 1);
    }

    const columns: DataListColumn<BackendAnnouncement>[] = [
        {
            id: 'title',
            header: 'Título',
            mobile: 'primary',
            className: 'max-w-xs',
            cell: (announcement) => (
                <>
                    <button
                        type="button"
                        onClick={() => setDetailId(announcement.id)}
                        className="block max-w-full truncate text-left font-medium text-foreground hover:underline cursor-pointer"
                    >
                        {announcement.title}
                    </button>
                    <p className="text-caption text-muted-foreground">
                        {plural(announcement.counts.total, 'destinatário', 'destinatários')}
                        {announcement.counts.opted_out > 0 &&
                            ` · ${plural(announcement.counts.opted_out, 'pediu', 'pediram')} para sair`}
                    </p>
                </>
            ),
        },
        {
            id: 'date',
            header: 'Data',
            className: 'whitespace-nowrap',
            cell: (announcement) => <span className="text-muted-foreground">{formatDateTime(announcement.created_at)}</span>,
        },
        { id: 'audience', header: 'Público', cell: (announcement) => audienceLabel(announcement) },
        countColumn('sent', 'Enviados', (a) => a.counts.sent, 'text-success-soft-foreground'),
        countColumn('failed', 'Falhas', (a) => a.counts.failed, 'text-destructive'),
        countColumn('confirmed', 'Confirmados', (a) => a.counts.confirmed, 'text-brand'),
        countColumn('pending', 'Pendentes', (a) => a.counts.pending, 'text-warning-soft-foreground'),
        {
            id: 'details',
            header: 'Detalhes',
            align: 'right',
            mobile: 'actions',
            cell: (announcement) => (
                <IconButton
                    onClick={() => setDetailId(announcement.id)}
                    title="Ver destinatários"
                    aria-label={`Ver destinatários de ${announcement.title}`}
                    icon={<ChevronRight />}
                />
            ),
        },
    ];

    return (
        <PageContainer>
            <PageHeader
                title="Comunicados"
                description="Avisos do síndico enviados pelo WhatsApp, aos poucos, para todos os moradores ou um bloco."
                actions={
                    <>
                        <Button variant="secondary" onClick={refresh} leftIcon={<RefreshCw aria-hidden="true" />}>
                            {/* No celular só o ícone, para a lista começar mais cedo (#43); o nome continua acessível. */}
                            <span className="sr-only md:not-sr-only">Atualizar</span>
                        </Button>
                        <Button onClick={() => setFormOpen(true)} leftIcon={<Plus aria-hidden="true" />}>
                            Novo comunicado
                        </Button>
                    </>
                }
            />

            {loadError && <ErrorState message={loadError} onRetry={refresh} />}

            {!(!list && loadError) && (
                <Card padding="none" className={`flex flex-col transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
                    <DataList
                        label="Comunicados"
                        items={list ? items : null}
                        columns={columns}
                        getKey={(announcement) => announcement.id}
                        breakpoint="lg"
                        empty={
                            <EmptyState
                                icon={Megaphone}
                                title="Nenhum comunicado enviado"
                                description="Avise todos os moradores, ou só os de um bloco, de uma vez pelo WhatsApp: obras, assembleias, falta de água."
                                action={
                                    <Button onClick={() => setFormOpen(true)} leftIcon={<Plus aria-hidden="true" />}>
                                        Escrever comunicado
                                    </Button>
                                }
                            />
                        }
                    />

                    {meta && <Pagination page={page} lastPage={meta.last_page} total={meta.total} onChange={setPage} />}
                </Card>
            )}

            <Suspense fallback={null}>
                {activeCondoId && formPresence.mounted && (
                    <AnnouncementFormDrawer
                        open={formPresence.open}
                        condominiumId={activeCondoId}
                        onClose={() => setFormOpen(false)}
                        onCreated={(created) => {
                            setFormOpen(false);
                            toast.success('Comunicado criado', { description: createdNotice(created), long: true });
                            setPage(1);
                            refresh();
                        }}
                        onUncertain={refresh}
                    />
                )}
            </Suspense>

            {activeCondoId && detailPresence.mounted && detailPresence.value && (
                <AnnouncementDetailDrawer
                    key={detailPresence.value}
                    open={detailPresence.open}
                    condominiumId={activeCondoId}
                    announcementId={detailPresence.value}
                    onClose={() => setDetailId(null)}
                />
            )}
        </PageContainer>
    );
}

interface AnnouncementDetailDrawerProps {
    /** Aberto; `false` durante a animação de saída (`useOverlayPresence`). Padrão: `true`. */
    open?: boolean;
    condominiumId: string;
    announcementId: string;
    onClose: () => void;
}

const recipientColumns: DataListColumn<AnnouncementRecipient>[] = [
    {
        id: 'name',
        header: 'Nome',
        mobile: 'primary',
        cell: (r) => <span className="font-medium text-foreground">{r.full_name ?? '—'}</span>,
    },
    {
        id: 'unit',
        header: 'Unidade',
        cell: (r) => (
            <span className="text-muted-foreground">
                {r.units.length > 0 ? r.units.map((u) => [u.block, u.number].filter(Boolean).join(' · ')).join(', ') : '—'}
            </span>
        ),
    },
    {
        id: 'phone',
        header: 'Telefone',
        className: 'whitespace-nowrap',
        cell: (r) => <span className="text-muted-foreground tabular-nums">{r.phone_masked ?? '—'}</span>,
    },
    {
        id: 'status',
        header: 'Status',
        cell: (r) => (
            <>
                <Badge tone={ANNOUNCEMENT_RECIPIENT_STATUS[r.status].tone} dot>
                    {ANNOUNCEMENT_RECIPIENT_STATUS[r.status].label}
                </Badge>
                {r.status === 'failed' && <p className="text-caption text-muted-foreground mt-1">{recipientErrorLabel(r.error)}</p>}
            </>
        ),
    },
    {
        id: 'confirmed',
        header: 'Confirmado em',
        className: 'whitespace-nowrap',
        cell: (r) => <span className="text-muted-foreground">{r.confirmed_at ? formatDateTime(r.confirmed_at) : '—'}</span>,
    },
];

/** The announcement and where it stands for each person (the phone always masked). */
function AnnouncementDetailDrawer({ open = true, condominiumId, announcementId, onClose }: AnnouncementDetailDrawerProps) {
    const [refreshToken, setRefreshToken] = useState(0);
    const [detail, setDetail] = useState<{ token: number; data: BackendAnnouncement } | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        announcementService
            .getAnnouncement(condominiumId, announcementId)
            .then((data) => {
                if (cancelled) return;
                setDetail({ token: refreshToken, data });
                setLoadError(null);
            })
            .catch((err) => {
                if (!cancelled) setLoadError(describeApiError(err, 'Não foi possível carregar o comunicado.'));
            });
        return () => {
            cancelled = true;
        };
    }, [condominiumId, announcementId, refreshToken]);

    const announcement = detail?.data;
    const isFetching = !!detail && detail.token !== refreshToken && !loadError;
    const recipients = announcement?.recipients ?? [];

    function refresh() {
        setRefreshToken((t) => t + 1);
    }

    return (
        <Sheet open={open} onOpenChange={(open) => !open && onClose()}>
            <SheetContent size="lg">
                <SheetHeader
                    title={announcement?.title ?? 'Comunicado'}
                    description={
                        announcement &&
                        `${formatDateTime(announcement.created_at)} · ${audienceLabel(announcement)}${
                            announcement.author ? ` · por ${announcement.author.full_name}` : ''
                        }`
                    }
                    actions={
                        <IconButton
                            onClick={refresh}
                            loading={isFetching}
                            title="Atualizar"
                            aria-label="Atualizar"
                            icon={<RefreshCw />}
                        />
                    }
                />

                <SheetBody className="flex flex-col gap-5">
                    {loadError && <ErrorState message={loadError} onRetry={refresh} />}

                    {!announcement ? (
                        !loadError && <SkeletonList rows={4} label="Carregando comunicado..." />
                    ) : (
                        <>
                            <dl
                                className={`grid grid-cols-2 gap-2 ${announcement.counts.opted_out > 0 ? 'sm:grid-cols-3' : 'sm:grid-cols-5'}`}
                            >
                                {[
                                    { label: 'Destinatários', value: announcement.counts.total },
                                    { label: 'Enviados', value: announcement.counts.sent },
                                    { label: 'Falhas', value: announcement.counts.failed },
                                    { label: 'Confirmados', value: announcement.counts.confirmed },
                                    { label: 'Pendentes', value: announcement.counts.pending },
                                    // Counted in the total but not sent: they sent PARAR (or SAIR) before.
                                    ...(announcement.counts.opted_out > 0
                                        ? [{ label: 'Pediram para sair', value: announcement.counts.opted_out }]
                                        : []),
                                ].map((item) => (
                                    <div key={item.label} className="rounded-lg border border-border px-3 py-2">
                                        <dt className="text-caption text-muted-foreground">{item.label}</dt>
                                        <dd className="text-h3 text-foreground tabular-nums">{item.value}</dd>
                                    </div>
                                ))}
                            </dl>

                            {announcement.counts.pending > 0 && (
                                <p className="text-caption text-muted-foreground">{GRADUAL_SENDING_NOTICE}</p>
                            )}

                            <details className="group">
                                <summary className="text-caption font-medium text-foreground cursor-pointer min-h-11 flex items-center">
                                    Mensagem enviada
                                </summary>
                                <WhatsAppPreview text={announcementMessage(announcement.title, announcement.body, false)} />
                            </details>

                            <div className="flex flex-col gap-2">
                                <h3 className="text-body-sm font-semibold text-foreground">Destinatários</h3>
                                {recipients.length === 0 ? (
                                    <EmptyState
                                        size="sm"
                                        icon={Users}
                                        title="Nenhum destinatário"
                                        description="Nenhum morador do público escolhido podia receber este comunicado pelo WhatsApp."
                                    />
                                ) : (
                                    <Card
                                        flat
                                        padding="none"
                                        className={`transition-opacity ${isFetching ? 'opacity-60' : ''}`}
                                    >
                                        <DataList
                                            label="Destinatários"
                                            items={recipients}
                                            columns={recipientColumns}
                                            getKey={(r) => r.id}
                                        />
                                    </Card>
                                )}
                            </div>
                        </>
                    )}
                </SheetBody>
            </SheetContent>
        </Sheet>
    );
}
