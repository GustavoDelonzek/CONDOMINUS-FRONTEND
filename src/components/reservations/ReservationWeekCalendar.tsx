import { useEffect, useId, useMemo, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, Lock, Plus } from 'lucide-react';
import * as commonAreaService from '../../services/commonAreaService';
import type { AvailabilityDay, AvailabilitySlot, BackendCommonArea } from '../../services/commonAreaService';
import * as reservationService from '../../services/reservationService';
import type { BackendReservation } from '../../services/reservationService';
import { describeApiError } from '../../lib/apiErrors';
import { RESERVATION_CALENDAR_TONE, RESERVATION_STATUS } from '../../lib/status';
import {
    areaSlots,
    buildWeek,
    dayOfWall,
    formatCalendarDay,
    formatDayDate,
    formatTimeIn,
    shiftDay,
    startOfWeek,
    wallTime,
    weekDays,
    type CalendarCell,
    type CalendarRow,
} from '../../lib/reservationCalendar';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { borderToneClasses, softToneClasses } from '@/components/ui/badgeVariants';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { FormField } from '@/components/ui/FormField';
import { IconButton } from '@/components/ui/IconButton';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';

/** The API pages reservations by at most 100; a week of one area rarely passes one page. */
const PAGE_SIZE = 100;
const MAX_PAGES = 5;

async function listWeekReservations(condominiumId: string, areaId: string, from: string, to: string) {
    const items: BackendReservation[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
        const result = await reservationService.listReservations(condominiumId, {
            commonAreaId: areaId,
            overlaps: { from, to },
            sort: 'oldest',
            perPage: PAGE_SIZE,
            page,
        });
        items.push(...result.items);
        if (page >= result.meta.last_page) break;
    }
    return items;
}

export interface ReservationWeekCalendarProps {
    condominiumId: string;
    /** `null` while they load. */
    areas: BackendCommonArea[] | null;
    areasError: string | null;
    onRetryAreas: () => void;
    areaId: string;
    onAreaChange: (areaId: string) => void;
    /** Monday of the week shown (YYYY-MM-DD, condominium's zone). */
    weekStart: string;
    onWeekChange: (monday: string) => void;
    /** Changes after an action elsewhere on the page (e.g. a reservation created): loads again. */
    refreshToken: number;
    /** "Bloco B · 402", as the list shows it. */
    unitLabel: (reservation: BackendReservation) => string;
    onOpenReservation: (reservation: BackendReservation) => void;
    onBook: (booking: { areaId: string; day: string; slot: AvailabilitySlot }) => void;
}

interface WeekData {
    key: string;
    reservations: BackendReservation[];
    availability: AvailabilityDay[];
    timeZone: string;
}

/**
 * Week of one common area (#53, docs/design-system.md §9.9): the area's periods as rows and the
 * days as columns, with each period free, taken or unavailable. From `xl` a table navigable with the
 * arrow keys; below it, an agenda by day.
 */
