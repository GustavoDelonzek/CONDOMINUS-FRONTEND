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
