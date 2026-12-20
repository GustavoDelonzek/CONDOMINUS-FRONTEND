import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface PageHeaderProps {
    /** Título da página: o único `h1` dela (§1, regra 5). */
    title: ReactNode;
    /** Uma frase de apoio abaixo do título, em `muted-foreground`. Some abaixo de `md` para a lista começar mais cedo (#43). */
    description?: ReactNode;
    /** Ações da página (ex.: "Novo morador"). À direita do título, também no celular; só quebram para baixo quando não cabem (#43). */
    actions?: ReactNode;
    /**
     * Linha acima do título (ex.: "Voltar" de uma página de detalhe). O caminho "Início / Página" já
     * fica no header do layout, como `<nav>`; não repita aqui.
     */
    breadcrumb?: ReactNode;
    /** `id` do `h1`, para quem precisar apontar `aria-labelledby` para ele. */
    titleId?: string;
    className?: string;
}

/**
 * Cabeçalho de página (docs/design-system.md §8 e §9.1): `h1` em `text-h1`, descrição e ações.
 * Toda página do painel começa por ele, dentro do `PageContainer`.
 */
export function PageHeader({ title, description, actions, breadcrumb, titleId, className }: PageHeaderProps) {
    return (
        <header
            data-slot="page-header"
            className={cn('flex flex-wrap items-start justify-between gap-x-4 gap-y-3', className)}
        >
            <div className="flex min-w-0 flex-auto flex-col gap-1">
                {breadcrumb}
                <h1 id={titleId} className="text-h1 text-foreground">
                    {title}
                </h1>
                {description && <p className="hidden text-body-sm text-muted-foreground md:block">{description}</p>}
            </div>
            {actions && <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2">{actions}</div>}
        </header>
    );
}
