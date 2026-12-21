import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DashboardSummaryContext } from './DashboardSummaryContext';
import { useCondo } from './CondoContext';
import { useWhatsAppConnection } from './WhatsAppConnectionContext';
import { describeApiError } from '../lib/apiErrors';
import * as dashboardService from '../services/dashboardService';
import type { DashboardSummary } from '../services/dashboardService';

/**
 * How often the summary is asked again while the tab is visible. The API
 * caches it for up to 60 s (CONDOMINUS#32), so asking sooner brings nothing new.
 */
const POLL_MS = 60_000;

interface Result {
  condominiumId: string;
  data: DashboardSummary | null;
  /** When the request that brought `data` started. */
  requestedAt: number | null;
  error: string | null;
}

/**
 * The single poller of GET /dashboard/summary for the whole syndic panel
 * (FRONT #20): the home, the WhatsApp banner (CONDOMINUS#47) and future
 * badges read from here instead of asking on their own. Every minute while
 * the tab is visible, paused while it is hidden, and once on return if the
 * last request is older than that. No websocket.
 */
export function DashboardSummaryProvider({ children }: { children: ReactNode }) {
  const { activeCondoId } = useCondo();
  const { reportSummary } = useWhatsAppConnection();
  const [result, setResult] = useState<Result | null>(null);
  const [refreshingFor, setRefreshingFor] = useState<string | null>(null);
  const activeCondoRef = useRef(activeCondoId);
  // One request at a time per condominium: a poll, a manual refresh and the
  // second StrictMode run share it.
  const inFlight = useRef<{ condominiumId: string; promise: Promise<void> } | null>(null);
  const lastRequest = useRef<{ condominiumId: string; at: number } | null>(null);

  useEffect(() => {
    activeCondoRef.current = activeCondoId;
  }, [activeCondoId]);

  const fetchSummary = useCallback(
    (condominiumId: string): Promise<void> => {
      const current = inFlight.current;
      if (current?.condominiumId === condominiumId) return current.promise;

      const requestedAt = Date.now();
      lastRequest.current = { condominiumId, at: requestedAt };
      const promise = dashboardService
        .getDashboardSummary(condominiumId, dashboardService.SUMMARY_PERIOD_DAYS, dashboardService.SUMMARY_PENDING_LIMIT)
        .then(
          (data) => {
            // A late answer about a condominium no longer active is dropped,
            // also for the WhatsApp banner.
            if (condominiumId !== activeCondoRef.current) return;
            reportSummary(condominiumId, data, requestedAt);
            setResult({ condominiumId, data, requestedAt, error: null });
          },
          (err) => {
            if (condominiumId !== activeCondoRef.current) return;
            const error = describeApiError(err, 'Não foi possível carregar o resumo do condomínio.');
            // The last numbers stay on screen next to the error.
            setResult((prev) => ({
              condominiumId,
              data: prev?.condominiumId === condominiumId ? prev.data : null,
              requestedAt: prev?.condominiumId === condominiumId ? prev.requestedAt : null,
              error,
            }));
          }
        )
        .finally(() => {
          if (inFlight.current?.promise === promise) inFlight.current = null;
        });
      inFlight.current = { condominiumId, promise };
      return promise;
    },
    [reportSummary]
  );

  useEffect(() => {
    if (!activeCondoId) return;
    const condominiumId = activeCondoId;

    function poll() {
      if (document.visibilityState === 'hidden') return;
      void fetchSummary(condominiumId);
    }

    function onVisibilityChange() {
      if (document.visibilityState !== 'visible') return;
      const last = lastRequest.current;
      if (!last || last.condominiumId !== condominiumId || Date.now() - last.at >= POLL_MS) poll();
    }

    // The interval is not realigned after a refresh or a return to the tab:
    // skip a tick that comes too soon after the last request.
    function tick() {
      const last = lastRequest.current;
      if (last && last.condominiumId === condominiumId && Date.now() - last.at < POLL_MS / 2) return;
      poll();
    }

    poll();
    const timer = setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [activeCondoId, fetchSummary]);

  const refresh = useCallback(() => {
    const condominiumId = activeCondoRef.current;
    if (!condominiumId) return;
    setRefreshingFor(condominiumId);
    void fetchSummary(condominiumId).finally(() => {
      setRefreshingFor((current) => (current === condominiumId ? null : current));
    });
  }, [fetchSummary]);

  const invalidate = useCallback(() => {
    const condominiumId = activeCondoRef.current;
    if (!condominiumId) return;
    const running = inFlight.current;
    // The running request may have read the numbers before the action: ask again after it.
    if (running?.condominiumId === condominiumId) {
      void running.promise.then(() => fetchSummary(condominiumId));
      return;
    }
    void fetchSummary(condominiumId);
  }, [fetchSummary]);

  const current = result && result.condominiumId === activeCondoId ? result : null;
  const summary = current?.data ?? null;
  const summaryRequestedAt = current?.data ? current.requestedAt : null;
  const error = current?.error ?? null;
  const isRefreshing = refreshingFor !== null && refreshingFor === activeCondoId;

  const value = useMemo(
    () => ({ summary, summaryRequestedAt, error, isRefreshing, refresh, invalidate }),
    [summary, summaryRequestedAt, error, isRefreshing, refresh, invalidate]
  );

  return <DashboardSummaryContext.Provider value={value}>{children}</DashboardSummaryContext.Provider>;
}
