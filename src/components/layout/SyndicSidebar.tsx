import { useState } from 'react';
import { Home, Users, Wrench, Calendar, Layers, MapPin, DoorOpen, MessageCircle, BarChart3, Megaphone, MoreHorizontal } from 'lucide-react';
import { usePendingCounts, type PendingCounts } from '../../contexts/DashboardSummaryContext';
import { UNANSWERED_INBOX_QUERY } from '../../lib/inboxLinks';
import { Sheet, SheetBody, SheetContent, SheetHeader } from '@/components/ui/Sheet';

interface SyndicSidebarProps {
  activeItem: string;
  /** query: search string of the page (without "?"), e.g. the inbox filter of a badge. */
  onNavigate?: (id: string, query?: string) => void;
}

const menuItems = [
  { id: 'dashboard', icon: Home, label: 'Início' },
  { id: 'residents', icon: Users, label: 'Moradores' },
  { id: 'blocks', icon: Layers, label: 'Blocos' },
  { id: 'units', icon: DoorOpen, label: 'Unidades' },
  { id: 'common-areas', icon: MapPin, label: 'Áreas comuns' },
  { id: 'tickets', icon: Wrench, label: 'Ocorrências' },
  { id: 'reservations', icon: Calendar, label: 'Reservas' },
  { id: 'announcements', icon: Megaphone, label: 'Comunicados' },
  { id: 'reports', icon: BarChart3, label: 'Relatório' },
  { id: 'whatsapp', icon: MessageCircle, label: 'WhatsApp' },
];

/** The mobile bar keeps the daily tasks; the rest goes under "Mais" (FRONT #10). */
const MOBILE_BAR_IDS = ['dashboard', 'tickets', 'reservations'];
const mobileBarItems = menuItems.filter((item) => MOBILE_BAR_IDS.includes(item.id));
const moreItems = menuItems.filter((item) => !MOBILE_BAR_IDS.includes(item.id));

/**
 * Menu items that show how many items wait for the syndic (FRONT #24). With
 * a count, the item opens the list of exactly those items (query, FRONT #30):
 * the reservations open on "Pendentes" already.
 */
const PENDING_BY_ITEM: Record<string, { key: keyof PendingCounts; noun: [string, string]; query?: string }> = {
  tickets: {
    key: 'occurrences',
    noun: ['ocorrência aberta sem resposta', 'ocorrências abertas sem resposta'],
    query: UNANSWERED_INBOX_QUERY,
  },
  reservations: { key: 'reservations', noun: ['reserva pendente', 'reservas pendentes'] },
};

function pendingOf(id: string, counts: PendingCounts | null) {
  const entry = PENDING_BY_ITEM[id];
  if (!entry || !counts) return null;
  const count = counts[entry.key];
  if (count <= 0) return null;
  return { count, description: `${count} ${entry.noun[count === 1 ? 0 : 1]}`, query: entry.query };
}

function badgeText(count: number) {
  return count > 99 ? '99+' : String(count);
}

/**
 * Small counter on the corner of a menu icon; the count is read out by the button's label.
 * It comes after the item's name in the DOM and is placed over the icon by `className`
 * (absolute to the button): the visible text then reads "Reservas 2", the same order as the
 * label "Reservas, 2 reservas pendentes" (WCAG 2.5.3, axe label-content-name-mismatch, FRONT #42).
 */
function PendingBadge({ count, title, className = '' }: { count: number; title: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      title={title}
      className={`absolute min-w-4 h-4 px-1 rounded-full bg-destructive text-white text-caption font-semibold leading-4 text-center tabular-nums ${className}`}
    >
      {badgeText(count)}
    </span>
  );
}

interface MoreSheetProps {
  open: boolean;
  activeItem: string;
  onNavigate: (id: string) => void;
  onClose: () => void;
}

