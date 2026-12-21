import type { ReactNode } from 'react';
import { Card, CardHeader } from '@/components/ui/Card';
import { cn } from '@/lib/utils';

/* Peças de layout da página de catálogo (/dev/design-system, #50). Só existem em desenvolvimento. */

const DOC_URL = 'https://github.com/GustavoDelonzek/CONDOMINUS-FRONTEND/blob/main/docs/design-system.md';

interface DocLinkProps {
    /** Âncora do GitHub para o título da seção (ex.: `81-button-e-iconbutton`). */
    anchor: string;
    /** Número da seção ("§8.1"). */
    section: string;
}

/** Link para a seção do `design-system.md` no GitHub, em nova aba. */
export function DocLink({ anchor, section }: DocLinkProps) {
    return (
        <a
            href={`${DOC_URL}#${anchor}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center text-caption font-medium text-primary underline-offset-4 hover:underline md:min-h-6"
        >
            Ver {section} no documento
            <span className="sr-only"> (abre em nova aba)</span>
        </a>
    );
}

interface CatalogPartProps {
    id: string;
    title: string;
    description: string;
    children: ReactNode;
}

/** Parte da página (Fundamentos, Componentes, Padrões): `h2` e a lista de itens. */
export function CatalogPart({ id, title, description, children }: CatalogPartProps) {
    return (
        <section id={id} aria-labelledby={`${id}-title`} className="flex scroll-mt-6 flex-col gap-6">
            <div className="flex flex-col gap-1">
                <h2 id={`${id}-title`} className="text-h2 text-foreground">
                    {title}
                </h2>
                <p className="max-w-prose text-body-sm text-muted-foreground">{description}</p>
            </div>
            {children}
        </section>
    );
}

interface CatalogItemProps {
    id: string;
    title: string;
    description?: ReactNode;
    doc: DocLinkProps;
    children: ReactNode;
}

/** Um token ou componente: `Card` com título `h3`, link para o documento e os exemplos. */
export function CatalogItem({ id, title, description, doc, children }: CatalogItemProps) {
    return (
        <Card as="section" id={id} aria-labelledby={`${id}-title`} className="flex scroll-mt-6 flex-col gap-6">
            <CardHeader
                as="h3"
                titleId={`${id}-title`}
                title={title}
                description={description}
                actions={<DocLink {...doc} />}
                className="flex-wrap"
            />
            {children}
        </Card>
    );
}

interface ExampleProps {
    title: string;
    children: ReactNode;
    /** Classes da área dos exemplos. Padrão: linha que quebra, com 12 px entre os itens. */
    className?: string;
}

/** Grupo de exemplos com rótulo `h4` em `overline`. */
export function Example({ title, children, className }: ExampleProps) {
    return (
        <div className="flex min-w-0 flex-col gap-3">
            <h4 className="text-overline text-muted-foreground">{title}</h4>
            <div className={cn('flex flex-wrap items-center gap-3', className)}>{children}</div>
        </div>
    );
}
