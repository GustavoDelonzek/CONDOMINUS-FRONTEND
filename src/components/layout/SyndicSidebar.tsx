import { Home, Users, Wrench, Calendar, Layers, MapPin, DoorOpen, LogOut, MessageCircle } from 'lucide-react';
import { usePendingCounts, type PendingCounts } from '../../contexts/DashboardSummaryContext';

interface SyndicSidebarProps {
  activeItem: string;
  onNavigate?: (id: string) => void;
  onLogout?: () => void;
}

const topMenuItems = [
  { id: 'dashboard', icon: Home, label: 'Início' },
  { id: 'residents', icon: Users, label: 'Moradores' },
  { id: 'blocks', icon: Layers, label: 'Blocos' },
  { id: 'units', icon: DoorOpen, label: 'Unidades' },
  { id: 'common-areas', icon: MapPin, label: 'Áreas Comuns' },
  { id: 'tickets', icon: Wrench, label: 'Ocorrências' },
  { id: 'reservations', icon: Calendar, label: 'Reservas' },
  { id: 'whatsapp', icon: MessageCircle, label: 'WhatsApp' },
];

/** Menu items that show how many items wait for the syndic (FRONT #24). */
const PENDING_BY_ITEM: Record<string, { key: keyof PendingCounts; noun: [string, string] }> = {
  tickets: { key: 'occurrences', noun: ['ocorrência sem resposta', 'ocorrências sem resposta'] },
  reservations: { key: 'reservations', noun: ['reserva pendente', 'reservas pendentes'] },
};

function pendingOf(id: string, counts: PendingCounts | null) {
  const entry = PENDING_BY_ITEM[id];
  if (!entry || !counts) return null;
  const count = counts[entry.key];
  if (count <= 0) return null;
  return { count, description: `${count} ${entry.noun[count === 1 ? 0 : 1]}` };
}

/** Small counter on the corner of a menu icon; the count is read out by the button's label. */
function PendingBadge({ count }: { count: number }) {
  return (
    <span
      aria-hidden="true"
      className="absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full bg-destructive text-white text-[10px] font-bold leading-4 text-center tabular-nums"
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

export function SyndicSidebar({ activeItem, onNavigate, onLogout }: SyndicSidebarProps) {
  const pendingCounts = usePendingCounts();

  return (
    <>
      <aside className="hidden md:flex w-16 h-screen flex-col items-center py-6 bg-sidebar border-r border-sidebar-border shrink-0 sticky top-0 z-50">
        <div className="mb-8 flex items-center justify-center w-full px-2">
          <img
            src="/logo.png"
            alt="Condominus"
            className="w-10 h-10 object-contain drop-shadow-md transition-transform duration-200 hover:scale-110"
          />
        </div>

        <nav className="flex-1 flex flex-col items-center gap-1 w-full">
          {topMenuItems.map((item) => {
            const isActive = item.id === activeItem;
            const Icon = item.icon;
            const pending = pendingOf(item.id, pendingCounts);

            return (
              <button
                key={item.id}
                title={pending ? `${item.label} (${pending.description})` : item.label}
                aria-label={pending ? `${item.label}, ${pending.description}` : item.label}
                onClick={() => onNavigate?.(item.id)}
                className={`
                relative w-10 h-10 rounded-lg flex items-center justify-center cursor-pointer
                transition-all duration-150 group
                ${isActive
                    ? 'bg-sidebar-active-bg text-sidebar-active-fg'
                    : 'text-sidebar-icon hover:bg-sidebar-accent'
                  }
              `}
              >
                <span className="relative flex">
                  <Icon size={20} strokeWidth={isActive ? 2.5 : 1.75} />
                  {pending && <PendingBadge count={pending.count} />}
                </span>

                <span className="
                pointer-events-none absolute left-full ml-3 px-2.5 py-1.5
                bg-foreground text-background text-xs rounded-lg font-medium
                whitespace-nowrap opacity-0 group-hover:opacity-100
                transition-opacity duration-150 shadow-lg z-50
              ">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="mt-auto flex flex-col items-center gap-1 w-full pt-4 border-t border-sidebar-border/50">
          <button
            title="Sair"
            onClick={onLogout}
            className="
            relative w-10 h-10 rounded-lg flex items-center justify-center cursor-pointer
            transition-all duration-150 group text-sidebar-icon hover:bg-sidebar-accent hover:text-destructive
          "
          >
            <LogOut size={20} strokeWidth={1.75} />

            <span className="
            pointer-events-none absolute left-full ml-3 px-2.5 py-1.5
            bg-foreground text-background text-xs rounded-lg font-medium
            whitespace-nowrap opacity-0 group-hover:opacity-100
            transition-opacity duration-150 shadow-lg z-50
          ">
              Sair
            </span>
          </button>
        </div>
      </aside>

      <nav className="flex md:hidden fixed bottom-0 left-0 right-0 h-16 bg-sidebar border-t border-sidebar-border items-center justify-around px-2 z-50">
        {topMenuItems.map((item) => {
          const isActive = item.id === activeItem;
          const Icon = item.icon;
          const pending = pendingOf(item.id, pendingCounts);

          return (
            <button
              key={item.id}
              aria-label={pending ? `${item.label}, ${pending.description}` : undefined}
              onClick={() => onNavigate?.(item.id)}
              className={`
                flex flex-col items-center justify-center gap-1 flex-1 h-full cursor-pointer
                transition-all duration-150
                ${isActive
                  ? 'text-sidebar-active-fg'
                  : 'text-sidebar-icon'
                }
              `}
            >
              <span className="relative flex">
                <Icon size={20} strokeWidth={isActive ? 2.5 : 1.75} />
                {pending && <PendingBadge count={pending.count} />}
              </span>
              <span className="text-[10px] font-medium leading-none">{item.label}</span>
              {isActive && (
                <span className="absolute bottom-0 w-8 h-1 bg-brand rounded-t-full shadow-[0_-1px_4px_rgba(49,87,242,0.4)]" />
              )}
            </button>
          );
        })}
      </nav>
    </>
  );
}
