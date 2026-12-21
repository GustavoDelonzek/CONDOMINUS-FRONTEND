/**
 * Estado de navegação que remonta a página de destino mesmo quando ela já está na tela (FRONT #62,
 * #58). As páginas leem `?busca=`, `?id=` e `?aba=` uma vez só, ao montar; um link da busca global ou
 * de uma notificação do sino para a página aberta precisa que ela monte de novo para ler o item.
 */
export interface RemountNavigationState {
    remount: number;
}

export function remountNonce(state: unknown): number | undefined {
    if (state && typeof state === 'object' && 'remount' in state) {
        const value = (state as RemountNavigationState).remount;
        return typeof value === 'number' ? value : undefined;
    }
    return undefined;
}

let navigationCount = 0;

/** O estado do próximo link que deve remontar a página; único também depois de recarregar. */
export function nextRemountState(): RemountNavigationState {
    navigationCount += 1;
    return { remount: performance.timeOrigin + navigationCount };
}
