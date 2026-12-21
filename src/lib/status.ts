import type { Tone } from '@/components/ui/badgeVariants';
import type { AnnouncementRecipientStatus } from '../services/announcementService';
import type { OccurrenceEventType, OccurrencePriority, OccurrenceStatus } from '../services/occurrenceService';
import type { NotificationKind } from '../services/notificationService';
import type { ReservationStatus } from '../services/reservationService';
import type { ResidentOnboardingStatus, ResidentRelationship, ResidentRole, ResidentStatus } from '../services/residentService';

/*
 * Fonte única de enum → { label, tone } (docs/design-system.md §3.4). As telas e o Relatório leem
 * daqui; nenhuma página guarda mapa próprio de rótulo ou cor de status. A cor sai do `tone` pela
 * `Badge` (ou por `softToneClasses`), nunca de uma família crua do Tailwind.
 *
 * Significado fixo dos tons: brand = seleção/ação; danger = erro, desconectado, ocupado;
 * warning = precisa de atenção, aguardando decisão; success = concluído, aprovado, conectado;
 * info = em andamento; neutral = encerrado, inativo, categoria.
 */

export interface StatusInfo {
    label: string;
    tone: Tone;
}

/** Rótulo de um valor que pode não estar no mapa (ex.: payload de evento vindo da API). */
export function statusLabel<K extends string>(map: Record<K, StatusInfo>, value: unknown): string {
    return typeof value === 'string' && value in map ? map[value as K].label : String(value);
}

// Ocorrências

export const OCCURRENCE_STATUS: Record<OccurrenceStatus, StatusInfo> = {
    open: { label: 'Aberta', tone: 'warning' },
    in_progress: { label: 'Em andamento', tone: 'info' },
    resolved: { label: 'Resolvida', tone: 'success' },
    closed: { label: 'Encerrada', tone: 'neutral' },
};

export const OCCURRENCE_PRIORITY: Record<OccurrencePriority, StatusInfo> = {
    low: { label: 'Baixa', tone: 'neutral' },
    medium: { label: 'Média', tone: 'warning' },
    high: { label: 'Alta', tone: 'danger' },
};

/** Tom dos eventos da conversa da ocorrência que não são balão (aviso enviado ou que falhou, nota). */
export const OCCURRENCE_EVENT_TONE: Partial<Record<OccurrenceEventType, Tone>> = {
    internal_note: 'warning',
    notification_sent: 'success',
    notification_failed: 'danger',
};

/** Prazo da primeira resposta (`lib/responseDeadline.ts`): a urgência sobe de `neutral` para `danger`. */
export type OccurrenceResponseDeadlineState = 'on_time' | 'due_soon' | 'overdue';

export const OCCURRENCE_RESPONSE_DEADLINE: Record<OccurrenceResponseDeadlineState, StatusInfo> = {
    on_time: { label: 'No prazo', tone: 'neutral' },
    due_soon: { label: 'Prazo perto do fim', tone: 'warning' },
    overdue: { label: 'Prazo estourado', tone: 'danger' },
};

// Reservas

export const RESERVATION_STATUS: Record<ReservationStatus, StatusInfo> = {
    pending: { label: 'Aguardando aprovação', tone: 'warning' },
    confirmed: { label: 'Confirmado', tone: 'success' },
    denied: { label: 'Recusado', tone: 'danger' },
    canceled: { label: 'Cancelado', tone: 'neutral' },
    completed: { label: 'Concluído', tone: 'neutral' },
    expired: { label: 'Expirado', tone: 'neutral' },
    blocked: { label: 'Bloqueado', tone: 'neutral' },
};

/**
 * Barra de disponibilidade do dia: a reserva selecionada é sempre `brand` (§3.4). As outras dizem
 * se o horário está ocupado (`danger`), pode entrar em conflito (`warning`) ou voltou a ficar livre
 * (`neutral`).
 */
export const RESERVATION_AVAILABILITY_TONE: Record<ReservationStatus, Tone> = {
    pending: 'warning',
    confirmed: 'danger',
    blocked: 'danger',
    denied: 'neutral',
    canceled: 'neutral',
    completed: 'neutral',
    expired: 'neutral',
};

