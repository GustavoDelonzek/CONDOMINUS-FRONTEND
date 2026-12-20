import { apiRequest, apiRequestBlob } from './apiClient';

export type OccurrenceStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type OccurrencePriority = 'low' | 'medium' | 'high';
export type OccurrenceCategory =
  | 'maintenance'
  | 'cleaning'
  | 'noise'
  | 'security'
  | 'leak'
  | 'common_areas'
  | 'service'
  | 'other';
export type OccurrenceSort = 'newest' | 'oldest';

/** Same fixed list as the backend (OccurrenceCategory). */
export const CATEGORY_LABELS: Record<OccurrenceCategory, string> = {
  maintenance: 'Manutenção',
  cleaning: 'Limpeza',
  noise: 'Barulho',
  security: 'Segurança',
  leak: 'Vazamento',
  common_areas: 'Áreas comuns',
  service: 'Atendimento',
  other: 'Outros',
};

export interface OccurrenceMedia {
  id: string;
  /** Authenticated route (CONDOMINUS#11): load it with fetchOccurrenceMedia, not as <img src>. */
  media_url: string;
  media_type: 'image' | 'video' | 'document' | 'audio';
  /** Type of the stored file (e.g. "image/jpeg"); null for older rows. */
  mime_type: string | null;
  uploaded_at: string | null;
}

export interface BackendOccurrence {
  id: string;
  number: number;
  /** "OC-42": the number the resident sees on WhatsApp. */
  protocol: string;
  condominium_id: string;
  category: OccurrenceCategory;
  category_label: string;
  title: string | null;
  channel: string | null;
  description: string | null;
  status: OccurrenceStatus;
  priority: OccurrencePriority;
  /** Statuses the panel may move to; the rule lives in the backend. */
  allowed_transitions: OccurrenceStatus[];
  /** Those of allowed_transitions that need close_reason: a direct close (CONDOMINUS#74). */
  transitions_requiring_reason: OccurrenceStatus[];
  admin_response: string | null;
  responded_at: string | null;
  first_response_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  /** null: registered by the porter, with no unit (CONDOMINUS#90). */
  unit_id: string | null;
  unit: { id: string; number: string; floor: string | null; block: { id: string; name: string } | null } | null;
  user_id: string;
  user: { id: string; full_name: string; phone_masked: string | null; email: string | null } | null;
  occurrence_media: OccurrenceMedia[];
  created_at: string;
  updated_at: string;
}

export type OccurrenceEventType =
  | 'created'
  | 'status_changed'
  | 'public_reply'
  | 'internal_note'
  | 'resident_info'
  | 'attachment_added'
  | 'notification_sent'
  | 'notification_failed';

export interface OccurrenceEvent {
  id: string;
  occurrence_id: string;
  type: OccurrenceEventType;
  visibility: 'public' | 'internal';
  actor_type: 'resident' | 'syndic' | 'system';
  actor: { id: string; full_name: string } | null;
  body: string | null;
  payload: Record<string, unknown>;
  created_at: string;
}

interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export type OccurrenceCloseReason = 'duplicate' | 'unfounded' | 'resolved_elsewhere' | 'other';

/** A reason for a direct close, in the order the panel shows them (CONDOMINUS#74). */
export interface CloseReasonOption {
  value: OccurrenceCloseReason;
  label: string;
  /** "other": the syndic must write the reason. */
  requires_note: boolean;
}

export interface OccurrenceListMeta extends PaginationMeta {
  /** Occurrences per status with every other filter applied. */
  counts: Record<OccurrenceStatus, number>;
  close_reasons: CloseReasonOption[];
}

interface OccurrenceListResponse {
  data: BackendOccurrence[];
  meta: OccurrenceListMeta;
}

interface OccurrenceResponse {
  data: BackendOccurrence;
}

interface OccurrenceEventListResponse {
  data: OccurrenceEvent[];
}

interface OccurrenceEventResponse {
  data: OccurrenceEvent;
}

export interface ListOccurrencesParams {
  status?: OccurrenceStatus;
  priority?: OccurrencePriority;
  category?: OccurrenceCategory;
  /** Days (YYYY-MM-DD) in the condominium's time zone, both inclusive. */
  dateFrom?: string;
  dateTo?: string;
  /** Protocol ("OC-42", "42") or text in the title/description. */
  search?: string;
  sort?: OccurrenceSort;
  page?: number;
  perPage?: number;
}

