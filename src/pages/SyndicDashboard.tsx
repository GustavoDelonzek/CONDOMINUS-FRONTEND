import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
    AlertCircle,
    AlertTriangle,
    Bot,
    Calendar,
    CalendarClock,
    Check,
    Clock,
    History,
    MessageSquare,
    RefreshCw,
    Wrench,
    X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useCondo } from '../contexts/CondoContext';
import { isWhatsAppDropped, useWhatsAppConnection } from '../contexts/WhatsAppConnectionContext';
import { useDashboardSummary } from '../contexts/DashboardSummaryContext';
import { UNANSWERED_INBOX_QUERY } from '../lib/inboxLinks';
import { describeApiError } from '../lib/apiErrors';
import { formatAge, formatDateTime, formatDuration } from '../lib/format';
import { occurrenceTitle } from '../lib/occurrenceTitle';
import { responseDeadline } from '../lib/responseDeadline';
import { formatReservationSlot } from '../lib/reservationPeriod';
import { OCCURRENCE_STATUS, statusLabel } from '../lib/status';
import { dateRangePresets, todayIso, type DateRange, type DateRangePresetId } from '@/lib/dateInput';
import { kpiDelta } from '@/lib/kpiDelta';
import { cn } from '@/lib/utils';
import { useNow } from '../hooks/useDebouncedValue';
import * as dashboardService from '../services/dashboardService';
import type {
    DashboardActivityItem,
    DashboardSummary,
    DashboardWhatsApp,
    PendingOccurrence,
    PendingReservation,
} from '../services/dashboardService';
import { CATEGORY_LABELS } from '../services/occurrenceService';
import { OccurrencePriorityBadge } from '../components/tickets/OccurrenceBadges';
import { ResponseDeadlineBadge } from '../components/tickets/ResponseDeadlineBadge';
import { useReservationActions, type ReservationActionTarget } from '../components/reservations/useReservationActions';
import { ErrorState } from '../components/ui/ErrorState';
import { accentToneClasses, softToneClasses, type Tone } from '@/components/ui/badgeVariants';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { DateRangePicker } from '@/components/ui/DateRangePicker';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/PageHeader';
import { Skeleton, SkeletonList } from '@/components/ui/Skeleton';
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

/** Período do resumo do painel (o padrão da API e do contador do menu). */
const DEFAULT_PRESET: DateRangePresetId = 'last30';
/** Linhas do feed "Atividade recente". */
const ACTIVITY_LIMIT = 8;
/** O período mais longo que a API aceita (um ano bissexto, como o Relatório). */
const MAX_PERIOD_DAYS = 366;

function plural(count: number, one: string, many: string) {
    return `${count} ${count === 1 ? one : many}`;
}

