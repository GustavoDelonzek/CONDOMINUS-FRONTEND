import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { searchShortcutLabel } from '@/lib/platform';
import { GlobalSearchContext } from './GlobalSearchContext';

// A paleta só é baixada na primeira abertura.
const GlobalSearchDialog = lazy(() => import('./GlobalSearchDialog').then((m) => ({ default: m.GlobalSearchDialog })));

/** Outro modal (Dialog, Sheet, ConfirmDialog) aberto: o atalho não abre um por cima. */
function anotherModalOpen() {
    return !!document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]');
}

/**
 * Busca global do painel do síndico (docs/design-system.md §9.12; FRONT #62). Ctrl+K (⌘K no Mac)
 * abre e fecha a paleta de qualquer tela, também com o foco num campo; o botão "Buscar…" do menu
 * lateral e o ícone do header no celular abrem pelo contexto (`useGlobalSearch`).
 */
export function GlobalSearchProvider({ children }: { children: ReactNode }) {
    const [isOpen, setIsOpen] = useState(false);
    // Montada na primeira abertura e mantida: a saída anima e a próxima abertura é imediata.
    const [mounted, setMounted] = useState(false);
    const isOpenRef = useRef(isOpen);
    useEffect(() => {
        isOpenRef.current = isOpen;
    }, [isOpen]);

    const open = useCallback(() => {
        setMounted(true);
        setIsOpen(true);
    }, []);

    useEffect(() => {
        function handleKeyDown(event: KeyboardEvent) {
            if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
            if (event.defaultPrevented || event.isComposing || event.repeat) return;
            event.preventDefault();
            if (isOpenRef.current) {
                setIsOpen(false);
            } else if (!anotherModalOpen()) {
                setMounted(true);
                setIsOpen(true);
            }
        }
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    const value = useMemo(() => ({ open, shortcutLabel: searchShortcutLabel() }), [open]);

    return (
        <GlobalSearchContext.Provider value={value}>
            {children}
            {mounted && (
                <Suspense fallback={null}>
                    <GlobalSearchDialog open={isOpen} onOpenChange={setIsOpen} />
                </Suspense>
            )}
        </GlobalSearchContext.Provider>
    );
}
