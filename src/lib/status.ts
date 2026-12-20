import type { Tone } from '@/components/ui/badgeVariants';
import type { AnnouncementRecipientStatus } from '../services/announcementService';
import type { OccurrenceEventType, OccurrencePriority, OccurrenceStatus } from '../services/occurrenceService';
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

/** Ponto de cada evento na linha do tempo da ocorrência; os demais eventos usam `brand`. */
export const OCCURRENCE_EVENT_TONE: Partial<Record<OccurrenceEventType, Tone>> = {
    internal_note: 'warning',
    notification_sent: 'success',
    notification_failed: 'danger',
    resident_info: 'info',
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
