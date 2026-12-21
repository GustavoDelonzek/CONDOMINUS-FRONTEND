import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/**
 * Tecla ou atalho mostrado na interface (docs/design-system.md §8; FRONT #62): "⌘K" no botão da
 * busca, "↑↓", "↵" e "Esc" no rodapé da paleta. `caption` 500 em `muted-foreground`, borda
 * `--border` e raio `rounded-sm` (§7.1). Só mostra: o atalho de verdade vai em `aria-keyshortcuts`
 * do controle, e quem só lê o rótulo da dica não precisa da tecla (passe `aria-hidden` quando o
 * texto ao lado já diz tudo).
 */
export function Kbd({ className, ...props }: ComponentProps<'kbd'>) {
    return (
        <kbd
            className={cn(
                'inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-sm border border-border bg-card px-1 font-sans text-caption font-medium text-muted-foreground',
                className,
            )}
            {...props}
        />
    );
}

