import { useId, type ReactElement, type ReactNode } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { AlertCircle } from 'lucide-react';
import { FormProvider, useFormContext, useFormState } from 'react-hook-form';
import { cn } from '@/lib/utils';
import { Label } from './Label';

/**
 * Liga o `FormField` ao react-hook-form (`form` do shadcn/ui): envolva o `<form>` em
 * `<Form {...form}>` e passe `name` ao `FormField`; o erro sai do `formState` sozinho.
 */
export const Form = FormProvider;

export interface FormFieldProps {
    /** Rótulo visível, ligado ao campo por `htmlFor`. */
    label: ReactNode;
    /** Ajuda abaixo do campo, ligada por `aria-describedby`. */
    hint?: ReactNode;
    /** Mensagem de erro: borda vermelha no campo, `aria-invalid` e texto ligado por `aria-describedby`. */
    error?: string;
    /** Campo obrigatório: marca `aria-required`. Sem marca visual; o que se marca é o opcional (§9.3). */
    required?: boolean;
    /** Mostra "(opcional)" ao lado do rótulo. */
    optional?: boolean;
    /** Contador à direita do rótulo, ex.: "42/120" caracteres digitados do limite. */
    counter?: ReactNode;
    /** Nome do campo no react-hook-form. Dentro de `<Form>`, o erro vem do `formState`. */
    name?: string;
    /** Id do campo. Sem ele, o `FormField` gera um (`useId`). */
    id?: string;
    className?: string;
    /** Um único campo (`Input`, `Select`, `Textarea`...). Recebe id e atributos ARIA. */
    children: ReactElement;
}

/**
 * Campo de formulário com rótulo, ajuda e erro (docs/design-system.md §1.9 e §8.3). Gera o id e liga
 * `htmlFor`, `aria-invalid`, `aria-required` e `aria-describedby` no campo filho.
 */
export function FormField(props: FormFieldProps) {
    const form = useFormContext() as ReturnType<typeof useFormContext> | null;
    if (props.name && form) {
        return <ConnectedFormField {...props} name={props.name} />;
    }
    return <FormFieldView {...props} />;
}

/** `FormField` dentro de `<Form>`: lê o erro do campo `name` no `formState` (como o `useFormField` do shadcn). */
function ConnectedFormField(props: FormFieldProps & { name: string }) {
    const { getFieldState } = useFormContext();
    const formState = useFormState({ name: props.name });
    const { error } = getFieldState(props.name, formState);
    return <FormFieldView {...props} error={props.error ?? error?.message} />;
}

function FormFieldView({ label, hint, error, required, optional, counter, id, className, children }: FormFieldProps) {
    const autoId = useId();
    const fieldId = id ?? autoId;
    const hintId = hint ? `${fieldId}-hint` : undefined;
    const errorId = error ? `${fieldId}-error` : undefined;
    const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

    const labelNode = (
        <Label htmlFor={fieldId}>
            {label}
            {optional && <span className="font-normal text-muted-foreground"> (opcional)</span>}
        </Label>
    );

    return (
        <div data-slot="form-field" className={cn('flex flex-col gap-2', className)}>
            {counter === undefined ? (
                labelNode
            ) : (
                <div className="flex items-baseline justify-between gap-2">
                    {labelNode}
                    <span className="text-caption text-muted-foreground tabular-nums">{counter}</span>
                </div>
            )}
            <Slot
                id={fieldId}
                aria-invalid={error ? true : undefined}
                aria-required={required || undefined}
                aria-describedby={describedBy}
            >
                {children}
            </Slot>
            {hint && (
                <p id={hintId} className="text-caption text-muted-foreground">
                    {hint}
                </p>
            )}
            {error && (
                <p id={errorId} className="flex items-start gap-1 text-caption text-danger">
                    <AlertCircle aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
                    {error}
                </p>
            )}
        </div>
    );
}

export interface FieldGroupProps {
    /** Título do grupo (`<legend>`), lido pelo leitor de tela ao entrar em qualquer controle dele. */
    legend: ReactNode;
    className?: string;
    children: ReactNode;
}

/**
 * Grupo de controles com um rótulo só (`<fieldset>` + `<legend>`), para escolhas feitas com botões
 * ou listas, onde não há um campo único para o `FormField` ligar (docs/design-system.md §8.3).
 */
export function FieldGroup({ legend, className, children }: FieldGroupProps) {
    return (
        <fieldset data-slot="field-group" className={cn('flex min-w-0 flex-col gap-2', className)}>
            <legend className="mb-2 text-body-sm font-medium text-foreground">{legend}</legend>
            {children}
        </fieldset>
    );
}
