import type { ReactNode } from 'react';
import { AlertTriangle, CheckCheck, CircleDot, Lock, Paperclip } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDateTime } from '../../lib/format';
import { OCCURRENCE_EVENT_TONE, OCCURRENCE_STATUS, statusLabel } from '../../lib/status';
import type { BackendOccurrence, CloseReasonOption, OccurrenceEvent } from '../../services/occurrenceService';
import { WhatsAppText } from '../whatsapp/WhatsAppPreview';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';

/*
 * Histórico da ocorrência como conversa (docs/design-system.md §9.8, FRONT #52): o morador à
 * esquerda, o síndico à direita, notas internas com fundo `warning-soft` e o rótulo "Nota interna",
 * e as mudanças de status como divisórias discretas no meio. O aviso pelo WhatsApp (enviado ou
 * que falhou) aparece embaixo da mensagem ou da mudança que ele levou ao morador.
 *
 * O lado não é o único sinal: cada balão tem o nome de quem escreveu e, para o leitor de tela,
 * o papel ("Morador", "Resposta ao morador", "Nota interna").
 */

const CHANNEL_LABELS: Record<string, string> = {
    whatsapp: 'WhatsApp',
    panel: 'painel',
};

const NOTIFICATION_FAILURE_REASONS: Record<string, string> = {
    no_recipient: 'morador sem telefone cadastrado',
    no_instance: 'condomínio sem WhatsApp conectado',
    send_failed: 'o WhatsApp não aceitou a mensagem',
};

const MEDIA_LABELS: Record<string, string> = {
    image: 'Enviou uma imagem',
    video: 'Enviou um vídeo',
    audio: 'Enviou um áudio',
    document: 'Enviou um documento',
};

/** "Motivo: Duplicada — Duplicada da OC-12", from a direct close's payload (CONDOMINUS#74). */
function closeReasonText(payload: OccurrenceEvent['payload'], reasons: CloseReasonOption[]) {
    if (typeof payload.reason !== 'string') return null;
    const label = reasons.find((r) => r.value === payload.reason)?.label ?? payload.reason;
    const note = typeof payload.reason_note === 'string' && payload.reason_note.trim() ? payload.reason_note.trim() : null;
    return `Motivo: ${label}${note ? ` — ${note}` : ''}`;
}

/** The ids a notification event delivered (payload.events), to show it under them. */
function notifiedIds(event: OccurrenceEvent): string[] {
    const ids = event.payload.events;
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
}

function isNotification(event: OccurrenceEvent) {
    return event.type === 'notification_sent' || event.type === 'notification_failed';
}

/** "Morador avisado pelo WhatsApp" or "Não foi enviado pelo WhatsApp: motivo", in the event's tone, with icon. */
function Delivery({ event, align }: { event: OccurrenceEvent; align: 'start' | 'end' | 'center' }) {
    const failed = event.type === 'notification_failed';
    const reason = typeof event.payload.reason === 'string' ? NOTIFICATION_FAILURE_REASONS[event.payload.reason] : undefined;
    const tone = OCCURRENCE_EVENT_TONE[event.type] ?? 'neutral';
    return (
        <p
            className={cn(
                'flex items-start gap-1 text-caption',
                tone === 'danger' ? 'text-danger-soft-foreground' : 'text-success-soft-foreground',
                align === 'end' && 'justify-end text-right',
                align === 'center' && 'justify-center text-center',
            )}
        >
            {failed ? (
                <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
            ) : (
                <CheckCheck className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
            )}
            <span>
                {failed
                    ? `Não foi enviado pelo WhatsApp${reason ? `: ${reason}` : ''}`
                    : 'Morador avisado pelo WhatsApp'}
                <span className="text-muted-foreground"> · {formatDateTime(event.created_at)}</span>
            </span>
        </p>
    );
}

type BubbleKind = 'resident' | 'reply' | 'note';