export function ReservationWeekCalendar({
    condominiumId,
    areas,
    areasError,
    onRetryAreas,
    areaId,
    onAreaChange,
    weekStart,
    onWeekChange,
    refreshToken,
    unitLabel,
    onOpenReservation,
    onBook,
}: ReservationWeekCalendarProps) {
    const titleId = useId();
    const area = areas?.find((a) => a.id === areaId) ?? null;
    const days = useMemo(() => weekDays(weekStart), [weekStart]);
    const weekEnd = days[6];

    const [retryToken, setRetryToken] = useState(0);
    const [data, setData] = useState<WeekData | null>(null);
    const [error, setError] = useState<{ key: string; message: string } | null>(null);
    const dataKey = `${condominiumId}|${areaId}|${weekStart}|${refreshToken}|${retryToken}`;

    useEffect(() => {
        if (!areaId) return;
        let cancelled = false;
        const key = `${condominiumId}|${areaId}|${weekStart}|${refreshToken}|${retryToken}`;
        Promise.all([
            listWeekReservations(condominiumId, areaId, weekStart, weekEnd),
            commonAreaService.getAvailability(condominiumId, areaId, { from: weekStart, to: weekEnd }),
        ])
            .then(([reservations, availability]) => {
                if (cancelled) return;
                setData({ key, reservations, availability: availability.days, timeZone: availability.meta.timezone });
            })
            .catch((err) => {
                if (!cancelled)
                    setError({ key, message: describeApiError(err, 'Não foi possível carregar o calendário.') });
            });
        return () => {
            cancelled = true;
        };
    }, [condominiumId, areaId, weekStart, weekEnd, refreshToken, retryToken]);

    // The previous week stays on screen, faded, while the next one loads.
    const current = data?.key === dataKey ? data : null;
    const shown = current ?? (data && data.key.split('|')[1] === areaId ? data : null);
    const loadError = error?.key === dataKey ? error.message : null;
    const timeZone = shown?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    const today = dayOfWall(wallTime(Date.now(), timeZone));

    const rows = useMemo(
        () =>
            shown && area
                ? buildWeek({
                      days,
                      slots: areaSlots(area.booking_rules),
                      reservations: shown.reservations,
                      availability: shown.availability,
                      timeZone,
                  })
                : [],
        [shown, area, days, timeZone],
    );

    if (areasError) {
        return <ErrorState message={areasError} onRetry={onRetryAreas} />;
    }
    if (areas && areas.length === 0) {
        return (
            <Card padding="none">
                <EmptyState
                    icon={CalendarDays}
                    title="Nenhuma área comum cadastrada"
                    description="O calendário mostra a semana de cada área comum. Cadastre uma, como o salão de festas, para ver os horários."
                    action={
                        <Button asChild>
                            <Link to="/syndic/common-areas">
                                <Plus aria-hidden="true" />
                                Cadastrar área comum
                            </Link>
                        </Button>
                    }
                />
            </Card>
        );
    }

    const weekLabel = `${formatDayDate(weekStart)} a ${formatDayDate(weekEnd)}`;
    const thisWeek = startOfWeek(today);

    return (
        <Card as="section" padding="none" aria-labelledby={titleId}>
            <div className="flex flex-col gap-4 border-b border-border p-4 md:flex-row md:flex-wrap md:items-end md:justify-between md:p-6">
                <FormField label="Área comum" className="md:w-72">
                    <Select value={areaId} onChange={(e) => onAreaChange(e.target.value)} disabled={!areas}>
                        {!areas && <option value="">Carregando...</option>}
                        {(areas ?? []).map((a) => (
                            <option key={a.id} value={a.id}>
                                {a.is_active ? a.name : `${a.name} (inativa)`}
                            </option>
                        ))}
                    </Select>
                </FormField>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                    <h2 id={titleId} className="whitespace-nowrap text-h3 text-foreground tabular-nums">
                        <span className="sr-only">Semana de </span>
                        {weekLabel}
                    </h2>
                    <div className="flex items-center gap-2">
                        <IconButton
                            variant="secondary"
                            aria-label="Semana anterior"
                            icon={<ChevronLeft />}
                            onClick={() => onWeekChange(shiftDay(weekStart, -7))}
                        />
                        <Button
                            variant="secondary"
                            onClick={() => onWeekChange(thisWeek)}
                            disabled={weekStart === thisWeek}
                        >
                            Ir para esta semana
                        </Button>
                        <IconButton
                            variant="secondary"
                            aria-label="Próxima semana"
                            icon={<ChevronRight />}
                            onClick={() => onWeekChange(shiftDay(weekStart, 7))}
                        />
                    </div>
                </div>
            </div>

            <CalendarLegend inactive={area ? !area.is_active : false} />

            {loadError ? (
                <div className="p-4 md:p-6">
                    <ErrorState message={loadError} onRetry={() => setRetryToken((t) => t + 1)} />
                </div>
            ) : !shown || !area ? (
                <CalendarSkeleton />
            ) : (
                <div
                    className={cn('transition-opacity motion-reduce:transition-none', !current && 'opacity-60')}
                    aria-busy={!current}
                >
                    <WeekTable
                        areaName={area.name}
                        weekLabel={weekLabel}
                        days={days}
                        today={today}
                        rows={rows}
                        timeZone={timeZone}
                        unitLabel={unitLabel}
                        onOpenReservation={onOpenReservation}
                        onBook={(day, slot) => onBook({ areaId, day, slot })}
                    />
                    <WeekAgenda
                        areaName={area.name}
                        days={days}
                        today={today}
                        rows={rows}
                        timeZone={timeZone}
                        unitLabel={unitLabel}
                        onOpenReservation={onOpenReservation}
                        onBook={(day, slot) => onBook({ areaId, day, slot })}
                    />
                </div>
            )}
        </Card>
    );
}

