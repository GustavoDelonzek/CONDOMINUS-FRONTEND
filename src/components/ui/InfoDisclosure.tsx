import { useId, useState, type ReactNode } from 'react';
import { Info } from 'lucide-react';
import { cn } from '@/lib/utils';

interface InfoDisclosureProps {
    /** O que fica sempre visível (ex.: uma `Badge`). Vira o conteúdo do botão. */
    children: ReactNode;
    /** A explicação, mostrada abaixo do gatilho ao abrir. Texto curto, uma ou duas frases. */
    info: ReactNode;
    className?: string;
}

/**
 * Explicação curta que abre e fecha por clique, toque ou teclado (docs/design-system.md §8; #42).
 * Substitui o `title`, que não aparece no toque nem no teclado e o leitor de tela pode ignorar.
 * É um disclosure (`aria-expanded` + `aria-controls`): o texto entra no fluxo logo abaixo, sem
 * popover, então não é cortado por tabela nem card com `overflow`. Esc fecha e mantém o foco.
 * A área de toque cresce para 44 px de altura com um pseudo-elemento, sem mudar o layout (§6.4).
 */
export function InfoDisclosure({ children, info, className }: InfoDisclosureProps) {
    const [open, setOpen] = useState(false);
    const infoId = useId();

    return (
        <span className={cn('inline-flex flex-col items-start gap-1', className)}>
            <button
                type="button"
                aria-expanded={open}
                aria-controls={infoId}
                onClick={() => setOpen((v) => !v)}
                onKeyDown={(e) => {
                    if (e.key === 'Escape' && open) {
                        e.stopPropagation();
                        setOpen(false);
                    }
                }}
                className="relative inline-flex items-center gap-1 rounded-sm cursor-pointer after:absolute after:-inset-x-1 after:-inset-y-3"
            >
                {children}
                <Info size={14} aria-hidden="true" className="shrink-0 text-muted-foreground" />
                <span className="sr-only">, ver explicação</span>
            </button>
            <span id={infoId} hidden={!open} className="max-w-xs text-caption text-muted-foreground">
                {info}
            </span>
        </span>
    );
}
