import { cva, type VariantProps } from 'class-variance-authority';

/*
 * Variantes do Button e do IconButton (docs/design-system.md §6.1, §7.1 e §8).
 * Base: `button` do shadcn/ui, com nomes e tokens do design system.
 */

/** Cores por variante, compartilhadas por Button e IconButton. */
const variantClasses = {
    primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
    secondary: 'border border-border bg-card text-foreground hover:bg-accent',
    ghost: 'text-foreground hover:bg-accent',
    /* Hover escurece (red-700) para manter o contraste do texto branco acima de 4,5:1. */
    danger: 'bg-danger text-white hover:bg-danger-soft-foreground',
    success: 'bg-success text-white hover:bg-success/90',
    link: 'text-primary underline-offset-4 hover:underline',
} as const;

const baseClasses = [
    'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md',
    'text-body-sm font-medium transition-colors duration-150 motion-reduce:transition-none',
    /* Durante `loading` o botão fica disabled e aria-busy: um cursor só (not-allowed). */
    'disabled:cursor-not-allowed disabled:opacity-50',
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
].join(' ');

export const buttonVariants = cva(baseClasses, {
    variants: {
        variant: variantClasses,
        size: {
            /* 32 px no desktop (tabela, toolbar); 44 px abaixo de `md`, alvo de toque do §6.4. */
            sm: 'h-11 px-3 md:h-8',
            /* 40 px no desktop; 44 px abaixo de `md`, onde lg é o padrão (§6.1 e §6.4). */
            md: 'h-11 px-4 md:h-10',
            /* 44 px: CTA principal e celular. */
            lg: 'h-11 px-6',
        },
    },
    compoundVariants: [
        /* Link é texto: sem altura nem padding de controle. */
        { variant: 'link', className: 'h-auto px-0 md:h-auto' },
    ],
    defaultVariants: { variant: 'primary', size: 'md' },
});

export const iconButtonVariants = cva(baseClasses, {
    variants: {
        /*
         * Ícone solto costuma ser ação secundária: o padrão `ghost` é discreto (muted) e escurece no
         * hover. `danger` e `success` aqui são ghost (excluir; salvar edição inline), não sólidos como no
         * Button.
         */
        variant: {
            ghost: 'text-muted-foreground hover:bg-accent hover:text-foreground',
            secondary: variantClasses.secondary,
            primary: variantClasses.primary,
            danger: 'text-muted-foreground hover:bg-danger-soft hover:text-danger',
            /* Confirmação discreta (salvar edição inline). */
            success: 'text-success hover:bg-success-soft',
        },
        size: {
            /* 32 px visível: só em toolbar densa no desktop. */
            sm: 'size-8',
            /* 44 × 44 px: alvo de toque mínimo (§6.4). Padrão. */
            md: 'size-11',
        },
    },
    defaultVariants: { variant: 'ghost', size: 'md' },
});

export type ButtonVariantProps = VariantProps<typeof buttonVariants>;
export type IconButtonVariantProps = VariantProps<typeof iconButtonVariants>;