function formatTime(iso: string) {
    return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

/** "Bom dia" até 12 h, "Boa tarde" até 18 h, "Boa noite" depois (e de madrugada). */
function greeting(now: number) {
    const hour = new Date(now).getHours();
    if (hour >= 5 && hour < 12) return 'Bom dia';
    if (hour >= 12 && hour < 18) return 'Boa tarde';
    return 'Boa noite';
}

const occurrenceLink = (id: string, protocol: string) =>
    `/syndic/tickets?busca=${encodeURIComponent(protocol)}&id=${encodeURIComponent(id)}`;
const reservationLink = (id: string, protocol: string) =>
    `/syndic/reservations?busca=${encodeURIComponent(protocol)}&id=${encodeURIComponent(id)}`;

/** "João Teixeira · Bloco B - 402": quem pediu e onde, o que a API tiver. */
function whoAndWhere(item: PendingOccurrence | PendingReservation) {
    return [item.resident?.name, item.location].filter(Boolean).join(' · ');
}

// ---------------------------------------------------------------------------------------------
// KPIs

function Kpis({ summary, now }: { summary: DashboardSummary; now: number }) {
    const { occurrences, reservations, bot, previous, series } = summary.kpis;
    const days = summary.period.days;
    const median = occurrences.median_first_response_seconds;
    // Não resolvidas: status Aberta (com ou sem resposta) mais Em andamento. As partes da linha de
    // baixo somam o número do card; "sem resposta" é a fila "Precisa da sua atenção".
    const unanswered = summary.pending.occurrences.total;
    const answeredOpen = Math.max(occurrences.open - unanswered, 0);
    const notResolved = occurrences.open + occurrences.in_progress;
    const notResolvedParts = [
        unanswered > 0 && `${unanswered} sem resposta`,
        answeredOpen > 0 && plural(answeredOpen, 'respondida', 'respondidas'),
        occurrences.in_progress > 0 && `${occurrences.in_progress} em andamento`,
    ].filter(Boolean);
    const oldestPending = reservations.oldest_pending_at;
    // Não resolvidas e pendentes são o estado de agora: não têm período anterior para comparar (§8.4).

    return (
        <section aria-label="Indicadores" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
                icon={<AlertCircle strokeWidth={1.75} />}
                label="Ocorrências não resolvidas"
                value={String(notResolved)}
                detail={notResolvedParts.length > 0 ? notResolvedParts.join(' · ') : 'todas resolvidas'}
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
                        ? `${plural(occurrences.responded_in_period, 'ocorrência respondida', 'ocorrências respondidas')} no período`
                        : 'nenhuma ocorrência respondida no período'
                }
                to="/syndic/tickets"
            />
            <StatCard
                icon={<Calendar strokeWidth={1.75} />}
                label="Reservas pendentes"
                value={String(reservations.pending)}
                detail={
                    reservations.pending === 0
                        ? 'nenhuma aguardando sua decisão'
                        : oldestPending
                          ? `a mais antiga espera ${formatAge(oldestPending, now)}`
                          : 'aguardando sua decisão'
                }
                to="/syndic/reservations"
            />
            <StatCard
                icon={<Bot strokeWidth={1.75} />}
                label="Conversas do bot"
                value={String(bot.conversations)}
                delta={kpiDelta({ current: bot.conversations, previous: previous?.bot.conversations, days, better: 'none' })}
                sparkline={series?.map((day) => day.bot_conversations)}
                detail={`${plural(bot.completed, 'concluída', 'concluídas')} pelo bot no período`}
                to="/syndic/whatsapp"
            />
        </section>
    );
}

function KpisSkeleton() {
    return (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
                <StatCard key={i} label={<Skeleton className="h-4 w-32" />} value={null} loading />
            ))}
        </div>
    );
}

// ---------------------------------------------------------------------------------------------
// "Precisa da sua atenção"

function QueueRow({
    icon,
    tone,
    protocol,
    title,
    to,
    meta,
    tags,
    actions,
    detail,
}: {
    icon: ReactNode;
    tone: Tone;
    protocol: string;
    title: string;
    to: string;
    meta: string;
    tags: ReactNode;
    actions: ReactNode;
    /** A line of its own under the title, never cut (the date and time of a reservation). */
    detail?: string;
}) {
    return (
        <li className="flex flex-col gap-3 px-4 py-4 md:px-6 lg:flex-row lg:items-center lg:gap-4">
            <div className="flex min-w-0 flex-1 items-start gap-3">
                <span
                    aria-hidden="true"
                    className={cn('flex size-10 shrink-0 items-center justify-center rounded-md', softToneClasses[tone])}
                >
                    {icon}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <Link
                        to={to}
                        className="flex min-h-11 min-w-0 items-center text-body-sm font-medium text-foreground hover:underline lg:min-h-6"
                    >
                        <span className="min-w-0 truncate">
                            <span className="mr-2 font-semibold text-muted-foreground">{protocol}</span>
                            {title}
                        </span>
                    </Link>
                    {detail && <p className="text-body-sm text-foreground">{detail}</p>}
                    <p className="text-caption text-muted-foreground">{meta}</p>
                </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pl-12 lg:shrink-0 lg:flex-nowrap lg:pl-0">
                {tags}
                <div className="ml-auto flex items-center gap-2">{actions}</div>
            </div>
        </li>
    );
}

