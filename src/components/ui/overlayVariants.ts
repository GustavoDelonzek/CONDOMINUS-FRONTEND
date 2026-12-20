import { cva, type VariantProps } from 'class-variance-authority';

/*
 * Classes de Dialog, Sheet e ConfirmDialog (docs/design-system.md §7 e §8; #37).
 * Base: `dialog`, `sheet` e `alert-dialog` do shadcn/ui, sobre o Radix Dialog.
 */

function join(...parts: string[]) {
    return parts.join(' ');
}

/** Fundo escurecido, em `z-overlay` (§7.3). */
export const overlayClasses = join(
    'fixed inset-0 z-overlay bg-foreground/40',
    'data-[state=open]:animate-overlay-in data-[state=closed]:animate-overlay-out',
);

/*
 * Dialog centralizado sem `translate`: `inset-4` + `m-auto` + `max-h-fit` centralizam e limitam a altura
 * à tela menos 16 px de cada lado, então nada passa da tela em 320 px. O corpo rola por dentro.
 */
export const dialogContentVariants = cva(
    join(
        'fixed inset-4 z-modal m-auto flex max-h-fit flex-col overflow-hidden rounded-xl border border-border',
        'bg-card text-foreground shadow-xl outline-none',
        'data-[state=open]:animate-dialog-in data-[state=closed]:animate-dialog-out',
    ),
    {
        variants: {
            size: {
                /* Confirmação e avisos curtos. */
                sm: 'max-w-sm',
                /* Padrão: formulário curto. */
                md: 'max-w-lg',
                /* Conteúdo largo (importação, cartaz). */
                lg: 'max-w-2xl',
                /* Tabela de pré-visualização (importação de moradores). */
                xl: 'max-w-4xl',
            },
        },
        defaultVariants: { size: 'md' },
    },
);

/*
 * Sheet: à direita com largura sm 400 / md 480 / lg 640 px (largura total no celular);
 * embaixo ocupa a largura toda e no máximo 5/6 da altura.
 */
export const sheetContentVariants = cva(
    join(
        'fixed z-modal flex flex-col overflow-hidden border-border bg-card text-foreground shadow-xl outline-none',
    ),
    {
        variants: {
            side: {
                right: join(
                    'inset-y-0 right-0 h-full w-full border-l sm:rounded-l-xl',
                    'data-[state=open]:animate-sheet-in-right data-[state=closed]:animate-sheet-out-right',
                ),
                bottom: join(
                    'inset-x-0 bottom-0 max-h-5/6 w-full rounded-t-xl border-t',
                    'data-[state=open]:animate-sheet-in-bottom data-[state=closed]:animate-sheet-out-bottom',
                ),
            },
            size: {
                sm: '',
                md: '',
                lg: '',
            },
        },
        compoundVariants: [
            { side: 'right', size: 'sm', className: 'max-w-100' },
            { side: 'right', size: 'md', className: 'max-w-120' },
            { side: 'right', size: 'lg', className: 'max-w-160' },
        ],
        defaultVariants: { side: 'right', size: 'md' },
    },
);

/** Cabeçalho: título, descrição e botão de fechar. Padding de 24 px (16 px no celular), §4. */
export const overlayHeaderClasses = 'flex shrink-0 items-start justify-between gap-4 px-4 py-4 sm:px-6 sm:py-5';

/** Corpo rolável entre cabeçalho e rodapé. */
export const overlayBodyClasses =
    'custom-scrollbar min-h-0 flex-auto overflow-y-auto px-4 py-4 sm:px-6 sm:py-5';

/**
 * Rodapé (§9.3): secundário à esquerda e primário à direita. No celular, o primário (último filho)
 * fica em largura total, empilhado acima.
 */
export const overlayFooterClasses = join(
    'flex shrink-0 flex-col-reverse gap-2 px-4 py-4 *:w-full',
    'sm:flex-row sm:items-center sm:justify-end sm:gap-3 sm:px-6 sm:*:w-auto',
);

export type DialogContentVariantProps = VariantProps<typeof dialogContentVariants>;
export type SheetContentVariantProps = VariantProps<typeof sheetContentVariants>;
