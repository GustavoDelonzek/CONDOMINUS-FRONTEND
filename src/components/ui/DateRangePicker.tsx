import { useId, useRef, useState, type KeyboardEvent, type Ref } from 'react';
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
    isCompleteBrDate,
    isoToBr,
    isoToDate,
    maskBrDate,
    matchDateRangePreset,
    parseBrDate,
    type DateRange,
    type DateRangePresetId,
    type DateRangePresetSet,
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
    /**
     * Atalhos: `past` (padrão: Ontem, Últimos 7 dias...) ou `future` (Amanhã, Próximos 7 dias, Este
     * mês inteiro, Próximo mês...), para o que tem data marcada, como reservas.
     */
    presets?: DateRangePresetSet;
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
 *
 * Só atalhos e calendário rolam: De/Até, a mensagem e Cancelar / Aplicar ficam fixos embaixo,
 * à vista em tela baixa. Com `presets="future"`, os atalhos olham para a frente (reservas).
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
    presets: presetSet = 'past',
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
    // Campo que perdeu o foco com um texto que não é data.
    const [badText, setBadText] = useState({ from: false, to: false });
    const [month, setMonth] = useState<Date>(new Date());
    const contentRef = useRef<HTMLDivElement>(null);
    const fromInputRef = useRef<HTMLInputElement>(null);
    const fieldId = useId();

    const presets = dateRangePresets(undefined, presetSet);
    const matchPreset = (range: DateRange | null) => matchDateRangePreset(range, undefined, presetSet);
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
        setBadText({ from: false, to: false });
    }

    function changeOpen(next: boolean) {
        if (next) {
            const start = value ?? {};
            showRange(start);
            setPreset(matchPreset(value));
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
        setPreset(next.from && next.to ? matchPreset(next as Draft) : 'custom');
    }

    function typeDate(side: 'from' | 'to', raw: string) {
        const masked = maskBrDate(raw);
        if (side === 'from') setFromText(masked);
        else setToText(masked);
        setBadText((bad) => ({ ...bad, [side]: false }));
        // A data vale quando o ano tem quatro dígitos ("1/12/2026"); "1/12/26" vale ao sair do campo.
        const iso = isCompleteBrDate(masked) ? parseBrDate(masked) : null;
        const next = { ...draft, [side]: iso ?? undefined };
        setDraft(next);
        setPreset(next.from && next.to ? matchPreset(next as Draft) : 'custom');
        if (iso) setMonth(monthFor(side === 'to' ? next : { from: iso }, desktop && side === 'to'));
    }

    /** Ao sair do campo (ou no Enter): o texto vira a data, ou fica marcado como inválido. */
    function commitText(side: 'from' | 'to'): Partial<Draft> {
        const text = side === 'from' ? fromText : toText;
        if (!text.trim()) {
            const next = { ...draft, [side]: undefined };
            setDraft(next);
            return next;
        }
        const iso = parseBrDate(text);
        if (!iso) {
            setBadText((bad) => ({ ...bad, [side]: true }));
            return draft;
        }
        if (side === 'from') setFromText(isoToBr(iso));
        else setToText(isoToBr(iso));
        const next = { ...draft, [side]: iso };
        setDraft(next);
        setPreset(next.from && next.to ? matchPreset(next as Draft) : 'custom');
        return next;
    }

    /** O que impede o "Aplicar", na ordem em que a pessoa resolveria. */
    function problemOf(range: Partial<Draft>): string | null {
        // Texto que não é data: ao sair do campo, ou já com o ano completo ("31/02/2026").
        const badFrom = fromText.trim() !== '' && !range.from && (badText.from || isCompleteBrDate(fromText));
        const badTo = toText.trim() !== '' && !range.to && (badText.to || isCompleteBrDate(toText));
        if (badFrom || badTo) return 'Data inválida. Use dd/mm/aaaa.';
        if (range.from && range.to && range.from > range.to) return 'A data inicial não pode ser depois da final.';
        if ((range.from && !inBounds(range.from)) || (range.to && !inBounds(range.to))) {
            return max && ((range.to && range.to > max) || (range.from && range.from > max))
                ? `Escolha uma data até ${isoToBr(max)}.`
                : `Escolha uma data a partir de ${isoToBr(min)}.`;
        }
        if (maxDays && range.from && range.to && daysInRange(range.from, range.to) > maxDays) {
            return `O período pode ter no máximo ${maxDays} dias.`;
        }
        return null;
    }

    const problem = problemOf(draft);
    const complete = !!draft.from && !!draft.to;
    const canApply = complete && !problem;
    // Sem erro e sem intervalo completo: diz o que falta, para o "Aplicar" desabilitado ter motivo.
    let missing: string | null = null;
    if (!problem && !complete) {
        if ((fromText.trim() && !draft.from) || (toText.trim() && !draft.to)) missing = 'Termine de digitar a data (dd/mm/aaaa).';
        else if (!draft.from && !draft.to) missing = 'Escolha um atalho ou as datas inicial e final.';
        else if (!draft.from) missing = 'Escolha a data inicial.';
        else missing = 'Escolha a data final.';
    }

    function apply(range: Partial<Draft> = draft) {
        if (!range.from || !range.to || problemOf(range)) return;
        const next = { from: range.from, to: range.to };
        onChange(next, matchPreset(next));
        setOpen(false);
    }

    function enterKey(side: 'from' | 'to') {
        return (event: KeyboardEvent<HTMLInputElement>) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            apply(commitText(side));
        };
    }

    const shown = value ? formatDateRange(value, undefined, presetSet) : null;
    const selected = { from: isoToDate(draft.from), to: isoToDate(draft.to) };
    const messageId = `${fieldId}-message`;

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
                // Só atalhos e calendário rolam: De/Até, o erro e Cancelar / Aplicar ficam sempre à vista,
                // mesmo numa tela baixa (notebook, celular).
                className="flex w-auto flex-col overflow-hidden"
                onOpenAutoFocus={(event) => {
                    // O foco começa no atalho em uso (ou no primeiro).
                    event.preventDefault();
                    const target =
                        contentRef.current?.querySelector<HTMLElement>('[data-preset][aria-pressed="true"]') ??
                        contentRef.current?.querySelector<HTMLElement>('[data-preset]');
                    target?.focus();
                }}
            >
                <div className="custom-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain md:flex-row">
                    <ul
                        aria-label="Atalhos"
                        className="grid shrink-0 grid-cols-2 gap-1 border-b border-border p-2 md:flex md:w-44 md:flex-col md:border-r md:border-b-0"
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
                        className="shrink-0 self-center md:self-start md:px-4"
                    />
                </div>

                <div className="flex shrink-0 flex-col gap-2 border-t border-border p-3 md:px-4">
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
                                onBlur={() => commitText('from')}
                                onKeyDown={enterKey('from')}
                                invalid={!!problem}
                                aria-describedby={messageId}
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
                                onBlur={() => commitText('to')}
                                onKeyDown={enterKey('to')}
                                invalid={!!problem}
                                aria-describedby={messageId}
                                className="w-32 tabular-nums"
                            />
                        </div>
                        {complete && !problem && (
                            <span className="pb-2 text-caption text-muted-foreground tabular-nums">
                                {formatDayCount(daysInRange(draft.from!, draft.to!))}
                            </span>
                        )}
                    </div>

                    <p
                        id={messageId}
                        aria-live="polite"
                        className={cn('text-caption', problem ? 'text-danger' : 'text-muted-foreground', !problem && !missing && 'sr-only')}
                    >
                        {problem ?? missing}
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
                        <Button size="sm" onClick={() => apply()} disabled={!canApply}>
                            Aplicar
                        </Button>
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    );
}
