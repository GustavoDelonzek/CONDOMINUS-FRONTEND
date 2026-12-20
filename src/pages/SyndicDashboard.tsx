import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
    AlertCircle,
    AlertTriangle,
    Bot,
    Calendar,
    CheckCircle2,
    ChevronRight,
    Clock,
    MessageCircle,
    RefreshCw,
    Wrench,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useCondo } from '../contexts/CondoContext';
import { isWhatsAppDropped, useWhatsAppConnection } from '../contexts/WhatsAppConnectionContext';
import { useDashboardSummary } from '../contexts/DashboardSummaryContext';
import { UNANSWERED_INBOX_QUERY } from '../lib/inboxLinks';
import { formatAge, formatDateTime, formatDuration, toLocalDateString } from '../lib/format';
import { useNow } from '../hooks/useDebouncedValue';
import type { DashboardSummary, DashboardWhatsApp, PendingOccurrence, PendingReservation } from '../services/dashboardService';
import { CATEGORY_LABELS } from '../services/occurrenceService';
import { ErrorState } from '../components/ui/ErrorState';

const WHATSAPP_ALERTS: Record<string, { title: string; text: string }> = {
    not_configured: {
        title: 'WhatsApp não conectado',
        text: 'Conecte um número para o bot atender os moradores.',
    },
    close: {
        title: 'WhatsApp desconectado',
        text: 'O bot não está respondendo os moradores. Conecte de novo.',
    },
};

const WHATSAPP_ALERT_FALLBACK = {
    title: 'Conexão do WhatsApp não concluída',
    text: 'Termine a conexão para o bot atender os moradores.',
};

function plural(count: number, one: string, many: string) {
    return `${count} ${count === 1 ? one : many}`;
}

