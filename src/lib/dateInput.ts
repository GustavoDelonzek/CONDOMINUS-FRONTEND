import { addDays, addMonths, differenceInCalendarDays, endOfMonth, startOfMonth, subMonths } from 'date-fns';

/*
 * Datas e horários dos seletores do design system (docs/design-system.md §8.3; FRONT #59).
 *
 * O valor que circula entre o seletor, o formulário e a API é sempre o mesmo de antes do #59:
 * data em `YYYY-MM-DD` e horário em `HH:mm`. Só a exibição e a digitação usam `dd/mm/aaaa`
 * (§1 regra 12). As contas são feitas na data local, sem passar por UTC, para um dia não virar o
 * anterior no fuso do Brasil.
 */

/** Data local (meia-noite) de um `YYYY-MM-DD`; `undefined` se vazio ou inválido. */
export function isoToDate(iso: string | null | undefined): Date | undefined {
    if (!iso) return undefined;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!match) return undefined;
    const [, y, m, d] = match.map(Number);
    const date = new Date(y, m - 1, d);
    // 31/02 vira 03/03 no `Date`: aqui é inválido.
    if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return undefined;
    return date;
}

/** `YYYY-MM-DD` da data local. */
export function dateToIso(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

/** "20/12/2026" de "2026-12-20" (sem passar pelo fuso do navegador). */
export function isoToBr(iso: string | null | undefined): string {
    if (!iso) return '';
    const [y, m, d] = iso.split('-');
    if (!y || !m || !d) return '';
    return `${d}/${m}/${y}`;
}

/**
 * `YYYY-MM-DD` de uma data digitada: "20/12/2026", "20-12-2026", "20.12.2026", "20122026" ou com
 * ano de dois dígitos ("20/12/26" → 2026). `null` se não for uma data que existe.
 */
export function parseBrDate(text: string): string | null {
    const value = text.trim();
    let match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(value);
    if (!match) match = /^(\d{2})(\d{2})(\d{4})$/.exec(value);
    if (!match) return null;
    const day = Number(match[1]);
    const month = Number(match[2]);
    let year = Number(match[3]);
    if (match[3].length === 2) year += 2000;
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return isoToDate(iso) ? iso : null;
}

/**
 * Máscara de digitação `dd/mm/aaaa`. Só números: as barras entram sozinhas ("01122026" →
 * "01/12/2026"). A barra digitada é respeitada e fecha o dia ou o mês com um dígito ("1/12/2026"
 * fica como está; o `parseBrDate` aceita). Texto com outro separador fica como está.
 */
export function maskBrDate(text: string): string {
    if (/[^\d/]/.test(text)) return text.slice(0, 10);
    const parts = ['', '', ''];
    let index = 0;
    for (const char of text) {
        if (char === '/') {
            // A barra fecha o dia ou o mês; barra repetida ou no começo é ignorada.
            if (index < 2 && parts[index]) index += 1;
            continue;
        }
        if (index < 2 && parts[index].length === 2) index += 1;
        if (index === 2 && parts[2].length === 4) break;
        parts[index] += char;
    }
    return parts.slice(0, index + 1).join('/');
}

/**
 * A data digitada parece completa ("1/12/2026", "20-12-2026"): ano com quatro dígitos. Antes disso
 * a pessoa ainda está digitando ("1/12/20" viraria 2020 no meio do caminho).
 */
export function isCompleteBrDate(text: string): boolean {
    return /^\d{1,2}[/.-]\d{1,2}[/.-]\d{4}$/.test(text.trim());
}

/** Hoje em `YYYY-MM-DD`, na data local. */
export function todayIso(now: Date = new Date()): string {
    return dateToIso(now);
}

/** Dias do intervalo, contando os dois extremos ("01/12 a 01/12" = 1 dia). */
export function daysInRange(from: string, to: string): number {
    const a = isoToDate(from);
    const b = isoToDate(to);
    if (!a || !b) return 0;
    return differenceInCalendarDays(b, a) + 1;
}

/** "1 dia", "30 dias". */
export function formatDayCount(days: number): string {
    return `${days} ${days === 1 ? 'dia' : 'dias'}`;
}

/** Intervalo de datas em `YYYY-MM-DD` (os dois extremos inclusos). */
export interface DateRange {
    from: string;
    to: string;
}

export type DateRangePresetId =
    | 'today'
    | 'yesterday'
    | 'last7'
    | 'last30'
    | 'thisMonth'
    | 'lastMonth'
    | 'last3Months'
    | 'tomorrow'
    | 'next7'
    | 'next30'
    | 'wholeMonth'
    | 'nextMonth'
    | 'custom';

/**
 * Conjunto de atalhos: `past` (padrão) olha para trás (Relatório, Ocorrências); `future` olha para a
 * frente, para o que tem data marcada (reservas), e ainda tem "Mês passado".
 */
export type DateRangePresetSet = 'past' | 'future';

export interface DateRangePreset {
    id: DateRangePresetId;
    /** Rótulo do atalho ("Últimos 30 dias"). */
    label: string;
    /** Intervalo do atalho hoje; `null` em "Personalizado". */
    range: DateRange | null;
}

/** Os atalhos do `DateRangePicker`, na ordem da lista (protótipo "Seletor de período"). */
export function dateRangePresets(now: Date = new Date(), set: DateRangePresetSet = 'past'): DateRangePreset[] {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const iso = dateToIso;
    const lastMonth = subMonths(today, 1);
    const lastMonthPreset: DateRangePreset = {
        id: 'lastMonth',
        label: 'Mês passado',
        range: { from: iso(startOfMonth(lastMonth)), to: iso(endOfMonth(lastMonth)) },
    };
    const custom: DateRangePreset = { id: 'custom', label: 'Personalizado', range: null };
    const todayPreset: DateRangePreset = { id: 'today', label: 'Hoje', range: { from: iso(today), to: iso(today) } };

    if (set === 'future') {
        const tomorrow = addDays(today, 1);
        const nextMonth = addMonths(today, 1);
        return [
            todayPreset,
            { id: 'tomorrow', label: 'Amanhã', range: { from: iso(tomorrow), to: iso(tomorrow) } },
            { id: 'next7', label: 'Próximos 7 dias', range: { from: iso(today), to: iso(addDays(today, 6)) } },
            { id: 'next30', label: 'Próximos 30 dias', range: { from: iso(today), to: iso(addDays(today, 29)) } },
            { id: 'wholeMonth', label: 'Este mês', range: { from: iso(startOfMonth(today)), to: iso(endOfMonth(today)) } },
            {
                id: 'nextMonth',
                label: 'Próximo mês',
                range: { from: iso(startOfMonth(nextMonth)), to: iso(endOfMonth(nextMonth)) },
            },
            lastMonthPreset,
            custom,
        ];
    }

    return [
        todayPreset,
        { id: 'yesterday', label: 'Ontem', range: { from: iso(addDays(today, -1)), to: iso(addDays(today, -1)) } },
        { id: 'last7', label: 'Últimos 7 dias', range: { from: iso(addDays(today, -6)), to: iso(today) } },
        { id: 'last30', label: 'Últimos 30 dias', range: { from: iso(addDays(today, -29)), to: iso(today) } },
        { id: 'thisMonth', label: 'Este mês', range: { from: iso(startOfMonth(today)), to: iso(today) } },
        lastMonthPreset,
        {
            id: 'last3Months',
            label: 'Últimos 3 meses',
            range: { from: iso(addDays(subMonths(today, 3), 1)), to: iso(today) },
        },
        custom,
    ];
}

/** O atalho cujo intervalo é exatamente este (ou "Personalizado"). */
export function matchDateRangePreset(
    range: DateRange | null,
    now: Date = new Date(),
    set: DateRangePresetSet = 'past',
): DateRangePresetId | null {
    if (!range) return null;
    const preset = dateRangePresets(now, set).find((p) => p.range?.from === range.from && p.range?.to === range.to);
    return preset?.id ?? 'custom';
}

/**
 * Texto do intervalo para o gatilho: o nome do atalho em minúsculas ("últimos 30 dias"), um dia só
 * ("20/12/2026") ou "01/12/2026 a 20/12/2026".
 */
export function formatDateRange(range: DateRange, now: Date = new Date(), set: DateRangePresetSet = 'past'): string {
    const preset = dateRangePresets(now, set).find((p) => p.range?.from === range.from && p.range?.to === range.to);
    if (preset) return preset.label.charAt(0).toLowerCase() + preset.label.slice(1);
    if (range.from === range.to) return isoToBr(range.from);
    return `${isoToBr(range.from)} a ${isoToBr(range.to)}`;
}

// ---------------------------------------------------------------------------------------------
// Horário

/** Minutos desde a meia-noite de um `HH:mm`; `null` se inválido. */
export function timeToMinutes(time: string | null | undefined): number | null {
    if (!time) return null;
    const match = /^(\d{2}):(\d{2})$/.exec(time);
    if (!match) return null;
    const h = Number(match[1]);
    const m = Number(match[2]);
    if (h > 23 || m > 59) return null;
    return h * 60 + m;
}

/** `HH:mm` de minutos desde a meia-noite. */
export function minutesToTime(minutes: number): string {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * `HH:mm` de um horário digitado: "9" → 09:00, "930" → 09:30, "9:30", "9h30", "09h", "1830".
 * `null` se não for um horário do dia.
 */
export function parseTime(text: string): string | null {
    const value = text.trim().toLowerCase().replace(/\s/g, '');
    if (!value) return null;
    let match = /^(\d{1,2})(?:[:h.](\d{0,2}))?(?:min)?$/.exec(value);
    let h: number;
    let m: number;
    if (match) {
        h = Number(match[1]);
        m = match[2] ? Number(match[2].padEnd(2, '0')) : 0;
    } else {
        match = /^(\d{3,4})$/.exec(value);
        if (!match) return null;
        const digits = match[1].padStart(4, '0');
        h = Number(digits.slice(0, 2));
        m = Number(digits.slice(2));
    }
    if (h > 23 || m > 59) return null;
    return minutesToTime(h * 60 + m);
}

/** Horários de `step` em `step` minutos, de 00:00 a 23:30 (com `step` 30). */
export function timeOptions(step = 30): string[] {
    const options: string[] = [];
    for (let minutes = 0; minutes < 24 * 60; minutes += step) options.push(minutesToTime(minutes));
    return options;
}

/**
 * "5 h", "1 h 30 min", "45 min" entre dois `HH:mm`. Com `overnight`, fim antes do início termina no
 * dia seguinte (período de reserva "22:00–02:00" = 4 h); sem ele, dá `null`.
 */
export function formatTimeSpan(
    start: string | null | undefined,
    end: string | null | undefined,
    { overnight = false }: { overnight?: boolean } = {},
): string | null {
    const a = timeToMinutes(start);
    let b = timeToMinutes(end);
    if (a === null || b === null || a === b) return null;
    if (b < a) {
        if (!overnight) return null;
        b += 24 * 60;
    }
    const total = b - a;
    const h = Math.floor(total / 60);
    const m = total % 60;
    if (h === 0) return `${m} min`;
    return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
