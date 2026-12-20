import { Suspense, useEffect, useState } from 'react';
import { ChevronRight, Megaphone, Plus, RefreshCw, X } from 'lucide-react';
import { useCondo } from '../../contexts/CondoContext';
import * as announcementService from '../../services/announcementService';
import type { AnnouncementListMeta, BackendAnnouncement } from '../../services/announcementService';
import { describeApiError } from '../../lib/apiErrors';
import { formatDateTime } from '../../lib/format';
import { lazyModal } from '../../lib/lazyModal';
import {
    GRADUAL_SENDING_NOTICE,
    RECIPIENT_STATUS_LABELS,
    RECIPIENT_STATUS_STYLES,
    announcementMessage,
    audienceLabel,
    recipientErrorLabel,
} from '../../lib/announcements';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { WhatsAppPreview } from '../../components/ui/WhatsAppPreview';

// Loaded on open: it brings react-hook-form and zod, kept out of the main bundle.
const AnnouncementFormDrawer = lazyModal(() =>
    import('../../components/ui/AnnouncementFormDrawer').then((m) => m.AnnouncementFormDrawer),
);

const PER_PAGE = 15;

function plural(count: number, one: string, many: string) {
    return `${count} ${count === 1 ? one : many}`;
}

/** Notice after a creation: how many will receive it (the API tells only then). */
function createdNotice(announcement: BackendAnnouncement) {
    const { total, opted_out: optedOut } = announcement.counts;
    const receiving = total - optedOut;
    const parts = [`Comunicado criado: ${plural(receiving, 'pessoa vai receber', 'pessoas vão receber')}.`];
    if (optedOut > 0) {
        parts.push(`${plural(optedOut, 'pessoa pediu', 'pessoas pediram')} para não receber comunicados.`);
    }
    parts.push('O envio é gradual e acontece entre 8h e 20h; acompanhe aqui o andamento.');
    return parts.join(' ');
}

function CountCell({ value, tone = 'text-foreground' }: { value: number; tone?: string }) {
    return <td className={`px-4 py-4 text-right tabular-nums font-semibold ${value > 0 ? tone : 'text-muted-foreground'}`}>{value}</td>;
}

