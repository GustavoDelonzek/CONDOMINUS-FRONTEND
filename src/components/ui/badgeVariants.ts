import { cva, type VariantProps } from 'class-variance-authority';

/*
 * Variantes da Badge (docs/design-system.md §3.3, §3.4, §7.1 e §8).
 * Base: `badge` do shadcn/ui, com `tone` × `variant` no lugar de default/secondary/destructive/outline.
 *
 * Este é o único lugar com o mapa tom → classes. O mapa status → tom fica em `src/lib/status.ts`.
 * Contraste do texto (WCAG AA, 4,5:1), conferido com os valores do §3.3:
 *   solid (branco sobre o tom): success 5,5 · warning 5,0 · danger 4,8 · info 5,2 · neutral 7,6 · brand 5,6
 *   soft (soft-foreground sobre soft): success 5,2 · warning 4,8 · danger 5,9 · info 6,2 · neutral 9,4 · brand 7,0
 *   outline (soft-foreground sobre card, fundo ou muted): todos ≥ 4,5 (o menor é warning sobre muted, 4,6)
 */

export const TONES = ['neutral', 'brand', 'success', 'warning', 'danger', 'info'] as const;
export type Tone = (typeof TONES)[number];

/** Fundo suave com texto do tom: badge `soft`, círculo de ícone, segmento de barra, ponto de linha do tempo. */
export const softToneClasses: Record<Tone, string> = {
    neutral: 'bg-neutral-soft text-neutral-soft-foreground',
    brand: 'bg-brand-soft text-brand-soft-foreground',
    success: 'bg-success-soft text-success-soft-foreground',
    warning: 'bg-warning-soft text-warning-soft-foreground',
    danger: 'bg-danger-soft text-danger-soft-foreground',
    info: 'bg-info-soft text-info-soft-foreground',
};

/** Fundo cheio com texto branco (tons 600/700, decisão D4). */
export const solidToneClasses: Record<Tone, string> = {
    neutral: 'bg-neutral text-white',
    brand: 'bg-brand text-primary-foreground',
    success: 'bg-success text-white',
    warning: 'bg-warning text-white',
    danger: 'bg-danger text-white',
    info: 'bg-info text-white',
};

/** Borda no papel `accent` do §3.3: badge `outline` e segmentos da barra de disponibilidade. */
export const borderToneClasses: Record<Tone, string> = {
    neutral: 'border-neutral-accent',
    brand: 'border-brand-accent',
    success: 'border-success-accent',
    warning: 'border-warning-accent',
    danger: 'border-danger-accent',
    info: 'border-info-accent',
};

/** Só borda e texto: herda a superfície de baixo. A borda é decorativa (o texto identifica). */
const outlineToneClasses: Record<Tone, string> = {
    neutral: 'border-neutral-accent text-neutral-soft-foreground',
    brand: 'border-brand-accent text-brand-soft-foreground',
    success: 'border-success-accent text-success-soft-foreground',
    warning: 'border-warning-accent text-warning-soft-foreground',
    danger: 'border-danger-accent text-danger-soft-foreground',
    info: 'border-info-accent text-info-soft-foreground',
};

/** Cor do ponto (`dot`) e da borda de segmentos: o papel `accent` do §3.3. */
export const accentToneClasses: Record<Tone, string> = {
    neutral: 'bg-neutral-accent',
    brand: 'bg-brand-accent',
    success: 'bg-success-accent',
    warning: 'bg-warning-accent',
    danger: 'bg-danger-accent',
    info: 'bg-info-accent',
};

const variantToneClasses = { soft: softToneClasses, solid: solidToneClasses, outline: outlineToneClasses } as const;
type BadgeVariant = keyof typeof variantToneClasses;

const compoundVariants = (Object.keys(variantToneClasses) as BadgeVariant[]).flatMap((variant) =>
    TONES.map((tone) => ({ variant, tone, className: variantToneClasses[variant][tone] })),
);

export const badgeVariants = cva(
    [
        /* Um formato só: raio de badge (§7.1), borda de 1 px em todas as variantes para manter a altura. */
        'inline-flex w-fit shrink-0 items-center whitespace-nowrap rounded-sm border border-transparent font-medium',
        "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3",
    ].join(' '),
    {
        variants: {
            tone: { neutral: '', brand: '', success: '', warning: '', danger: '', info: '' },
            variant: { soft: '', solid: '', outline: '' },
            size: {
                /* 22 px de altura (com a borda de 1 px), texto de 12 px (mínimo do §1): listas densas e tabelas. */
                sm: 'gap-1 px-1.5 py-0.5 text-caption',
                /* 26 px de altura (com a borda de 1 px), texto de 14 px: cabeçalho de detalhe e destaque. */
                md: 'gap-1.5 px-2 py-0.5 text-body-sm',
            },
        },
        compoundVariants,
        defaultVariants: { tone: 'neutral', variant: 'soft', size: 'sm' },
    },
);

export type BadgeVariantProps = VariantProps<typeof badgeVariants>;