function OccurrenceRow({ item, now }: { item: PendingOccurrence; now: number }) {
    const deadline = responseDeadline({ created_at: item.created_at, first_response_at: null, status: 'open' }, now);
    const title = occurrenceTitle(item.title, CATEGORY_LABELS[item.category] ?? item.category);
    const meta = [whoAndWhere(item), `aberta ${formatAge(item.created_at, now)}`].filter(Boolean).join(' · ');
    const to = occurrenceLink(item.id, item.protocol);

    return (
        <QueueRow
            icon={<Wrench size={20} strokeWidth={1.75} />}
            tone="warning"
            protocol={item.protocol}
            title={title}
            to={to}
            meta={meta}
            tags={
                <>
                    {item.priority === 'high' && <OccurrencePriorityBadge priority="high" withLabel />}
                    {deadline && <ResponseDeadlineBadge deadline={deadline} />}
                </>
            }
            actions={
                <Button asChild variant="secondary" size="sm">
                    <Link to={to} aria-label={`Responder ${item.protocol}`}>
                        <MessageSquare aria-hidden="true" />
                        Responder
                    </Link>
                </Button>
            }
        />
    );
}

/** "Hoje", "Amanhã", "Em 5 dias" ou "Data já passou", com o tom da urgência. */
function eventWhen(start: string | null, now: number): { label: string; tone: Tone } | null {
    if (!start) return null;
    const startAt = new Date(start);
    if (startAt.getTime() < now) return { label: 'Data já passou', tone: 'warning' };
    const today = new Date(now);
    const dayDiff = Math.round(
        (new Date(startAt.getFullYear(), startAt.getMonth(), startAt.getDate()).getTime() -
            new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) /
            86_400_000,
    );
    if (dayDiff <= 0) return { label: 'Hoje', tone: 'warning' };
    if (dayDiff === 1) return { label: 'Amanhã', tone: 'warning' };
    return { label: `Em ${dayDiff} dias`, tone: 'neutral' };
}

function ReservationRow({
    item,
    now,
    busy,
    onApprove,
    onDeny,
}: {
    item: PendingReservation;
    now: number;
    busy: boolean;
    onApprove: () => void;
    onDeny: () => void;
}) {
    const area = item.common_area?.name ?? item.title ?? 'Reserva';
    const slot = item.start_time && item.end_time ? formatReservationSlot(item.start_time, item.end_time) : null;
    const when = eventWhen(item.start_time, now);
    const meta = [whoAndWhere(item), `pedida ${formatAge(item.created_at, now)}`].filter(Boolean).join(' · ');

    return (
        <QueueRow
            icon={<CalendarClock size={20} strokeWidth={1.75} />}
            tone="brand"
            protocol={item.protocol}
            title={area}
            detail={slot ?? undefined}
            to={reservationLink(item.id, item.protocol)}
            meta={meta}
            tags={
                when && (
                    <Badge tone={when.tone} title={item.start_time ? `Evento em ${formatDateTime(item.start_time)}` : undefined}>
                        <CalendarClock aria-hidden="true" />
                        {when.label}
                    </Badge>
                )
            }
            actions={
                <>
                    <Button
                        variant="secondary"
                        size="sm"
                        onClick={onDeny}
                        disabled={busy}
                        leftIcon={<X aria-hidden="true" />}
                        aria-label={`Recusar ${item.protocol}`}
                    >
                        Recusar
                    </Button>
                    <Button
                        variant="success"
                        size="sm"
                        onClick={onApprove}
                        disabled={busy}
                        leftIcon={<Check aria-hidden="true" />}
                        aria-label={`Aprovar ${item.protocol}`}
                    >
                        Aprovar
                    </Button>
                </>
            }
        />
    );
}

function WhatsAppAlert({ whatsapp, now }: { whatsapp: DashboardWhatsApp; now: number }) {
    // A connected number that went down (CONDOMINUS#47), whatever the
    // provider says now ("close", "connecting"...).
    const dropped = isWhatsAppDropped(whatsapp);
    const alert = dropped ? WHATSAPP_ALERTS.close : (WHATSAPP_ALERTS[whatsapp.status] ?? WHATSAPP_ALERT_FALLBACK);
    return (
        <Alert
            tone="danger"
            icon={AlertTriangle}
            live="none"
            title={alert.title}
            action={
                <Button asChild variant="danger" size="sm">
                    <Link to="/syndic/whatsapp">{dropped ? 'Reconectar' : 'Abrir WhatsApp'}</Link>
                </Button>
            }
        >
            {dropped && (
                <p>
                    Desde {formatDateTime(whatsapp.disconnected_since)} ({formatAge(whatsapp.disconnected_since, now)}).
                </p>
            )}
            <p>{alert.text}</p>
        </Alert>
    );
}

