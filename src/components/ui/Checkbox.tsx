import { useId, type ComponentProps, type ReactNode } from 'react';
import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Label } from './Label';

export interface CheckboxProps extends ComponentProps<typeof CheckboxPrimitive.Root> {
    /** Texto ao lado da caixa, ligado a ela (clicar no texto marca). */
    label?: ReactNode;
    /** Explicação abaixo do texto, ligada por `aria-describedby`. */
    description?: ReactNode;
    /** Marca o campo como inválido (`aria-invalid`, borda de erro). */
    invalid?: boolean;
    /** Classes do contêiner quando há `label`; sem `label`, da própria caixa. */
    className?: string;
}

/**
 * Caixa de seleção (`checkbox` do shadcn/ui, sobre o Radix Checkbox; docs/design-system.md §8.3).
 * Use `checked` e `onCheckedChange`. Com `label`, a linha toda tem 44 px de altura no celular (§6.4).
 * Sem `label`, a caixa tem só 16 px: quem chama garante a área de toque de 44 px (ex.: célula ou
 * linha clicável em volta) e o nome acessível (`aria-label`).
 */
export function Checkbox({
    label,
    description,
    invalid,
    className,
    id,
    'aria-invalid': ariaInvalid,
    ...props
}: CheckboxProps) {
    const autoId = useId();
    const boxId = id ?? autoId;
    const descriptionId = description ? `${boxId}-description` : undefined;

    const box = (
        <CheckboxPrimitive.Root
            id={boxId}
            data-slot="checkbox"
            aria-invalid={invalid || ariaInvalid || undefined}
            aria-describedby={descriptionId}
            className={cn(
                'peer flex size-4 shrink-0 items-center justify-center rounded-sm border border-input bg-card',
                'transition-colors duration-150 motion-reduce:transition-none',
                'data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground',
                'aria-invalid:border-danger',
                'disabled:cursor-not-allowed disabled:opacity-50',
                !label && className,
            )}
            {...props}
        >
            <CheckboxPrimitive.Indicator data-slot="checkbox-indicator">
                <Check aria-hidden="true" className="size-3" strokeWidth={3} />
            </CheckboxPrimitive.Indicator>
        </CheckboxPrimitive.Root>
    );

    if (!label) return box;

    return (
        <div className={cn('flex min-h-11 gap-3 md:min-h-0', description ? 'items-start' : 'items-center', className)}>
            <span className={cn('flex', description && 'h-5 items-center')}>{box}</span>
            <span className="flex flex-col gap-1">
                <Label htmlFor={boxId} className="cursor-pointer">
                    {label}
                </Label>
                {description && (
                    <span id={descriptionId} className="text-caption text-muted-foreground">
                        {description}
                    </span>
                )}
            </span>
        </div>
    );
}
