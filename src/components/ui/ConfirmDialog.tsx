import { useState } from 'react';
import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { useOverlayFocus } from './useOverlayFocus';
import { dialogContentVariants, overlayClasses, overlayFooterClasses } from './overlayVariants';

interface ConfirmDialogProps {
    open: boolean;
    /** Pergunta com o nome do item ("Desativar Ana Ribeiro?"), §9.4. */
    title: string;
    message: string;
    /** Verbo explícito ("Desativar"); nunca "OK" ou "Sim". */
    confirmLabel?: string;
    cancelLabel?: string;
    danger?: boolean;
    loading?: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}

/**
 * Confirmação (docs/design-system.md §9.4; #37), sobre o `alert-dialog` do shadcn/ui (Radix).
 * `role="alertdialog"`: o foco começa em "Cancelar", Esc cancela e o clique fora não fecha.
 * Durante `loading`, nem Esc nem "Cancelar" fecham.
 *
 * Ao fechar, o texto fica congelado no que estava aberto: quem chama costuma montar o título com o
 * item escolhido (`Excluir ${alvo?.name ?? 'bloco'}?`) e zera o item no mesmo clique; sem isso, a
 * animação de saída (150 ms, §7.4) mostraria o texto genérico.
 */
export function ConfirmDialog({
    open,
    title,
    message,
    confirmLabel = 'Confirmar',
    cancelLabel = 'Cancelar',
    danger = false,
    loading = false,
    onConfirm,
    onCancel,
}: ConfirmDialogProps) {
    const focus = useOverlayFocus();
    const [shown, setShown] = useState({ title, message, confirmLabel, danger });
    // Atualiza só enquanto aberto (ajuste de estado durante a renderização, padrão do React).
    if (open && (shown.title !== title || shown.message !== message || shown.confirmLabel !== confirmLabel || shown.danger !== danger)) {
        setShown({ title, message, confirmLabel, danger });
    }
    const content = open ? { title, message, confirmLabel, danger } : shown;
    return (
        <AlertDialogPrimitive.Root
            open={open}
            onOpenChange={(next) => {
                if (!next && !loading) onCancel();
            }}
        >
            <AlertDialogPrimitive.Portal>
                <AlertDialogPrimitive.Overlay className={overlayClasses} />
                <AlertDialogPrimitive.Content className={dialogContentVariants({ size: 'sm' })} {...focus}>
                    <div className="flex flex-col gap-2 px-4 pt-4 sm:px-6 sm:pt-6">
                        <AlertDialogPrimitive.Title className="text-h3 text-foreground">{content.title}</AlertDialogPrimitive.Title>
                        <AlertDialogPrimitive.Description className="text-body-sm text-muted-foreground">
                            {content.message}
                        </AlertDialogPrimitive.Description>
                    </div>
                    <div className={cn(overlayFooterClasses, 'sm:pb-6')}>
                        <AlertDialogPrimitive.Cancel asChild>
                            <Button variant="secondary" disabled={loading}>
                                {cancelLabel}
                            </Button>
                        </AlertDialogPrimitive.Cancel>
                        {/* Não é `AlertDialog.Action`: este fecharia na hora, antes do fim do `loading`. */}
                        <Button variant={content.danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
                            {loading ? 'Aguarde...' : content.confirmLabel}
                        </Button>
                    </div>
                </AlertDialogPrimitive.Content>
            </AlertDialogPrimitive.Portal>
        </AlertDialogPrimitive.Root>
    );
}