function AttentionQueue({
    summary,
    whatsapp,
    menuShowsWhatsApp,
    handled,
    now,
    actioningId,
    onApprove,
    onDeny,
}: {
    summary: DashboardSummary;
    whatsapp: DashboardWhatsApp;
    /** O rodapé do menu já diz que o WhatsApp caiu: não repetir no conteúdo (§9.6). */
    menuShowsWhatsApp: boolean;
    /** Reservas decididas aqui, fora da fila até o resumo novo chegar. */
    handled: ReadonlySet<string>;
    now: number;
    actioningId: string | null;
    onApprove: (item: PendingReservation) => void;
    onDeny: (item: PendingReservation) => void;
}) {
    const { occurrences, reservations } = summary.pending;
    const reservationItems = reservations.items.filter((item) => !handled.has(item.id));
    const reservationTotal = Math.max(0, reservations.total - (reservations.items.length - reservationItems.length));
    const total = occurrences.total + reservationTotal;
    const showWhatsApp = !whatsapp.connected && !menuShowsWhatsApp;

    return (
        <Card as="section" padding="none" aria-labelledby="attention-title" className="xl:col-span-2">
            <CardHeader
                title="Precisa da sua atenção"
                titleId="attention-title"
                className="items-center border-b border-border px-4 py-4 md:px-6"
                actions={
                    total > 0 && (
                        <Badge tone="brand">
                            {total}
                            <span className="sr-only"> {total === 1 ? 'item pendente' : 'itens pendentes'}</span>
                        </Badge>
                    )
                }
            />

            {showWhatsApp && (
                <div className="px-4 pt-4 md:px-6">
                    <WhatsAppAlert whatsapp={whatsapp} now={now} />
                </div>
            )}

            {total === 0 ? (
                <EmptyState
                    variant="all-clear"
                    className="py-8"
                    title="Tudo resolvido"
                    description="Nenhuma ocorrência sem resposta e nenhuma reserva para decidir. O que precisar de você aparece aqui."
                />
            ) : (
                <>
                    <ul className="divide-y divide-border" aria-label="Pendências">
                        {occurrences.items.map((item) => (
                            <OccurrenceRow key={item.id} item={item} now={now} />
                        ))}
                        {reservationItems.map((item) => (
                            <ReservationRow
                                key={item.id}
                                item={item}
                                now={now}
                                busy={actioningId === item.id}
                                onApprove={() => onApprove(item)}
                                onDeny={() => onDeny(item)}
                            />
                        ))}
                    </ul>
                    {(occurrences.total > occurrences.items.length || reservationTotal > reservationItems.length) && (
                        <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-border px-4 py-3 md:px-6">
                            {occurrences.total > occurrences.items.length && (
                                <Button asChild variant="ghost" size="sm">
                                    <Link to={`/syndic/tickets?${UNANSWERED_INBOX_QUERY}`}>
                                        Ver as {occurrences.total} ocorrências sem resposta
                                    </Link>
                                </Button>
                            )}
                            {reservationTotal > reservationItems.length && (
                                <Button asChild variant="ghost" size="sm">
                                    <Link to="/syndic/reservations">Ver as {reservationTotal} reservas pendentes</Link>
                                </Button>
                            )}
                        </div>
                    )}
                </>
            )}
        </Card>
    );
}

/** O item da fila no formato dos diálogos de decisão: toda reserva da fila está pendente. */
function asActionTarget(item: PendingReservation): ReservationActionTarget {
    return {
        id: item.id,
        protocol: item.protocol,
        status: 'pending',
        common_area: item.common_area ?? (item.title ? { name: item.title } : null),
        start_time: item.start_time ?? item.created_at,
        end_time: item.end_time ?? item.start_time ?? item.created_at,
    };
}

// ---------------------------------------------------------------------------------------------
// "Atividade recente"

function actorName(item: DashboardActivityItem, fallback: string) {
    if (!item.actor) return fallback;
    return item.actor.is_me ? 'Você' : (item.actor.name ?? fallback);
}

