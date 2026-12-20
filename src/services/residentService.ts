import { apiRequest } from './apiClient';

/** Roles managed in the residents screen (the syndic is not one of them). */
export type ResidentRole = 'resident' | 'porter';
export type ResidentRelationship = 'owner' | 'tenant' | 'dependent';
export type ResidentStatus = 'active' | 'inactive';
export type ResidentOnboardingStatus = 'pending' | 'confirmed' | 'disputed';

/** A resident or porter: a membership of the condominium (#15). */
export interface BackendResident {
  id: string;
  user_id: string;
  full_name: string;
  /** "+55 11 9****-1234": the list shows only this. */
  phone_masked: string | null;
  /** Full E.164 number: only in the detail and in the answer to a save. */
  phone_number?: string | null;
  role: ResidentRole;
  relationship: ResidentRelationship | null;
  relationship_label: string | null;
  status: ResidentStatus;
  starts_at: string | null;
  ends_at: string | null;
  unit_id: string | null;
  unit: {
    id: string;
    number: string;
    floor: string | null;
    block: { id: string; name: string } | null;
  } | null;
  /** Bot onboarding (CONDOMINUS#44): "disputed" = the person said the unit is not theirs. */
  onboarding?: {
    status: ResidentOnboardingStatus;
    unit_confirmed_at: string | null;
    unit_disputed_at: string | null;
  };
  created_at: string;
  updated_at: string;
}

export interface ResidentListMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  counts: Record<ResidentStatus, number>;
}

interface ResidentListResponse {
  status_code: number;
  data: BackendResident[];
  meta: ResidentListMeta;
}

interface ResidentResponse {
  status_code: number;
  data: BackendResident;
}

interface CreateResidentResponse extends ResidentResponse {
  meta: {
    user_already_existed: boolean;
    notice: string | null;
    phone_warning: string | null;
  };
}

export interface ListResidentsParams {
  search?: string;
  status?: ResidentStatus;
  role?: ResidentRole;
  unitId?: string;
  page?: number;
  perPage?: number;
}

export interface ResidentPayload {
  full_name: string;
  phone?: string;
  role: ResidentRole;
  unit_id: string | null;
  relationship: ResidentRelationship | null;
}

export async function listResidents(condominiumId: string, params: ListResidentsParams = {}) {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.status) query.set('status', params.status);
  if (params.role) query.set('role', params.role);
  if (params.unitId) query.set('unit_id', params.unitId);
  query.set('per_page', String(params.perPage ?? 15));
  if (params.page) query.set('page', String(params.page));

  const response = await apiRequest<ResidentListResponse>(`/v1/residents?${query.toString()}`, {
    condoId: condominiumId,
  });
  return { items: response.data, meta: response.meta };
}

/** The detail, with the full phone number. */
export async function getResident(condominiumId: string, id: string) {
  const response = await apiRequest<ResidentResponse>(`/v1/residents/${id}`, { condoId: condominiumId });
  return response.data;
}

export async function createResident(condominiumId: string, payload: ResidentPayload) {
  // A porter has no unit: the API refuses unit_id and relationship for one.
  const body =
    payload.role === 'porter'
      ? { full_name: payload.full_name, phone: payload.phone, role: payload.role }
      : payload;
  const response = await apiRequest<CreateResidentResponse>('/v1/residents', {
    method: 'POST',
    body,
    condoId: condominiumId,
  });
  return { resident: response.data, meta: response.meta };
}

/** Partial edit; send `phone` only when it changed. */
export async function updateResident(
  condominiumId: string,
  id: string,
  payload: Partial<ResidentPayload> & { status?: ResidentStatus },
) {
  const response = await apiRequest<ResidentResponse>(`/v1/residents/${id}`, {
    method: 'PUT',
    body: payload,
    condoId: condominiumId,
  });
  return response.data;
}

/** DELETE does not erase: the link ends and stays as history. */
export async function deactivateResident(condominiumId: string, id: string) {
  const response = await apiRequest<ResidentResponse>(`/v1/residents/${id}`, {
    method: 'DELETE',
    condoId: condominiumId,
  });
  return response.data;
}

export async function reactivateResident(condominiumId: string, id: string) {
  return updateResident(condominiumId, id, { status: 'active' });
}

// CSV import (#15): the same file goes to the preview and then to the commit.

export type ImportRowStatus = 'ok' | 'warning' | 'error';
export type ImportRowAction = 'create' | 'update' | 'ignore' | null;

export interface ImportRow {
  /** Line in the file (the header is line 1). */
  line: number;
  data: { nome: string; telefone: string; bloco: string; unidade: string; vinculo: string };
  status: ImportRowStatus;
  action: ImportRowAction;
  messages: string[];
}

export interface ImportReport {
  applied: boolean;
  summary: {
    total: number;
    ok: number;
    warning: number;
    error: number;
    create: number;
    update: number;
    ignore: number;
  };
  rows: ImportRow[];
}

async function sendImport(condominiumId: string, step: 'preview' | 'commit', file: File) {
  const form = new FormData();
  form.append('file', file);
  const response = await apiRequest<{ status_code: number; data: ImportReport }>(`/v1/residents/import/${step}`, {
    method: 'POST',
    body: form,
    condoId: condominiumId,
  });
  return response.data;
}

/** What the import would do, line by line. Writes nothing. */
export function previewImport(condominiumId: string, file: File) {
  return sendImport(condominiumId, 'preview', file);
}

/** Applies the lines without errors; sending the same file twice changes nothing. */
export function commitImport(condominiumId: string, file: File) {
  return sendImport(condominiumId, 'commit', file);
}

/** Every resident matching the filters, page after page (the API gives 100 at most). */
export async function listAllResidents(
  condominiumId: string,
  params: Omit<ListResidentsParams, 'page' | 'perPage'> = {},
) {
  const first = await listResidents(condominiumId, { ...params, perPage: 100, page: 1 });
  const residents = [...first.items];
  for (let page = 2; page <= first.meta.last_page; page++) {
    residents.push(...(await listResidents(condominiumId, { ...params, perPage: 100, page })).items);
  }
  return residents;
}

/**
 * Full phone of the person behind an occurrence (FRONT #28). The occurrence
 * brings only the masked number and the user/unit ids, so the link is found
 * among the residents of that unit (the active one first) and its detail,
 * which carries the full number for the syndic, is read. Null when the
 * person has no link to that unit any more or no phone. Without a unit the
 * occurrence came from the porter (#90): their porter link is read instead.
 */
export async function findResidentPhone(condominiumId: string, unitId: string | null, userId: string) {
  const filters: Omit<ListResidentsParams, 'page' | 'perPage'> = unitId ? { unitId, role: 'resident' } : { role: 'porter' };
  const links = (await listAllResidents(condominiumId, filters)).filter(
    (r) => r.user_id === userId,
  );
  const link = links.find((r) => r.status === 'active') ?? links[0];
  if (!link) return null;
  return (await getResident(condominiumId, link.id)).phone_number ?? null;
}
