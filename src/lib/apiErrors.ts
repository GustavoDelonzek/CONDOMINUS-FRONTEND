import { ApiError } from '../services/apiClient';

/**
 * Message for the panel from a failed API call. The API answers in English;
 * the known cases are mapped to Portuguese and anything else falls back to
 * the screen's own message.
 */
export function describeApiError(err: unknown, fallback: string): string {
    if (!(err instanceof ApiError)) return fallback;

    // Network failure: apiClient already writes it in Portuguese.
    if (err.status === 0) return err.message;
    // Rate limit still hit after the retries: apiClient's neutral message.
    if (err.status === 429) return err.message;
    if (err.status === 403) return 'Você não tem permissão para esta ação.';
    if (err.status === 404) return 'Registro não encontrado. Atualize a página e tente novamente.';
    if (err.status === 422) {
        if (err.message.startsWith('Invalid status transition')) {
            return 'Essa mudança de status não é mais permitida. Atualize a página e tente novamente.';
        }
        if (err.message.includes('no longer accepts public replies')) {
            return 'A ocorrência está encerrada e não aceita mais respostas ao morador.';
        }
        if (err.errors?.search) return 'A busca aceita no máximo 100 caracteres.';
        return 'Dados inválidos. Revise os campos e tente novamente.';
    }

    return fallback;
}

/**
 * Whether trying the same request again can work: no connection, rate limit
 * or a server failure. A refusal (403, 404, 422) would only fail again, so
 * the error toast offers "Tentar de novo" only for these (design-system §9.6).
 */
export function isRetryable(err: unknown): boolean {
    return err instanceof ApiError && (err.status === 0 || err.status === 429 || err.status >= 500);
}

/**
 * The first message of each field of a 422. The residents endpoints answer
 * these in Portuguese (#15), ready for the panel.
 */
export function fieldErrors(err: unknown): Record<string, string> {
    if (!(err instanceof ApiError) || err.status !== 422 || !err.errors) return {};
    const result: Record<string, string> = {};
    for (const [field, messages] of Object.entries(err.errors)) {
        if (messages[0]) result[field] = messages[0];
    }
    return result;
}
