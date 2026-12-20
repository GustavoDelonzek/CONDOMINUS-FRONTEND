import type { Ref, SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { fieldVariants, type FieldVariantProps } from './fieldVariants';

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'>, FieldVariantProps {
    /** Marca o campo como inválido (`aria-invalid`, borda de erro). Dentro do `FormField`, vem do `error`. */
    invalid?: boolean;
    /** Classes do contêiner (largura e posição). O `<select>` ocupa a largura toda dele. */
    className?: string;
    ref?: Ref<HTMLSelectElement>;
}

/**
 * Lista de opções sobre o `<select>` nativo, estilizado com os tokens (docs/design-system.md §8.3).
 *
 * Nativo, e não o Radix Select do shadcn/ui: no celular abre o seletor do sistema (roda no iOS,
 * folha no Android), funciona com `register` do react-hook-form sem `Controller`, não precisa de
 * portal nem de z-index dentro de `Sheet`/`Dialog` e já vem com teclado e leitor de tela. As
 * opções do projeto são texto curto, sem ícone nem busca, que é onde o Radix compensaria.
 */
export function Select({ className, size, invalid, children, 'aria-invalid': ariaInvalid, ...props }: SelectProps) {
    return (
        <div className={cn('relative w-full', className)}>
            <select
                data-slot="select"
                aria-invalid={invalid || ariaInvalid || undefined}
                className={cn(fieldVariants({ size }), 'cursor-pointer appearance-none truncate pr-10')}
                {...props}
            >
                {children}
            </select>
            <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
        </div>
    );
}
