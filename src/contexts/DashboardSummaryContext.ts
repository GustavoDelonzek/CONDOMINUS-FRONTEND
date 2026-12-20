import { createContext, useContext } from 'react';
import type { DashboardSummary } from '../services/dashboardService';

export interface DashboardSummaryContextValue {
  /** Last summary of the active condominium; null until the first one arrives. */
  summary: DashboardSummary | null;
  /** Why the last request for the active condominium failed; null after a success. */
  error: string | null;
  /** A refresh asked by the user is running (background polls are silent). */
  isRefreshing: boolean;
  /** Asks the summary now ("Atualizar" / "Tentar de novo"). */
  refresh: () => void;
}

export const DashboardSummaryContext = createContext<DashboardSummaryContextValue | undefined>(undefined);

/** The summary of the syndic's panel, from the single poller of DashboardSummaryProvider (FRONT #20). */
export function useDashboardSummary() {
  const ctx = useContext(DashboardSummaryContext);
  if (!ctx) throw new Error('useDashboardSummary deve ser usado dentro de <DashboardSummaryProvider>');
  return ctx;
}
