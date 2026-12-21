import { apiRequest } from './apiClient';

/** What happened (CONDOMINUS, FRONT #58). The panel picks the icon, the action and the address from it. */
export type NotificationKind =
  | 'occurrence_created'
  | 'occurrence_resident_replied'
  | 'reservation_requested'
  | 'reservation_completed'
  | 'reservation_canceled'
  | 'announcement_sent';

/** What the notification's action opens. */
export interface NotificationSubject {
  type: 'occurrence' | 'reservation' | 'announcement';
  id: string;
  /** "OC-12", "RS-7"; absent for announcements. */
  protocol?: string | null;
}

export interface PanelNotification {
  id: string;
  kind: NotificationKind;
  /** Written when it happened ("Nova ocorrência OC-12"). */
  title: string;
  body: string;
  subject: NotificationSubject | null;
  /** Numbers of the event (e.g. `{ sent, total }` of an announcement). */
  extra: Record<string, number> | null;
  read_at: string | null;
  created_at: string;
}

export interface NotificationListMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

interface NotificationListResponse {
  data: PanelNotification[];
  meta: NotificationListMeta;
  /** Unread notifications of the user in the condominium (all pages). */
  unread: number;
}

/** The user's notifications about the condominium, newest first. */
export async function listNotifications(
  condominiumId: string,
  params: { unread?: boolean; page?: number; perPage?: number } = {}
) {
  const query = new URLSearchParams();
  query.set('per_page', String(params.perPage ?? 20));
  if (params.page) query.set('page', String(params.page));
  if (params.unread) query.set('unread', '1');

  const response = await apiRequest<NotificationListResponse>(`/v1/notifications?${query.toString()}`, {
    condoId: condominiumId,
  });
  return { items: response.data, meta: response.meta, unread: response.unread };
}

export async function markNotificationRead(condominiumId: string, id: string) {
  const response = await apiRequest<{ data: PanelNotification }>(`/v1/notifications/${id}/read`, {
    method: 'PATCH',
    condoId: condominiumId,
  });
  return response.data;
}

export async function markAllNotificationsRead(condominiumId: string) {
  const response = await apiRequest<{ data: { marked: number; unread: number } }>('/v1/notifications/read-all', {
    method: 'POST',
    condoId: condominiumId,
  });
  return response.data;
}
