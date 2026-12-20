import { useRef } from 'react';

/**
 * Foco de entrada e de saída dos overlays (Dialog, Sheet, ConfirmDialog; #37).
 *
 * - Entrada: se o conteúdo tem um elemento com `data-autofocus`, ele recebe o foco (o primeiro campo
 *   de um formulário). Sem ele, vale o padrão do Radix (primeiro elemento focável).
 * - Saída: o Radix devolve o foco ao `DialogTrigger`, mas aqui os overlays abrem por estado, sem
 *   Trigger. Guardamos o elemento focado na abertura e devolvemos o foco a ele ao fechar.
 */
export function useOverlayFocus(
    onOpenAutoFocus?: (event: Event) => void,
    onCloseAutoFocus?: (event: Event) => void,
) {
    const opener = useRef<HTMLElement | null>(null);

    return {
        onOpenAutoFocus(event: Event) {
            opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
            onOpenAutoFocus?.(event);
            if (event.defaultPrevented) return;
            const container = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
            const marked = container?.querySelector<HTMLElement>('[data-autofocus]');
            if (marked) {
                event.preventDefault();
                marked.focus();
            }
        },
        onCloseAutoFocus(event: Event) {
            onCloseAutoFocus?.(event);
            if (event.defaultPrevented) return;
            const target = opener.current;
            opener.current = null;
            if (target?.isConnected) {
                event.preventDefault();
                target.focus();
            }
        },
    };
}
