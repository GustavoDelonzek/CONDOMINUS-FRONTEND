import type { ComponentProps } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cn } from '@/lib/utils';
import { useOverlayFocus } from './useOverlayFocus';
import { DialogBody, DialogFooter, DialogHeader } from './Dialog';
import { overlayClasses, sheetContentVariants, type SheetContentVariantProps } from './overlayVariants';

/*
 * Sheet (drawer) do design system (docs/design-system.md §8 e §9.3; #37), sobre o Radix Dialog
 * (shadcn/ui). Mesmo comportamento de teclado e foco do Dialog.
 *
 * `side="right"` (padrão) com `size` sm 400 / md 480 (padrão) / lg 640 px, largura total no celular;
 * `side="bottom"` para menus no celular. Cabeçalho, corpo e rodapé são os mesmos do Dialog.
 */

export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetClose = DialogPrimitive.Close;
/** Título do drawer quando o cabeçalho não é o `SheetHeader` (ex.: central de notificações no celular, #58). */
export const SheetTitle = DialogPrimitive.Title;
export const SheetHeader = DialogHeader;
export const SheetBody = DialogBody;
export const SheetFooter = DialogFooter;

interface SheetContentProps extends ComponentProps<typeof DialogPrimitive.Content>, SheetContentVariantProps {
    overlayClassName?: string;
}

export function SheetContent({ side, size, className, overlayClassName, onOpenAutoFocus, onCloseAutoFocus, children, ...props }: SheetContentProps) {
    const focus = useOverlayFocus(onOpenAutoFocus, onCloseAutoFocus);
    return (
        <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className={cn(overlayClasses, overlayClassName)} />
            <DialogPrimitive.Content className={cn(sheetContentVariants({ side, size }), className)} {...props} {...focus}>
                {children}
            </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
    );
}