function CalendarLegend({ inactive }: { inactive: boolean }) {
    return (
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3 md:px-6">
            <span className="text-caption text-muted-foreground">Legenda:</span>
            <span className="inline-flex items-center gap-1 rounded-sm border border-dashed border-input px-2 text-caption font-medium text-primary">
                <Plus className="size-3" aria-hidden="true" /> Livre
            </span>
            {(['pending', 'confirmed', 'completed', 'blocked'] as const).map((status) => (
                <Badge key={status} tone={RESERVATION_CALENDAR_TONE[status] ?? 'neutral'} dot>
                    {RESERVATION_STATUS[status].label}
                </Badge>
            ))}
            <span className="text-caption text-muted-foreground">
                Indisponível: passou ou fora da antecedência da área
            </span>
            {inactive && (
                <Badge tone="neutral" variant="outline">
                    Área inativa: não recebe reservas
                </Badge>
            )}
        </div>
    );
}

function CalendarSkeleton() {
    return (
        <div role="status" className="flex flex-col gap-3 p-4 md:p-6">
            <span className="sr-only">Carregando calendário...</span>
            {[0, 1, 2].map((i) => (
                <div key={i} className="grid grid-cols-1 gap-2 xl:grid-cols-8">
                    {Array.from({ length: 8 }, (_, j) => (
                        <Skeleton key={j} className={cn('h-12', j > 1 && 'hidden xl:block')} />
                    ))}
                </div>
            ))}
        </div>
    );
}

interface WeekViewProps {
    areaName: string;
    days: string[];
    today: string;
    rows: CalendarRow[];
    timeZone: string;
    unitLabel: (reservation: BackendReservation) => string;
    onOpenReservation: (reservation: BackendReservation) => void;
    onBook: (day: string, slot: AvailabilitySlot) => void;
}

