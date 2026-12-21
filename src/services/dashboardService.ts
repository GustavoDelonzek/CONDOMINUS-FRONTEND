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
  /** Who opened it, by the name this condominium gave; null for a porter's or a removed user (FRONT #61). */
  resident?: PendingResident | null;
  /** "Bloco B - 402", "Unidade 101" or "Portaria" (FRONT #61). */
  location?: string;
}

export interface PendingResident {
  id: string;
  name: string | null;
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
  /** Who asked (FRONT #61). */
  resident?: PendingResident | null;
  /** "Bloco B - 402" or "Unidade 101"; null without a unit (FRONT #61). */
  location?: string | null;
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

export interface DashboardBotNumbers {
  conversations: number;
  completed: number;
  messages_received: number;
}

export interface DashboardPrevious {
  period: { days: number; from: string; to: string; date_from: string; date_to: string };
  occurrences: {
    resolved_in_period: number;
    median_first_response_seconds: number | null;
    responded_in_period: number;
  };
  bot: DashboardBotNumbers;
}

export interface DashboardSeriesDay {
  /** YYYY-MM-DD in the condominium's time zone. */
  date: string;
  responded: number;
  /** Median time to the first reply of that day's replies; null without replies. */
  median_first_response_seconds: number | null;
  resolved: number;
  bot_conversations: number;
}

export interface DashboardSummary {
  period: {
    days: number;
    /** UTC instant of the first day; not accepted by the listings' date_from. */
    from: string;
    to: string;
    /** First day (YYYY-MM-DD) in the condominium's time zone, for date_from. */
    date_from: string;
    /** Last day (YYYY-MM-DD), for date_to (FRONT #61). */
    date_to?: string;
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
    reservations: {
      pending: number;
      /** When the oldest pending request was made, null without any (FRONT #61). */
      oldest_pending_at?: string | null;
    };
    bot: DashboardBotNumbers;
    /**
     * The same numbers for the `days` whole days right before the period (FRONT #51); null when
     * the condominium has no history before it. Absent in a summary cached before the field existed.
     */
    previous?: DashboardPrevious | null;
    /** Day by day of the period, today included (FRONT #51). */
    series?: DashboardSeriesDay[];
  };
  pending: {
    /** Open occurrences with no reply yet, the oldest first. */
    occurrences: { total: number; items: PendingOccurrence[] };
    /** Pending reservations, the soonest event first. */
    reservations: { total: number; items: PendingReservation[] };
  };
  whatsapp: DashboardWhatsApp;
  /** Size of the condominium, under its name in the menu (FRONT #60). Older backends do not send it. */
  condominium?: { units: number; blocks: number };
  /** When it was computed: the API caches it for up to 60 s. */
  generated_at: string;
  /** Unread notifications of the user (the bell, FRONT #58); never cached. Older backends do not send it. */
  notifications?: { unread: number };
}

interface DashboardSummaryResponse {
  status_code: number;
  data: DashboardSummary;
}

/**
 * Period of the KPIs, in days (today included), and items per pending list.
 * Used by the panel's single summary poller (DashboardSummaryProvider).
 */
export const SUMMARY_PERIOD_DAYS = 30;
export const SUMMARY_PENDING_LIMIT = 5;

/**
 * Home of the panel (CONDOMINUS#32): pending items, KPIs of the period and the WhatsApp state.
 * The period is the last `days` days, or a chosen one (`{ from, to }`, days of the condominium,
 * both inclusive, FRONT #61).
 */
export async function getDashboardSummary(
  condominiumId: string,
  period: number | { from: string; to: string } = SUMMARY_PERIOD_DAYS,
  limit = SUMMARY_PENDING_LIMIT
) {
  const query =
    typeof period === 'number'
      ? `days=${period}`
      : `from=${encodeURIComponent(period.from)}&to=${encodeURIComponent(period.to)}`;
  const response = await apiRequest<DashboardSummaryResponse>(`/v1/dashboard/summary?${query}&limit=${limit}`, {
    condoId: condominiumId,
  });
  return response.data;
}

/** Kinds of a row of "Atividade recente" (FRONT #61). */
export type DashboardActivityType =
  | 'occurrence_created'
  | 'occurrence_replied'
  | 'occurrence_status_changed'
  | 'reservation_requested'
  | 'reservation_confirmed'
  | 'reservation_denied'
  | 'reservation_canceled'
  | 'reservation_completed'
  | 'announcement_sent';

export interface DashboardActivityItem {
  /** Unique in the feed ("occurrence_event:<uuid>"). */
  id: string;
  type: DashboardActivityType;
  occurred_at: string;
  /** Who did it; `is_me` when it was the person asking. Null for the system or the scheduler. */
  actor: { id: string; name: string | null; is_me: boolean } | null;
  /** How an occurrence was opened: "whatsapp" or "panel". */
  channel: string | null;
  /** The new status of occurrence_status_changed. */
  status: string | null;
  subject: {
    kind: 'occurrence' | 'reservation' | 'announcement';
    id: string | null;
    protocol: string | null;
    /** Occurrence title, common area or announcement title. */
    title: string | null;
    /** Occurrence category, to take its prefix off the title. */
    category?: OccurrenceCategory | null;
    start_time?: string | null;
  };
  /** announcement_sent: how many received it (sent) of how many. */
  recipients?: { total: number; sent: number; pending: number };
}

/** "Atividade recente" of the home (FRONT #61): what happened lately, newest first. */
export async function getDashboardActivity(condominiumId: string, limit = 8) {
  const response = await apiRequest<{ status_code: number; data: DashboardActivityItem[] }>(
    `/v1/dashboard/activity?limit=${limit}`,
    { condoId: condominiumId }
  );
  return response.data;
}
