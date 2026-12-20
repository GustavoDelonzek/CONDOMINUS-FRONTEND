import type { Ref } from 'react';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Input, type InputProps } from './Input';

export interface SearchInputProps extends Omit<InputProps, 'type' | 'aria-label'> {
    /** Nome acessível. Obrigatório: a busca não tem label visível, só o placeholder. */
    'aria-label': string;
    /** Classes do contêiner (largura e posição). */
    className?: string;
    ref?: Ref<HTMLInputElement>;
}

/**
 * Campo de busca das toolbars (docs/design-system.md §8.3 e §9.5): ícone de lupa, `type="search"` e
 * a mesma altura dos outros controles. O debounce de 300 ms fica com a tela.
 */
export function SearchInput({ className, ...props }: SearchInputProps) {
    return (
        <div className={cn('relative w-full', className)}>
            <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input type="search" className="pl-10" {...props} />
        </div>
    );
}
