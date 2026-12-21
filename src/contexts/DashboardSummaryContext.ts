import { createContext, useContext } from 'react';
import type { DashboardSummary } from '../services/dashboardService';

export interface DashboardSummaryContextValue {
  /** Last summary of the active condominium; null until the first one arrives. */
  summary: DashboardSummary | null;
  /**
   * When the request that brought `summary` started (`Date.now()`); null with no summary. Lets a
   * value changed on screen (the bell, FRONT #58) wait for a summary asked after its write ended.
   */
  summaryRequestedAt: number | null;
  /** Why the last request for the active condominium failed; null after a success. */
  error: string | null;
  /** A refresh asked by the user is running (background polls are silent). */
  isRefreshing: boolean;
  /** Asks the summary now ("Atualizar" / "Tentar de novo"). */
  refresh: () => void;
  /**
   * Asks the summary again, silently, after an action that changes it (reply to an occurrence,
   * approve or deny a reservation, read a notification): the menu counters and the bell follow at
   * once, not at the next poll (FRONT #58). A request already running started before the action, so
   * a new one follows it.
   */
  invalidate: () => void;
}

export const DashboardSummaryContext = createContext<DashboardSummaryContextValue | undefined>(undefined);

/** The summary of the syndic's panel, from the single poller of DashboardSummaryProvider (FRONT #20). */
export function useDashboardSummary() {
  const ctx = useContext(DashboardSummaryContext);
  if (!ctx) throw new Error('useDashboardSummary deve ser usado dentro de <DashboardSummaryProvider>');
  return ctx;
}

export interface PendingCounts {
  /** Open occurrences with no reply yet. */
  occurrences: number;
  /** Reservations waiting for the syndic's decision. */
  reservations: number;
}

/**
 * Pending items of the active condominium for the menu badges, the tab title
 * and the "something new" notice (FRONT #24); null until the first summary.
 */
export function usePendingCounts(): PendingCounts | null {
  const { summary } = useDashboardSummary();
  if (!summary) return null;
  return {
    occurrences: summary.pending.occurrences.total,
    reservations: summary.pending.reservations.total,
  };
}
