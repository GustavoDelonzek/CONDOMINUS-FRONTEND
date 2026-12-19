import { apiRequest } from './apiClient';

export type WhatsAppInstanceStatus = 'not_configured' | 'connecting' | 'open' | 'close';

export interface WhatsAppInstanceStatusResponse {
  status_code: number;
  status: WhatsAppInstanceStatus;
  phone_number_connected: string | null;
}

export interface WhatsAppConnectResponse {
  status_code: number;
  status: WhatsAppInstanceStatus;
  qrcode: string | null;
}

export type MessageDirection = 'inbound' | 'outbound';

export interface BackendMessageLog {
  id: string;
  direction: MessageDirection;
  content: string;
  media_url: string | null;
  /** Masked by the API (#6), e.g. "+55 41 9****-8888". */
  phone_masked: string | null;
  user: { id: string; full_name: string } | null;
  created_at: string;
}

interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

interface MessageLogListResponse {
  status_code: number;
  data: BackendMessageLog[];
  meta: PaginationMeta;
}

export async function getInstanceStatus(condominiumId: string) {
  return apiRequest<WhatsAppInstanceStatusResponse>('/v1/whatsapp/instance', {
    condoId: condominiumId,
  });
}

export async function connectInstance(condominiumId: string) {
  return apiRequest<WhatsAppConnectResponse>('/v1/whatsapp/instance', {
    method: 'POST',
    condoId: condominiumId,
  });
}

export async function listMessages(condominiumId: string, perPage = 50) {
  const response = await apiRequest<MessageLogListResponse>(`/v1/whatsapp/messages?per_page=${perPage}`, {
    condoId: condominiumId,
  });
  return { items: response.data, meta: response.meta };
}

export type InviteLinkStatus = 'ok' | 'not_configured' | 'not_connected';

export interface InviteLinkResponse {
  status_code: number;
  status: InviteLinkStatus;
  /** E.164 number connected to the bot; null until it is known. */
  phone_number: string | null;
  /** https://wa.me/<number>?text=<text>; null when there is no number. */
  link: string | null;
  /** The first message, pre-filled for the resident. */
  text: string;
}

/** The wa.me link of the condominium's bot, for the QR poster (#44). */
export async function getInviteLink(condominiumId: string) {
  return apiRequest<InviteLinkResponse>('/v1/whatsapp/invite-link', {
    condoId: condominiumId,
  });
}
