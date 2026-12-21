import { toast as sonner } from 'sonner';

/*
 * Retorno de ação em toast (docs/design-system.md §9.6). As telas usam este módulo, não o `sonner`
 * direto, para as durações e o texto de "Tentar de novo" serem um só.
 */

/** Ação concluída: some em 4 s (§9.6). */
const SUCCESS_MS = 4_000;
/** Erro e aviso pedem leitura (mensagem da API, o que fazer): ficam 8 s. */
const ATTENTION_MS = 8_000;

interface ToastOptions {
    /** Linha de apoio abaixo do título. */
    description?: string;
}

interface SuccessToastOptions extends ToastOptions {
    /** A descrição traz algo para ler (ex.: quantos vão receber o comunicado): fica 8 s, como o erro. */
    long?: boolean;
}

interface ErrorToastOptions extends ToastOptions {
    /** Mostra "Tentar de novo", que repete a ação. Só quando repetir faz sentido (§9.6). */
    onRetry?: () => void;
}

export const toast = {
    success(message: string, options: SuccessToastOptions = {}) {
        return sonner.success(message, {
            description: options.description,
            duration: options.long ? ATTENTION_MS : SUCCESS_MS,
        });
    },
    /** Concluído, mas com algo que a pessoa precisa saber (ex.: telefone que não é celular). */
    warning(message: string, options: ToastOptions = {}) {
        return sonner.warning(message, { description: options.description, duration: ATTENTION_MS });
    },
    error(message: string, options: ErrorToastOptions = {}) {
        const { description, onRetry } = options;
        return sonner.error(message, {
            description,
            duration: ATTENTION_MS,
            action: onRetry ? { label: 'Tentar de novo', onClick: onRetry } : undefined,
        });
    },
};