/** A frase de uma linha do feed, com o protocolo como link, e o tom do ponto. */
function describeActivity(item: DashboardActivityItem): { text: ReactNode; tone: Tone; extra?: string } {
    const { subject } = item;
    const protocol = subject.protocol ?? '';
    const link =
        subject.id && subject.protocol ? (
            <Link
                to={subject.kind === 'occurrence' ? occurrenceLink(subject.id, protocol) : reservationLink(subject.id, protocol)}
                className="font-medium text-primary hover:underline"
            >
                {protocol}
            </Link>
        ) : (
            protocol
        );
    const area = subject.title ?? 'área removida';

    switch (item.type) {
        case 'occurrence_created':
            return {
                text: (
                    <>
                        {actorName(item, 'Um morador')} abriu {link}
                        {subject.title
                            ? `: ${occurrenceTitle(subject.title, subject.category ? (CATEGORY_LABELS[subject.category] ?? subject.category) : '')}`
                            : ''}
                    </>
                ),
                tone: 'brand',
                extra: item.channel === 'whatsapp' ? 'pelo WhatsApp' : item.channel === 'panel' ? 'pelo painel' : undefined,
            };
        case 'occurrence_replied':
            return { text: <>{actorName(item, 'A administração')} respondeu {link}</>, tone: 'neutral' };
        case 'occurrence_status_changed': {
            const status = statusLabel(OCCURRENCE_STATUS, item.status).toLowerCase();
            const tone = item.status && item.status in OCCURRENCE_STATUS ? OCCURRENCE_STATUS[item.status as keyof typeof OCCURRENCE_STATUS].tone : 'neutral';
            return item.actor
                ? { text: <>{actorName(item, '')} marcou {link} como {status}</>, tone }
                : { text: <>{link} passou para {status}</>, tone };
        }
        case 'reservation_requested':
            return { text: <>{actorName(item, 'Um morador')} pediu {link} ({area})</>, tone: 'warning' };
        case 'reservation_confirmed':
            return { text: <>{actorName(item, 'A administração')} aprovou {link} ({area})</>, tone: 'success' };
        case 'reservation_denied':
            return { text: <>{actorName(item, 'A administração')} recusou {link} ({area})</>, tone: 'danger' };
        case 'reservation_canceled':
            return { text: <>Reserva {link} ({area}) cancelada</>, tone: 'neutral' };
        case 'reservation_completed':
            return { text: <>Reserva {link} ({area}) concluída</>, tone: 'success' };
        case 'announcement_sent': {
            const r = item.recipients;
            const delivery = r ? `entregue a ${r.sent} de ${plural(r.total, 'morador', 'moradores')}` : 'enviado';
            return {
                text: (
                    <>
                        Comunicado{' '}
                        <Link to="/syndic/announcements" className="font-medium text-primary hover:underline">
                            “{subject.title}”
                        </Link>{' '}
                        {delivery}
                    </>
                ),
                tone: 'brand',
                extra: r && r.pending > 0 ? `${r.pending} na fila` : undefined,
            };
        }
        default:
            return { text: protocol, tone: 'neutral' };
    }
}

