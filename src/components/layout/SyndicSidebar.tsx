import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Home, Users, Wrench, Calendar, Layers, MapPin, DoorOpen, MessageCircle, BarChart3, Megaphone, MoreHorizontal, X } from 'lucide-react';
import { usePendingCounts, type PendingCounts } from '../../contexts/DashboardSummaryContext';
import { UNANSWERED_INBOX_QUERY } from '../../lib/inboxLinks';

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
  { id: 'common-areas', icon: MapPin, label: 'Áreas Comuns' },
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

/** Small counter on the corner of a menu icon; the count is read out by the button's label. */
function PendingBadge({ count, title, className = '' }: { count: number; title: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      title={title}
      className={`absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full bg-destructive text-white text-[10px] font-bold leading-4 text-center tabular-nums ${className}`}
    >
      {badgeText(count)}
    </span>
  );
}

const FOCUSABLE = 'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

interface MoreSheetProps {
  activeItem: string;
  onNavigate: (id: string) => void;
  onClose: () => void;
}

/** Bottom sheet with the menu items that do not fit the mobile bar. */
function MoreSheet({ activeItem, onNavigate, onClose }: MoreSheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panelRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
  }, []);

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== 'Tab' || !panelRef.current) return;
    // Keep the focus inside the sheet while it is open.
    const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div className="md:hidden fixed inset-0 z-[60]" onKeyDown={handleKeyDown}>
      <div className="absolute inset-0 bg-black/40" aria-hidden="true" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="more-sheet-title"
        className="absolute bottom-0 left-0 right-0 bg-card rounded-t-2xl shadow-xl pb-4"
      >
        <div className="flex items-center justify-between px-4 pt-3 pb-1">
          <h2 id="more-sheet-title" className="text-base font-bold text-foreground">
            Mais opções
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-11 h-11 -mr-2 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-accent cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>
        <ul className="px-2">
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
      </div>
    </div>
  );
}

export function SyndicSidebar({ activeItem, onNavigate }: SyndicSidebarProps) {
  const pendingCounts = usePendingCounts();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const moreIsActive = moreItems.some((item) => item.id === activeItem);

  function closeMore() {
    setMoreOpen(false);
    moreButtonRef.current?.focus();
  }

  function navigateFromMore(id: string) {
    setMoreOpen(false);
    onNavigate?.(id);
  }

  return (
    <>
      {/* Tablet: icons with a tooltip on hover/focus. Desktop (lg): icons with their names. */}
      <aside className="print:hidden hidden md:flex w-16 lg:w-56 h-screen flex-col items-center lg:items-stretch py-6 lg:px-3 bg-sidebar border-r border-sidebar-border shrink-0 sticky top-0 z-50">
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
                <span className="relative flex shrink-0">
                  <Icon size={20} strokeWidth={isActive ? 2.5 : 1.75} aria-hidden="true" />
                  {pending && <PendingBadge count={pending.count} title={pending.description} className="lg:hidden" />}
                </span>

                <span className={`hidden lg:inline flex-1 text-left text-sm truncate ${isActive ? 'font-bold' : 'font-medium'}`}>
                  {item.label}
                </span>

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
                transition-opacity duration-150 shadow-lg z-50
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
        className="print:hidden flex md:hidden fixed bottom-0 left-0 right-0 h-16 bg-sidebar border-t border-sidebar-border items-stretch justify-around px-1 z-50"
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
              <span className="relative flex">
                <Icon size={22} strokeWidth={isActive ? 2.5 : 1.75} aria-hidden="true" />
                {pending && <PendingBadge count={pending.count} title={pending.description} />}
              </span>
              <span className={`text-xs leading-none truncate max-w-full ${isActive ? 'font-bold' : 'font-medium'}`}>
                {item.label}
              </span>
              {isActive && (
                <span aria-hidden="true" className="absolute bottom-0 w-8 h-1 bg-brand rounded-t-full shadow-[0_-1px_4px_rgba(49,87,242,0.4)]" />
              )}
            </button>
          );
        })}

        <button
          ref={moreButtonRef}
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
            <span aria-hidden="true" className="absolute bottom-0 w-8 h-1 bg-brand rounded-t-full shadow-[0_-1px_4px_rgba(49,87,242,0.4)]" />
          )}
        </button>
      </nav>

      {moreOpen && <MoreSheet activeItem={activeItem} onNavigate={navigateFromMore} onClose={closeMore} />}
    </>
  );
}
