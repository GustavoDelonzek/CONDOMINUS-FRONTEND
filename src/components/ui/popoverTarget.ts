/**
 * O alvo do clique está dentro de um `PopoverContent` do design system (que fica num portal)?
 * Painéis feitos à mão que fecham com clique fora (funil de filtros) usam isto para não fechar
 * quando a pessoa clica no calendário ou na lista aberta de dentro deles (FRONT #59).
 */
export function isInsidePopover(target: EventTarget | null): boolean {
    return target instanceof Element && !!target.closest('[data-slot="popover-content"]');
}