export function Announcements() {
    const { activeCondoId } = useCondo();

    const [page, setPage] = useState(1);
    const [refreshToken, setRefreshToken] = useState(0);
    const [list, setList] = useState<{ key: string; items: BackendAnnouncement[]; meta: AnnouncementListMeta } | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [formOpen, setFormOpen] = useState(false);
    const [detailId, setDetailId] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    // Another condominium: nothing of the previous one stays on screen.
    const [listedCondoId, setListedCondoId] = useState(activeCondoId);
    if (activeCondoId !== listedCondoId) {
        setListedCondoId(activeCondoId);
        setList(null);
        setFormOpen(false);
        setDetailId(null);
        setNotice(null);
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

    const headerButton =
        'flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium border border-border rounded-lg bg-card hover:bg-accent transition-colors text-foreground shadow-sm cursor-pointer';

    return (
        <div className="flex flex-col gap-4 md:gap-6 h-full p-4 md:p-6 bg-background overflow-y-auto custom-scrollbar">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-foreground">Comunicados</h1>
                    <p className="text-muted-foreground mt-0.5 text-xs md:text-sm">
                        Avisos do síndico enviados pelo WhatsApp, aos poucos, para todos os moradores ou um bloco.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button onClick={refresh} className={headerButton}>
                        <RefreshCw size={16} /> Atualizar
                    </button>
                    <button
                        onClick={() => setFormOpen(true)}
                        className="bg-brand text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-brand/90 transition-colors shadow-sm cursor-pointer"
                    >
                        <Plus size={18} /> Novo comunicado
                    </button>
                </div>
            </div>

            {notice && (
                <div role="status" className="flex items-start gap-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded-lg px-4 py-3">
                    <p className="flex-1">{notice}</p>
                    <button onClick={() => setNotice(null)} title="Fechar aviso" aria-label="Fechar aviso" className="inline-flex items-center justify-center min-w-11 min-h-11 shrink-0 cursor-pointer">
                        <X size={16} />
                    </button>
                </div>
            )}

            {loadError && <ErrorState message={loadError} onRetry={refresh} />}

            <div
                className={`bg-card border border-border rounded-2xl shadow-sm overflow-hidden flex flex-col transition-opacity ${isFetching ? 'opacity-60' : ''} ${!list && loadError ? 'hidden' : ''}`}
            >
                {!list ? (
                    !loadError && <p className="px-6 py-16 text-center text-sm text-muted-foreground">Carregando...</p>
                ) : items.length === 0 ? (
                    <EmptyState
                        icon={<Megaphone size={24} />}
                        message="Nenhum comunicado enviado ainda. Use “Novo comunicado” para avisar os moradores pelo WhatsApp."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm whitespace-nowrap">
                            <thead className="bg-accent/50 text-xs text-muted-foreground uppercase tracking-wider font-semibold border-b border-border">
                                <tr>
                                    <th className="px-6 py-4">Título</th>
                                    <th className="px-4 py-4">Data</th>
                                    <th className="px-4 py-4">Público</th>
                                    <th className="px-4 py-4 text-right">Enviados</th>
                                    <th className="px-4 py-4 text-right">Falhas</th>
                                    <th className="px-4 py-4 text-right">Confirmados</th>
                                    <th className="px-4 py-4 text-right">Pendentes</th>
                                    <th className="px-4 py-4">
                                        <span className="sr-only">Detalhes</span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {items.map((announcement) => (
                                    <tr
                                        key={announcement.id}
                                        onClick={() => setDetailId(announcement.id)}
                                        className="hover:bg-accent/30 transition-colors cursor-pointer"
                                    >
                                        <td className="px-6 py-4 max-w-xs">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setDetailId(announcement.id);
                                                }}
                                                className="block max-w-full font-semibold text-foreground text-left truncate cursor-pointer"
                                            >
                                                {announcement.title}
                                            </button>
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                {plural(announcement.counts.total, 'destinatário', 'destinatários')}
                                                {announcement.counts.opted_out > 0 &&
                                                    ` · ${plural(announcement.counts.opted_out, 'pediu', 'pediram')} para sair`}
                                            </p>
                                        </td>
                                        <td className="px-4 py-4 text-muted-foreground">{formatDateTime(announcement.created_at)}</td>
                                        <td className="px-4 py-4 text-foreground">{audienceLabel(announcement)}</td>
                                        <CountCell value={announcement.counts.sent} tone="text-emerald-700" />
                                        <CountCell value={announcement.counts.failed} tone="text-destructive" />
                                        <CountCell value={announcement.counts.confirmed} tone="text-brand" />
                                        <CountCell value={announcement.counts.pending} tone="text-amber-700" />
                                        <td className="px-4 py-4 text-right">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setDetailId(announcement.id);
                                                }}
                                                tabIndex={-1}
                                                aria-hidden="true"
                                                title="Ver destinatários"
                                                className="inline-flex items-center justify-center min-w-11 min-h-11 p-2 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-colors cursor-pointer"
                                            >
                                                <ChevronRight size={16} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {meta && <Pagination page={page} lastPage={meta.last_page} total={meta.total} onChange={setPage} />}
            </div>

            <Suspense fallback={null}>
                {activeCondoId && formOpen && (
                    <AnnouncementFormDrawer
                        condominiumId={activeCondoId}
                        onClose={() => setFormOpen(false)}
                        onCreated={(created) => {
                            setFormOpen(false);
                            setNotice(createdNotice(created));
                            setPage(1);
                            refresh();
                        }}
                        onUncertain={refresh}
                    />
                )}
            </Suspense>

            {activeCondoId && detailId && (
                <AnnouncementDetailDrawer
                    key={detailId}
                    condominiumId={activeCondoId}
                    announcementId={detailId}
                    onClose={() => setDetailId(null)}
                />
            )}
        </div>
    );
}

interface AnnouncementDetailDrawerProps {
    condominiumId: string;
    announcementId: string;
    onClose: () => void;
}

/** The announcement and where it stands for each person (the phone always masked). */
function AnnouncementDetailDrawer({ condominiumId, announcementId, onClose }: AnnouncementDetailDrawerProps) {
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
        <>
            <div className="fixed inset-0 bg-black/30 z-40" onClick={onClose} />

            <aside
                role="dialog"
                aria-modal="true"
                aria-labelledby="announcement-detail-title"
                onKeyDown={(e) => {
                    if (e.key === 'Escape') onClose();
                }}
                className="fixed top-0 right-0 h-full w-full sm:w-[640px] bg-card border-l border-border z-50 flex flex-col shadow-2xl"
            >
                <div className="flex items-start justify-between gap-3 px-6 pt-6 pb-5 border-b border-border">
                    <div className="min-w-0">
                        <h2 id="announcement-detail-title" className="text-base font-semibold text-foreground break-words">
                            {announcement?.title ?? 'Comunicado'}
                        </h2>
                        {announcement && (
                            <p className="text-xs text-muted-foreground mt-0.5">
                                {formatDateTime(announcement.created_at)} · {audienceLabel(announcement)}
                                {announcement.author ? ` · por ${announcement.author.full_name}` : ''}
                            </p>
                        )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                        <button
                            type="button"
                            onClick={refresh}
                            title="Atualizar"
                            aria-label="Atualizar"
                            className="inline-flex items-center justify-center min-w-11 min-h-11 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        >
                            <RefreshCw size={16} className={isFetching ? 'animate-spin' : ''} />
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            autoFocus
                            title="Fechar"
                            aria-label="Fechar"
                            className="inline-flex items-center justify-center min-w-11 min-h-11 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-5">
                    {loadError && <ErrorState message={loadError} onRetry={refresh} />}

                    {!announcement ? (
                        !loadError && <p className="py-16 text-center text-sm text-muted-foreground">Carregando...</p>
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
                                        <dt className="text-[11px] text-muted-foreground">{item.label}</dt>
                                        <dd className="text-lg font-bold text-foreground tabular-nums">{item.value}</dd>
                                    </div>
                                ))}
                            </dl>

                            {announcement.counts.pending > 0 && (
                                <p className="text-xs text-muted-foreground">{GRADUAL_SENDING_NOTICE}</p>
                            )}

                            <details className="group">
                                <summary className="text-xs font-medium text-foreground cursor-pointer min-h-11 flex items-center">
                                    Mensagem enviada
                                </summary>
                                <WhatsAppPreview text={announcementMessage(announcement.title, announcement.body, false)} />
                            </details>

                            <div className="flex flex-col gap-2">
                                <h3 className="text-sm font-semibold text-foreground">Destinatários</h3>
                                {recipients.length === 0 ? (
                                    <EmptyState className="py-8" message="Nenhum destinatário." />
                                ) : (
                                    <div className={`overflow-x-auto border border-border rounded-xl transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
                                        <table className="w-full text-left text-sm">
                                            <thead className="bg-accent/50 text-xs text-muted-foreground uppercase tracking-wider font-semibold border-b border-border">
                                                <tr>
                                                    <th className="px-4 py-3">Nome</th>
                                                    <th className="px-4 py-3">Unidade</th>
                                                    <th className="px-4 py-3 whitespace-nowrap">Telefone</th>
                                                    <th className="px-4 py-3">Status</th>
                                                    <th className="px-4 py-3 whitespace-nowrap">Confirmado em</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-border">
                                                {recipients.map((r) => (
                                                    <tr key={r.id}>
                                                        <td className="px-4 py-3 font-medium text-foreground">{r.full_name ?? '—'}</td>
                                                        <td className="px-4 py-3 text-muted-foreground">
                                                            {r.units.length > 0
                                                                ? r.units
                                                                      .map((u) => [u.block, u.number].filter(Boolean).join(' · '))
                                                                      .join(', ')
                                                                : '—'}
                                                        </td>
                                                        <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{r.phone_masked ?? '—'}</td>
                                                        <td className="px-4 py-3">
                                                            <span
                                                                title={r.status === 'failed' ? recipientErrorLabel(r.error) : undefined}
                                                                className={`px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${RECIPIENT_STATUS_STYLES[r.status]}`}
                                                            >
                                                                {RECIPIENT_STATUS_LABELS[r.status]}
                                                            </span>
                                                            {r.status === 'failed' && (
                                                                <p className="text-[11px] text-muted-foreground mt-1">{recipientErrorLabel(r.error)}</p>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                                                            {r.confirmed_at ? formatDateTime(r.confirmed_at) : '—'}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </div>
            </aside>
        </>
    );
}