function capitalize(text: string) {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

function slotHours(row: CalendarRow) {
    return row.slot ? `${row.slot.start}–${row.slot.end}` : 'Outros horários';
}

/** Position of a focusable item of the grid, for the arrow keys. */
interface GridPosition {
    row: number;
    col: number;
    index: number;
}

function CellContent({
    cell,
    row,
    position,
    areaName,
    timeZone,
    unitLabel,
    onOpenReservation,
    onBook,
}: {
    cell: CalendarCell;
    row: CalendarRow;
    /** Only in the table: grid coordinates for the arrow keys. */
    position?: Omit<GridPosition, 'index'>;
} & Pick<WeekViewProps, 'areaName' | 'timeZone' | 'unitLabel' | 'onOpenReservation' | 'onBook'>) {
    const gridAttrs = (index: number) =>
        position ? { 'data-cal-row': position.row, 'data-cal-col': position.col, 'data-cal-index': index } : {};
    const longDay = formatCalendarDay(cell.day, 'long');

    if (cell.reservations.length) {
        return (
            <div className="flex flex-col gap-1">
                {cell.reservations.map((res, index) => {
                    const info = RESERVATION_STATUS[res.status];
                    const tone = RESERVATION_CALENDAR_TONE[res.status] ?? 'neutral';
                    const isBlock = res.status === 'blocked';
                    const who = res.unit ? unitLabel(res) : isBlock ? 'Área bloqueada' : 'Sem unidade';
                    const hours = `${formatTimeIn(res.start_time, timeZone)} às ${formatTimeIn(res.end_time, timeZone)}`;
                    return (
                        <button
                            key={res.id}
                            type="button"
                            {...gridAttrs(index)}
                            data-calendar-reservation-id={res.id}
                            onClick={() => onOpenReservation(res)}
                            className={cn(
                                'flex min-h-11 w-full min-w-0 cursor-pointer flex-col items-start rounded-md border-l-4 px-2 py-1 text-left transition-shadow hover:shadow-xs motion-reduce:transition-none',
                                softToneClasses[tone],
                                borderToneClasses[tone],
                            )}
                        >
                            <span className="flex w-full min-w-0 items-start gap-1 text-caption font-medium">
                                {isBlock && <Lock className="mt-0.5 size-3 shrink-0" aria-hidden="true" />}
                                <span className="min-w-0 break-words">{info.label}</span>
                            </span>{' '}
                            <span className="w-full truncate text-caption">{who}</span>
                            {!row.slot && <span className="w-full truncate text-caption tabular-nums">{hours}</span>}
                            {/* The rest of the full label (#53): area, day, time and protocol, for screen readers. */}
                            <span className="sr-only">
                                , {areaName}, {longDay}
                                {row.slot ? `, ${hours}` : ''}, {res.protocol}
                            </span>
                        </button>
                    );
                })}
            </div>
        );
    }

    if (cell.free && row.slot) {
        const free = cell.free;
        return (
            <button
                type="button"
                {...gridAttrs(0)}
                onClick={() => onBook(cell.day, free)}
                aria-label={`Livre: reservar ${areaName}, ${longDay}, ${row.slot.label} (${formatTimeIn(free.start_time, timeZone)} às ${formatTimeIn(free.end_time, timeZone)})`}
                className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-1 rounded-md border border-dashed border-input text-body-sm font-medium text-primary transition-colors hover:bg-accent motion-reduce:transition-none"
            >
                <Plus className="size-4" aria-hidden="true" />
                Livre
            </button>
        );
    }

    return (
        <span
            className={cn(
                'flex min-h-11 items-center text-caption text-muted-foreground',
                position ? 'justify-center' : 'justify-start',
            )}
        >
            {row.slot ? 'Indisponível' : '—'}
        </span>
    );
}

/** The arrow keys move between the reservations and free periods of the table (rows and days). */
function handleGridKeys(event: KeyboardEvent<HTMLTableSectionElement>) {
    const keys = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    const from = event.target as HTMLElement;
    if (from.dataset.calRow === undefined) return;
    const pos = (el: HTMLElement): GridPosition => ({
        row: Number(el.dataset.calRow),
        col: Number(el.dataset.calCol),
        index: Number(el.dataset.calIndex),
    });
    const at = pos(from);
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[data-cal-row]')).map((el) => ({
        el,
        ...pos(el),
    }));
    const pick = (list: typeof items, by: (a: (typeof items)[number], b: (typeof items)[number]) => number) =>
        list.sort(by)[0]?.el;

    let target: HTMLElement | undefined;
    switch (event.key) {
        case 'ArrowRight':
            target = pick(
                items.filter((i) => i.row === at.row && i.col > at.col),
                (a, b) => a.col - b.col || a.index - b.index,
            );
            break;
        case 'ArrowLeft':
            target = pick(
                items.filter((i) => i.row === at.row && i.col < at.col),
                (a, b) => b.col - a.col || a.index - b.index,
            );
            break;
        case 'ArrowDown':
            target =
                items.find((i) => i.row === at.row && i.col === at.col && i.index === at.index + 1)?.el ??
                pick(
                    items.filter((i) => i.col === at.col && i.row > at.row),
                    (a, b) => a.row - b.row || a.index - b.index,
                );
            break;
        case 'ArrowUp':
            target =
                items.find((i) => i.row === at.row && i.col === at.col && i.index === at.index - 1)?.el ??
                pick(
                    items.filter((i) => i.col === at.col && i.row < at.row),
                    (a, b) => b.row - a.row || b.index - a.index,
                );
            break;
        case 'Home':
            target = pick(
                items.filter((i) => i.row === at.row),
                (a, b) => a.col - b.col || a.index - b.index,
            );
            break;
        case 'End':
            target = pick(
                items.filter((i) => i.row === at.row),
                (a, b) => b.col - a.col || a.index - b.index,
            );
            break;
    }
    if (target) {
        event.preventDefault();
        target.focus();
    }
}