/**
 * Calendário semanal da área (#53), como no Google Calendar e no Cal.com: a reserva confirmada é o
 * evento da agenda (`brand`), a pendente pede decisão (`warning`) e a concluída ou o bloqueio só
 * ocupam o horário (`neutral`). Recusada, cancelada e expirada liberam o horário e não aparecem.
 * O rótulo continua o de `RESERVATION_STATUS`: a cor nunca é o único sinal.
 */
export const RESERVATION_CALENDAR_TONE: Partial<Record<ReservationStatus, Tone>> = {
    pending: 'warning',
    confirmed: 'brand',
    completed: 'neutral',
    blocked: 'neutral',
};

// Áreas comuns

/** Só a inativa ganha badge na lista. */
export const COMMON_AREA_STATUS: Record<'active' | 'inactive', StatusInfo> = {
    active: { label: 'Ativa', tone: 'success' },
    inactive: { label: 'Inativa', tone: 'neutral' },
};

// WhatsApp

/**
 * O que a tela do WhatsApp mostra (FRONT #22). "open" só quando o provedor confirmou agora; um
 * "open" antigo é "unconfirmed", nunca "Conectado".
 */
export type WhatsAppConnectionView = 'not_configured' | 'connecting' | 'open' | 'close' | 'unconfirmed';

export const WHATSAPP_CONNECTION: Record<WhatsAppConnectionView, StatusInfo> = {
    not_configured: { label: 'Não configurado', tone: 'neutral' },
    connecting: { label: 'Conectando', tone: 'warning' },
    open: { label: 'Conectado', tone: 'success' },
    close: { label: 'Desconectado', tone: 'danger' },
    unconfirmed: { label: 'Não confirmado', tone: 'warning' },
};

// Moradores

/** Vínculo com a unidade e porteiro: categoria, então `neutral`. */
export const RESIDENT_RELATIONSHIP: Record<ResidentRelationship, StatusInfo> = {
    owner: { label: 'Proprietário', tone: 'neutral' },
    tenant: { label: 'Inquilino', tone: 'neutral' },
    dependent: { label: 'Dependente', tone: 'neutral' },
};

export const RESIDENT_ROLE: Record<ResidentRole, StatusInfo> = {
    resident: { label: 'Morador', tone: 'neutral' },
    porter: { label: 'Porteiro', tone: 'neutral' },
};

export const RESIDENT_STATUS: Record<ResidentStatus, StatusInfo> = {
    active: { label: 'Ativo', tone: 'success' },
    inactive: { label: 'Inativo', tone: 'neutral' },
};

/** Cadastro pelo bot (CONDOMINUS#44). Só `disputed` aparece na lista hoje. */
export const RESIDENT_ONBOARDING: Record<ResidentOnboardingStatus, StatusInfo> = {
    pending: { label: 'Aguardando confirmação', tone: 'info' },
    confirmed: { label: 'Confirmou a unidade', tone: 'success' },
    disputed: { label: 'Contestou a unidade', tone: 'warning' },
};

// Comunicados

export const ANNOUNCEMENT_RECIPIENT_STATUS: Record<AnnouncementRecipientStatus, StatusInfo> = {
    pending: { label: 'Na fila', tone: 'info' },
    sent: { label: 'Enviado', tone: 'success' },
    failed: { label: 'Falhou', tone: 'danger' },
    opted_out: { label: 'Pediu para sair', tone: 'neutral' },
};

// Notificações do sino (FRONT #58)

/**
 * Tipo de notificação → `label` (a ação que ela oferece, verbo no início) e `tone` (o círculo do
 * ícone). Pede ação: nova ocorrência e reserva pedida em `warning` (aguardando o síndico); resposta do
 * morador em `brand` (conversa); comunicado entregue em `success`; reserva concluída ou cancelada em
 * `neutral` (só informa).
 */
export const NOTIFICATION_KIND: Record<NotificationKind, StatusInfo> = {
    occurrence_created: { label: 'Abrir ocorrência', tone: 'warning' },
    occurrence_resident_replied: { label: 'Responder', tone: 'brand' },
    reservation_requested: { label: 'Ver reserva', tone: 'warning' },
    reservation_completed: { label: 'Ver reserva', tone: 'neutral' },
    reservation_canceled: { label: 'Ver reserva', tone: 'neutral' },
    announcement_sent: { label: 'Ver entregas', tone: 'success' },
};
