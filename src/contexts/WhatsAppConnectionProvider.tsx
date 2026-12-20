import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { WhatsAppConnectionContext } from './WhatsAppConnectionContext';
import { useCondo } from './CondoContext';
import * as dashboardService from '../services/dashboardService';
import type { DashboardSummary, DashboardWhatsApp } from '../services/dashboardService';

/**
 * How often the syndic's panel asks the summary again while the tab is
 * visible. Same period and limit as the home (SUMMARY_PERIOD_DAYS and
 * SUMMARY_PENDING_LIMIT), so the API cache serves both.
 */
const POLL_MS = 60_000;
/** The API caches the summary for up to 60 s (CONDOMINUS#32). */
const SUMMARY_CACHE_MS = 60_000;

interface Known {
  condominiumId: string;
  whatsapp: DashboardWhatsApp;
  generatedAt: string;
}

/**
 * Keeps the WhatsApp state of the active condominium for the whole syndic
 * panel (CONDOMINUS#47), from the same summary the home uses: asked again
 * every minute and when the tab comes back, no websocket.
 */
export function WhatsAppConnectionProvider({ children }: { children: ReactNode }) {
  const { activeCondoId } = useCondo();
  const [known, setKnown] = useState<Known | null>(null);
  const connectedAt = useRef<{ condominiumId: string; at: number } | null>(null);
  const activeCondoRef = useRef(activeCondoId);

  useEffect(() => {
    activeCondoRef.current = activeCondoId;
  }, [activeCondoId]);

  const reportSummary = useCallback((condominiumId: string, summary: DashboardSummary, requestedAt: number) => {
    // The WhatsApp screen has just seen it open: a summary asked before the
    // API cache expired may still carry the old drop.
    const seen = connectedAt.current;
    if (
      !summary.whatsapp.connected &&
      seen?.condominiumId === condominiumId &&
      requestedAt < seen.at + SUMMARY_CACHE_MS
    ) {
      return;
    }
    setKnown((prev) =>
      prev?.condominiumId === condominiumId && prev.generatedAt > summary.generated_at
        ? prev
        : { condominiumId, whatsapp: summary.whatsapp, generatedAt: summary.generated_at }
    );
  }, []);

  const reportConnected = useCallback((condominiumId: string) => {
    // A late answer about a condominium no longer active must not replace
    // the state of the one on screen.
    if (condominiumId !== activeCondoRef.current) return;
    connectedAt.current = { condominiumId, at: Date.now() };
    setKnown((prev) => {
      if (prev?.condominiumId === condominiumId) {
        return prev.whatsapp.connected
          ? prev
          : { ...prev, whatsapp: { ...prev.whatsapp, status: 'open', connected: true, disconnected_since: null } };
      }
      // No summary yet: any summary accepted later replaces this one.
      return {
        condominiumId,
        whatsapp: { status: 'open', connected: true, disconnected_since: null, checked_at: null },
        generatedAt: '',
      };
    });
  }, []);

  useEffect(() => {
    if (!activeCondoId) return;
    const condominiumId = activeCondoId;
    let cancelled = false;

    function poll() {
      if (document.visibilityState === 'hidden') return;
      const requestedAt = Date.now();
      dashboardService
        .getDashboardSummary(
          condominiumId,
          dashboardService.SUMMARY_PERIOD_DAYS,
          dashboardService.SUMMARY_PENDING_LIMIT
        )
        .then((summary) => {
          if (!cancelled) reportSummary(condominiumId, summary, requestedAt);
        })
        // The banner is a hint: a failed poll keeps the last state.
        .catch(() => {});
    }

    function onVisibilityChange() {
      if (document.visibilityState === 'visible') poll();
    }

    poll();
    const timer = setInterval(poll, POLL_MS);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [activeCondoId, reportSummary]);

  const whatsapp = known && known.condominiumId === activeCondoId ? known.whatsapp : null;

  const value = useMemo(
    () => ({ whatsapp, reportSummary, reportConnected }),
    [whatsapp, reportSummary, reportConnected]
  );

  return <WhatsAppConnectionContext.Provider value={value}>{children}</WhatsAppConnectionContext.Provider>;
}
