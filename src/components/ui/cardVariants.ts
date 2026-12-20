import { cva, type VariantProps } from 'class-variance-authority';

/*
 * Receita única de card (docs/design-system.md §3.1, §4, §7.1 e §7.2): fundo `--card`, borda
 * `--border`, raio `rounded-lg` (12 px) e elevação 1 (`shadow-xs` + borda) na página.
 * Card dentro de outra superfície branca (painel de detalhe, drawer) usa `flat`: elevação 0.
 */
export const cardVariants = cva('rounded-lg border border-border bg-card text-card-foreground', {
    variants: {
        padding: {
            /* Sem padding: o conteúdo (lista, tabela, DataList) encosta na borda e o card corta o excesso. */
            none: 'overflow-hidden',
            /* 16 px: cards densos, grade de KPIs. */
            sm: 'p-4',
            /* 24 px (16 px no celular): padrão. */
            md: 'p-4 md:p-6',
            /* 32 px (24 px no celular): card único de destaque, estado vazio grande. */
            lg: 'p-6 md:p-8',
        },
        flat: {
            false: 'shadow-xs',
            true: '',
        },
    },
    defaultVariants: { padding: 'md', flat: false },
});

export type CardVariantProps = VariantProps<typeof cardVariants>;
