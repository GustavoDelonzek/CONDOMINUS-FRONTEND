import type { HTMLAttributes, Ref } from 'react';
import { cn } from '@/lib/utils';

export interface PageContainerProps extends HTMLAttributes<HTMLDivElement> {
    /**
     * `full` (padrão): listas e dashboards, até `max-w-screen-2xl` (1536 px).
     * `reading`: formulários e leitura (Relatório), até `max-w-3xl` (768 px). §9.1.
     */
    width?: 'full' | 'reading';
    /**
     * Mestre-detalhe (Ocorrências, Reservas): ocupa a altura toda, sem padding nem largura máxima.
     * As colunas têm scroll e padding próprios; a página passa `lg:flex-row` quando as põe lado a lado.
     */
    fill?: boolean;
    ref?: Ref<HTMLDivElement>;
}

/**
 * Moldura de toda página do painel (docs/design-system.md §4 e §9.1): padding de 16 px até `md`,
 * 24 px em `md+` e 32 px em `xl+`, e 24 px entre as seções. O scroll é o da área de conteúdo do
 * layout, não da página: nada de `overflow-y-auto` aqui (sem scroll aninhado, §1 regra 10).
 */
export function PageContainer({ width = 'full', fill = false, className, ...props }: PageContainerProps) {
    return (
        <div
            data-slot="page-container"
            className={cn(
                fill
                    ? 'flex h-full min-h-0 w-full flex-col overflow-hidden'
                    : [
                          'mx-auto flex w-full flex-col gap-6 p-4 md:p-6 xl:p-8',
                          width === 'reading' ? 'max-w-3xl' : 'max-w-screen-2xl',
                      ],
                className,
            )}
            {...props}
        />
    );
}