function Bubble({
    kind,
    author,
    role,
    createdAt,
    children,
    deliveries = [],
}: {
    kind: BubbleKind;
    author: string;
    /** Para o leitor de tela; a nota interna também o mostra na tela. */
    role: string;
    createdAt: string;
    children: ReactNode;
    deliveries?: OccurrenceEvent[];
}) {
    const fromResident = kind === 'resident';
    return (
        <li className={cn('flex flex-col gap-1', fromResident ? 'items-start pr-8 sm:pr-16' : 'items-end pl-8 sm:pl-16')}>
            <p className={cn('flex flex-wrap items-center gap-x-1 text-caption text-muted-foreground', !fromResident && 'justify-end text-right')}>
                {kind === 'note' ? (
                    <span className="inline-flex items-center gap-1 font-medium text-warning-soft-foreground">
                        <Lock className="size-3" aria-hidden="true" />
                        {role}
                        <span aria-hidden="true"> ·</span>
                    </span>
                ) : (
                    <span className="sr-only">{role}: </span>
                )}
                <span className="font-medium text-foreground">{author}</span>
                <span aria-hidden="true">·</span>
                <time dateTime={createdAt}>{formatDateTime(createdAt)}</time>
            </p>
            <div
                className={cn(
                    'w-fit max-w-full sm:max-w-prose rounded-lg px-4 py-2 text-body-sm text-foreground whitespace-pre-wrap break-words',
                    kind === 'resident' && 'rounded-tl-sm bg-muted',
                    kind === 'reply' && 'rounded-tr-sm bg-primary-soft',
                    kind === 'note' && 'rounded-tr-sm border border-dashed border-warning-accent bg-warning-soft',
                )}
            >
                {children}
            </div>
            {deliveries.map((d) => (
                <Delivery key={d.id} event={d} align={fromResident ? 'start' : 'end'} />
            ))}
        </li>
    );
}

/** A discreet line in the middle of the conversation: status change, unlinked notice. */
function Divider({ children, deliveries = [] }: { children: ReactNode; deliveries?: OccurrenceEvent[] }) {
    return (
        <li className="flex flex-col gap-1">
            <div className="flex items-center gap-3">
                <span aria-hidden="true" className="h-px flex-1 bg-border" />
                <div className="max-w-full text-center text-caption text-muted-foreground sm:max-w-xl">{children}</div>
                <span aria-hidden="true" className="h-px flex-1 bg-border" />
            </div>
            {deliveries.map((d) => (
                <Delivery key={d.id} event={d} align="center" />
            ))}
        </li>
    );
}