function formatTime(iso: string) {
    return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function KpiCard({
    icon,
    label,
    value,
    detail,
    to,
}: {
    icon: ReactNode;
    label: string;
    value: string;
    detail: string;
    to: string;
}) {
    return (
        <Link
            to={to}
            className="bg-card border border-border rounded-xl p-5 flex flex-col gap-3 shadow-sm hover:border-brand/40 hover:bg-accent/40 transition-colors"
        >
            <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-brand/10 text-brand flex items-center justify-center shrink-0">{icon}</div>
                <span className="text-sm font-semibold text-muted-foreground">{label}</span>
            </div>
            <span className="text-3xl font-bold text-foreground leading-none tabular-nums">{value}</span>
            <span className="text-xs text-muted-foreground">{detail}</span>
        </Link>
    );
}

function PendingRow({ to, children }: { to: string; children: ReactNode }) {
    return (
        <li>
            <Link
                to={to}
                className="flex items-center gap-3 px-4 py-3 hover:bg-accent/60 transition-colors"
            >
                <div className="flex-1 min-w-0">{children}</div>
                <ChevronRight size={16} className="text-muted-foreground shrink-0" />
            </Link>
        </li>
    );
}

function PendingGroup({
    icon,
    title,
    total,
    shown,
    allTo,
    children,
}: {
    icon: ReactNode;
    title: string;
    total: number;
    shown: number;
    allTo: string;
    children: ReactNode;
}) {
    return (
        <div className="border border-border rounded-xl overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3 bg-accent/40 border-b border-border">
                <h4 className="flex items-center gap-2 text-sm font-bold text-foreground">
                    {icon}
                    {title}
                    <span className="text-xs font-bold text-brand bg-brand/10 px-2 py-0.5 rounded-full">{total}</span>
                </h4>
                {total > shown && (
                    <Link to={allTo} className="text-xs font-semibold text-brand hover:underline shrink-0">
                        Ver todas
                    </Link>
                )}
            </div>
            <ul className="divide-y divide-border">{children}</ul>
        </div>
    );
}

function OccurrenceItem({ item, now }: { item: PendingOccurrence; now: number }) {
    return (
        <PendingRow to={`/syndic/tickets?busca=${encodeURIComponent(item.protocol)}&id=${encodeURIComponent(item.id)}`}>
            <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-muted-foreground">{item.protocol}</span>
                <span className="text-sm font-semibold text-foreground truncate">
                    {item.title ?? CATEGORY_LABELS[item.category] ?? item.category}
                </span>
                {item.priority === 'high' && (
                    <span className="text-xs font-bold text-red-600 bg-red-50 border border-red-500/20 px-2 py-0.5 rounded">
                        Prioridade alta
                    </span>
                )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Aberta {formatAge(item.created_at, now)}</p>
        </PendingRow>
    );
}

function ReservationItem({ item, now }: { item: PendingReservation; now: number }) {
    const isPast = item.start_time !== null && new Date(item.start_time).getTime() < now;
    // A booking that ends on another day (e.g. a multi-day block) shows the
    // full end date, as the Reservations screen does.
    const end = item.start_time && item.end_time
        ? toLocalDateString(item.start_time) === toLocalDateString(item.end_time)
            ? ` às ${formatTime(item.end_time)}`
            : ` até ${formatDateTime(item.end_time)}`
        : '';
    const event = item.start_time ? `${formatDateTime(item.start_time)}${end}` : null;

    return (
        <PendingRow to={`/syndic/reservations?busca=${encodeURIComponent(item.protocol)}&id=${encodeURIComponent(item.id)}`}>
            <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-muted-foreground">{item.protocol}</span>
                <span className="text-sm font-semibold text-foreground truncate">
                    {item.common_area?.name ?? item.title ?? 'Reserva'}
                </span>
                {isPast && (
                    <span className="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-500/20 px-2 py-0.5 rounded">
                        Data já passou
                    </span>
                )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
                {event ? `${event} · ` : ''}pedida {formatAge(item.created_at, now)}
            </p>
        </PendingRow>
    );
}

function WhatsAppAlert({ whatsapp, now }: { whatsapp: DashboardWhatsApp; now: number }) {
    // A connected number that went down (CONDOMINUS#47), whatever the
    // provider says now ("close", "connecting"...).
    const dropped = isWhatsAppDropped(whatsapp);
    const alert = dropped ? WHATSAPP_ALERTS.close : (WHATSAPP_ALERTS[whatsapp.status] ?? WHATSAPP_ALERT_FALLBACK);
    return (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 bg-destructive/10 border border-destructive/20 rounded-xl px-4 py-3">
            <AlertTriangle size={20} className="text-destructive shrink-0" />
            <div className="flex-1">
                <p className="text-sm font-bold text-destructive">{alert.title}</p>
                {dropped && (
                    <p className="text-sm text-foreground">
                        Desde {formatDateTime(whatsapp.disconnected_since)} ({formatAge(whatsapp.disconnected_since, now)}).
                    </p>
                )}
                <p className="text-sm text-foreground">{alert.text}</p>
            </div>
            <Link
                to="/syndic/whatsapp"
                className="text-sm font-semibold text-white bg-destructive hover:bg-destructive/90 px-3 py-1.5 rounded-lg self-start sm:self-auto shrink-0"
            >
                {dropped ? 'Reconectar' : 'Abrir WhatsApp'}
            </Link>
        </div>
    );
}

function Attention({
    summary,
    whatsapp,
    bannerShown,
    now,
}: {
    summary: DashboardSummary;
    whatsapp: DashboardWhatsApp;
    /** The panel's banner already says the WhatsApp went down: not twice on the home (FRONT #43). */
    bannerShown: boolean;
    now: number;
}) {
    const { occurrences, reservations } = summary.pending;
    const whatsappDown = !whatsapp.connected;
    const nothingPending = occurrences.total === 0 && reservations.total === 0 && !whatsappDown;

    return (
        <section className="bg-card border border-border rounded-2xl p-4 md:p-6 shadow-sm flex flex-col gap-4">
            <h3 className="text-lg font-bold text-foreground">Precisa da sua atenção</h3>

            {nothingPending ? (
                <div className="flex flex-col items-center text-center gap-2 py-8">
                    <CheckCircle2 size={40} className="text-success" />
                    <p className="text-lg font-bold text-foreground">Tudo em dia ✓</p>
                    <p className="text-sm text-muted-foreground">Nenhuma ocorrência sem resposta e nenhuma reserva para decidir.</p>
                </div>
            ) : (
                <>
                    {whatsappDown && !bannerShown && <WhatsAppAlert whatsapp={whatsapp} now={now} />}

                    {occurrences.total > 0 && (
                        <PendingGroup
                            icon={<Wrench size={16} className="text-brand" />}
                            title="Ocorrências abertas sem resposta"
                            total={occurrences.total}
                            shown={occurrences.items.length}
                            allTo={`/syndic/tickets?${UNANSWERED_INBOX_QUERY}`}
                        >
                            {occurrences.items.map((item) => (
                                <OccurrenceItem key={item.id} item={item} now={now} />
                            ))}
                        </PendingGroup>
                    )}

                    {reservations.total > 0 && (
                        <PendingGroup
                            icon={<Calendar size={16} className="text-brand" />}
                            title="Reservas para decidir"
                            total={reservations.total}
                            shown={reservations.items.length}
                            allTo="/syndic/reservations"
                        >
                            {reservations.items.map((item) => (
                                <ReservationItem key={item.id} item={item} now={now} />
                            ))}
                        </PendingGroup>
                    )}

                    {occurrences.total === 0 && reservations.total === 0 && (
                        <p className="text-sm text-muted-foreground">Nenhuma ocorrência sem resposta e nenhuma reserva para decidir.</p>
                    )}
                </>
            )}
        </section>
    );
}

function Kpis({ summary }: { summary: DashboardSummary }) {
    const { occurrences, reservations, bot } = summary.kpis;
    const days = summary.period.days;
    const median = occurrences.median_first_response_seconds;

    return (
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard
                icon={<AlertCircle size={18} />}
                label="Ocorrências abertas"
                value={String(occurrences.open)}
                detail={`${occurrences.in_progress} em andamento`}
                to="/syndic/tickets"
            />
            <KpiCard
                icon={<Clock size={18} />}
                label="Mediana até a 1ª resposta"
                value={median === null ? '—' : formatDuration(median)}
                detail={
                    occurrences.responded_in_period > 0
                        ? `${plural(occurrences.responded_in_period, 'ocorrência respondida', 'ocorrências respondidas')} nos últimos ${days} dias`
                        : `nenhuma ocorrência respondida nos últimos ${days} dias`
                }
                to="/syndic/tickets"
            />
            <KpiCard
                icon={<Calendar size={18} />}
                label="Reservas pendentes"
                value={String(reservations.pending)}
                detail="aguardando sua decisão"
                to="/syndic/reservations"
            />
            <KpiCard
                icon={<Bot size={18} />}
                label="Conversas do bot"
                value={String(bot.conversations)}
                detail={`${plural(bot.completed, 'concluída', 'concluídas')} · últimos ${days} dias`}
                to="/syndic/whatsapp"
            />
        </section>
    );
}

export function SyndicDashboard() {
    const { user } = useAuth();
    const { activeMembership } = useCondo();
    const { whatsapp: liveWhatsApp } = useWhatsAppConnection();
    // The panel's single summary poller (FRONT #20): coming back to the home
    // shows the last summary at once instead of asking again.
    const { summary: shown, error, isRefreshing: isFetching, refresh } = useDashboardSummary();
    const now = useNow();

    const firstName = user?.name?.split(' ')[0];

    return (
        <div className="flex flex-col gap-6 p-4 md:p-6 w-full">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                    <h2 className="text-2xl font-bold text-foreground">{firstName ? `Olá, ${firstName}` : 'Olá'}</h2>
                    {activeMembership && <p className="text-muted-foreground mt-1">{activeMembership.condominiumName}</p>}
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    {shown && <span>Atualizado às {formatTime(shown.generated_at)}</span>}
                    <button
                        onClick={refresh}
                        disabled={isFetching}
                        className="flex items-center gap-1.5 min-h-11 font-semibold text-brand bg-brand/10 hover:bg-brand/20 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
                    >
                        <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
                        Atualizar
                    </button>
                </div>
            </div>

            {error && <ErrorState message={error} onRetry={refresh} />}

            {!shown && !error && (
                <div className="bg-card border border-border rounded-2xl p-6 shadow-sm flex items-center gap-3 text-sm text-muted-foreground">
                    <MessageCircle size={18} className="animate-pulse" />
                    Carregando o resumo do condomínio...
                </div>
            )}

            {shown && (
                <div className={`flex flex-col gap-6 transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
                    {/* The WhatsApp state follows the panel's polling: the alert
                        goes away by itself on reconnect (CONDOMINUS#47). */}
                    <Attention
                        summary={shown}
                        whatsapp={liveWhatsApp ?? shown.whatsapp}
                        bannerShown={isWhatsAppDropped(liveWhatsApp)}
                        now={now}
                    />
                    <Kpis summary={shown} />
                </div>
            )}
        </div>
    );
}
