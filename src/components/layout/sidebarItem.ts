import { cn } from '@/lib/utils';

/**
 * Linha do menu lateral (FRONT #60): 36 px de altura a partir de `lg` (mínimo de 32 px no desktop, §1 regra 7) e 44 px abaixo
 * dele, onde o menu fica recolhido e há tablet com toque, raio `rounded-md` (item de menu, §7.1),
 * `body-sm`; ativo em `primary-soft` com texto da marca e peso 600. Recolhido, só o ícone centrado.
 */
export function sidebarItemClasses({ active = false, collapsed = false }: { active?: boolean; collapsed?: boolean }) {
    return cn(
        'relative flex h-11 w-full cursor-pointer items-center gap-3 rounded-md text-body-sm transition-colors duration-150 lg:h-9',
        collapsed ? 'justify-center' : 'px-3',
        active
            ? 'bg-sidebar-active-bg font-semibold text-sidebar-active-fg'
            : 'font-medium text-foreground hover:bg-sidebar-accent [&_svg]:text-sidebar-icon',
    );
}