export interface UpdateOccurrencePayload {
  status: OccurrenceStatus;
  priority?: OccurrencePriority;
  admin_response?: string;
  notify_resident?: boolean;
  /** Required on the transitions in transitions_requiring_reason; ignored on the others. */
  close_reason?: OccurrenceCloseReason;
  /** Up to 500 characters; required when the reason is "other". */
  close_reason_note?: string;
}

export interface CreateOccurrenceEventPayload {
  type: 'public_reply' | 'internal_note';
  body: string;
  notify_resident?: boolean;
}

function toQueryString(params: ListOccurrencesParams) {
  const query = new URLSearchParams();
  if (params.status) query.set('status', params.status);
  if (params.priority) query.set('priority', params.priority);
  if (params.category) query.set('category', params.category);
  if (params.dateFrom) query.set('date_from', params.dateFrom);
  if (params.dateTo) query.set('date_to', params.dateTo);
  if (params.search?.trim()) query.set('search', params.search.trim());
  if (params.sort) query.set('sort', params.sort);
  query.set('per_page', String(params.perPage ?? 20));
  if (params.page) query.set('page', String(params.page));
  return query.toString();
}

export async function listOccurrences(condominiumId: string, params: ListOccurrencesParams = {}) {
  const response = await apiRequest<OccurrenceListResponse>(`/v1/occurrences?${toQueryString(params)}`, {
    condoId: condominiumId,
  });
  return { items: response.data, meta: response.meta };
}

/** Largest page the API serves (per_page max). */
const MAX_PER_PAGE = 100;
/** Pages read at most for the "Sem resposta" filter: 1,000 open occurrences. */
const MAX_UNANSWERED_PAGES = 10;

/**
 * Open occurrences with no reply yet (first_response_at null): the same rule
 * as the menu badge, pending.occurrences.total of the summary (FRONT #30).
 * The listing has no such filter, so the open ones are read with the other
 * filters and the sort applied, and filtered and paginated here.
 */
export async function listUnansweredOccurrences(
  condominiumId: string,
  params: Omit<ListOccurrencesParams, 'status'> = {}
) {
  const perPage = params.perPage ?? 20;
  const page = params.page ?? 1;
  // Keyed by id: a row created or answered between two page reads shifts the
  // pages, so the same occurrence can come back on the next one.
  const byId = new Map<string, BackendOccurrence>();
  let first: OccurrenceListMeta | null = null;
  for (let fetchPage = 1; fetchPage <= MAX_UNANSWERED_PAGES; fetchPage++) {
    const { items, meta } = await listOccurrences(condominiumId, {
      ...params,
      status: 'open',
      page: fetchPage,
      perPage: MAX_PER_PAGE,
    });
    first ??= meta;
    for (const o of items) {
      if (o.status === 'open' && !o.first_response_at && !byId.has(o.id)) byId.set(o.id, o);
    }
    if (meta.current_page >= meta.last_page) break;
  }
  const unanswered = [...byId.values()];
  const meta: OccurrenceListMeta = {
    ...(first as OccurrenceListMeta),
    current_page: page,
    last_page: Math.max(1, Math.ceil(unanswered.length / perPage)),
    per_page: perPage,
    total: unanswered.length,
  };
  return { items: unanswered.slice((page - 1) * perPage, page * perPage), meta };
}

export async function updateOccurrence(condominiumId: string, id: string, payload: UpdateOccurrencePayload) {
  const response = await apiRequest<OccurrenceResponse>(`/v1/occurrences/${id}`, {
    method: 'PATCH',
    body: payload,
    condoId: condominiumId,
  });
  return response.data;
}

/** Timeline of the occurrence, oldest first, internal notes included. */
export async function listOccurrenceEvents(condominiumId: string, id: string) {
  const response = await apiRequest<OccurrenceEventListResponse>(`/v1/occurrences/${id}/events`, {
    condoId: condominiumId,
  });
  return response.data;
}

/** Public reply (the resident is told by default) or internal note. */
export async function createOccurrenceEvent(condominiumId: string, id: string, payload: CreateOccurrenceEventPayload) {
  const response = await apiRequest<OccurrenceEventResponse>(`/v1/occurrences/${id}/events`, {
    method: 'POST',
    body: payload,
    condoId: condominiumId,
  });
  return response.data;
}

/**
 * The file of an attachment, through the authenticated route. The path is
 * built from the ids (not media_url, an absolute URL of the API's own host)
 * so it follows VITE_API_URL like every other call.
 */
export async function fetchOccurrenceMedia(condominiumId: string, occurrenceId: string, mediaId: string) {
  return apiRequestBlob(`/v1/occurrences/${occurrenceId}/media/${mediaId}`, { condoId: condominiumId });
}
