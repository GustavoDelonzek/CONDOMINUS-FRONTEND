import { useState, type FocusEvent, type Ref } from 'react';
import { CalendarDays } from 'lucide-react';
import { cn } from '@/lib/utils';
import { dateToIso, isCompleteBrDate, isoToBr, isoToDate, maskBrDate, parseBrDate } from '@/lib/dateInput';
import { Calendar } from './Calendar';
import { IconButton } from './IconButton';
import { Popover, PopoverContent, PopoverTrigger } from './Popover';
import { fieldVariants, type FieldVariantProps } from './fieldVariants';

export interface DatePickerProps extends FieldVariantProps {
    /** Data em `YYYY-MM-DD` (o formato da API); `''` sem data. */
    value: string;
    /** Recebe a data em `YYYY-MM-DD`, ou `''` quando o campo é apagado. */
    onChange: (value: string) => void;
    onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
    /** Primeira e última data aceitas, em `YYYY-MM-DD`. */
    min?: string;
    max?: string;
    id?: string;
    name?: string;
    disabled?: boolean;
    /** Marca o campo como inválido. Dentro do `FormField`, vem do `error`. */
    invalid?: boolean;
    placeholder?: string;
    /** Classes do contêiner (largura). */
    className?: string;
    'aria-invalid'?: boolean | 'true' | 'false';
    'aria-describedby'?: string;
    'aria-required'?: boolean | 'true' | 'false';
    'aria-label'?: string;
    ref?: Ref<HTMLInputElement>;
}

/**
 * Data única (docs/design-system.md §8.3; FRONT #59): campo digitável em `dd/mm/aaaa` (as barras
 * entram sozinhas) com um botão que abre o calendário de um mês. O valor continua `YYYY-MM-DD`.
 *
 * Use dentro de `FormField`: o `id` e o `aria-*` vão para o campo de texto. Com react-hook-form,
 * ligue por `useController` (`value`, `onChange`, `onBlur`), para o campo ser o filho direto do
 * `FormField`. A data vale assim que o ano tem quatro dígitos ("1/12/2026"); ao sair, "1/12/26"
 * também vale. Texto que não é uma data (ou fora de `min`/`max`) volta ao valor anterior.
 */
export function DatePicker({
    value,
    onChange,
    onBlur,
    min,
    max,
    size,
    disabled,
    invalid,
    placeholder = 'dd/mm/aaaa',
    className,
    'aria-invalid': ariaInvalid,
    ref,
    ...inputProps
}: DatePickerProps) {
    const [open, setOpen] = useState(false);
    const [text, setText] = useState(isoToBr(value));
    // O valor mudou por fora (atalho, "Limpar filtros"): o texto acompanha.
    const [shown, setShown] = useState(value);
    if (value !== shown) {
        setShown(value);
        setText(isoToBr(value));
    }

    const inBounds = (iso: string) => (!min || iso >= min) && (!max || iso <= max);
    const selected = isoToDate(value);

    function type(raw: string) {
        const masked = maskBrDate(raw);
        setText(masked);
        if (!masked.trim()) {
            setShown('');
            onChange('');
            return;
        }
        const iso = parseBrDate(masked);
        if (iso && inBounds(iso) && isCompleteBrDate(masked)) {
            setShown(iso);
            onChange(iso);
        }
    }

    function blur(event: FocusEvent<HTMLInputElement>) {
        const iso = parseBrDate(text);
        if (text.trim() && iso && inBounds(iso)) {
            setText(isoToBr(iso));
            if (iso !== value) {
                setShown(iso);
                onChange(iso);
            }
        } else if (text.trim()) {
            setText(isoToBr(value));
        }
        onBlur?.(event);
    }

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <div className={cn('relative w-full', className)}>
                <input
                    ref={ref}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    data-slot="date-picker"
                    value={text}
                    onChange={(e) => type(e.target.value)}
                    onBlur={blur}
                    onKeyDown={(e) => {
                        // Alt + seta para baixo abre o calendário, como num `<select>`.
                        if (e.altKey && e.key === 'ArrowDown') {
                            e.preventDefault();
                            setOpen(true);
                        }
                    }}
                    placeholder={placeholder}
                    disabled={disabled}
                    aria-invalid={invalid || ariaInvalid || undefined}
                    className={cn(fieldVariants({ size }), 'pr-12 tabular-nums md:pr-10')}
                    {...inputProps}
                />
                <PopoverTrigger asChild>
                    <IconButton
                        aria-label="Escolher no calendário"
                        icon={<CalendarDays className="size-4" />}
                        disabled={disabled}
                        className="absolute inset-y-0 right-0 my-auto md:right-1 md:size-8"
                    />
                </PopoverTrigger>
            </div>
            <PopoverContent aria-label="Calendário" className="w-auto">
                <Calendar
                    mode="single"
                    selected={selected}
                    defaultMonth={selected ?? isoToDate(max) ?? undefined}
                    disabled={[
                        ...(min ? [{ before: isoToDate(min)! }] : []),
                        ...(max ? [{ after: isoToDate(max)! }] : []),
                    ]}
                    onSelect={(date) => {
                        if (!date) return;
                        const iso = dateToIso(date);
                        setShown(iso);
                        setText(isoToBr(iso));
                        onChange(iso);
                        setOpen(false);
                    }}
                    autoFocus
                />
            </PopoverContent>
        </Popover>
    );
}