function ActivityFeed({ condominiumId, reloadKey, now }: { condominiumId: string | null; reloadKey: string; now: number }) {
    const [result, setResult] = useState<{ key: string; items: DashboardActivityItem[] | null; error: string | null } | null>(
        null,
    );
    const [retry, setRetry] = useState(0);
    const requestKey = `${condominiumId}|${reloadKey}|${retry}`;

    useEffect(() => {
        if (!condominiumId) return;
        let cancelled = false;
        dashboardService.getDashboardActivity(condominiumId, ACTIVITY_LIMIT).then(
            (items) => {
                if (!cancelled) setResult({ key: condominiumId, items, error: null });
            },
            (err) => {
                if (!cancelled)
                    setResult((prev) => ({
                        key: condominiumId,
                        // The last feed stays next to the error.
                        items: prev?.key === condominiumId ? prev.items : null,
                        error: describeApiError(err, 'Não foi possível carregar a atividade recente.'),
                    }));
            },
        );
        return () => {
            cancelled = true;
        };
    }, [condominiumId, requestKey]);

    const current = result?.key === condominiumId ? result : null;
    const items = current?.items ?? null;

    return (
        <Card as="section" padding="none" aria-labelledby="activity-title">
            <CardHeader title="Atividade recente" titleId="activity-title" className="border-b border-border px-4 py-4 md:px-6" />
            <div className="px-4 py-4 md:px-6">
                {current?.error && !items ? (
                    <ErrorState message={current.error} onRetry={() => setRetry((r) => r + 1)} />
                ) : items === null ? (
                    <SkeletonList rows={4} label="Carregando a atividade recente..." />
                ) : items.length === 0 ? (
                    <EmptyState
                        size="sm"
                        icon={History}
                        title="Nada por aqui ainda"
                        description="Ocorrências, reservas e comunicados aparecem aqui conforme acontecem."
                    />
                ) : (
                    <ol className="flex flex-col gap-4" aria-label="Atividade recente">
                        {items.map((item) => {
                            const { text, tone, extra } = describeActivity(item);
                            return (
                                <li key={item.id} className="flex gap-3">
                                    <span
                                        aria-hidden="true"
                                        className={cn('mt-2 size-2 shrink-0 rounded-full', accentToneClasses[tone])}
                                    />
                                    <div className="min-w-0">
                                        <p className="text-body-sm text-foreground break-words">{text}</p>
                                        <p className="text-caption text-muted-foreground">
                                            <time dateTime={item.occurred_at} title={formatDateTime(item.occurred_at)}>
                                                {formatAge(item.occurred_at, now)}
                                            </time>
                                            {extra ? ` · ${extra}` : ''}
                                        </p>
                                    </div>
                                </li>
                            );
                        })}
                    </ol>
                )}
            </div>
        </Card>
    );
}

// ---------------------------------------------------------------------------------------------
// Período dos KPIs

interface CustomSummary {
    key: string;
    data: DashboardSummary | null;
    error: string | null;
}

/**
 * O resumo dos KPIs no período escolhido. Os últimos 30 dias são o resumo do painel (o mesmo
 * do contador do menu, sem pedir de novo); outro período pede o seu (`from`/`to`, FRONT #61).
 */
