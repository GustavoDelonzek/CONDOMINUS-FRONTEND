import type { Ref, TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { fieldBaseClasses } from './fieldVariants';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
    /** Marca o campo como inválido (`aria-invalid`, borda de erro). Dentro do `FormField`, vem do `error`. */
    invalid?: boolean;
    ref?: Ref<HTMLTextAreaElement>;
}

/** Texto longo (docs/design-system.md §8.3). Altura mínima de 96 px; o usuário pode esticar na vertical. */
export function Textarea({ className, invalid, 'aria-invalid': ariaInvalid, ...props }: TextareaProps) {
    return (
        <textarea
            data-slot="textarea"
            aria-invalid={invalid || ariaInvalid || undefined}
            className={cn(fieldBaseClasses, 'min-h-24 resize-y px-3 py-2', className)}
            {...props}
        />
    );
}
