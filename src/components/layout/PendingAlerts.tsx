import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, X } from 'lucide-react';
import { usePendingCounts, type PendingCounts } from '../../contexts/DashboardSummaryContext';
import { useCondo } from '../../contexts/CondoContext';

const APP_TITLE = 'Condominus';
/** How long the notice stays on screen, not counting while it is hovered or focused. */
const NOTICE_MS = 15_000;

interface Baseline {
  condominiumId: string;
  counts: PendingCounts;
}

function describeNotice(notice: PendingCounts) {
  const parts: string[] = [];
  if (notice.occurrences > 0) {
    parts.push(
      notice.occurrences === 1
        ? '1 nova ocorrência sem resposta'
        : `${notice.occurrences} novas ocorrências sem resposta`
    );
  }
  if (notice.reservations > 0) {
    parts.push(
      notice.reservations === 1 ? '1 nova reserva pendente' : `${notice.reservations} novas reservas pendentes`
    );
  }
  return parts.join(' e ');
}

/**
 * Alerts of the syndic panel (FRONT #24), from the shared summary poller:
 * the tab title "(N) Condominus" with every pending item, and a discreet
 * notice when the pending occurrences or reservations go up since the last
 * reading. Nothing is announced for the first reading of a condominium.
 */
export function PendingAlerts() {
  const counts = usePendingCounts();
  const { activeCondoId } = useCondo();
  const [baseline, setBaseline] = useState<Baseline | null>(null);
  const [notice, setNotice] = useState<PendingCounts | null>(null);
  const [paused, setPaused] = useState(false);

  // Another condominium: drop the previous one's notice right away, without
  // waiting for the new condominium's first summary.
  if (notice && baseline && baseline.condominiumId !== activeCondoId) {
    setNotice(null);
    setPaused(false);
  }

  // Compared during render (not in an effect) so the notice comes with the
  // same summary that raised it.
  if (
    counts &&
    activeCondoId &&
    (baseline?.condominiumId !== activeCondoId ||
      baseline.counts.occurrences !== counts.occurrences ||
      baseline.counts.reservations !== counts.reservations)
  ) {
    if (baseline?.condominiumId === activeCondoId) {
      const occurrences = Math.max(0, counts.occurrences - baseline.counts.occurrences);
      const reservations = Math.max(0, counts.reservations - baseline.counts.reservations);
      if (occurrences > 0 || reservations > 0) {
        // A notice still on screen adds up with the new one.
        setNotice((prev) => ({
          occurrences: (prev?.occurrences ?? 0) + occurrences,
          reservations: (prev?.reservations ?? 0) + reservations,
        }));
      }
    }
    // Otherwise it is another condominium: its first reading is the new baseline.
    setBaseline({ condominiumId: activeCondoId, counts });
  }

  const total = counts ? counts.occurrences + counts.reservations : 0;

  useEffect(() => {
    document.title = total > 0 ? `(${total}) ${APP_TITLE}` : APP_TITLE;
  }, [total]);

  useEffect(() => {
    return () => {
      document.title = APP_TITLE;
    };
  }, []);

  useEffect(() => {
    if (!notice || paused) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice, paused]);

  const message = notice ? describeNotice(notice) : '';
  const dismiss = () => {
    setNotice(null);
    setPaused(false);
  };

  return (
    <>
      {/* Always mounted, so screen readers announce the text when it appears. */}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {message}
      </div>

      {notice && (
        <div
          className="print:hidden fixed z-40 left-4 right-4 bottom-20 md:left-auto md:right-6 md:bottom-6 md:w-80 rounded-xl border border-border bg-card text-card-foreground shadow-lg p-4"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false);
          }}
        >
          <div className="flex items-start gap-3">
            <Bell size={18} className="text-brand shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground">{message}</p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                {notice.occurrences > 0 && (
                  <Link to="/syndic/tickets" onClick={dismiss} className="text-sm font-semibold text-brand hover:underline">
                    Ver ocorrências
                  </Link>
                )}
                {notice.reservations > 0 && (
                  <Link
                    to="/syndic/reservations"
                    onClick={dismiss}
                    className="text-sm font-semibold text-brand hover:underline"
                  >
                    Ver reservas
                  </Link>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Fechar aviso"
              className="inline-flex items-center justify-center min-w-11 min-h-11 shrink-0 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