export function OccurrenceConversation({
    occurrence,
    events,
    error,
    reasons,
    onRetry,
}: {
    occurrence: BackendOccurrence;
    /** `null` while loading. */
    events: OccurrenceEvent[] | null;
    error: string | null;
    reasons: CloseReasonOption[];
    onRetry: () => void;
}) {
    const residentName = occurrence.user?.full_name ?? 'Morador';
    const created = events?.find((e) => e.type === 'created') ?? null;
    const channel = typeof created?.payload.channel === 'string' ? created.payload.channel : occurrence.channel;
    const openedBy = created?.actor?.full_name ?? residentName;

    // Each notice goes under the message or status change it delivered; the rest stay as lines.
    const rendered = new Set((events ?? []).filter((e) => !isNotification(e)).map((e) => e.id));
    const deliveriesOf = new Map<string, OccurrenceEvent[]>();
    const loose: OccurrenceEvent[] = [];
    for (const event of events ?? []) {
        if (!isNotification(event)) continue;
        const target = notifiedIds(event).find((id) => rendered.has(id));
        if (target) deliveriesOf.set(target, [...(deliveriesOf.get(target) ?? []), event]);
        else loose.push(event);
    }
    const looseIds = new Set(loose.map((e) => e.id));

    function renderEvent(event: OccurrenceEvent) {
        const who = event.actor?.full_name;
        const deliveries = deliveriesOf.get(event.id) ?? [];
        switch (event.type) {
            case 'created':
                // The opening message (the description) is shown first, from the occurrence itself.
                return null;
            case 'resident_info':
                return (
                    <Bubble key={event.id} kind="resident" author={who ?? residentName} role="Morador" createdAt={event.created_at} deliveries={deliveries}>
                        <WhatsAppText text={event.body ?? ''} />
                    </Bubble>
                );
            case 'attachment_added': {
                const media = typeof event.payload.media_type === 'string' ? MEDIA_LABELS[event.payload.media_type] : undefined;
                return (
                    <Bubble key={event.id} kind="resident" author={who ?? residentName} role="Morador" createdAt={event.created_at} deliveries={deliveries}>
                        <span className="inline-flex items-center gap-2 text-muted-foreground">
                            <Paperclip className="size-4 shrink-0" aria-hidden="true" />
                            {event.body || media || 'Enviou um anexo'}
                        </span>
                    </Bubble>
                );
            }
            case 'public_reply':
                return (
                    <Bubble key={event.id} kind="reply" author={who ?? 'Administração'} role="Resposta ao morador" createdAt={event.created_at} deliveries={deliveries}>
                        <WhatsAppText text={event.body ?? ''} />
                    </Bubble>
                );
            case 'internal_note':
                return (
                    <Bubble
                        key={event.id}
                        kind="note"
                        author={event.actor_type === 'system' ? 'Sistema' : (who ?? 'Administração')}
                        role="Nota interna"
                        createdAt={event.created_at}
                        deliveries={deliveries}
                    >
                        <WhatsAppText text={event.body ?? ''} />
                    </Bubble>
                );
            case 'status_changed': {
                const reason = closeReasonText(event.payload, reasons);
                return (
                    <Divider key={event.id} deliveries={deliveries}>
                        <p className="inline-flex flex-wrap items-center justify-center gap-x-1">
                            <CircleDot className="size-3 shrink-0" aria-hidden="true" />
                            <span>
                                Status: {statusLabel(OCCURRENCE_STATUS, event.payload.from)} →{' '}
                                <span className="font-medium text-foreground">{statusLabel(OCCURRENCE_STATUS, event.payload.to)}</span>
                                {event.payload.reopened ? ' (reaberta)' : ''}
                            </span>
                            <span>
                                · {who ? `${who} · ` : ''}
                                <time dateTime={event.created_at}>{formatDateTime(event.created_at)}</time>
                            </span>
                        </p>
                        {reason && <p>{reason}</p>}
                    </Divider>
                );
            }
            case 'notification_sent':
            case 'notification_failed':
                return looseIds.has(event.id) ? (
                    <li key={event.id}>
                        <Delivery event={event} align="center" />
                    </li>
                ) : null;
            default:
                return (
                    <Divider key={event.id}>
                        {event.body ?? event.type} · <time dateTime={event.created_at}>{formatDateTime(event.created_at)}</time>
                    </Divider>
                );
        }
    }

    return (
        <ol aria-label="Conversa" className="flex flex-col gap-4">
            <Divider>
                Ocorrência registrada{channel ? ` via ${CHANNEL_LABELS[channel] ?? channel}` : ''}
            </Divider>
            <Bubble kind="resident" author={openedBy} role="Morador" createdAt={occurrence.created_at}>
                {occurrence.description ? (
                    <WhatsAppText text={occurrence.description} />
                ) : (
                    <span className="text-muted-foreground">Sem descrição.</span>
                )}
            </Bubble>
            {error ? (
                <li>
                    <ErrorState message={error} onRetry={onRetry} />
                </li>
            ) : !events ? (
                <li role="status" className="flex flex-col gap-4">
                    <span className="sr-only">Carregando conversa...</span>
                    <Skeleton className="h-12 w-2/3 self-end" />
                    <Skeleton className="h-12 w-1/2" />
                </li>
            ) : (
                events.map(renderEvent)
            )}
        </ol>
    );
}
