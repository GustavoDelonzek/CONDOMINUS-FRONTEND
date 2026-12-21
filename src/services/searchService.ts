import { apiRequest } from './apiClient';
import type { OccurrenceCategory, OccurrencePriority, OccurrenceStatus } from './occurrenceService';
import type { ReservationStatus } from './reservationService';
import type { ResidentRelationship, ResidentRole, ResidentStatus } from './residentService';

/** Groups of the global search (FRONT #62); `all` searches every one. */
export type SearchScope = 'all' | 'residents' | 'units' | 'occurrences' | 'reservations';

export interface SearchUnit {
  id: string;
  number: string;
  floor: string | number | null;
  block: { id: string; name: string } | null;
}

export interface SearchResident {
  /** The membership (the id of the residents' screen). */
  id: string;
  user_id: string;
  name: string | null;
  role: ResidentRole;
  relationship: ResidentRelationship | null;
  relationship_label: string | null;
  status: ResidentStatus;
  /** "+55 11 9****-0101": never the full number. */
  phone_masked: string | null;
  unit: SearchUnit | null;
  /** "Bloco A - 101", or null without a unit (porter). */
  location: string | null;
}

export interface SearchUnitResult extends SearchUnit {
  location: string;
  residents_count: number;
  /** The first names of the active residents. */
  residents: string[];
}

export interface SearchOccurrence {
  id: string;
  /** "OC-12". */
  protocol: string;
  title: string | null;
  category: OccurrenceCategory | null;
  status: OccurrenceStatus;
  priority: OccurrencePriority;
  created_at: string | null;
  resident: { id: string; name: string | null } | null;
  /** "Bloco A - 101", "Unidade 101" or "Portaria". */
  location: string;
}

export interface SearchReservation {
  id: string;
  /** "RS-4". */
  protocol: string;
  status: ReservationStatus;
  start_time: string | null;
  end_time: string | null;
  common_area: { id: string; name: string } | null;
  resident: { id: string; name: string | null } | null;
  location: string | null;
}

export interface SearchGroup<T> {
  items: T[];
  /** There are more than the ones sent: the page of the group has the full search. */
  has_more: boolean;
}

export interface SearchResults {
  query: string;
  residents: SearchGroup<SearchResident>;
  units: SearchGroup<SearchUnitResult>;
  occurrences: SearchGroup<SearchOccurrence>;
  reservations: SearchGroup<SearchReservation>;
}

/**
 * Global search of the panel (⌘K, FRONT #62; CONDOMINUS GET /v1/search): residents by name or phone,
 * units ("B 402"), occurrences and reservations by protocol or text, a few of each, only of the
 * active condominium.
 */
export async function search(condominiumId: string, query: string, scope: SearchScope = 'all') {
  const params = new URLSearchParams({ q: query });
  if (scope !== 'all') params.set('scope', scope);
  const response = await apiRequest<{ status_code: number; data: SearchResults }>(`/v1/search?${params}`, {
    condoId: condominiumId,
  });
  return response.data;
}
