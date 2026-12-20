import type { AnnouncementRecipientStatus, BackendAnnouncement } from '../services/announcementService';

/** Limits of the API (CONDOMINUS#17, StoreAnnouncementRequest). */
export const ANNOUNCEMENT_MAX_TITLE = 120;
export const ANNOUNCEMENT_MAX_BODY = 2000;

/** Lines the bot adds when it waits for the answer (most announcements). */
const CONFIRMATION_LINES = 'Responda 1 para confirmar a leitura.\nPara não receber mais comunicados, responda SAIR.';

/**
 * The message as the resident gets it on WhatsApp, the same text the API
 * sends (AnnouncementSender::text). "*...*" is bold on WhatsApp.
 */
export function announcementMessage(title: string, body: string, asksConfirmation = true) {
    const text = `*Comunicado do condomínio*\n*${title.trim()}*\n${body.trim()}`;
    return asksConfirmation ? `${text}\n\n${CONFIRMATION_LINES}` : text;
}

export const RECIPIENT_STATUS_LABELS: Record<AnnouncementRecipientStatus, string> = {
    pending: 'Na fila',
    sent: 'Enviado',
    failed: 'Falhou',
    opted_out: 'Pediu para sair',
};

export const RECIPIENT_STATUS_STYLES: Record<AnnouncementRecipientStatus, string> = {
    pending: 'bg-amber-50 text-amber-700',
    sent: 'bg-emerald-50 text-emerald-700',
    failed: 'bg-red-50 text-red-600',
    opted_out: 'bg-gray-100 text-gray-600',
};

/** Why a message failed, from the API's short code. */
export function recipientErrorLabel(error: string | null) {
    if (error === 'not_eligible') return 'Saiu do público antes do envio (sem telefone, unidade ou cadastro ativo).';
    return 'O WhatsApp não entregou a mensagem.';
}

/** "Todos os moradores" or "Bloco A". */
export function audienceLabel(announcement: Pick<BackendAnnouncement, 'audience' | 'block'>) {
    if (announcement.audience === 'block') return announcement.block ? announcement.block.name : 'Bloco removido';
    return 'Todos os moradores';
}

/** The sending is gradual (anti-ban of the WhatsApp number): what the syndic should expect. */
export const GRADUAL_SENDING_NOTICE =
    'O envio é gradual: uma pessoa por vez, com intervalo entre as mensagens, só entre 8h e 20h e com um limite de mensagens por dia. ' +
    'Em condomínios grandes pode levar mais de um dia. Isso protege o número do WhatsApp contra bloqueio.';
