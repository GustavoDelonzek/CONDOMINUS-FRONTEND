import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
    AlertCircle,
    AlertTriangle,
    Bot,
    Calendar,
    ChevronRight,
    Clock,
    RefreshCw,
    Wrench,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useCondo } from '../contexts/CondoContext';
import { isWhatsAppDropped, useWhatsAppConnection } from '../contexts/WhatsAppConnectionContext';
import { useDashboardSummary } from '../contexts/DashboardSummaryContext';
import { UNANSWERED_INBOX_QUERY } from '../lib/inboxLinks';
import { formatAge, formatDateTime, formatDuration, toLocalDateString } from '../lib/format';
import { OCCURRENCE_PRIORITY } from '../lib/status';
import { kpiDelta } from '@/lib/kpiDelta';
import { useNow } from '../hooks/useDebouncedValue';
import type { DashboardSummary, DashboardWhatsApp, PendingOccurrence, PendingReservation } from '../services/dashboardService';
import { CATEGORY_LABELS } from '../services/occurrenceService';
import { ErrorState } from '../components/ui/ErrorState';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/PageHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatCard } from '@/components/ui/StatCard';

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
        <Card flat padding="none">
            <div className="flex items-center justify-between gap-3 px-4 py-3 bg-muted border-b border-border">
                <h3 className="flex items-center gap-2 text-body-sm font-semibold text-foreground">
                    {icon}
                    {title}
                    <Badge tone="brand">{total}</Badge>
                </h3>
                {total > shown && (
                    <Link to={allTo} className="text-caption font-medium text-brand hover:underline shrink-0">
                        Ver todas
                    </Link>
                )}
            </div>
            <ul className="divide-y divide-border">{children}</ul>
        </Card>
    );
}

function OccurrenceItem({ item, now }: { item: PendingOccurrence; now: number }) {
    return (
        <PendingRow to={`/syndic/tickets?busca=${encodeURIComponent(item.protocol)}&id=${encodeURIComponent(item.id)}`}>
            <div className="flex items-center gap-2 flex-wrap">
                <span className="text-caption font-semibold text-muted-foreground">{item.protocol}</span>
                <span className="text-body-sm font-medium text-foreground truncate">
                    {item.title ?? CATEGORY_LABELS[item.category] ?? item.category}
                </span>
                {item.priority === 'high' && (
                    <Badge tone={OCCURRENCE_PRIORITY.high.tone} variant="outline">
                        Prioridade alta
                    </Badge>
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
                <span className="text-caption font-semibold text-muted-foreground">{item.protocol}</span>
                <span className="text-body-sm font-medium text-foreground truncate">
                    {item.common_area?.name ?? item.title ?? 'Reserva'}
                </span>
                {isPast && (
                    <Badge tone="warning">Data já passou</Badge>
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
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 bg-destructive/10 border border-destructive/20 rounded-lg px-4 py-3">
            <AlertTriangle size={20} className="text-destructive shrink-0" />
            <div className="flex-1">
                <p className="text-sm font-semibold text-destructive">{alert.title}</p>
                {dropped && (
                    <p className="text-sm text-foreground">
                        Desde {formatDateTime(whatsapp.disconnected_since)} ({formatAge(whatsapp.disconnected_since, now)}).
                    </p>
                )}
                <p className="text-sm text-foreground">{alert.text}</p>
            </div>
            <Button asChild variant="danger" size="sm" className="self-start sm:self-auto">
                <Link to="/syndic/whatsapp">{dropped ? 'Reconectar' : 'Abrir WhatsApp'}</Link>
            </Button>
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
        <Card as="section" aria-labelledby="attention-title" className="flex flex-col gap-4">
            <h2 id="attention-title" className="text-h2 text-foreground">
                Precisa da sua atenção
            </h2>

            {nothingPending ? (
                <EmptyState
                    variant="all-clear"
                    className="py-8"
                    title="Tudo em dia"
                    description="Nenhuma ocorrência sem resposta e nenhuma reserva para decidir. O que precisar de você aparece aqui."
                />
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
                        // Alerta do WhatsApp sem nada pendente: o vazio também é um EmptyState (§9.10).
                        <EmptyState
                            size="sm"
                            variant="all-clear"
                            title="Nada para decidir agora"
                            description="Nenhuma ocorrência sem resposta e nenhuma reserva para decidir."
                        />
                    )}
                </>
            )}
        </Card>
    );
}

function Kpis({ summary }: { summary: DashboardSummary }) {
    const { occurrences, reservations, bot, previous, series } = summary.kpis;
    const days = summary.period.days;
    const median = occurrences.median_first_response_seconds;
    // Abertas e pendentes são o estado de agora: não têm período anterior para comparar.

    return (
        <section aria-label="Indicadores" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
                icon={<AlertCircle strokeWidth={1.75} />}
                label="Ocorrências abertas"
                value={String(occurrences.open)}
                detail={`${occurrences.in_progress} em andamento`}
                to="/syndic/tickets"
            />
            <StatCard
                icon={<Clock strokeWidth={1.75} />}
                label="Mediana até a 1ª resposta"
                value={median === null ? '—' : formatDuration(median)}
                delta={kpiDelta({
                    current: median,
                    previous: previous?.occurrences.median_first_response_seconds,
                    days,
                    better: 'down',
                    kind: 'duration',
                })}
                sparkline={series?.map((day) => day.median_first_response_seconds)}
                detail={
                    occurrences.responded_in_period > 0
                        ? `${plural(occurrences.responded_in_period, 'ocorrência respondida', 'ocorrências respondidas')} nos últimos ${days} dias`
                        : `nenhuma ocorrência respondida nos últimos ${days} dias`
                }
                to="/syndic/tickets"
            />
            <StatCard
                icon={<Calendar strokeWidth={1.75} />}
                label="Reservas pendentes"
                value={String(reservations.pending)}
                detail="aguardando sua decisão"
                to="/syndic/reservations"
            />
            <StatCard
                icon={<Bot strokeWidth={1.75} />}
                label="Conversas do bot"
                value={String(bot.conversations)}
                delta={kpiDelta({ current: bot.conversations, previous: previous?.bot.conversations, days, better: 'none' })}
                sparkline={series?.map((day) => day.bot_conversations)}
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
        <PageContainer>
            <PageHeader
                title={firstName ? `Olá, ${firstName}` : 'Olá'}
                description={activeMembership?.condominiumName}
                actions={
                    <>
                        {shown && (
                            <span className="text-caption text-muted-foreground">
                                Atualizado às {formatTime(shown.generated_at)}
                            </span>
                        )}
                        <Button
                            variant="secondary"
                            onClick={refresh}
                            loading={isFetching}
                            leftIcon={<RefreshCw aria-hidden="true" />}
                        >
                            Atualizar
                        </Button>
                    </>
                }
            />

            {error && <ErrorState message={error} onRetry={refresh} />}

            {!shown && !error && (
                <div role="status" className="flex flex-col gap-6">
                    <span className="sr-only">Carregando o resumo do condomínio...</span>
                    <Card className="flex flex-col gap-4">
                        <Skeleton className="h-7 w-56" />
                        <Skeleton className="h-16 w-full" />
                        <Skeleton className="h-16 w-full" />
                    </Card>
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                        {[0, 1, 2, 3].map((i) => (
                            <StatCard key={i} label={<Skeleton className="h-4 w-32" />} value={null} loading />
                        ))}
                    </div>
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
        </PageContainer>
    );
}
