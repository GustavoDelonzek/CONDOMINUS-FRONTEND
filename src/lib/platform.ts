/** O sistema é da Apple: o atalho da busca é ⌘K; nos outros, Ctrl K (FRONT #62). */
export function isApplePlatform() {
    if (typeof navigator === 'undefined') return false;
    return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
}

/** Rótulo do atalho de busca: "⌘K" ou "Ctrl K". */
export function searchShortcutLabel() {
    return isApplePlatform() ? '⌘K' : 'Ctrl K';
}
