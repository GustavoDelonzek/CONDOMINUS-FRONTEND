import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SpinnerProps {
    /** `sm` 16 px (dentro de texto e botão), `md` 20 px (padrão), `lg` 32 px (tela inteira). */
    size?: 'sm' | 'md' | 'lg';
    /**
     * Texto lido pelo leitor de tela. Com ele, o spinner vira `role="status"`; sem ele, é decorativo
     * (o contêiner já anuncia o carregamento, ex.: `Button loading`).
     */
    label?: string;
    className?: string;
}

const sizeClasses = { sm: 'size-4', md: 'size-5', lg: 'size-8' } as const;

/**
 * Indicador de espera sem formato conhecido (docs/design-system.md §8): carregamento de tela
 * inteira ou de um trecho pequeno. Lista e card usam `Skeleton`. Sem giro com `prefers-reduced-motion`.
 */
export function Spinner({ size = 'md', label, className }: SpinnerProps) {
    const icon = (
        <Loader2
            aria-hidden="true"
            className={cn('animate-spin text-primary motion-reduce:animate-none', sizeClasses[size], className)}
        />
    );
    if (!label) return icon;
    return (
        <span role="status" className="inline-flex items-center">
            {icon}
            <span className="sr-only">{label}</span>
        </span>
    );
}
