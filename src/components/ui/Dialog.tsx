import type { ComponentProps, ReactNode } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useOverlayFocus } from './useOverlayFocus';
import { IconButton } from './IconButton';
import {
    dialogContentVariants,
    overlayBodyClasses,
    overlayClasses,
    overlayFooterClasses,
    overlayHeaderClasses,
    type DialogContentVariantProps,
} from './overlayVariants';

/*
 * Dialog do design system (docs/design-system.md §8 e §9.3; #37), sobre o Radix Dialog (shadcn/ui).
 * O Radix prende o foco, fecha com Esc e clique fora, trava o scroll do fundo, devolve o foco ao
 * gatilho e liga `aria-labelledby`/`aria-describedby` ao `DialogHeader`.
 *
 * Uso:
 *   <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
 *     <DialogContent size="md">
 *       <DialogHeader title="Importar moradores" description="..." />
 *       <DialogBody>...</DialogBody>
 *       <DialogFooter>
 *         <Button variant="secondary">Cancelar</Button>
 *         <Button>Importar</Button>
 *       </DialogFooter>
 *     </DialogContent>
 *   </Dialog>
 *
 * Sem `description`, passe `aria-describedby={undefined}` ao `DialogContent`.
 *
 * Controle sempre o `open`: overlay aberto por estado da página (`{alvo && <Drawer />}`) usa
 * `useOverlayPresence`, que o mantém montado durante a saída de 150 ms (§7.4).
 */

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
/** Título e descrição avulsos, para conteúdo sem `DialogHeader` (ex.: título só para leitor de tela). */
export const DialogTitle = DialogPrimitive.Title;
export const DialogDescription = DialogPrimitive.Description;

interface DialogContentProps extends ComponentProps<typeof DialogPrimitive.Content>, DialogContentVariantProps {
    /** Classes extras do fundo escurecido (ex.: `print:hidden`). */
    overlayClassName?: string;
}

export function DialogContent({ size, className, overlayClassName, onOpenAutoFocus, onCloseAutoFocus, children, ...props }: DialogContentProps) {
    const focus = useOverlayFocus(onOpenAutoFocus, onCloseAutoFocus);
    return (
        <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className={cn(overlayClasses, overlayClassName)} />
            <DialogPrimitive.Content className={cn(dialogContentVariants({ size }), className)} {...props} {...focus}>
                {children}
            </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
    );
}

interface DialogHeaderProps {
    title: ReactNode;
    description?: ReactNode;
    /** Esconde o botão de fechar (o Esc continua fechando, a menos que o pai impeça). */
    hideClose?: boolean;
    /** Desabilita o botão de fechar, por exemplo enquanto salva. */
    closeDisabled?: boolean;
    /** Ações extras ao lado do "Fechar" (ex.: `IconButton` "Atualizar"). */
    actions?: ReactNode;
    className?: string;
    /** Conteúdo extra abaixo do título (ex.: indicador de passos). */
    children?: ReactNode;
}

/** Título (`h2`, estilo `h2` do §5), descrição e botão "Fechar". Serve ao Dialog e ao Sheet. */
export function DialogHeader({ title, description, actions, hideClose, closeDisabled, className, children }: DialogHeaderProps) {
    return (
        <div className={cn(overlayHeaderClasses, 'border-b border-border', className)}>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
                <DialogPrimitive.Title className="text-h2 break-words text-foreground">{title}</DialogPrimitive.Title>
                {description && (
                    <DialogPrimitive.Description className="text-body-sm text-muted-foreground">
                        {description}
                    </DialogPrimitive.Description>
                )}
                {children}
            </div>
            {(actions || !hideClose) && (
                <div className="-mr-2 -mt-2 flex shrink-0 items-center gap-1">
                    {actions}
                    {!hideClose && (
                        <DialogPrimitive.Close asChild>
                            <IconButton aria-label="Fechar" title="Fechar" icon={<X />} disabled={closeDisabled} />
                        </DialogPrimitive.Close>
                    )}
                </div>
            )}
        </div>
    );
}

/** Área rolável do conteúdo. */
export function DialogBody({ className, ...props }: ComponentProps<'div'>) {
    return <div className={cn(overlayBodyClasses, className)} {...props} />;
}

/** Rodapé: secundário à esquerda, primário (último) à direita; no celular, primário em cima e largo. */
export function DialogFooter({ className, ...props }: ComponentProps<'div'>) {
    return <div className={cn(overlayFooterClasses, 'border-t border-border', className)} {...props} />;
}
