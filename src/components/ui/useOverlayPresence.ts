import { useEffect, useState } from 'react';

/** Um pouco mais que a saída de 150 ms do §7.4, para a animação terminar antes de desmontar. */
const EXIT_MS = 200;

export interface OverlayPresence<T> {
    /** Vai no `open` do `Sheet`/`Dialog`. */
    open: boolean;
    /** Monta o overlay enquanto `true` (aberto ou na animação de saída). */
    mounted: boolean;
    /** O valor do overlay; durante a saída, o último que estava aberto. */
    value: T;
}

/**
 * Mantém montado um `Sheet` ou `Dialog` que a página abre por estado (`{alvo && <Drawer />}`)
 * durante a animação de saída (docs/design-system.md §7.4 e §8.2), e desmonta em seguida para o
 * próximo abrir limpo.
 *
 * Sem isso, a página desmonta o drawer no mesmo clique de "Fechar" e ele some sem animar. Durante a
 * saída, `value` continua com o item que estava aberto, para o título não trocar de texto.
 *
 * `value` deve ser estado da página (mesma referência entre renderizações enquanto não muda).
 *
 * ```tsx
 * const form = useOverlayPresence(formTarget, formTarget !== undefined);
 * {form.mounted && <BlockFormDrawer open={form.open} block={form.value ?? null} ... />}
 * ```
 */
export function useOverlayPresence<T>(value: T, isOpen: boolean): OverlayPresence<T> {
    const [last, setLast] = useState(value);
    const [closing, setClosing] = useState(false);
    const [wasOpen, setWasOpen] = useState(isOpen);

    // Ajuste de estado durante a renderização (padrão do React para derivar da prop anterior).
    if (isOpen && last !== value) setLast(value);
    if (isOpen !== wasOpen) {
        setWasOpen(isOpen);
        setClosing(!isOpen);
    }

    useEffect(() => {
        if (!closing) return;
        const timer = window.setTimeout(() => setClosing(false), EXIT_MS);
        return () => window.clearTimeout(timer);
    }, [closing]);

    return { open: isOpen, mounted: isOpen || closing, value: isOpen ? value : last };
}
