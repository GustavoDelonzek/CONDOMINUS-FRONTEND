import { useId, useRef, useState, type Ref } from 'react';
import { startOfMonth, subMonths } from 'date-fns';
import { CalendarDays, Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import {
    dateRangePresets,
    dateToIso,
    daysInRange,
    formatDateRange,
    formatDayCount,
    isoToBr,
    isoToDate,
    maskBrDate,
    matchDateRangePreset,
    parseBrDate,
    type DateRange,
    type DateRangePresetId,
} from '@/lib/dateInput';
import { Button } from './Button';
import { Calendar } from './Calendar';
import { Input } from './Input';
import { Label } from './Label';
import { Popover, PopoverContent, PopoverTrigger } from './Popover';
import { fieldVariants, type FieldVariantProps } from './fieldVariants';
import { filterChipClasses } from './filterChipVariants';

export interface DateRangePickerProps extends FieldVariantProps {
    /** Intervalo em `YYYY-MM-DD` (o formato da API); `null` sem período ("qualquer data"). */
    value: DateRange | null;
    /** Chamado no "Aplicar" (e no "Limpar"), com o atalho escolhido (`custom` quando à mão). */
    onChange: (value: DateRange | null, preset: DateRangePresetId | null) => void;
    /**
     * `chip` (padrão): pílula "Período: últimos 30 dias" acima do conteúdo (Relatório).
     * `field`: campo com a altura dos outros, para formulário e painel de filtros.
     */
    variant?: 'chip' | 'field';
    /** Prefixo do chip ("Período"). */
    label?: string;
    /** Texto sem período. */
    placeholder?: string;
    /** Primeira e última data que dá para escolher, em `YYYY-MM-DD` (ex.: `max` hoje no Relatório). */
    min?: string;
    max?: string;
    /** Tamanho máximo do intervalo, em dias (o Relatório aceita 366). */
    maxDays?: number;
    /** Mostra "Limpar" no rodapé quando há período (filtros opcionais). */
    clearable?: boolean;
    id?: string;
    disabled?: boolean;
    invalid?: boolean;
    /** Classes do gatilho (largura). */
    className?: string;
    'aria-invalid'?: boolean | 'true' | 'false';
    'aria-describedby'?: string;
    'aria-required'?: boolean | 'true' | 'false';
    'aria-label'?: string;
    ref?: Ref<HTMLButtonElement>;
}

interface Draft {
    from: string;
    to: string;
}

/**
 * Período com atalhos (docs/design-system.md §8.3 e §9.5; FRONT #59; protótipo "Seletor de período").
 *
 * Abre um popover com os atalhos à esquerda (Hoje, Ontem, Últimos 7 e 30 dias, Este mês, Mês
 * passado, Últimos 3 meses, Personalizado), dois meses lado a lado a partir de `md` (um no
 * celular, com os atalhos em duas colunas em cima), os campos De e Até digitáveis em `dd/mm/aaaa`,
 * a duração e Cancelar / Aplicar. Nada muda na página antes do "Aplicar"; Esc e clique fora
 * cancelam. O valor que sai é `{ from, to }` em `YYYY-MM-DD`, o formato da API.
 */
export function DateRangePicker({
    value,
    onChange,
    variant = 'chip',
    label = 'Período',
    placeholder = 'Qualquer data',
    min,
    max,
    maxDays,
    clearable = false,
    size,
    disabled,
    invalid,
    className,
    'aria-invalid': ariaInvalid,
    ref,
    ...triggerProps
}: DateRangePickerProps) {
    const desktop = useMediaQuery('(min-width: 768px)');
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState<Partial<Draft>>({});
    const [preset, setPreset] = useState<DateRangePresetId | null>(null);
    const [fromText, setFromText] = useState('');
    const [toText, setToText] = useState('');
    const [month, setMonth] = useState<Date>(new Date());
    const contentRef = useRef<HTMLDivElement>(null);
    const fromInputRef = useRef<HTMLInputElement>(null);
    const fieldId = useId();

    const presets = dateRangePresets();
    const inBounds = (iso: string) => (!min || iso >= min) && (!max || iso <= max);

    /** Primeiro mês à vista: o fim do intervalo fica no mês da direita (no celular, o único). */
    function monthFor(range: Partial<Draft>, twoMonths: boolean) {
        const end = isoToDate(range.to) ?? isoToDate(range.from) ?? isoToDate(max) ?? new Date();
        return startOfMonth(twoMonths ? subMonths(end, 1) : end);
    }

    function showRange(range: Partial<Draft>) {
        setDraft(range);
        setFromText(isoToBr(range.from));
        setToText(isoToBr(range.to));
    }

    function changeOpen(next: boolean) {
        if (next) {
            const start = value ?? {};
            showRange(start);
            setPreset(matchDateRangePreset(value));
            setMonth(monthFor(start, desktop));
        }
        setOpen(next);
    }

    function choosePreset(id: DateRangePresetId) {
        setPreset(id);
        const range = presets.find((p) => p.id === id)?.range;
        if (range) {
            showRange(range);
            setMonth(monthFor(range, desktop));
        } else {
            fromInputRef.current?.focus();
        }
    }

    function pickDay(day: Date) {
        const iso = dateToIso(day);
        let next: Partial<Draft>;
        // Intervalo completo ou vazio: o clique começa outro. Com o início marcado, o clique fecha o
        // intervalo (antes do início, vira o novo início e o antigo vira o fim).
        if (!draft.from || draft.to) next = { from: iso };
        else if (iso < draft.from) next = { from: iso, to: draft.from };
        else next = { from: draft.from, to: iso };
        showRange(next);
        setPreset(next.from && next.to ? matchDateRangePreset(next as Draft) : 'custom');
    }

    function typeDate(side: 'from' | 'to', raw: string) {
        const masked = maskBrDate(raw);
        if (side === 'from') setFromText(masked);
        else setToText(masked);
        const iso = masked.length >= 10 ? parseBrDate(masked) : null;
        const next = { ...draft, [side]: iso ?? undefined };
        setDraft(next);
        setPreset(next.from && next.to ? matchDateRangePreset(next as Draft) : 'custom');
        if (iso) setMonth(monthFor(side === 'to' ? next : { from: iso }, desktop && side === 'to'));
    }

    // O que impede o "Aplicar", na ordem em que a pessoa resolveria.
    const fromTyped = fromText.trim() !== '';
    const toTyped = toText.trim() !== '';
    let problem: string | null = null;
    if ((fromTyped && !draft.from && fromText.length >= 10) || (toTyped && !draft.to && toText.length >= 10)) {
        problem = 'Data inválida. Use dd/mm/aaaa.';
    } else if (draft.from && draft.to && draft.from > draft.to) {
        problem = 'A data inicial não pode ser depois da final.';
    } else if ((draft.from && !inBounds(draft.from)) || (draft.to && !inBounds(draft.to))) {
        problem =
            max && ((draft.to && draft.to > max) || (draft.from && draft.from > max))
                ? `Escolha uma data até ${isoToBr(max)}.`
                : `Escolha uma data a partir de ${isoToBr(min)}.`;
    } else if (maxDays && draft.from && draft.to && daysInRange(draft.from, draft.to) > maxDays) {
        problem = `O período pode ter no máximo ${maxDays} dias.`;
    }
    const complete = !!draft.from && !!draft.to;
    const canApply = complete && !problem;

    function apply() {
        if (!canApply) return;
        const range = { from: draft.from!, to: draft.to! };
        onChange(range, matchDateRangePreset(range));
        setOpen(false);
    }

    const shown = value ? formatDateRange(value) : null;
    const selected = { from: isoToDate(draft.from), to: isoToDate(draft.to) };
    const errorId = `${fieldId}-error`;

    return (
        <Popover open={open} onOpenChange={changeOpen}>
            <PopoverTrigger asChild>
                {variant === 'chip' ? (
                    <button
                        ref={ref}
                        type="button"
                        disabled={disabled}
                        className={cn(filterChipClasses(!!value), className)}
                        {...triggerProps}
                    >
                        <CalendarDays aria-hidden="true" className="size-4" />
                        {label}: {shown ?? placeholder.toLowerCase()}
                        <ChevronDown aria-hidden="true" />
                    </button>
                ) : (
                    <button
                        ref={ref}
                        type="button"
                        disabled={disabled}
                        aria-invalid={invalid || ariaInvalid || undefined}
                        className={cn(
                            fieldVariants({ size }),
                            'flex cursor-pointer items-center justify-between gap-2 text-left',
                            className,
                        )}
                        {...triggerProps}
                    >
                        <span className={cn('truncate', !shown && 'text-muted-foreground')}>
                            {shown ? shown.charAt(0).toUpperCase() + shown.slice(1) : placeholder}
                        </span>
                        <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                    </button>
                )}
            </PopoverTrigger>
            <PopoverContent
                ref={contentRef}
                aria-label="Escolher período"
                className="w-auto"
                onOpenAutoFocus={(event) => {
                    // O foco começa no atalho em uso (ou no primeiro).
                    event.preventDefault();
                    const target =
                        contentRef.current?.querySelector<HTMLElement>('[data-preset][aria-pressed="true"]') ??
                        contentRef.current?.querySelector<HTMLElement>('[data-preset]');
                    target?.focus();
                }}
            >
                <div className="flex flex-col md:flex-row">
                    <ul
                        aria-label="Atalhos"
                        className="grid grid-cols-2 gap-1 border-b border-border p-2 md:flex md:w-44 md:flex-col md:border-r md:border-b-0"
                    >
                        {presets.map((p) => {
                            const active = preset === p.id;
                            return (
                                <li key={p.id}>
                                    <button
                                        type="button"
                                        data-preset={p.id}
                                        aria-pressed={active}
                                        onClick={() => choosePreset(p.id)}
                                        className={cn(
                                            'flex h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-md px-3 text-left text-body-sm md:h-9',
                                            'transition-colors duration-150 motion-reduce:transition-none',
                                            active
                                                ? 'bg-primary-soft font-semibold text-brand-soft-foreground'
                                                : 'text-foreground hover:bg-accent',
                                        )}
                                    >
                                        {p.label}
                                        {active && <Check aria-hidden="true" className="size-4 shrink-0" />}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>

                    <div className="flex min-w-0 flex-col">
                        <Calendar
                            mode="range"
                            numberOfMonths={desktop ? 2 : 1}
                            month={month}
                            onMonthChange={setMonth}
                            startMonth={isoToDate(min)}
                            endMonth={isoToDate(max)}
                            selected={selected.from ? { from: selected.from, to: selected.to } : undefined}
                            onSelect={(_range, day) => pickDay(day)}
                            disabled={[
                                ...(min ? [{ before: isoToDate(min)! }] : []),
                                ...(max ? [{ after: isoToDate(max)! }] : []),
                            ]}
                            className="self-center md:self-auto md:px-4"
                        />

                        <div className="flex flex-col gap-3 border-t border-border p-3 md:px-4">
                            <div className="flex flex-wrap items-end gap-3">
                                <div className="flex flex-col gap-1">
                                    <Label htmlFor={`${fieldId}-from`} className="text-caption text-muted-foreground">
                                        De
                                    </Label>
                                    <Input
                                        ref={fromInputRef}
                                        id={`${fieldId}-from`}
                                        size="sm"
                                        inputMode="numeric"
                                        autoComplete="off"
                                        placeholder="dd/mm/aaaa"
                                        value={fromText}
                                        onChange={(e) => typeDate('from', e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                apply();
                                            }
                                        }}
                                        invalid={!!problem}
                                        aria-describedby={problem ? errorId : undefined}
                                        className="w-32 tabular-nums"
                                    />
                                </div>
                                <div className="flex flex-col gap-1">
                                    <Label htmlFor={`${fieldId}-to`} className="text-caption text-muted-foreground">
                                        Até
                                    </Label>
                                    <Input
                                        id={`${fieldId}-to`}
                                        size="sm"
                                        inputMode="numeric"
                                        autoComplete="off"
                                        placeholder="dd/mm/aaaa"
                                        value={toText}
                                        onChange={(e) => typeDate('to', e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                apply();
                                            }
                                        }}
                                        invalid={!!problem}
                                        aria-describedby={problem ? errorId : undefined}
                                        className="w-32 tabular-nums"
                                    />
                                </div>
                                {complete && !problem && (
                                    <span className="pb-2 text-caption text-muted-foreground tabular-nums">
                                        {formatDayCount(daysInRange(draft.from!, draft.to!))}
                                    </span>
                                )}
                            </div>

                            <p id={errorId} aria-live="polite" className={cn('text-caption text-danger', !problem && 'sr-only')}>
                                {problem}
                            </p>

                            <div className="flex flex-wrap items-center justify-end gap-2">
                                {clearable && value && (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="mr-auto"
                                        onClick={() => {
                                            onChange(null, null);
                                            setOpen(false);
                                        }}
                                    >
                                        Limpar período
                                    </Button>
                                )}
                                <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
                                    Cancelar
                                </Button>
                                <Button size="sm" onClick={apply} disabled={!canApply}>
                                    Aplicar
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    );
}
