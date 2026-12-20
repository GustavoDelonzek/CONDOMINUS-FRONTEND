import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { buttonVariants, type ButtonVariantProps } from './buttonVariants';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, ButtonVariantProps {
    /** Mostra spinner, marca `aria-busy` e desabilita o botão (§9.6). */
    loading?: boolean;
    /** Ícone antes do texto, escondido dos leitores de tela. Durante `loading`, dá lugar ao spinner. */
    leftIcon?: ReactNode;
    /**
     * Renderiza o filho (ex.: `<Link>`) com o estilo do botão, sem `<button>` próprio.
     * Limitação: com `asChild`, `loading`, `leftIcon` e `disabled` são ignorados; coloque o ícone
     * dentro do filho e não use `asChild` para ações que carregam ou podem ser desabilitadas.
     */
    asChild?: boolean;
    ref?: Ref<HTMLButtonElement>;
}

/** Botão do design system (docs/design-system.md §8). Texto em sentence case, começando com verbo. */
export function Button({
    variant,
    size,
    loading = false,
    leftIcon,
    asChild = false,
    disabled,
    className,
    children,
    type,
    ...props
}: ButtonProps) {
    const classes = cn(buttonVariants({ variant, size }), className);

    if (asChild) {
        return (
            <Slot className={classes} {...props}>
                {children}
            </Slot>
        );
    }

    return (
        <button
            type={type ?? 'button'}
            className={classes}
            disabled={disabled || loading}
            aria-busy={loading || undefined}
            {...props}
        >
            {loading ? (
                <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
                leftIcon && (
                    <span aria-hidden="true" className="flex">
                        {leftIcon}
                    </span>
                )
            )}
            {children}
        </button>
    );
}
