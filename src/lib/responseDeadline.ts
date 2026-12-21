import type { BackendOccurrence } from '../services/occurrenceService';
import type { Tone } from '@/components/ui/badgeVariants';
import { OCCURRENCE_RESPONSE_DEADLINE, type OccurrenceResponseDeadlineState } from './status';

/*
 * Prazo da primeira resposta de uma ocorrência (docs/design-system.md §9.8, FRONT #52).
 *
 * A API não tem prazo configurável por condomínio nem regra de SLA: o Relatório e o aviso
 * "Sem resposta" só olham `first_response_at`. O prazo é um padrão fixo, documentado aqui e no
 * design system, e todos os dados que ele usa (`created_at`, `first_response_at`, `status`) já
 * vêm na listagem. Prazo por condomínio é trabalho futuro.
 */

/** Horas que uma ocorrência aberta pode esperar a primeira resposta (pesquisa-2, §4). */
export const FIRST_RESPONSE_LIMIT_HOURS = 48;

/** Nas últimas horas do prazo o indicador passa de `neutral` para `warning`. */
export const DUE_SOON_HOURS = 12;

const HOUR = 3_600_000;

export interface ResponseDeadline {
    state: OccurrenceResponseDeadlineState;
    tone: Tone;
    /** Texto curto para a lista e o cabeçalho: "Responder em 5 h", "Atrasada há 2 dias". */
    label: string;
    /** Frase para o leitor de tela e a dica: diz também o prazo. */
    description: string;
    dueAt: Date;
}

/** "45 min", "5 h", "3 dias": a unidade maior que ainda cabe, arredondando para baixo. */
function compactDuration(ms: number) {
    const minutes = Math.max(1, Math.floor(ms / 60_000));
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 48) return `${hours} h`;
    const days = Math.floor(hours / 24);
    return `${days} dias`;
}

/**
 * Aberta ou em andamento e ainda sem nenhuma resposta ao morador. A API só grava
 * `first_response_at` quando a resposta chega ao morador (CONDOMINUS#95): resposta que falhou
 * no WhatsApp continua "Sem resposta"; sem canal (sem telefone) ou sem aviso, conta na hora.
 */
/** O que o prazo lê de uma ocorrência: a da listagem e o item pendente do Início (FRONT #61) servem. */
export type ResponseDeadlineSource = Pick<BackendOccurrence, 'created_at' | 'first_response_at' | 'status'>;

export function isAwaitingFirstResponse(occ: ResponseDeadlineSource) {
    return !occ.first_response_at && (occ.status === 'open' || occ.status === 'in_progress');
}

/** O prazo da primeira resposta, ou `null` quando a ocorrência já foi respondida ou terminou. */
export function responseDeadline(occ: ResponseDeadlineSource, now: number): ResponseDeadline | null {
    if (!isAwaitingFirstResponse(occ)) return null;
    const dueAt = new Date(new Date(occ.created_at).getTime() + FIRST_RESPONSE_LIMIT_HOURS * HOUR);
    const left = dueAt.getTime() - now;
    const state: OccurrenceResponseDeadlineState =
        left <= 0 ? 'overdue' : left <= DUE_SOON_HOURS * HOUR ? 'due_soon' : 'on_time';
    const info = OCCURRENCE_RESPONSE_DEADLINE[state];
    const span = compactDuration(Math.abs(left));
    const label = state === 'overdue' ? `Atrasada há ${span}` : `Responder em ${span}`;
    const limit = `prazo de ${FIRST_RESPONSE_LIMIT_HOURS} h para a primeira resposta`;
    const description =
        state === 'overdue'
            ? `${info.label}: sem resposta há mais de ${FIRST_RESPONSE_LIMIT_HOURS} h, atrasada há ${span}`
            : `${info.label}: responder em ${span} (${limit})`;
    return { state, tone: info.tone, label, description, dueAt };
}
