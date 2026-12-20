import { apiRequest } from './apiClient';
import type { BookingRules } from './commonAreaService';

/**
 * expired: a pending one nobody decided in time; blocked: the syndic blocked
 * the area for the period (no unit, no resident).
 */
export type ReservationStatus =
  | 'pending'
  | 'confirmed'
  | 'canceled'
  | 'completed'
  | 'denied'
  | 'expired'
  | 'blocked';

/** The last notice to the resident about the reservation. */
export interface ReservationNotification {
  status: 'queued' | 'sent' | 'failed' | 'received';
  /** Why it failed, when it did. */
  reason: 'no_instance' | 'send_failed' | null;
  created_at: string;
  updated_at: string;
}

export interface BackendReservation {
  id: string;
  number: number;
  /** "RS-17": the number the resident sees on WhatsApp. */
  protocol: string;
  condominium_id: string;
  common_area_id: string;
  common_area: { id: string; name: string; capacity: number | null; booking_rules: BookingRules | null } | null;
  /** Null for a block of the area. */
  unit_id: string | null;
  /** `block` only if the API sends it; the screen falls back to the units list (#23). */
  unit: { id: string; number: string; floor: string | null; block?: { id: string; name: string } | null } | null;
  user_id: string | null;
  user: { id: string; full_name: string; phone_masked: string | null } | null;
  start_time: string;
  end_time: string;
  status: ReservationStatus;
  notes: string | null;
  /** Decision of the syndic; for a block, its reason. */
  decided_at: string | null;
  decided_by: string | null;
  decision_reason: string | null;
  canceled_at: string | null;
  canceled_by: string | null;
  cancel_reason: string | null;
  resident_notification?: ReservationNotification | null;
  created_at: string;
  updated_at: string;
}

interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface ReservationListMeta extends PaginationMeta {
  /** Reservations per status with every other filter applied. */
  counts: Partial<Record<ReservationStatus, number>>;
}

interface ReservationListResponse {
  data: BackendReservation[];
  meta: ReservationListMeta;
}

interface ReservationResponse {
  status_code: number;
  data: BackendReservation;
}

export interface ListReservationsParams {
  status?: ReservationStatus;
  commonAreaId?: string;
  /** Days of the reservation (YYYY-MM-DD) in the condominium's time zone, both inclusive. */
  dateFrom?: string;
  dateTo?: string;
  /**
   * Reservations whose period overlaps these days (YYYY-MM-DD, condominium's
   * time zone, both inclusive), including those that start before or end after
   * them. Both ends go together: one alone leaves the other side open.
   */
  overlaps?: { from: string; to: string };
  /** Protocol ("RS-17", "17") or unit number. */
  search?: string;
  /** By the date of the reservation: newest (default) or oldest first. */
  sort?: 'newest' | 'oldest';
  page?: number;
  perPage?: number;
}

function toQueryString(params: ListReservationsParams) {
  const query = new URLSearchParams();
  if (params.status) query.set('status', params.status);
  if (params.commonAreaId) query.set('common_area_id', params.commonAreaId);
  if (params.dateFrom) query.set('date_from', params.dateFrom);
  if (params.dateTo) query.set('date_to', params.dateTo);
  if (params.overlaps) {
    query.set('overlaps_from', params.overlaps.from);
    query.set('overlaps_to', params.overlaps.to);
  }
  if (params.search?.trim()) query.set('search', params.search.trim());
  if (params.sort) query.set('sort', params.sort);
  query.set('per_page', String(params.perPage ?? 20));
  if (params.page) query.set('page', String(params.page));
  return query.toString();
}

export async function listReservations(condominiumId: string, params: ListReservationsParams = {}) {
  const response = await apiRequest<ReservationListResponse>(`/v1/reservations?${toQueryString(params)}`, {
    condoId: condominiumId,
  });
  return { items: response.data, meta: response.meta };
}

export async function updateReservationStatus(
  condominiumId: string,
  id: string,
  status: 'confirmed' | 'denied' | 'canceled' | 'completed',
  /** Shown to the resident; required to deny. */
  reason?: string,
) {
  const trimmed = reason?.trim();
  const response = await apiRequest<ReservationResponse>(`/v1/reservations/${id}`, {
    method: 'PATCH',
    body: trimmed ? { status, reason: trimmed } : { status },
    condoId: condominiumId,
  });
  return response.data;
}

export interface CreateReservationPayload {
  common_area_id: string;
  unit_id: string;
  /** The resident who asked; when missing, the API picks a resident of the unit. */
  user_id?: string;
  /** Start and end of one free period, as GET /common-areas/{id}/availability returns them. */
  start_time: string;
  end_time: string;
  notes?: string;
}

/**
 * A reservation made by the syndic (#31): confirmed at once. A broken rule
 * (period taken, monthly limit, advance) comes back as a 422 with a `code`
 * and the message in Portuguese.
 */
export async function createReservation(condominiumId: string, payload: CreateReservationPayload) {
  const response = await apiRequest<ReservationResponse>('/v1/reservations', {
    method: 'POST',
    body: payload,
    condoId: condominiumId,
  });
  return response.data;
}