function WeekTable({ areaName, weekLabel, days, today, rows, ...cellProps }: WeekViewProps & { weekLabel: string }) {
    return (
        <div className="hidden px-2 pb-2 xl:block">
            <table className="w-full table-fixed border-collapse">
                <caption className="sr-only">
                    {areaName}, semana de {weekLabel}. Use as setas do teclado para andar entre os dias e os horários.
                </caption>
                <thead>
                    <tr className="border-b border-border">
                        <th
                            scope="col"
                            className="w-32 px-4 py-3 text-left text-caption font-medium text-muted-foreground"
                        >
                            Horário
                        </th>
                        {days.map((day) => {
                            const isToday = day === today;
                            return (
                                <th
                                    key={day}
                                    scope="col"
                                    aria-current={isToday ? 'date' : undefined}
                                    className={cn(
                                        'px-2 py-3 text-left text-body-sm font-medium capitalize tabular-nums',
                                        isToday ? 'text-primary' : 'text-foreground',
                                        day < today && 'text-muted-foreground',
                                    )}
                                >
                                    <span className="flex flex-wrap items-center gap-1">
                                        {formatCalendarDay(day)}
                                        {isToday && (
                                            <Badge tone="brand" size="sm">
                                                Hoje
                                            </Badge>
                                        )}
                                    </span>
                                </th>
                            );
                        })}
                    </tr>
                </thead>
                <tbody onKeyDown={handleGridKeys}>
                    {rows.map((row, rowIndex) => (
                        <tr key={row.slot?.key ?? 'other'} className="border-b border-border last:border-b-0">
                            <th scope="row" className="px-4 py-2 text-left align-top">
                                <span className="block text-body-sm font-medium text-foreground">
                                    {row.slot?.label ?? 'Fora dos horários'}
                                </span>
                                <span className="block text-caption text-muted-foreground tabular-nums">
                                    {slotHours(row)}
                                </span>
                            </th>
                            {row.cells.map((cell, colIndex) => (
                                <td key={cell.day} className="px-1 py-2 align-top">
                                    <CellContent
                                        cell={cell}
                                        row={row}
                                        position={{ row: rowIndex, col: colIndex }}
                                        areaName={areaName}
                                        {...cellProps}
                                    />
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function WeekAgenda({ areaName, days, today, rows, ...cellProps }: WeekViewProps) {
    return (
        <div className="grid grid-cols-1 gap-6 p-4 md:grid-cols-2 md:p-6 xl:hidden">
            {days.map((day, col) => {
                const isToday = day === today;
                const headingId = `agenda-${day}`;
                const dayRows = rows.filter((row) => row.slot || row.cells[col].reservations.length);
                return (
                    <section key={day} aria-labelledby={headingId} className="flex flex-col gap-3">
                        <h3
                            id={headingId}
                            aria-current={isToday ? 'date' : undefined}
                            className={cn(
                                'flex flex-wrap items-center gap-2 text-h3',
                                day < today ? 'text-muted-foreground' : 'text-foreground',
                            )}
                        >
                            {capitalize(formatCalendarDay(day, 'long'))}
                            {isToday && <Badge tone="brand">Hoje</Badge>}
                        </h3>
                        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
                            {dayRows.map((row) => (
                                <li key={row.slot?.key ?? 'other'} className="flex items-start gap-3 p-3">
                                    <div className="w-24 shrink-0 pt-1">
                                        <p className="text-body-sm font-medium text-foreground">
                                            {row.slot?.label ?? 'Fora dos horários'}
                                        </p>
                                        <p className="text-caption text-muted-foreground tabular-nums">
                                            {slotHours(row)}
                                        </p>
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <CellContent
                                            cell={row.cells[col]}
                                            row={row}
                                            areaName={areaName}
                                            {...cellProps}
                                        />
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </section>
                );
            })}
        </div>
    );
}
