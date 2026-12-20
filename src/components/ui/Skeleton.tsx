import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/**
 * Bloco cinza no formato do conteúdo que vai chegar (docs/design-system.md §1 regra 11 e §8).
 * Decorativo (`aria-hidden`): quem anuncia o carregamento é o contêiner (`SkeletonList` ou um
 * `role="status"` com texto `sr-only`). O pulso some com `prefers-reduced-motion`.
 */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
    // `span` com `block`: cabe também dentro de texto (rótulo de StatCard, célula de tabela).
    return (
        <span
            aria-hidden="true"
            data-slot="skeleton"
            className={cn('block animate-pulse rounded-md bg-muted motion-reduce:animate-none', className)}
            {...props}
        />
    );
}

export interface SkeletonListProps {
    /** Quantas linhas fingir. Padrão: 5. */
    rows?: number;
    /** Mostra um círculo à esquerda de cada linha (lista com avatar). */
    avatar?: boolean;
    /** Texto lido pelo leitor de tela. Padrão: "Carregando...". */
    label?: string;
    /** Linhas separadas por `divide-y`, como as listas dentro de card. */
    divided?: boolean;
    className?: string;
}

/** Lista falsa enquanto os dados chegam: o substituto padrão dos "Carregando..." de lista. */
export function SkeletonList({ rows = 5, avatar = false, label = 'Carregando...', divided = true, className }: SkeletonListProps) {
    return (
        <div role="status" className={cn('flex flex-col', divided && 'divide-y divide-border', className)}>
            <span className="sr-only">{label}</span>
            {Array.from({ length: rows }, (_, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-4 md:px-6">
                    {avatar && <Skeleton className="size-9 shrink-0 rounded-full" />}
                    <div className="flex flex-1 flex-col gap-2">
                        <Skeleton className={cn('h-4', i % 2 === 0 ? 'w-2/5' : 'w-1/3')} />
                        <Skeleton className={cn('h-3', i % 2 === 0 ? 'w-1/4' : 'w-1/5')} />
                    </div>
                </div>
            ))}
        </div>
    );
}
