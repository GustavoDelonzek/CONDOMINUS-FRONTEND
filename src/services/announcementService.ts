import { apiRequest } from './apiClient';

/** Who receives an announcement (CONDOMINUS#17): everyone, or the residents of one block. */
export type AnnouncementAudience = 'all' | 'block';

/**
 * Where the announcement stands for one person. "sent" is handed to the
 * WhatsApp; "opted_out" sent PARAR (or SAIR right after one) to stop the announcements.
 */
export type AnnouncementRecipientStatus = 'pending' | 'sent' | 'failed' | 'opted_out';

export interface AnnouncementCounts {
  total: number;
  pending: number;
  sent: number;
  failed: number;
  opted_out: number;
  confirmed: number;
}

export interface AnnouncementRecipient {
  id: string;
  user_id: string;
  full_name: string | null;
  /** "+55 11 9****-1234": the panel never gets the full number here. */
  phone_masked: string | null;
  units: { id: string; number: string; block: string | null }[];
  status: AnnouncementRecipientStatus;
  /** Short code of a failure: "not_eligible", "send_failed". */
  error: string | null;
  /** The bot asked for "1" to confirm the reading. */
  confirmation_requested: boolean;
  sent_at: string | null;
  confirmed_at: string | null;
}

export interface BackendAnnouncement {
  id: string;
  title: string;
  body: string;
  audience: AnnouncementAudience;
  block: { id: string; name: string } | null;
  author?: { id: string; full_name: string } | null;
  counts: AnnouncementCounts;
  /** Only in the detail and in the answer to the creation. */
  recipients?: AnnouncementRecipient[];
  created_at: string;
}

export interface AnnouncementListMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

interface AnnouncementListResponse {
  data: BackendAnnouncement[];
  meta: AnnouncementListMeta;
}

interface AnnouncementResponse {
  data: BackendAnnouncement;
}

export interface AnnouncementPayload {
  title: string;
  body: string;
  audience: AnnouncementAudience;
  /** Only for audience "block". */
  block_id?: string;
}

/** Most recent first. */
export async function listAnnouncements(condominiumId: string, params: { page?: number; perPage?: number } = {}) {
  const query = new URLSearchParams();
  query.set('per_page', String(params.perPage ?? 15));
  if (params.page) query.set('page', String(params.page));

  const response = await apiRequest<AnnouncementListResponse>(`/v1/announcements?${query.toString()}`, {
    condoId: condominiumId,
  });
  return { items: response.data, meta: response.meta };
}

/** The detail, with every recipient. */
export async function getAnnouncement(condominiumId: string, id: string) {
  const response = await apiRequest<AnnouncementResponse>(`/v1/announcements/${id}`, { condoId: condominiumId });
  return response.data;
}

/**
 * Creates the announcement and starts its gradual sending. 422 with code
 * ANNOUNCEMENT_DAILY_LIMIT or ANNOUNCEMENT_NO_RECIPIENTS, worded in Portuguese.
 */
export async function createAnnouncement(condominiumId: string, payload: AnnouncementPayload) {
  const response = await apiRequest<AnnouncementResponse>('/v1/announcements', {
    method: 'POST',
    body: payload,
    condoId: condominiumId,
  });
  return response.data;
}
