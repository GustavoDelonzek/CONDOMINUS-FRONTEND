import { createContext, useContext } from 'react';
import type { DashboardSummary, DashboardWhatsApp } from '../services/dashboardService';

export interface WhatsAppConnectionContextValue {
  /** Last state known for the active condominium; null until the first summary arrives. */
  whatsapp: DashboardWhatsApp | null;
  /** A summary fetched by DashboardSummaryProvider: keeps the banner in step with it. */
  reportSummary: (condominiumId: string, summary: DashboardSummary, requestedAt: number) => void;
  /** The WhatsApp screen saw the connection open: the alert goes away at once. */
  reportConnected: (condominiumId: string) => void;
}

export const WhatsAppConnectionContext = createContext<WhatsAppConnectionContextValue | undefined>(undefined);

export function useWhatsAppConnection() {
  const ctx = useContext(WhatsAppConnectionContext);
  if (!ctx) throw new Error('useWhatsAppConnection deve ser usado dentro de <WhatsAppConnectionProvider>');
  return ctx;
}

/** A connected instance went down (CONDOMINUS#47): the panel must say so. */
export function isWhatsAppDropped(whatsapp: DashboardWhatsApp | null): whatsapp is DashboardWhatsApp & { disconnected_since: string } {
  return !!whatsapp && !whatsapp.connected && whatsapp.disconnected_since !== null;
}
