import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { WhatsAppConnectionContext } from './WhatsAppConnectionContext';
import { useCondo } from './CondoContext';
import type { DashboardSummary, DashboardWhatsApp } from '../services/dashboardService';

/** The API caches the summary for up to 60 s (CONDOMINUS#32). */
const SUMMARY_CACHE_MS = 60_000;

interface Known {
  condominiumId: string;
  whatsapp: DashboardWhatsApp;
  generatedAt: string;
}

/**
 * Keeps the WhatsApp state of the active condominium for the whole syndic
 * panel (CONDOMINUS#47), from the summary that DashboardSummaryProvider
 * polls (FRONT #20) and the WhatsApp screen's own checks.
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

  const whatsapp = known && known.condominiumId === activeCondoId ? known.whatsapp : null;

  const value = useMemo(
    () => ({ whatsapp, reportSummary, reportConnected }),
    [whatsapp, reportSummary, reportConnected]
  );

  return <WhatsAppConnectionContext.Provider value={value}>{children}</WhatsAppConnectionContext.Provider>;
}
