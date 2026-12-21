import { useCallback, useEffect, useState } from 'react';
import { SIDEBAR_COLLAPSED_STORAGE_KEY } from '../../lib/storageKeys';

function readPreference() {
    try {
        return window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === '1';
    } catch {
        return false;
    }
}

/** Typing in a field must not toggle the menu: "[" is a character there. */
function isTextEntry(target: EventTarget | null) {
    if (!(target instanceof HTMLElement)) return false;
    if (target.isContentEditable) return true;
    if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
    if (target instanceof HTMLInputElement) {
        return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file'].includes(target.type);
    }
    return false;
}

/**
 * Preferência de menu recolhido (FRONT #60): salva no `localStorage`, então vale entre visitas, e
 * alternada pelo botão do topo do menu ou pela tecla "[" (fora de campo de texto e sem modificador).
 * Sem `shortcutEnabled` (abaixo de `lg`, onde o menu é sempre recolhido), a tecla não faz nada.
 */
export function useSidebarCollapsed(shortcutEnabled = true) {
    const [collapsed, setCollapsed] = useState(readPreference);

    const toggle = useCallback(() => {
        setCollapsed((current) => {
            const next = !current;
            try {
                if (next) window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, '1');
                else window.localStorage.removeItem(SIDEBAR_COLLAPSED_STORAGE_KEY);
            } catch {
                // Sem localStorage (modo privado restrito): vale só nesta visita.
            }
            return next;
        });
    }, []);

    useEffect(() => {
        if (!shortcutEnabled) return;
        function handleKeyDown(event: KeyboardEvent) {
            if (event.key !== '[' || event.defaultPrevented || event.isComposing || event.repeat) return;
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            if (isTextEntry(event.target)) return;
            event.preventDefault();
            toggle();
        }
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [toggle, shortcutEnabled]);

    return [collapsed, toggle] as const;
}
