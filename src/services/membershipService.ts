import { apiRequest } from './apiClient';
import type { BackendMembership } from './authService';

export interface UpdateMembershipPayload {
  notify_new_occurrences: boolean;
}

interface MembershipResponse {
  data: BackendMembership;
}

/** The syndic's own settings on a membership, e.g. the warning of new occurrences (CONDOMINUS#73). */
export async function updateMembership(condominiumId: string, id: string, payload: UpdateMembershipPayload) {
  const response = await apiRequest<MembershipResponse>(`/v1/memberships/${id}`, {
    method: 'PATCH',
    body: payload,
    condoId: condominiumId,
  });
  return response.data;
}