function usePeriodSummary(condominiumId: string | null, period: DateRange | null, panelSummary: DashboardSummary | null) {
    const [custom, setCustom] = useState<CustomSummary | null>(null);
    const [retry, setRetry] = useState(0);
    const key = period ? `${condominiumId}|${period.from}|${period.to}` : null;
    const panelGeneratedAt = panelSummary?.generated_at ?? null;

    useEffect(() => {
        if (!condominiumId || !period || !key) return;
        let cancelled = false;
        dashboardService.getDashboardSummary(condominiumId, period).then(
            (data) => {
                if (!cancelled) setCustom({ key, data, error: null });
            },
            (err) => {
                if (!cancelled)
                    setCustom({ key, data: null, error: describeApiError(err, 'Não foi possível carregar os indicadores do período.') });
            },
        );
        return () => {
            cancelled = true;
        };
        // `period` is in `key`. A new panel summary (polling, or a decision in the queue) asks
        // for the period again, so the cards follow the queue.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [condominiumId, key, retry, panelGeneratedAt]);

    if (!period) return { summary: panelSummary, error: null, retry: () => {} };
    const current = custom?.key === key ? custom : null;
    return { summary: current?.data ?? null, error: current?.error ?? null, retry: () => setRetry((r) => r + 1) };
}

// ---------------------------------------------------------------------------------------------

export function SyndicDashboard() {
    const { user } = useAuth();
    const { activeCondoId, activeMembership } = useCondo();
    const { whatsapp: liveWhatsApp } = useWhatsAppConnection();
    // The panel's single summary poller (FRONT #20): coming back to the home
    // shows the last summary at once instead of asking again.
    const { summary: shown, error, isRefreshing: isFetching, refresh } = useDashboardSummary();
    const now = useNow();

    // What the chip shows; `period` is what goes to the API (null: the panel's 30 days).
    const [range, setRange] = useState<DateRange>(() => dateRangePresets().find((p) => p.id === DEFAULT_PRESET)!.range!);
    const [period, setPeriod] = useState<DateRange | null>(null);
    const kpis = usePeriodSummary(activeCondoId, period, shown);

    // Decided here: out of the queue at once, until the new summary (asked by the hook) arrives.
    const [handled, setHandled] = useState<{ generatedAt: string | null; ids: Set<string> }>({ generatedAt: null, ids: new Set() });
    const handledIds = handled.generatedAt === (shown?.generated_at ?? null) ? handled.ids : new Set<string>();
    const reservationActions = useReservationActions({
        condominiumId: activeCondoId,
        onDone: (updated) =>
            setHandled((prev) => {
                const ids = new Set(prev.generatedAt === (shown?.generated_at ?? null) ? prev.ids : []);
                ids.add(updated.id);
                return { generatedAt: shown?.generated_at ?? null, ids };
            }),
    });

    function choosePeriod(next: DateRange | null, preset: DateRangePresetId | null) {
        if (!next) return;
        setRange(next);
        // The last 30 days are the panel's summary, counted in the condominium's time zone.
        setPeriod(preset === DEFAULT_PRESET ? null : next);
    }

    const firstName = user?.name?.split(' ')[0];
    const attentionCount = shown
        ? shown.pending.occurrences.total +
          Math.max(0, shown.pending.reservations.total - shown.pending.reservations.items.filter((i) => handledIds.has(i.id)).length)
        : null;
    const condoName = activeMembership?.condominiumName;
    const context =
        attentionCount === null
            ? condoName
            : [
                  condoName,
                  attentionCount === 0
                      ? 'nada precisa de você agora'
                      : `${plural(attentionCount, 'item precisa', 'itens precisam')} de você`,
              ]
                  .filter(Boolean)
                  .join(' · ');

    return (
        <PageContainer>
            <PageHeader
                title={`${greeting(now)}${firstName ? `, ${firstName}` : ''}`}
                description={context}
                actions={
                    <>
                        <DateRangePicker
                            value={range}
                            onChange={choosePeriod}
                            max={todayIso()}
                            maxDays={MAX_PERIOD_DAYS}
                        />
                        <Button
                            variant="secondary"
                            onClick={() => {
                                refresh();
                                kpis.retry();
                            }}
                            loading={isFetching}
                            leftIcon={<RefreshCw aria-hidden="true" />}
                            title={shown ? `Atualizado às ${formatTime(shown.generated_at)}` : undefined}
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
                    <KpisSkeleton />
                    <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
                        <Card className="flex flex-col gap-4 xl:col-span-2">
                            <Skeleton className="h-6 w-56" />
                            <Skeleton className="h-16 w-full" />
                            <Skeleton className="h-16 w-full" />
                        </Card>
                        <Card className="flex flex-col gap-4">
                            <Skeleton className="h-6 w-40" />
                            <Skeleton className="h-10 w-full" />
                            <Skeleton className="h-10 w-full" />
                        </Card>
                    </div>
                </div>
            )}

            {shown && (
                <div className={cn('flex flex-col gap-6 transition-opacity', isFetching && 'opacity-60')}>
                    {kpis.error ? (
                        <ErrorState message={kpis.error} onRetry={kpis.retry} />
                    ) : kpis.summary ? (
                        <Kpis summary={kpis.summary} now={now} />
                    ) : (
                        <div role="status">
                            <span className="sr-only">Carregando os indicadores do período...</span>
                            <KpisSkeleton />
                        </div>
                    )}

                    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
                        {/* The WhatsApp state follows the panel's polling: the alert
                            goes away by itself on reconnect (CONDOMINUS#47). */}
                        <AttentionQueue
                            summary={shown}
                            whatsapp={liveWhatsApp ?? shown.whatsapp}
                            menuShowsWhatsApp={isWhatsAppDropped(liveWhatsApp)}
                            handled={handledIds}
                            now={now}
                            actioningId={reservationActions.actioningId}
                            onApprove={(item) => reservationActions.approve(asActionTarget(item))}
                            onDeny={(item) => reservationActions.deny(asActionTarget(item))}
                        />
                        <ActivityFeed condominiumId={activeCondoId} reloadKey={shown.generated_at} now={now} />
                    </div>
                </div>
            )}

            {reservationActions.dialogs}
        </PageContainer>
    );
}
