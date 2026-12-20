import { useId, type ComponentProps, type ReactNode } from 'react';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import { cn } from '@/lib/utils';
import { Label } from './Label';

export interface SwitchProps extends ComponentProps<typeof SwitchPrimitive.Root> {
    /** Texto ao lado da chave, ligado a ela (clicar no texto alterna). */
    label?: ReactNode;
    /** Explicação abaixo do texto, ligada por `aria-describedby`. */
    description?: ReactNode;
    /** Classes do contêiner quando há `label`; sem `label`, da própria chave. */
    className?: string;
}

/**
 * Chave liga/desliga (`switch` do shadcn/ui, sobre o Radix Switch; docs/design-system.md §8.3).
 * Para preferência que vale na hora, sem botão de salvar; em formulário com "Salvar", use `Checkbox`.
 * Trilho de 44 × 24 px.
 */
export function Switch({ label, description, className, id, ...props }: SwitchProps) {
    const autoId = useId();
    const switchId = id ?? autoId;
    const descriptionId = description ? `${switchId}-description` : undefined;

    const control = (
        <SwitchPrimitive.Root
            id={switchId}
            data-slot="switch"
            aria-describedby={descriptionId}
            className={cn(
                'peer inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-transparent',
                'transition-colors duration-150 motion-reduce:transition-none',
                'data-[state=checked]:bg-primary data-[state=unchecked]:bg-input',
                'disabled:cursor-not-allowed disabled:opacity-50',
                !label && className,
            )}
            {...props}
        >
            <SwitchPrimitive.Thumb
                data-slot="switch-thumb"
                className={cn(
                    'pointer-events-none block size-5 rounded-full bg-card shadow-xs',
                    'transition-transform duration-150 motion-reduce:transition-none',
                    'data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0',
                )}
            />
        </SwitchPrimitive.Root>
    );

    if (!label) return control;

    return (
        <div className={cn('flex min-h-11 items-start gap-3 md:min-h-0', className)}>
            {control}
            <span className="flex flex-col gap-1">
                <Label htmlFor={switchId} className="cursor-pointer">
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
