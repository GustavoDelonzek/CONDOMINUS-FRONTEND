import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { Toaster as Sonner } from 'sonner';
import { buttonVariants, iconButtonVariants } from './buttonVariants';
import { cn } from '@/lib/utils';

/*
 * Toasts do painel (docs/design-system.md §8 e §9.6), sobre o `sonner` (wrapper `sonner` do
 * shadcn/ui). Fica uma vez só, no `App`; as telas chamam `toast` de `@/lib/toast`.
 *
 * O sonner vem sem estilo (`unstyled`): a aparência sai dos tokens (card, `rounded-lg`, elevação 2,
 * ícone no tom semântico). Camada, movimento e distância do bottom nav ficam no `index.css`
 * (seção "Toast"), porque o CSS do sonner não está em camada e venceria as utilidades.
 */
export function Toaster() {
    return (
        <Sonner
            position="bottom-right"
            /* As distâncias vêm de --toast-offset-bottom: acima do bottom nav no celular (§7.3). */
            offset={{ bottom: 'var(--toast-offset-bottom)' }}
            mobileOffset={{ bottom: 'var(--toast-offset-bottom)' }}
            gap={12}
            closeButton
            /* A região é `aria-live="polite"`: anuncia sem tirar o foco de onde está. */
            customAriaLabel="Notificações (Alt+T)"
            className="print:hidden"
            icons={{
                success: <CircleCheck className="size-5 text-success" aria-hidden="true" />,
                error: <CircleAlert className="size-5 text-danger" aria-hidden="true" />,
                warning: <TriangleAlert className="size-5 text-warning" aria-hidden="true" />,
                info: <Info className="size-5 text-info" aria-hidden="true" />,
                close: <X className="size-4" aria-hidden="true" />,
            }}
            toastOptions={{
                unstyled: true,
                closeButtonAriaLabel: 'Fechar aviso',
                classNames: {
                    toast: 'flex w-full items-start gap-3 rounded-lg border border-border bg-card p-4 text-body-sm text-foreground shadow-md',
                    icon: 'flex shrink-0 items-center',
                    content: 'flex min-w-0 flex-1 flex-col gap-1',
                    title: 'font-medium',
                    description: 'text-muted-foreground',
                    actionButton: cn(buttonVariants({ variant: 'secondary', size: 'sm' }), 'self-center'),
                    /* 44 px no celular (§6.4) e 32 px no desktop; fica por último, no canto. */
                    closeButton: cn(iconButtonVariants({ size: 'md' }), 'order-last -my-3 -mr-3 md:-my-2 md:-mr-2 md:size-8'),
                },
            }}
        />
    );
}
