import { apiRequest } from './apiClient';

/** A fixed period of the area (#41), times as HH:MM in the condominium's zone; an end not after the start ends the next day. */
export interface BookingSlot {
  label: string;
  start: string;
  end: string;
}

export interface BookingRules {
  /** Fixed periods; none means one, "Dia inteiro", from opens_at to closes_at. */
  slots?: BookingSlot[] | null;
  opens_at?: string | null;
  closes_at?: string | null;
  min_advance_hours?: number | null;
  /** Days ahead a reservation can be made (API default 60). */
  max_advance_days?: number | null;
  /** Hours before the start until which the resident can cancel (API default 48). */
  cancel_until_hours?: number | null;
  /** Not used since #41 (the slot sets the length); kept only so it is not lost. */
  max_duration_hours?: number | null;
  max_reservations_per_unit_per_month?: number | null;
  requires_approval?: boolean | null;
  fee?: number | null;
}

export interface BackendCommonArea {
  id: string;
  name: string;
  capacity: number | null;
  photo_url: string | null;
  booking_rules: BookingRules | null;
  is_active: boolean;
  condominium_id: string;
  created_at: string;
  updated_at: string;
}

interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

interface CommonAreaListResponse {
  status_code: number;
  data: BackendCommonArea[];
  meta: PaginationMeta;
}

interface CommonAreaResponse {
  status_code: number;
  data: BackendCommonArea;
}

export async function listCommonAreas(condominiumId: string, perPage = 15) {
  const response = await apiRequest<CommonAreaListResponse>(`/v1/common-areas?per_page=${perPage}`, {
    condoId: condominiumId,
  });
  return { items: response.data, meta: response.meta };
}

export async function createCommonArea(condominiumId: string, name: string) {
  const response = await apiRequest<CommonAreaResponse>('/v1/common-areas', {
    method: 'POST',
    body: { name, condominium_id: condominiumId },
    condoId: condominiumId,
  });
  return response.data;
}

export async function updateCommonArea(
  condominiumId: string,
  id: string,
  payload: { name: string; capacity?: number | null; booking_rules?: BookingRules },
) {
  const response = await apiRequest<CommonAreaResponse>(`/v1/common-areas/${id}`, {
    method: 'PUT',
    body: payload,
    condoId: condominiumId,
  });
  return response.data;
}

export async function deleteCommonArea(condominiumId: string, id: string) {
  await apiRequest(`/v1/common-areas/${id}`, { method: 'DELETE', condoId: condominiumId });
}

/** A free period of the area, in the condominium's time zone (ISO 8601 with offset). */
export interface AvailabilitySlot {
  /** "Noite", "Dia inteiro". */
  label: string;
  start_time: string;
  end_time: string;
}

export interface AvailabilityDay {
  /** YYYY-MM-DD in the condominium's time zone. */
  date: string;
  slots: AvailabilitySlot[];
}

interface AvailabilityResponse {
  /** Only days with a free period, in order. */
  data: AvailabilityDay[];
  meta: { from: string; to: string; timezone: string };
}

/**
 * Free periods of the area for a reservation made now (#41). Days are
 * YYYY-MM-DD in the condominium's time zone; without `from`, from today.
 * The API takes at most 62 days per call.
 */
export async function getAvailability(condominiumId: string, id: string, range: { from?: string; to?: string } = {}) {
  const query = new URLSearchParams();
  if (range.from) query.set('from', range.from);
  if (range.to) query.set('to', range.to);
  const qs = query.toString();
  const response = await apiRequest<AvailabilityResponse>(
    `/v1/common-areas/${id}/availability${qs ? `?${qs}` : ''}`,
    { condoId: condominiumId },
  );
  return { days: response.data, meta: response.meta };
}
