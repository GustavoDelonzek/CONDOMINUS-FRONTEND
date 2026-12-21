import { createContext, useContext } from 'react';

export interface GlobalSearchContextValue {
    /** Abre a busca global (⌘K, FRONT #62). */
    open: () => void;
    /** "⌘K" ou "Ctrl K", para o botão e a dica. */
    shortcutLabel: string;
}

export const GlobalSearchContext = createContext<GlobalSearchContextValue | null>(null);

/** A busca global do painel do síndico; `null` fora dele (admin, catálogo). */
export function useGlobalSearch() {
    return useContext(GlobalSearchContext);
}

/**
 * Estado de navegação que a busca põe no link: a página de destino remonta mesmo quando já estava
 * aberta, para ler de novo `?busca=` e `?id=` (que as páginas leem uma vez só).
 */
export interface GlobalSearchNavigationState {
    globalSearch: number;
}

export function globalSearchNonce(state: unknown): number | undefined {
    if (state && typeof state === 'object' && 'globalSearch' in state) {
        const value = (state as GlobalSearchNavigationState).globalSearch;
        return typeof value === 'number' ? value : undefined;
    }
    return undefined;
}

let navigationCount = 0;

/** O estado do próximo link aberto pela busca; único também depois de recarregar a página. */
export function nextGlobalSearchState(): GlobalSearchNavigationState {
    navigationCount += 1;
    return { globalSearch: performance.timeOrigin + navigationCount };
}
