import type { ComponentProps } from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cn } from '@/lib/utils';

/*
 * Abas de conteúdo (docs/design-system.md §8; #60), sobre o Radix Tabs (`tabs` do shadcn/ui):
 * `tablist` / `tab` / `tabpanel` da WAI-ARIA, com as setas passando de uma aba para a outra.
 *
 * Só quando as abas trocam o **conteúdo** da página (ex.: "Unidades | Blocos"). Filtro de escolha
 * única sobre uma lista é `SegmentedTabs` (botões `aria-pressed`), não este componente.
 *
 * Visual: sublinhado. A aba ativa tem texto `foreground` 600 e a barra de 2 px na `--primary`; as
 * outras, `muted-foreground`. Altura de 44 px no celular e 40 px a partir de `md` (§6.1).
 */

export const Tabs = TabsPrimitive.Root;

export function TabsList({ className, ...props }: ComponentProps<typeof TabsPrimitive.List>) {
    return <TabsPrimitive.List className={cn('flex gap-4 border-b border-border', className)} {...props} />;
}

export function TabsTrigger({ className, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) {
    return (
        <TabsPrimitive.Trigger
            className={cn(
                '-mb-px inline-flex h-11 cursor-pointer items-center gap-2 border-b-2 border-transparent px-1 text-body-sm font-medium text-muted-foreground transition-colors duration-150 md:h-10',
                'hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50',
                'data-[state=active]:border-primary data-[state=active]:font-semibold data-[state=active]:text-foreground',
                "[&_svg]:size-4 [&_svg]:shrink-0",
                className,
            )}
            {...props}
        />
    );
}

export function TabsContent({ className, ...props }: ComponentProps<typeof TabsPrimitive.Content>) {
    // O Radix deixa o painel focável (Tab sai da aba para o painel); o anel de foco global vale aqui também.
    return <TabsPrimitive.Content className={cn(className)} {...props} />;
}
