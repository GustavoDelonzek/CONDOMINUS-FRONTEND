import { useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, CalendarCheck, CalendarClock, CalendarX, MessageSquareReply, Megaphone, Wrench, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { SkeletonList } from '@/components/ui/Skeleton';
import { softToneClasses } from '@/components/ui/badgeVariants';
import { cn } from '@/lib/utils';
import { describeApiError, isRetryable } from '../../lib/apiErrors';
import { formatAge, formatDate, toLocalDateString } from '../../lib/format';
import { itemLink } from '../../lib/inboxLinks';
import { nextRemountState } from '../../lib/remountLink';
import { NOTIFICATION_KIND } from '../../lib/status';
import { toast } from '../../lib/toast';
import * as notificationService from '../../services/notificationService';
import type { NotificationKind, PanelNotification } from '../../services/notificationService';

const PAGE_SIZE = 20;

const KIND_ICON: Record<NotificationKind, LucideIcon> = {
    occurrence_created: Wrench,
    occurrence_resident_replied: MessageSquareReply,
    reservation_requested: CalendarClock,
    reservation_completed: CalendarCheck,
    reservation_canceled: CalendarX,
    announcement_sent: Megaphone,
};

type Filter = 'all' | 'unread';

/** Para onde a ação leva: a ocorrência ou a reserva na aba "Todas", ou as entregas do comunicado. */
function notificationHref(notification: PanelNotification): string | null {
    const subject = notification.subject;
    if (!subject) return null;
    switch (subject.type) {
        case 'occurrence':
            return itemLink('tickets', subject.id, subject.protocol);
        case 'reservation':
            return itemLink('reservations', subject.id, subject.protocol);
        case 'announcement':
            return `/syndic/announcements?id=${encodeURIComponent(subject.id)}`;
        default:
            return null;
    }
}

/** "Hoje", "Ontem" ou a data, no fuso do navegador. */
function dayLabel(iso: string, now: Date): string {
    const day = toLocalDateString(iso);
    if (day === toLocalDateString(now.toISOString())) return 'Hoje';
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (day === toLocalDateString(yesterday.toISOString())) return 'Ontem';
    return formatDate(iso);
}

/** Tempo relativo nas últimas 24 h ("há 2 h"); antes disso, a hora: a data já está no grupo. */
function whenLabel(iso: string, now: Date): string {
    const age = now.getTime() - new Date(iso).getTime();
    if (age < 24 * 60 * 60 * 1000) return formatAge(iso, now.getTime());
    return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function groupByDay(items: PanelNotification[], now: Date) {
    const groups: { label: string; items: PanelNotification[] }[] = [];
    for (const item of items) {
        const label = dayLabel(item.created_at, now);
        const last = groups[groups.length - 1];
        if (last && last.label === label) last.items.push(item);
        else groups.push({ label, items: [item] });
    }
    return groups;
}

interface NotificationItemProps {
    notification: PanelNotification;
    now: Date;
    onOpen: (notification: PanelNotification) => void;
}

function NotificationItem({ notification, now, onOpen }: NotificationItemProps) {
    const titleId = useId();
    const kind = NOTIFICATION_KIND[notification.kind] ?? { label: 'Abrir', tone: 'neutral' as const };
    const Icon = KIND_ICON[notification.kind] ?? BellRing;
    const unread = notification.read_at === null;
    const href = notificationHref(notification);

    return (
        <li className={cn('flex gap-3 border-b border-border px-4 py-3 last:border-b-0', unread && 'bg-primary-soft/50')}>
            <span aria-hidden="true" className={cn('flex size-8 shrink-0 items-center justify-center rounded-md', softToneClasses[kind.tone])}>
                <Icon size={16} strokeWidth={2} />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p id={titleId} className={cn('text-body-sm text-foreground', unread ? 'font-semibold' : 'font-medium')}>
                    {unread && <span className="sr-only">Não lida: </span>}
                    {notification.title}
                </p>
                <p className="text-body-sm text-muted-foreground">{notification.body}</p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <time dateTime={notification.created_at} className="text-caption text-muted-foreground">
                        {whenLabel(notification.created_at, now)}
                    </time>
                    {href && (
                        <Link
                            to={href}
                            // Remounts the page when it is the one on screen, to read the item (FRONT #62).
                            state={nextRemountState()}
                            onClick={() => onOpen(notification)}
                            aria-describedby={titleId}
                            className="inline-flex min-h-11 items-center rounded-sm text-body-sm font-semibold text-brand-soft-foreground hover:underline md:min-h-6"
                        >
                            {kind.label}
                        </Link>
                    )}
                </div>
            </div>
            {unread && <span aria-hidden="true" className="mt-2 size-2 shrink-0 rounded-full bg-primary" />}
        </li>
    );
}

export interface NotificationCenterProps {
    condominiumId: string;
    /** Não lidas, do sino: uma fonte só para o número do sino e o "Não lidas (n)". */
    unread: number;
    /**
     * A contagem mudou aqui (abrir uma, marcar todas, a lista chegou): o sino acompanha na hora. Com
     * `write` (o PATCH de marcar como lida), o sino só pede o resumo de novo depois que ele termina.
     */
    onUnreadChange: (unread: number, write?: Promise<unknown>) => void;
    /** Fecha o painel (a pessoa escolheu uma ação). */
    onNavigate: () => void;
    /** Id do título, para o `aria-labelledby` do popover. Na folha, o `SheetTitle` dá o próprio. */
    titleId?: string;
    /** Envolve o título (na folha do celular, o `SheetTitle`, que nomeia o diálogo). */
    wrapTitle?: (title: ReactElement) => ReactNode;
    /** Depois de "Marcar todas como lidas" (na folha do celular, o "Fechar"). */
    headerEnd?: ReactNode;
}

/**
 * Central de notificações do sino (FRONT #58): abas Todas / Não lidas, agrupada por dia, com ação
 * direta em cada item. Abrir um item o marca como lido; "Marcar todas como lidas" vale para o
 * condomínio ativo. Carrega ao abrir, 20 por vez ("Carregar mais").
 */
export function NotificationCenter({
    condominiumId,
    unread,
    onUnreadChange,
    onNavigate,
    titleId,
    wrapTitle = (title) => title,
    headerEnd,
}: NotificationCenterProps) {
    const [filter, setFilter] = useState<Filter>('all');
    const [pages, setPages] = useState(1);
    const [reloadToken, setReloadToken] = useState(0);
    const [list, setList] = useState<{ key: string; items: PanelNotification[]; lastPage: number; unread: number } | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loadingMore, setLoadingMore] = useState(false);
    const [markingAll, setMarkingAll] = useState(false);
    const markAllRef = useRef<HTMLButtonElement>(null);
    const tabsRef = useRef<HTMLDivElement>(null);
    const [now] = useState(() => new Date());

    const key = `${condominiumId}|${filter}|${reloadToken}`;
    const shown = list?.key === key ? list : null;
    const unreadCount = unread;

    useEffect(() => {
        let cancelled = false;
        notificationService
            .listNotifications(condominiumId, { unread: filter === 'unread', perPage: PAGE_SIZE })
            .then((result) => {
                if (cancelled) return;
                setList({ key, items: result.items, lastPage: result.meta.last_page, unread: result.unread });
                setPages(1);
                setError(null);
                onUnreadChange(result.unread);
            })
            .catch((err) => {
                if (!cancelled) setError(describeApiError(err, 'Não foi possível carregar as notificações.'));
            });
        return () => {
            cancelled = true;
        };
        // onUnreadChange is a setter of the parent; the list follows the key only.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);

    async function loadMore() {
        if (!shown) return;
        setLoadingMore(true);
        try {
            const next = pages + 1;
            const result = await notificationService.listNotifications(condominiumId, {
                unread: filter === 'unread',
                perPage: PAGE_SIZE,
                page: next,
            });
            setList((current) => {
                if (!current || current.key !== key) return current;
                const seen = new Set(current.items.map((item) => item.id));
                return {
                    ...current,
                    items: [...current.items, ...result.items.filter((item) => !seen.has(item.id))],
                    lastPage: result.meta.last_page,
                    unread: result.unread,
                };
            });
            setPages(next);
        } catch (err) {
            toast.error(describeApiError(err, 'Não foi possível carregar mais notificações.'));
        } finally {
            setLoadingMore(false);
        }
    }

    function open(notification: PanelNotification) {
        if (notification.read_at === null) {
            const readAt = new Date().toISOString();
            const nextUnread = Math.max(0, unreadCount - 1);
            setList((current) =>
                current
                    ? {
                          ...current,
                          unread: nextUnread,
                          items: current.items.map((item) => (item.id === notification.id ? { ...item, read_at: readAt } : item)),
                      }
                    : current,
            );
            // The navigation does not wait: a failure only leaves it unread for the next look. The bell
            // asks the summary again only once the write ends (it outlives this panel, which closes).
            onUnreadChange(nextUnread, notificationService.markNotificationRead(condominiumId, notification.id));
        }
        onNavigate();
    }

    async function markAll() {
        // The button turns disabled once nothing is unread: the focus moves to the active tab,
        // so it is not left on a disabled control (keyboard).
        const hadFocus = tabsRef.current?.ownerDocument.activeElement === markAllRef.current;
        setMarkingAll(true);
        try {
            await notificationService.markAllNotificationsRead(condominiumId);
            const readAt = new Date().toISOString();
            setList((current) =>
                current
                    ? {
                          ...current,
                          unread: 0,
                          // In "Não lidas" the list empties: everything was read.
                          items: filter === 'unread' ? [] : current.items.map((item) => ({ ...item, read_at: item.read_at ?? readAt })),
                          lastPage: filter === 'unread' ? 1 : current.lastPage,
                      }
                    : current,
            );
            onUnreadChange(0);
            if (hadFocus) {
                requestAnimationFrame(() => tabsRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus());
            }
        } catch (err) {
            toast.error(describeApiError(err, 'Não foi possível marcar as notificações como lidas.'), {
                onRetry: isRetryable(err) ? () => void markAll() : undefined,
            });
        } finally {
            setMarkingAll(false);
        }
    }

    const groups = shown ? groupByDay(shown.items, now) : [];

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-2">
                {wrapTitle(
                    // Sem `titleId`, nenhum `id`: um `id={undefined}` apagaria o do `SheetTitle` (asChild).
                    <h2 {...(titleId ? { id: titleId } : {})} className="text-h3 text-foreground">
                        Notificações
                    </h2>,
                )}
                <div className="flex items-center gap-1">
                    <Button ref={markAllRef} variant="ghost" size="sm" onClick={() => void markAll()} loading={markingAll} disabled={unreadCount === 0}>
                        Marcar todas como lidas
                    </Button>
                    {headerEnd}
                </div>
            </div>
            <div ref={tabsRef} className="px-4 pb-3">
                <SegmentedTabs
                    label="Mostrar"
                    value={filter}
                    onChange={setFilter}
                    options={[
                        { value: 'all', label: 'Todas' },
                        // "Não lidas (0)" says nothing: with none, only the label.
                        { value: 'unread', label: 'Não lidas', ...(unreadCount > 0 ? { count: unreadCount } : {}) },
                    ]}
                />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-border">
                {error && !shown ? (
                    <div className="p-4">
                        <ErrorState message={error} onRetry={() => setReloadToken((t) => t + 1)} />
                    </div>
                ) : !shown ? (
                    <SkeletonList rows={4} avatar label="Carregando notificações" />
                ) : shown.items.length === 0 ? (
                    filter === 'unread' ? (
                        <EmptyState
                            size="sm"
                            variant="all-clear"
                            title="Tudo lido"
                            description="Nenhuma notificação nova. As próximas aparecem aqui e no número do sino."
                        />
                    ) : (
                        <EmptyState
                            size="sm"
                            icon={BellRing}
                            title="Nenhuma notificação"
                            description="Aqui aparecem novas ocorrências, respostas de moradores, pedidos de reserva e comunicados entregues."
                        />
                    )
                ) : (
                    <>
                        {groups.map((group) => (
                            <section key={group.label} aria-label={group.label}>
                                <h3 className="px-4 pt-3 pb-1 text-overline text-muted-foreground">{group.label}</h3>
                                <ul>
                                    {group.items.map((notification) => (
                                        <NotificationItem key={notification.id} notification={notification} now={now} onOpen={open} />
                                    ))}
                                </ul>
                            </section>
                        ))}
                        {pages < shown.lastPage && (
                            <div className="flex justify-center border-t border-border p-2">
                                <Button variant="ghost" size="sm" onClick={() => void loadMore()} loading={loadingMore}>
                                    Carregar mais
                                </Button>
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
