import type { InputHTMLAttributes, Ref } from 'react';
import { cn } from '@/lib/utils';
import { fieldVariants, type FieldVariantProps } from './fieldVariants';

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'>, FieldVariantProps {
    /** Marca o campo como inválido (`aria-invalid`, borda de erro). Dentro do `FormField`, vem do `error`. */
    invalid?: boolean;
    ref?: Ref<HTMLInputElement>;
}

/**
 * Campo de texto do design system (docs/design-system.md §8.3). Use dentro de `FormField` para ter
 * label, ajuda e erro ligados por id; fora dele, passe `aria-label`.
 */
export function Input({ className, size, invalid, type, 'aria-invalid': ariaInvalid, ...props }: InputProps) {
    return (
        <input
            type={type ?? 'text'}
            data-slot="input"
            aria-invalid={invalid || ariaInvalid || undefined}
            className={cn(fieldVariants({ size }), className)}
            {...props}
        />
    );
}