/** Bottom sheet with the menu items that do not fit the mobile bar. */
function MoreSheet({ open, activeItem, onNavigate, onClose }: MoreSheetProps) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent side="bottom" aria-describedby={undefined} className="md:hidden" overlayClassName="md:hidden">
        <SheetHeader title="Mais opções" className="border-b-0 pb-2 sm:pb-2" />
        <SheetBody className="px-2 pb-4 pt-0 sm:px-2 sm:pb-4 sm:pt-0">
          <ul>
            {moreItems.map((item) => {
              const isActive = item.id === activeItem;
              const Icon = item.icon;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full min-h-12 px-3 rounded-lg flex items-center gap-3 text-left text-sm font-semibold cursor-pointer transition-colors ${
                      isActive ? 'bg-sidebar-active-bg text-sidebar-active-fg' : 'text-foreground hover:bg-accent'
                    }`}
                  >
                    <Icon size={20} strokeWidth={isActive ? 2.5 : 1.75} aria-hidden="true" />
                    {item.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

export function SyndicSidebar({ activeItem, onNavigate }: SyndicSidebarProps) {
  const pendingCounts = usePendingCounts();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreIsActive = moreItems.some((item) => item.id === activeItem);

  // The Sheet gives the focus back to "Mais" when it closes.
  function closeMore() {
    setMoreOpen(false);
  }

  function navigateFromMore(id: string) {
    setMoreOpen(false);
    onNavigate?.(id);
  }

  return (
    <>
      {/* Tablet: icons with a tooltip on hover/focus. Desktop (lg): icons with their names. */}
      <aside className="print:hidden hidden md:flex w-16 lg:w-56 h-screen flex-col items-center lg:items-stretch py-6 lg:px-3 bg-sidebar border-r border-sidebar-border shrink-0 sticky top-0 z-header">
        <div className="mb-8 flex items-center justify-center lg:justify-start gap-2 w-full px-2">
          <img
            src="/logo.png"
            alt=""
            className="w-10 h-10 object-contain drop-shadow-md shrink-0"
          />
          <span className="hidden lg:inline text-base font-bold text-foreground">Condominus</span>
        </div>

        <nav aria-label="Menu principal" className="flex-1 flex flex-col items-center lg:items-stretch gap-1 w-full">
          {menuItems.map((item) => {
            const isActive = item.id === activeItem;
            const Icon = item.icon;
            const pending = pendingOf(item.id, pendingCounts);

            return (
              <button
                key={item.id}
                type="button"
                aria-label={pending ? `${item.label}, ${pending.description}` : item.label}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onNavigate?.(item.id, pending?.query)}
                className={`
                relative w-11 lg:w-full h-11 rounded-lg flex items-center justify-center lg:justify-start lg:gap-3 lg:px-3 cursor-pointer
                transition-colors duration-150 group
                ${isActive
                    ? 'bg-sidebar-active-bg text-sidebar-active-fg'
                    : 'text-sidebar-icon hover:bg-sidebar-accent hover:text-foreground'
                  }
              `}
              >
                <Icon size={20} strokeWidth={isActive ? 2.5 : 1.75} aria-hidden="true" className="shrink-0" />

                <span className={`hidden lg:inline flex-1 text-left text-sm truncate ${isActive ? 'font-bold' : 'font-medium'}`}>
                  {item.label}
                </span>

                {/* The space keeps "Reservas 2" two words for the label-in-name check. */}
                {pending && ' '}
                {pending && <PendingBadge count={pending.count} title={pending.description} className="top-1.5 right-1 lg:hidden" />}

                {pending && (
                  <span
                    aria-hidden="true"
                    title={pending.description}
                    className="hidden lg:inline-block min-w-5 h-5 px-1.5 rounded-full bg-destructive text-white text-xs font-bold leading-5 text-center tabular-nums"
                  >
                    {badgeText(pending.count)}
                  </span>
                )}

                <span
                  aria-hidden="true"
                  className="
                lg:hidden pointer-events-none absolute left-full ml-3 px-2.5 py-1.5
                bg-foreground text-background text-xs rounded-lg font-medium
                whitespace-nowrap opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100
                transition-opacity duration-150 shadow-lg z-dropdown
              "
                >
                  {pending ? `${item.label} (${pending.description})` : item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </aside>

      <nav
        aria-label="Menu principal"
        /* data-bottom-nav: o toast sobe acima desta barra no celular (index.css, --toast-offset-bottom). */
        data-bottom-nav
        className="print:hidden flex md:hidden fixed bottom-0 left-0 right-0 h-16 bg-sidebar border-t border-sidebar-border items-stretch justify-around px-1 z-header"
      >
        {mobileBarItems.map((item) => {
          const isActive = item.id === activeItem;
          const Icon = item.icon;
          const pending = pendingOf(item.id, pendingCounts);

          return (
            <button
              key={item.id}
              type="button"
              aria-label={pending ? `${item.label}, ${pending.description}` : undefined}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onNavigate?.(item.id, pending?.query)}
              className={`relative flex flex-col items-center justify-center gap-1 flex-1 min-w-0 cursor-pointer rounded-lg transition-colors duration-150 ${
                isActive ? 'text-sidebar-active-fg' : 'text-sidebar-icon'
              }`}
            >
              <Icon size={22} strokeWidth={isActive ? 2.5 : 1.75} aria-hidden="true" />
              <span className={`text-xs leading-none truncate max-w-full ${isActive ? 'font-bold' : 'font-medium'}`}>
                {item.label}
              </span>
              {pending && ' '}
              {pending && <PendingBadge count={pending.count} title={pending.description} className="top-1.5 left-1/2 ml-1" />}
              {isActive && (
                <span aria-hidden="true" className="absolute bottom-0 w-8 h-1 bg-brand rounded-t-full" />
              )}
            </button>
          );
        })}

        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen(true)}
          className={`relative flex flex-col items-center justify-center gap-1 flex-1 min-w-0 cursor-pointer rounded-lg transition-colors duration-150 ${
            moreIsActive ? 'text-sidebar-active-fg' : 'text-sidebar-icon'
          }`}
        >
          <MoreHorizontal size={22} strokeWidth={moreIsActive ? 2.5 : 1.75} aria-hidden="true" />
          <span className={`text-xs leading-none ${moreIsActive ? 'font-bold' : 'font-medium'}`}>Mais</span>
          {moreIsActive && (
            <span aria-hidden="true" className="absolute bottom-0 w-8 h-1 bg-brand rounded-t-full" />
          )}
        </button>
      </nav>

      <MoreSheet open={moreOpen} activeItem={activeItem} onNavigate={navigateFromMore} onClose={closeMore} />
    </>
  );
}
