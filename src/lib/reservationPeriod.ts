import { formatDate, formatDateTime, toLocalDateString } from './format';

/*
 * Período de uma reserva em texto (Reservas, Início e o diálogo de decisão, FRONT #61).
 */

function formatTime(iso: string) {
    return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

/** "08:00 - 12:00". */
export function formatTimeRange(startIso: string, endIso: string) {
    return `${formatTime(startIso)} - ${formatTime(endIso)}`;
}

/** YYYY-MM-DD moved by `delta` days. */
export function shiftDay(day: string, delta: number) {
    const [y, m, d] = day.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

/** Whether the period ends on a later day than it starts (a block may). */
export function spansDays(startIso: string, endIso: string) {
    const startDay = toLocalDateString(startIso);
    const endDay = toLocalDateString(endIso);
    const end = new Date(endIso);
    // Ending at midnight still ends on the day before.
    const endsAtMidnight = end.getHours() === 0 && end.getMinutes() === 0;
    return !(startDay === endDay || (endsAtMidnight && shiftDay(startDay, 1) === endDay));
}

/** "10/05/2026 (08:00 - 12:00)", or both ends when it spans days (a block may). */
export function formatReservationPeriod(startIso: string, endIso: string) {
    if (!spansDays(startIso, endIso)) {
        return `${formatDate(startIso)} (${formatTimeRange(startIso, endIso)})`;
    }
    return `${formatDateTime(startIso)} até ${formatDateTime(endIso)}`;
}

/** "sáb., 26/12 · 18:00 - 23:00" (a linha da fila do Início), ou as duas pontas quando passa de um dia. */
export function formatReservationSlot(startIso: string, endIso: string) {
    if (spansDays(startIso, endIso)) return `${formatDateTime(startIso)} até ${formatDateTime(endIso)}`;
    const day = new Date(startIso).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
    return `${day} · ${formatTimeRange(startIso, endIso)}`;
}
