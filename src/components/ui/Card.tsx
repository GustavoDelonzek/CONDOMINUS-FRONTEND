import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { cardVariants, type CardVariantProps } from './cardVariants';

export interface CardProps extends HTMLAttributes<HTMLElement>, CardVariantProps {
    /** Elemento renderizado. `section` quando o card tem título próprio (com `aria-labelledby` ou heading). */
    as?: 'div' | 'section' | 'article' | 'aside' | 'li';
}

/**
 * Card do design system (docs/design-system.md §7.2 e §8): uma receita só, com
 * `padding="none | sm | md | lg"` (padrão `md`) e `flat` para card dentro de outra superfície.
 */
export function Card({ as: Tag = 'div', padding, flat, className, ...props }: CardProps) {
    return (
        <Tag
            data-slot="card"
            className={cn(cardVariants({ padding, flat }), className)}
            {...props}
        />
    );
}

export interface CardHeaderProps {
    /** Título do card. */
    title: ReactNode;
    /** Nível do heading: `h2` para seção da página (padrão), `h3` dentro de uma seção, `h4` um nível abaixo. */
    as?: 'h2' | 'h3' | 'h4';
    /** `id` do heading, para o `aria-labelledby` do card. */
    titleId?: string;
    description?: ReactNode;
    /** Ações à direita do título (ex.: "Atualizar", "Ver todas"). */
    actions?: ReactNode;
    className?: string;
}

/** Título de card: `text-h3`, descrição em `caption` e ações à direita. */
export function CardHeader({ title, as: Heading = 'h2', titleId, description, actions, className }: CardHeaderProps) {
    return (
        <div className={cn('flex items-start justify-between gap-3', className)}>
            <div className="flex min-w-0 flex-col gap-1">
                <Heading id={titleId} className="text-h3 text-foreground">
                    {title}
                </Heading>
                {description && <p className="text-caption text-muted-foreground">{description}</p>}
            </div>
            {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
    );
}
