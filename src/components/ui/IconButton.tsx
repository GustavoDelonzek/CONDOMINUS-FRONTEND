import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { iconButtonVariants, type IconButtonVariantProps } from './buttonVariants';

export interface IconButtonProps
    extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'children'>,
        IconButtonVariantProps {
    /** Nome acessível. Obrigatório: botão só com ícone não tem texto (§6.2). */
    'aria-label': string;
    /** O ícone (lucide-react). Fica escondido dos leitores de tela; o nome vem do `aria-label`. */
    icon: ReactNode;
    loading?: boolean;
    ref?: Ref<HTMLButtonElement>;
}

/** Botão só com ícone, alvo de 44 × 44 px por padrão (docs/design-system.md §6.4 e §8). */
export function IconButton({
    variant,
    size,
    icon,
    loading = false,
    disabled,
    className,
    type,
    ...props
}: IconButtonProps) {
    return (
        <button
            type={type ?? 'button'}
            className={cn(iconButtonVariants({ variant, size }), className)}
            disabled={disabled || loading}
            aria-busy={loading || undefined}
            {...props}
        >
            {loading ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : (
                <span aria-hidden="true" className="flex">
                    {icon}
                </span>
            )}
        </button>
    );
}
