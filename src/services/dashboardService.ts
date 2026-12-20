import { apiRequest } from './apiClient';
import type { OccurrenceCategory, OccurrencePriority } from './occurrenceService';

export interface PendingOccurrence {
  id: string;
  /** "OC-42". */
  protocol: string;
  title: string | null;
  category: OccurrenceCategory;
  priority: OccurrencePriority;
  created_at: string;
  age_seconds: number;
}

export interface PendingReservation {
  id: string;
  /** "RS-17". */
  protocol: string;
  /** Name of the common area. */
  title: string | null;
  common_area: { id: string; name: string } | null;
  start_time: string | null;
  end_time: string | null;
  created_at: string;
  age_seconds: number;
}

/** Last state stored for the instance (not asked to the provider). */
export interface DashboardWhatsApp {
  /** "open" (connected), "close", "connecting" or "not_configured". */
  status: string;
  connected: boolean;
  /** When a connected instance went down (CONDOMINUS#47); null while connected or never connected. */
  disconnected_since: string | null;
  /** When the state was last received or asked; null if never. */
  checked_at: string | null;
}

export interface DashboardSummary {
  period: {
    days: number;
    /** UTC instant of the first day; not accepted by the listings' date_from. */
    from: string;
    to: string;
    /** First day (YYYY-MM-DD) in the condominium's time zone, for date_from. */
    date_from: string;
    timezone: string;
  };
  kpis: {
    occurrences: {
      open: number;
      in_progress: number;
      resolved_in_period: number;
      median_first_response_seconds: number | null;
      /** Sample size of the median. */
      responded_in_period: number;
    };
    reservations: { pending: number };
    bot: { conversations: number; completed: number; messages_received: number };
  };
  pending: {
    /** Open occurrences with no reply yet, the oldest first. */
    occurrences: { total: number; items: PendingOccurrence[] };
    /** Pending reservations, the soonest event first. */
    reservations: { total: number; items: PendingReservation[] };
  };
  whatsapp: DashboardWhatsApp;
  /** When it was computed: the API caches it for up to 60 s. */
  generated_at: string;
}

interface DashboardSummaryResponse {
  status_code: number;
  data: DashboardSummary;
}

/**
 * Period of the KPIs, in days (today included), and items per pending list.
 * The home and the WhatsApp banner poll both use them, so the API cache
 * serves both.
 */
export const SUMMARY_PERIOD_DAYS = 30;
export const SUMMARY_PENDING_LIMIT = 5;

/** Home of the panel (CONDOMINUS#32): pending items, KPIs of the period and the WhatsApp state. */
export async function getDashboardSummary(
  condominiumId: string,
  days = SUMMARY_PERIOD_DAYS,
  limit = SUMMARY_PENDING_LIMIT
) {
  const response = await apiRequest<DashboardSummaryResponse>(`/v1/dashboard/summary?days=${days}&limit=${limit}`, {
    condoId: condominiumId,
  });
  return response.data;
}
