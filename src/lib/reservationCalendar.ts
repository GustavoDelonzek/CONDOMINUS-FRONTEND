import type { AvailabilityDay, AvailabilitySlot, BookingRules } from '../services/commonAreaService';
import type { BackendReservation, ReservationStatus } from '../services/reservationService';

/*
 * Week calendar of a common area (#53). Everything here runs on the condominium's wall clock: an
 * instant becomes "the time the condominium's clock shows", kept as milliseconds on a UTC scale, so
 * days, slots and reservations compare without caring about the browser's time zone. The area's
 * periods are HH:MM in that zone, and the API reads days (YYYY-MM-DD) in it too.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** Default opening hours of the "Dia inteiro" period, as the API uses them (BookingRules.php). */
const DEFAULT_OPENS_AT = '08:00';
const DEFAULT_CLOSES_AT = '22:00';
const WHOLE_DAY = 'Dia inteiro';

/** Reservations that take the period, shown on the calendar; denied, canceled and expired free it. */
export const CALENDAR_STATUSES: ReservationStatus[] = ['pending', 'confirmed', 'completed', 'blocked'];

const partsFormatters = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone: string) {
    let formatter = partsFormatters.get(timeZone);
    if (!formatter) {
        formatter = new Intl.DateTimeFormat('en-US', {
            timeZone,
            hourCycle: 'h23',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
        });
        partsFormatters.set(timeZone, formatter);
    }
    return formatter;
}

/** The wall-clock time of the instant in `timeZone`, as milliseconds on a UTC scale. */
export function wallTime(instant: string | number | Date, timeZone: string) {
    const parts = Object.fromEntries(
        partsFormatter(timeZone)
            .formatToParts(new Date(instant))
            .map((p) => [p.type, p.value]),
    );
    return Date.UTC(
        Number(parts.year),
        Number(parts.month) - 1,
        Number(parts.day),
        Number(parts.hour),
        Number(parts.minute),
    );
}

/** Midnight of a YYYY-MM-DD day on the wall-clock scale. */
export function wallOfDay(day: string) {
    const [y, m, d] = day.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
}

/** The YYYY-MM-DD day of a wall-clock time. */
export function dayOfWall(wall: number) {
    return new Date(wall).toISOString().slice(0, 10);
}

/** YYYY-MM-DD moved by `delta` days. */
export function shiftDay(day: string, delta: number) {
    return dayOfWall(wallOfDay(day) + delta * DAY_MS);
}

/** Monday of the week of `day` (weeks start on Monday, as in Brazil's calendars). */
export function startOfWeek(day: string) {
    const weekday = new Date(wallOfDay(day)).getUTCDay();
    return shiftDay(day, -((weekday + 6) % 7));
}

export function weekDays(monday: string) {
    return Array.from({ length: 7 }, (_, i) => shiftDay(monday, i));
}

/** "seg., 15/12" / "segunda-feira, 15/12/2026" for a YYYY-MM-DD day. */
export function formatCalendarDay(day: string, style: 'short' | 'long' = 'short') {
    return new Date(wallOfDay(day)).toLocaleDateString('pt-BR', {
        timeZone: 'UTC',
        weekday: style,
        day: '2-digit',
        month: '2-digit',
        ...(style === 'long' ? { year: 'numeric' } : {}),
    });
}

/** "15/12/2026" for a YYYY-MM-DD day. */
export function formatDayDate(day: string) {
    return new Date(wallOfDay(day)).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

/** "18:00" in the condominium's zone. */
export function formatTimeIn(iso: string, timeZone: string) {
    return new Date(iso).toLocaleTimeString('pt-BR', { timeZone, hour: '2-digit', minute: '2-digit' });
}

function minutesOf(time: string) {
    const [h, m] = time.split(':').map(Number);
    return h * 60 + (m || 0);
}

/** A fixed period of the area, HH:MM in the condominium's zone; an end not after the start ends the next day. */
export interface CalendarSlot {
    key: string;
    label: string;
    start: string;
    end: string;
}

/** The area's periods as the API builds them: its slots by start, or one "Dia inteiro" from opening to closing. */
export function areaSlots(rules: BookingRules | null | undefined): CalendarSlot[] {
    const slots = (rules?.slots ?? [])
        .filter((s) => s.start && s.end)
        .map((s) => ({ label: s.label.trim() || `${s.start}–${s.end}`, start: s.start, end: s.end }))
        .sort((a, b) => a.start.localeCompare(b.start));
    const list = slots.length
        ? slots
        : [
              {
                  label: WHOLE_DAY,
                  start: rules?.opens_at || DEFAULT_OPENS_AT,
                  end: rules?.closes_at || DEFAULT_CLOSES_AT,
              },
          ];
    return list.map((s) => ({ ...s, key: `${s.start}|${s.end}|${s.label}` }));
}

export type CalendarCellState = 'taken' | 'free' | 'unavailable';

export interface CalendarCell {
    day: string;
    /** Reservations that overlap the period, by start. */
    reservations: BackendReservation[];
    /** The free period to book, when the API offers it for a reservation made now. */
    free: AvailabilitySlot | null;
    state: CalendarCellState;
}

export interface CalendarRow {
    /** `null`: reservations of the day outside every period of the area (e.g. an old period, a block). */
    slot: CalendarSlot | null;
    cells: CalendarCell[];
}

interface BuildWeekInput {
    days: string[];
    slots: CalendarSlot[];
    reservations: BackendReservation[];
    availability: AvailabilityDay[];
    timeZone: string;
}

/**
 * One row per period of the area and one cell per day. A cell is taken when a pending, confirmed,
 * completed or block reservation overlaps the period; free when the API offers the period for a
 * reservation made now; otherwise unavailable (past, too soon, too far ahead or inactive area).
 */
export function buildWeek({ days, slots, reservations, availability, timeZone }: BuildWeekInput): CalendarRow[] {
    const shown = reservations
        .filter((r) => CALENDAR_STATUSES.includes(r.status))
        .map((r) => ({ reservation: r, start: wallTime(r.start_time, timeZone), end: wallTime(r.end_time, timeZone) }))
        .sort((a, b) => a.start - b.start);
    const freeByStart = new Map<number, AvailabilitySlot>();
    for (const day of availability) {
        for (const slot of day.slots) freeByStart.set(wallTime(slot.start_time, timeZone), slot);
    }

    const placed = new Set<string>();
    const rows: CalendarRow[] = slots.map((slot) => ({
        slot,
        cells: days.map((day) => {
            const start = wallOfDay(day) + minutesOf(slot.start) * 60000;
            let end = wallOfDay(day) + minutesOf(slot.end) * 60000;
            if (end <= start) end += DAY_MS;
            const overlapping = shown.filter((r) => r.start < end && r.end > start);
            overlapping.forEach((r) => placed.add(`${day}|${r.reservation.id}`));
            const free = overlapping.length ? null : (freeByStart.get(start) ?? null);
            return {
                day,
                reservations: overlapping.map((r) => r.reservation),
                free,
                state: overlapping.length ? 'taken' : free ? 'free' : 'unavailable',
            };
        }),
    }));

    const otherCells = days.map((day) => {
        const start = wallOfDay(day);
        const outside = shown.filter(
            (r) => r.start < start + DAY_MS && r.end > start && !placed.has(`${day}|${r.reservation.id}`),
        );
        return {
            day,
            reservations: outside.map((r) => r.reservation),
            free: null,
            state: (outside.length ? 'taken' : 'unavailable') as CalendarCellState,
        };
    });
    if (otherCells.some((c) => c.reservations.length)) rows.push({ slot: null, cells: otherCells });

    return rows;
}
