import type { ReactElement, ReactNode } from 'react';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { cn } from '@/lib/utils';

/*
 * Dica (tooltip) do design system (docs/design-system.md §8; #60), sobre o Radix Tooltip (`tooltip`
 * do shadcn/ui). Abre no hover e no foco do teclado, fecha com Esc e ao sair; o Radix liga a dica ao
 * gatilho por `aria-describedby`.
 *
 * A dica **não é o nome** do controle: quem a usa (item do menu recolhido, botão só com ícone) continua
 * com `aria-label` ou texto. O `TooltipProvider` fica uma vez no `App` (o atraso de abertura vale para
 * todas, e passar de uma dica para a vizinha abre sem esperar).
 */

export function TooltipProvider({ children }: { children: ReactNode }) {
    return (
        <TooltipPrimitive.Provider delayDuration={300} skipDelayDuration={300}>
            {children}
        </TooltipPrimitive.Provider>
    );
}

export interface TooltipProps {
    /** Texto da dica: curto, uma linha (ex.: "Reservas · 2 reservas pendentes"). */
    content: ReactNode;
    /** O gatilho: um único elemento focável (link ou botão) que aceita `ref`. */
    children: ReactElement;
    /** Lado em que a dica abre. No menu lateral, `right`. */
    side?: 'top' | 'right' | 'bottom' | 'left';
    /** Sem dica (ex.: item do menu expandido, que já mostra o nome): devolve só o gatilho. */
    disabled?: boolean;
}

export function Tooltip({ content, children, side = 'top', disabled = false }: TooltipProps) {
    if (disabled) return children;
    return (
        <TooltipPrimitive.Root>
            <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
            <TooltipPrimitive.Portal>
                <TooltipPrimitive.Content
                    side={side}
                    sideOffset={8}
                    collisionPadding={8}
                    className={cn(
                        // Em `z-popover` (§7.3): a dica fica acima do menu, do header e de um modal aberto.
                        'z-popover max-w-xs rounded-md bg-foreground px-2 py-1 text-caption font-medium text-background shadow-md',
                        'animate-overlay-in data-[state=closed]:animate-overlay-out',
                    )}
                >
                    {content}
                </TooltipPrimitive.Content>
            </TooltipPrimitive.Portal>
        </TooltipPrimitive.Root>
    );
}
