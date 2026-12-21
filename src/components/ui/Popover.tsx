import type { ComponentProps } from 'react';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { cn } from '@/lib/utils';

/*
 * Popover do design system (docs/design-system.md §8; FRONT #59), sobre o Radix Popover (`popover`
 * do shadcn/ui). Base dos seletores de data, horário, do `Combobox` e da central de notificações do
 * sino (#58), que fecha por `PopoverClose` ao escolher uma ação.
 *
 * - Vai num portal em `z-popover` (§7.3): passa por cima do menu, do header e de um `Sheet` aberto.
 * - Card com borda, `rounded-xl` e elevação 2 (`shadow-md`, §7.2); entrada de 200 ms e saída de
 *   150 ms só com opacidade (§7.4).
 * - Nunca passa da tela: a altura máxima é a que o Radix mede livre do lado em que abriu, e o
 *   conteúdo rola por dentro.
 * - O Radix fecha com Esc e com clique fora e devolve o foco ao gatilho.
 * - `data-slot="popover-content"`: painéis feitos à mão que fecham com clique fora (funil de
 *   filtros) reconhecem o popover aberto de dentro deles, que está num portal.
 */

export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export const PopoverAnchor = PopoverPrimitive.Anchor;
export const PopoverClose = PopoverPrimitive.Close;

export function PopoverContent({
    className,
    align = 'start',
    sideOffset = 4,
    collisionPadding = 8,
    ...props
}: ComponentProps<typeof PopoverPrimitive.Content>) {
    return (
        <PopoverPrimitive.Portal>
            <PopoverPrimitive.Content
                data-slot="popover-content"
                align={align}
                sideOffset={sideOffset}
                collisionPadding={collisionPadding}
                className={cn(
                    'z-popover max-h-(--radix-popover-content-available-height) max-w-(--radix-popover-content-available-width)',
                    'custom-scrollbar overflow-y-auto overscroll-contain rounded-xl border border-border bg-card text-foreground shadow-md outline-none',
                    'data-[state=open]:animate-overlay-in data-[state=closed]:animate-overlay-out',
                    className,
                )}
                {...props}
            />
        </PopoverPrimitive.Portal>
    );
}

