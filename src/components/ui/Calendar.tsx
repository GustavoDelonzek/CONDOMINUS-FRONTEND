import { useEffect, useRef, type ComponentProps } from 'react';
import { DayButton as DayButtonPrimitive, DayPicker } from 'react-day-picker';
import { ptBR } from 'react-day-picker/locale';
import { format } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/*
 * Calendário do design system (docs/design-system.md §8.3; FRONT #59), sobre o `react-day-picker` v9
 * (`calendar` do shadcn/ui), em pt-BR (nomes de mês e dia e rótulos de acessibilidade do próprio
 * `react-day-picker/locale`).
 *
 * - Dia de 44 px abaixo de `md` e 40 px a partir dele (alvo de toque, §6.4); texto `body-sm` com
 *   `tabular-nums`.
 * - Selecionado é sempre marca (§3.4): o dia escolhido e as pontas do intervalo em `--primary` com
 *   texto branco; o meio do intervalo em `primary-soft` com o texto da marca.
 * - Hoje: 600, sublinhado e na cor da marca (não só a cor).
 * - Teclado do `react-day-picker`: setas andam pelos dias, PageUp/PageDown trocam de mês, Home/End vão
 *   ao começo e ao fim da semana, Enter escolhe.
 */

export type CalendarProps = ComponentProps<typeof DayPicker>;

export function Calendar({ className, classNames, showOutsideDays, components, ...props }: CalendarProps) {
    const isRange = props.mode === 'range';
    return (
        <DayPicker
            locale={ptBR}
            // Num intervalo de dois meses, o dia de fora repetiria o do mês vizinho.
            showOutsideDays={showOutsideDays ?? !isRange}
            // "D S T Q Q S S" no cabeçalho, como no protótipo; o leitor de tela ouve o nome inteiro.
            formatters={{ formatWeekdayName: (date) => format(date, 'ccccc', { locale: ptBR }) }}
            className={cn('p-3', className)}
            classNames={{
                months: 'relative flex flex-col gap-6 md:flex-row md:gap-8',
                month: 'flex flex-col gap-2',
                nav: 'absolute inset-x-0 top-0 flex items-center justify-between',
                button_previous: navButtonClasses,
                button_next: navButtonClasses,
                month_caption: 'flex h-11 items-center justify-center md:h-8',
                caption_label: 'text-body-sm font-semibold text-foreground first-letter:uppercase',
                month_grid: 'border-collapse',
                weekdays: 'flex',
                weekday: 'flex h-8 w-11 items-center justify-center text-caption font-medium text-muted-foreground md:w-10',
                week: 'mt-1 flex',
                day: 'p-0 text-center',
                range_start: 'rounded-l-md bg-primary-soft',
                range_middle: 'bg-primary-soft',
                range_end: 'rounded-r-md bg-primary-soft',
                hidden: 'invisible',
                ...classNames,
            }}
            components={{
                Chevron: ({ orientation }) =>
                    orientation === 'left' ? (
                        <ChevronLeft aria-hidden="true" className="size-4" />
                    ) : (
                        <ChevronRight aria-hidden="true" className="size-4" />
                    ),
                DayButton: CalendarDayButton,
                ...components,
            }}
            {...props}
        />
    );
}

const navButtonClasses = cn(
    'inline-flex size-11 cursor-pointer items-center justify-center rounded-md text-muted-foreground md:size-8',
    'transition-colors duration-150 hover:bg-accent hover:text-foreground motion-reduce:transition-none',
    'aria-disabled:pointer-events-none aria-disabled:opacity-50',
);

function CalendarDayButton({ day, modifiers, className, ...props }: ComponentProps<typeof DayButtonPrimitive>) {
    const ref = useRef<HTMLButtonElement>(null);
    // O `react-day-picker` move o foco pelo modificador `focused` (setas do teclado).
    useEffect(() => {
        if (modifiers.focused) ref.current?.focus();
    }, [modifiers.focused]);

    const edge = modifiers.range_start || modifiers.range_end;
    const solid = edge || (modifiers.selected && !modifiers.range_middle);
    return (
        <button
            ref={ref}
            data-day={day.isoDate}
            className={cn(
                'flex size-11 cursor-pointer items-center justify-center rounded-md text-body-sm tabular-nums md:size-10',
                'transition-colors duration-150 motion-reduce:transition-none',
                solid
                    ? 'bg-primary font-semibold text-primary-foreground'
                    : modifiers.range_middle
                      ? 'text-brand-soft-foreground hover:bg-card'
                      : modifiers.outside
                        ? 'text-muted-foreground hover:bg-accent'
                        : 'text-foreground hover:bg-accent',
                modifiers.today && !solid && 'font-semibold text-primary underline underline-offset-4',
                modifiers.disabled && 'cursor-not-allowed opacity-50 hover:bg-transparent',
                className,
            )}
            {...props}
        />
    );
}
