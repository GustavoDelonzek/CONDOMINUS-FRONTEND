import type { HTMLAttributes, Ref } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cn } from '@/lib/utils';
import { accentToneClasses, badgeVariants, type BadgeVariantProps } from './badgeVariants';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement>, BadgeVariantProps {
    /** Ponto colorido antes do texto (status). Decorativo: o texto é quem diz o status (§1, regra 6). */
    dot?: boolean;
    /** Renderiza o filho (ex.: `<li>`) com o estilo da badge, sem `<span>` próprio. Ignora `dot`. */
    asChild?: boolean;
    ref?: Ref<HTMLSpanElement>;
}

/**
 * Badge do design system (docs/design-system.md §3.3 e §8). Texto em sentence case, mínimo de 12 px.
 * Para status de domínio, use o mapa de `src/lib/status.ts`: `<Badge tone={info.tone}>{info.label}</Badge>`.
 */
export function Badge({ tone, variant, size, dot = false, asChild = false, className, children, ...props }: BadgeProps) {
    const classes = cn(badgeVariants({ tone, variant, size }), className);

    if (asChild) {
        return (
            <Slot data-slot="badge" className={classes} {...props}>
                {children}
            </Slot>
        );
    }

    return (
        <span data-slot="badge" className={classes} {...props}>
            {dot && (
                <span
                    aria-hidden="true"
                    className={cn('size-1.5 shrink-0 rounded-full', variant === 'solid' ? 'bg-current' : accentToneClasses[tone ?? 'neutral'])}
                />
            )}
            {children}
        </span>
    );
}
