import { cva, type VariantProps } from 'class-variance-authority';

/*
 * Classes dos campos de texto: Input, Textarea, Select e SearchInput (docs/design-system.md §3.1,
 * §6.1, §7.1 e §8.3). Base: `input` do shadcn/ui, com os tokens do design system.
 *
 * - Fonte de 16 px no celular e 14 px a partir de `md` (`text-base md:text-sm` do shadcn): abaixo de
 *   16 px o iOS dá zoom ao focar o campo (§5).
 * - Borda `--input` (3,1:1 contra o card, WCAG 1.4.11); fundo `--card`.
 * - Foco: o anel global de `:focus-visible` (§7.5) mais a borda na cor da marca.
 * - Erro (`aria-invalid`): borda e anel em `--danger`; a mensagem vem do `FormField`.
 */
export const fieldBaseClasses = [
    'w-full min-w-0 rounded-md border border-input bg-card text-body text-foreground md:text-body-sm',
    'placeholder:text-muted-foreground',
    'transition-colors duration-150 motion-reduce:transition-none',
    'focus-visible:border-primary',
    'aria-invalid:border-danger aria-invalid:focus-visible:outline-danger',
    'disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground',
].join(' ');

export const fieldVariants = cva(fieldBaseClasses, {
    variants: {
        size: {
            /* 40 px no desktop; 44 px abaixo de `md` (§6.1 e §6.4). Padrão. */
            md: 'h-11 px-3 md:h-10',
            /* 32 px no desktop, para toolbar densa; 44 px abaixo de `md`. */
            sm: 'h-11 px-3 md:h-8',
        },
    },
    defaultVariants: { size: 'md' },
});

export type FieldVariantProps = VariantProps<typeof fieldVariants>;
