import { useId, useState, type ReactNode } from 'react';
import { Bell, X } from 'lucide-react';
import { CountBadge } from '@/components/ui/CountBadge';
import { IconButton } from '@/components/ui/IconButton';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/Popover';
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/Sheet';
import { useCondo } from '../../contexts/CondoContext';
import { useDashboardSummary } from '../../contexts/DashboardSummaryContext';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { NotificationCenter, type NotificationCenterProps } from './NotificationCenter';

/**
 * Ao abrir, o foco vai para a aba ativa do filtro, não para o primeiro botão ("Marcar todas como
 * lidas"): um Enter a mais depois de abrir pelo teclado não pode marcar tudo como lido.
 */
function focusActiveTab(event: Event) {
    const container = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    const tab = container?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!tab) return;
    event.preventDefault();
    tab.focus();
}

function bellLabel(unread: number) {
    if (unread === 0) return 'Notificações';
    return `Notificações, ${unread} ${unread === 1 ? 'não lida' : 'não lidas'}`;
}

/**
 * Sino do header do síndico (FRONT #58). O número de não lidas vem do resumo do painel (o mesmo
 * polling dos contadores do menu) e fica na cor da marca: é novidade, não erro. A partir de `md`
 * abre um `Popover` de 400 px ancorado no sino; no celular, uma folha da largura da tela. Os dois
 * fecham com Esc e devolvem o foco ao sino.
 */
export function NotificationBell() {
    const { activeCondoId } = useCondo();
    const { summary, summaryRequestedAt, invalidate } = useDashboardSummary();
    const isDesktop = useMediaQuery('(min-width: 768px)');
    const [open, setOpen] = useState(false);
    // The count changed here (opened one, marked all, a fresh list). It stays on screen while a
    // write is running and until a summary asked after the last write ended arrives: a summary
    // asked before the PATCH finished still counts the notification as unread.
    const [local, setLocal] = useState<{ unread: number; pending: number; settledAt: number } | null>(null);
    const titleId = useId();

    const summaryUnread = summary?.notifications?.unread ?? 0;
    const useLocal = local !== null && (local.pending > 0 || summaryRequestedAt === null || summaryRequestedAt < local.settledAt);
    const unread = useLocal ? local.unread : summaryUnread;

    if (!activeCondoId) return null;

    function onUnreadChange(next: number, write?: Promise<unknown>) {
        if (!write) {
            // A count read from the API (the list, "marcar todas" done). While a mark-as-read is still
            // running, the list may have been read before it: the optimistic count stays.
            // Taken here, not in the updater: React may run it after invalidate() stamps the request.
            const settledAt = Date.now();
            setLocal((prev) => (prev && prev.pending > 0 ? prev : { unread: next, pending: 0, settledAt }));
            if (next !== summaryUnread) invalidate();
            return;
        }
        setLocal((prev) => ({ unread: next, pending: (prev?.pending ?? 0) + 1, settledAt: prev?.settledAt ?? 0 }));
        // Only after the write: a summary asked before it would bring the old count back.
        void write
            .catch(() => undefined)
            .finally(() => {
                const settledAt = Date.now();
                setLocal((prev) => (prev ? { ...prev, pending: Math.max(0, prev.pending - 1), settledAt } : prev));
                invalidate();
            });
    }

    const center = (wrapTitle?: NotificationCenterProps['wrapTitle'], headerEnd?: ReactNode) => (
        <NotificationCenter
            // Another condominium: a new list, nothing of the previous one.
            key={activeCondoId}
            condominiumId={activeCondoId}
            unread={unread}
            onUnreadChange={onUnreadChange}
            onNavigate={() => setOpen(false)}
            titleId={wrapTitle ? undefined : titleId}
            wrapTitle={wrapTitle}
            headerEnd={headerEnd}
        />
    );

    const trigger = (
        <IconButton
            variant="secondary"
            aria-label={bellLabel(unread)}
            aria-haspopup="dialog"
            icon={<Bell size={20} strokeWidth={1.75} />}
        />
    );

    return (
        <div className="relative">
            {isDesktop ? (
                <Popover open={open} onOpenChange={setOpen}>
                    <PopoverTrigger asChild>{trigger}</PopoverTrigger>
                    <PopoverContent
                        role="dialog"
                        aria-labelledby={titleId}
                        align="end"
                        sideOffset={8}
                        collisionPadding={16}
                        onOpenAutoFocus={focusActiveTab}
                        className="flex h-160 w-100 flex-col overflow-hidden"
                    >
                        {center()}
                    </PopoverContent>
                </Popover>
            ) : (
                <Sheet open={open} onOpenChange={setOpen}>
                    <SheetTrigger asChild>{trigger}</SheetTrigger>
                    <SheetContent side="right" aria-describedby={undefined} onOpenAutoFocus={focusActiveTab}>
                        {center(
                            (title) => <SheetTitle asChild>{title}</SheetTitle>,
                            <SheetClose asChild>
                                <IconButton aria-label="Fechar" icon={<X />} />
                            </SheetClose>,
                        )}
                    </SheetContent>
                </Sheet>
            )}
            {unread > 0 && <CountBadge count={unread} tone="brand" placement="corner" className="pointer-events-none -top-1 -right-1" />}
        </div>
    );
}
