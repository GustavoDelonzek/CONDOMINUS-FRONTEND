import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Calendar as CalendarIcon, Filter, Phone, X, Check, Users, Tag, ShieldCheck, Search, Plus } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useCondo } from '../../contexts/CondoContext';
import { describeApiError } from '../../lib/apiErrors';
import { isSplitView } from '../../lib/layout';
import * as reservationService from '../../services/reservationService';
import type { BackendReservation, ReservationListMeta, ReservationStatus } from '../../services/reservationService';
import * as commonAreaService from '../../services/commonAreaService';
import * as blockService from '../../services/blockService';
import * as unitService from '../../services/unitService';
import type { BackendCommonArea, BookingRules } from '../../services/commonAreaService';
import { formatDate, formatDateTime, toLocalDateString } from '../../lib/format';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { lazyModal } from '../../lib/lazyModal';
import { SegmentedTabs } from '../../components/ui/SegmentedTabs';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';

// Loaded on open: it brings react-hook-form and zod, kept out of the main bundle.
const ReservationFormDrawer = lazyModal(() =>
    import('../../components/ui/ReservationFormDrawer').then((m) => m.ReservationFormDrawer),
);

const STATUS_LABELS: Record<ReservationStatus, string> = {
    pending: 'Aguardando Aprovação',
    confirmed: 'Confirmado',
    denied: 'Recusado',
    canceled: 'Cancelado',
    completed: 'Concluído',
    expired: 'Expirado',
    blocked: 'Bloqueado',
};

const STATUS_STYLES: Record<ReservationStatus, string> = {
    pending: 'text-amber-600 border-amber-200 bg-amber-50',
    confirmed: 'text-emerald-600 border-emerald-200 bg-emerald-50',
    denied: 'text-destructive border-destructive/20 bg-destructive/10',
    canceled: 'text-muted-foreground border-border bg-accent',
    completed: 'text-muted-foreground border-border bg-accent',
    expired: 'text-orange-700 border-orange-200 bg-orange-50',
    blocked: 'text-slate-700 border-slate-300 bg-slate-100',
};

/**
 * Availability bar (FRONT #39): the selected reservation is brand; the others show whether the
 * time is taken (danger), may conflict (warning) or is free again (neutral). Text passes AA.
 */
const SELECTED_BAR_COLORS = 'bg-brand border-brand text-white';

const STATUS_BAR_COLORS: Record<ReservationStatus, string> = {
    pending: 'bg-amber-100 border-amber-300 text-amber-800',
    confirmed: 'bg-red-100 border-red-300 text-red-800',
    blocked: 'bg-red-100 border-red-300 text-red-800',
    denied: 'bg-accent border-border text-foreground',
    canceled: 'bg-accent border-border text-foreground',
    completed: 'bg-accent border-border text-foreground',
    expired: 'bg-accent border-border text-foreground',
};

function parseHM(time: string) {
    const [h, m] = time.split(':').map(Number);
    return h * 60 + (m || 0);
}

function minutesToHM(totalMinutes: number) {
    const h = Math.floor(totalMinutes / 60).toString().padStart(2, '0');
    const m = Math.round(totalMinutes % 60).toString().padStart(2, '0');
    return `${h}:${m}`;
}

/** Midnight of `day` (YYYY-MM-DD) and of the next day, in the browser's time zone. */
function dayWindow(day: string) {
    const [y, m, d] = day.split('-').map(Number);
    const start = new Date(y, m - 1, d).getTime();
    const end = new Date(y, m - 1, d + 1).getTime();
    return { start, end };
}

/** Whether the period overlaps `day` (its end is exclusive). */
function overlapsDay(res: BackendReservation, day: string) {
    const { start, end } = dayWindow(day);
    return new Date(res.start_time).getTime() < end && new Date(res.end_time).getTime() > start;
}

/**
 * Start and end of the period in minutes from the start of `day`, cut to the
 * day: a period that began on an earlier day starts at 00:00 and one that ends
 * on a later day goes to the end of the day.
 */
function minutesInDay(res: BackendReservation, day: string) {
    const { start, end } = dayWindow(day);
    const clip = (iso: string) => Math.round((Math.min(Math.max(new Date(iso).getTime(), start), end) - start) / 60000);
    return {
        startMin: clip(res.start_time),
        endMin: clip(res.end_time),
        startsBefore: new Date(res.start_time).getTime() < start,
        endsAfter: new Date(res.end_time).getTime() > end,
    };
}

/**
 * The axis of the day bar: from the earlier of the area's opening and the
 * first reservation of the day to the later of its closing and the last one,
 * so no reservation is cut (#23). The reservations widen it to whole hours.
 */
function timelineBounds(
    bookingRules: BookingRules | null | undefined,
    dayReservations: BackendReservation[],
    day: string,
) {
    let opens = bookingRules?.opens_at ? parseHM(bookingRules.opens_at) : 6 * 60;
    let closes = bookingRules?.closes_at ? parseHM(bookingRules.closes_at) : 22 * 60;
    if (closes <= opens) {
        opens = 6 * 60;
        closes = 22 * 60;
    }
    for (const res of dayReservations) {
        const period = minutesInDay(res, day);
        opens = Math.min(opens, Math.floor(period.startMin / 60) * 60);
        closes = Math.max(closes, Math.min(Math.ceil(period.endMin / 60) * 60, 24 * 60));
    }
    return { opens, closes };
}

/** "Bloco B · 402", as the inbox shows it; "Unidade 402" when the unit has no block. */
function unitLabel(unit: NonNullable<BackendReservation['unit']>, blockByUnit: Map<string, string>) {
    const block = unit.block?.name ?? blockByUnit.get(unit.id);
    return block ? `${block} · ${unit.number}` : `Unidade ${unit.number}`;
}

/** Block name of each unit of the condominium (the API pages units by 100). */
async function loadBlockByUnit(condominiumId: string) {
    const [blocks, first] = await Promise.all([
        blockService.listBlocks(condominiumId, 100),
        unitService.listUnits(condominiumId, { perPage: 100, page: 1 }),
    ]);
    const units = [...first.items];
    for (let page = 2; page <= first.meta.last_page; page++) {
        units.push(...(await unitService.listUnits(condominiumId, { perPage: 100, page })).items);
    }
    const blockName = new Map(blocks.items.map((b) => [b.id, b.name]));
    const byUnit = new Map<string, string>();
    for (const u of units) {
        const name = u.block_id ? blockName.get(u.block_id) : undefined;
        if (name) byUnit.set(u.id, name);
    }
    return byUnit;
}

function timelineBlockStyle(res: BackendReservation, day: string, bounds: { opens: number; closes: number }) {
    const total = bounds.closes - bounds.opens;
    const period = minutesInDay(res, day);
    const startMin = Math.min(Math.max(period.startMin, bounds.opens), bounds.closes);
    const endMin = Math.min(Math.max(period.endMin, bounds.opens), bounds.closes);
    const left = ((startMin - bounds.opens) / total) * 100;
    const width = Math.max(((endMin - startMin) / total) * 100, 4);
    return { left: `${left}%`, width: `${width}%` };
}

function tickPercent(minute: number, bounds: { opens: number; closes: number }) {
    const clamped = Math.min(Math.max(minute, bounds.opens), bounds.closes);
    return ((clamped - bounds.opens) / (bounds.closes - bounds.opens)) * 100;
}

function buildTimeMarks(
    dayReservations: BackendReservation[],
    selectedId: string,
    day: string,
    bounds: { opens: number; closes: number },
) {
    const marks = new Map<number, boolean>();
    for (const res of dayReservations) {
        const isSelected = res.id === selectedId;
        const period = minutesInDay(res, day);
        // A side cut at the edge of the day is not a time of this day.
        const minutes = [
            ...(period.startsBefore ? [] : [period.startMin]),
            ...(period.endsAfter ? [] : [period.endMin]),
        ];
        for (const minute of minutes) {
            // Only times strictly inside the opening hours; the edges have their own labels.
            if (minute <= bounds.opens || minute >= bounds.closes) continue;
            marks.set(minute, (marks.get(minute) ?? false) || isSelected);
        }
    }
    return Array.from(marks.entries()).map(([minute, isSelected]) => ({ minute, isSelected }));
}

function StatusBadge({ status }: { status: ReservationStatus }) {
    return (
        <span
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${STATUS_STYLES[status]}`}
        >
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            {STATUS_LABELS[status]}
        </span>
    );
}

function formatTimeRange(startIso: string, endIso: string) {
    const start = new Date(startIso);
    const end = new Date(endIso);
    const fmt = (d: Date) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    return `${fmt(start)} - ${fmt(end)}`;
}

const PER_PAGE = 20;

/** YYYY-MM-DD moved by `delta` days. */
function shiftDay(day: string, delta: number) {
    const [y, m, d] = day.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

const STATUS_OPTIONS: ReservationStatus[] = ['pending', 'confirmed', 'denied', 'canceled', 'completed', 'expired', 'blocked'];

type ActionStatus = 'confirmed' | 'denied' | 'canceled' | 'completed';

/** Deny (reason required), cancel or lift a block (reason optional): asked in a dialog. */
interface ReasonPrompt {
    reservation: BackendReservation;
    status: 'denied' | 'canceled';
}

// A block keeps its identity after being lifted (blocked -> canceled): blocks
// are the only reservations with neither resident nor unit.
function isBlockReservation(res: BackendReservation) {
    return res.status === 'blocked' || (!res.user_id && !res.unit_id);
}

/** Whether the period ends on a later day than it starts (a block may). */
function spansDays(startIso: string, endIso: string) {
    const startDay = toLocalDateString(startIso);
    const endDay = toLocalDateString(endIso);
    const end = new Date(endIso);
    // Ending at midnight still ends on the day before.
    const endsAtMidnight = end.getHours() === 0 && end.getMinutes() === 0;
    return !(startDay === endDay || (endsAtMidnight && shiftDay(startDay, 1) === endDay));
}

/** "10/05/2026 (08:00 - 12:00)", or both ends when it spans days (a block may). */
function formatPeriod(startIso: string, endIso: string) {
    if (!spansDays(startIso, endIso)) {
        return `${formatDate(startIso)} (${formatTimeRange(startIso, endIso)})`;
    }
    return `${formatDateTime(startIso)} até ${formatDateTime(endIso)}`;
}

const selectClass =
    'px-3 py-1.5 text-sm bg-input-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand/60 transition-colors';

export function Reservations() {
    const { activeCondoId } = useCondo();

    // Listing: every filter, the search, the counters and the pagination come from the API.
    const [activeTab, setActiveTab] = useState<'pending' | 'all'>('pending');
    const [filterPanelOpen, setFilterPanelOpen] = useState(false);
    const [filterStatus, setFilterStatus] = useState<ReservationStatus | ''>('');
    const [filterCommonArea, setFilterCommonArea] = useState('');
    const [filterDateFrom, setFilterDateFrom] = useState('');
    const [filterDateTo, setFilterDateTo] = useState('');
    // ?busca=RS-17&id=<uuid> (a link from the home) opens the screen searching
    // for it; the first load then selects that reservation (or, on wide screens, the first found).
    // The params are read once and then removed from the URL, so clearing the
    // search and reloading does not bring it back.
    const [searchParams, setSearchParams] = useSearchParams();
    const [searchText, setSearchText] = useState(() => searchParams.get('busca') ?? '');
    const [linkedId] = useState(() => searchParams.get('id'));
    useEffect(() => {
        if (searchParams.has('busca') || searchParams.has('id')) {
            setSearchParams({}, { replace: true });
        }
    }, [searchParams, setSearchParams]);
    const search = useDebouncedValue(searchText.trim());
    const [page, setPage] = useState(1);
    const [refreshToken, setRefreshToken] = useState(0);
    const filterRef = useRef<HTMLDivElement>(null);
    // The first reservation is opened only on the first load of a condominium;
    // later fetches must not open one (on small screens it hides the list).
    const autoSelectedCondoRef = useRef<string | null>(null);

    const [list, setList] = useState<{ key: string; items: BackendReservation[]; meta: ReservationListMeta } | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [commonAreas, setCommonAreas] = useState<BackendCommonArea[]>([]);
    const [blockByUnit, setBlockByUnit] = useState<{ condoId: string; map: Map<string, string> } | null>(null);

    // Kept apart from the page: stays open when a filter or an action takes it out of the list.
    const [selectedRes, setSelectedRes] = useState<BackendReservation | null>(null);
    const [dayList, setDayList] = useState<{ key: string; items: BackendReservation[]; failed: boolean } | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [actioningId, setActioningId] = useState<string | null>(null);
    const [reasonPrompt, setReasonPrompt] = useState<ReasonPrompt | null>(null);
    const [reasonText, setReasonText] = useState('');
    const [creating, setCreating] = useState(false);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
                setFilterPanelOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Another condominium: nothing of the previous one stays on screen.
    const [listedCondoId, setListedCondoId] = useState(activeCondoId);
    if (activeCondoId !== listedCondoId) {
        setListedCondoId(activeCondoId);
        setList(null);
        setSelectedRes(null);
        setReasonPrompt(null);
        setCreating(false);
        setFilterCommonArea('');
        setCommonAreas([]);
        setPage(1);
    }

    // A new search starts again from the first page.
    const [searchedFor, setSearchedFor] = useState(search);
    if (search !== searchedFor) {
        setSearchedFor(search);
        setPage(1);
    }

    useEffect(() => {
        if (!activeCondoId) return;
        let cancelled = false;
        commonAreaService
            .listCommonAreas(activeCondoId, 100)
            .then((result) => {
                if (!cancelled) setCommonAreas(result.items);
            })
            .catch(() => {
                // Only feeds the area filter; the listing still works without it.
            });
        loadBlockByUnit(activeCondoId)
            .then((map) => {
                if (!cancelled) setBlockByUnit({ condoId: activeCondoId, map });
            })
            .catch(() => {
                // Without it the units show as "Unidade 402", with no block.
            });
        return () => {
            cancelled = true;
        };
    }, [activeCondoId]);

    const params = useMemo<reservationService.ListReservationsParams>(
        () => ({
            status: activeTab === 'pending' ? 'pending' : filterStatus || undefined,
            commonAreaId: filterCommonArea || undefined,
            dateFrom: filterDateFrom || undefined,
            dateTo: filterDateTo || undefined,
            search: search || undefined,
            // The pending queue starts with the nearest reservation.
            sort: activeTab === 'pending' ? 'oldest' : undefined,
            page,
            perPage: PER_PAGE,
        }),
        [activeTab, filterStatus, filterCommonArea, filterDateFrom, filterDateTo, search, page],
    );
    const listKey = `${activeCondoId}|${refreshToken}|${JSON.stringify(params)}`;

    useEffect(() => {
        if (!activeCondoId) return;
        let cancelled = false;
        const key = `${activeCondoId}|${refreshToken}|${JSON.stringify(params)}`;
        reservationService
            .listReservations(activeCondoId, params)
            .then((result) => {
                if (cancelled) return;
                // The list shrank under the current page (e.g. its last item was approved).
                if (result.meta.current_page > result.meta.last_page) {
                    setPage(result.meta.last_page);
                    return;
                }
                setList({ key, ...result });
                setLoadError(null);
                const firstLoad = autoSelectedCondoRef.current !== activeCondoId;
                autoSelectedCondoRef.current = activeCondoId;
                setSelectedRes((current) => {
                    if (!current) {
                        if (!firstLoad) return null;
                        const linked = result.items.find((r) => r.id === linkedId);
                        if (linked) return linked;
                        // On small screens the screen opens on the list (FRONT #10).
                        return isSplitView() ? (result.items[0] ?? null) : null;
                    }
                    return result.items.find((r) => r.id === current.id) ?? current;
                });
            })
            .catch((err) => {
                if (cancelled) return;
                setLoadError(describeApiError(err, 'Não foi possível carregar as reservas.'));
            });
        return () => {
            cancelled = true;
        };
    }, [activeCondoId, params, refreshToken, linkedId]);

    // The day of the selected reservation in its area, asked to the API (it may
    // not be on the current page). A day holds few reservations. It keeps what
    // overlaps the day, so a block that began on an earlier day shows too. The
    // API reads overlaps_from/overlaps_to in the condominium's time zone and
    // `day` is in the browser's, so ask for the days around it and keep what
    // overlaps the browser's day here.
    const selectedId = selectedRes?.id ?? null;
    const dayAreaId = selectedRes?.common_area_id ?? null;
    const day = selectedRes ? toLocalDateString(selectedRes.start_time) : null;
    const dayKey = `${dayAreaId}|${day}|${refreshToken}`;

    useEffect(() => {
        if (!activeCondoId || !dayAreaId || !day) return;
        let cancelled = false;
        const key = `${dayAreaId}|${day}|${refreshToken}`;
        reservationService
            .listReservations(activeCondoId, {
                commonAreaId: dayAreaId,
                overlaps: { from: shiftDay(day, -1), to: shiftDay(day, 1) },
                perPage: 100,
            })
            .then((result) => {
                if (cancelled) return;
                const items = result.items.filter((r) => overlapsDay(r, day));
                setDayList({ key, items, failed: false });
            })
            .catch(() => {
                if (!cancelled) setDayList({ key, items: [], failed: true });
            });
        return () => {
            cancelled = true;
        };
    }, [activeCondoId, dayAreaId, day, refreshToken]);

    const items = list?.items ?? [];
    const meta = list?.meta ?? null;
    const counts = meta?.counts;
    const totalCount = counts ? STATUS_OPTIONS.reduce((sum, s) => sum + (counts[s] ?? 0), 0) : 0;
    const isFetching = list?.key !== listKey && !loadError;
    const hasExtraFilters = !!filterStatus || !!filterCommonArea || !!filterDateFrom || !!filterDateTo;

    const dayItems = dayList?.key === dayKey ? dayList.items : [];
    const dayFailed = dayList?.key === dayKey && dayList.failed;
    const dayReservations = selectedRes
        ? [selectedRes, ...dayItems.filter((r) => r.id !== selectedRes.id)].sort(
              (a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime(),
          )
        : [];
    const otherSameDay = dayReservations.filter((r) => r.id !== selectedId);
    const timelineRange =
        selectedRes && day ? timelineBounds(selectedRes.common_area?.booking_rules, dayReservations, day) : null;
    const unitBlocks = blockByUnit?.condoId === activeCondoId ? blockByUnit.map : new Map<string, string>();
    const timeMarks =
        selectedRes && timelineRange && day ? buildTimeMarks(dayReservations, selectedRes.id, day, timelineRange) : [];

    function changeFilter<T>(setter: (value: T) => void) {
        return (value: T) => {
            setter(value);
            setPage(1);
        };
    }

    function handleTabChange(tab: 'pending' | 'all') {
        setActiveTab(tab);
        setFilterStatus('');
        setPage(1);
    }

    function clearFilters() {
        setFilterStatus('');
        setFilterCommonArea('');
        setFilterDateFrom('');
        setFilterDateTo('');
        setPage(1);
    }

    async function handleAction(reservation: BackendReservation, status: ActionStatus, reason?: string) {
        if (!activeCondoId) return false;
        setActioningId(reservation.id);
        setActionError(null);
        try {
            const updated = await reservationService.updateReservationStatus(activeCondoId, reservation.id, status, reason);
            // Only if it is still the one open: another may have been picked meanwhile.
            setSelectedRes((current) => (current?.id === updated.id ? updated : current));
            setRefreshToken((t) => t + 1);
            return true;
        } catch (err) {
            setActionError(describeApiError(err, 'Não foi possível atualizar a reserva.'));
            return false;
        } finally {
            setActioningId(null);
        }
    }

    // Made by the syndic, it is already confirmed: shown under "Todos", open in the details.
    function handleCreated(reservation: BackendReservation) {
        setCreating(false);
        setActionError(null);
        setActiveTab('all');
        setFilterStatus('');
        setPage(1);
        setSelectedRes(reservation);
        setRefreshToken((t) => t + 1);
    }

    function openReasonPrompt(reservation: BackendReservation, status: ReasonPrompt['status']) {
        setReasonText('');
        setActionError(null);
        setReasonPrompt({ reservation, status });
    }

    async function submitReasonPrompt() {
        if (!reasonPrompt) return;
        if (reasonPrompt.status === 'denied' && !reasonText.trim()) return;
        const done = await handleAction(reasonPrompt.reservation, reasonPrompt.status, reasonText);
        if (done) setReasonPrompt(null);
    }

    const reasonRequired = reasonPrompt?.status === 'denied';
    const promptIsBlock = reasonPrompt?.reservation.status === 'blocked';
    const promptTitle = reasonRequired ? 'Recusar reserva' : promptIsBlock ? 'Remover bloqueio' : 'Cancelar reserva';
    const promptConfirmLabel = reasonRequired ? 'Recusar' : promptIsBlock ? 'Remover bloqueio' : 'Cancelar reserva';
    const isActioningPrompt = !!reasonPrompt && actioningId === reasonPrompt.reservation.id;
    const isApproval =
        !!selectedRes &&
        !isBlockReservation(selectedRes) &&
        (selectedRes.status === 'confirmed' || selectedRes.status === 'completed');

    return (
        <div className="flex flex-col h-full bg-background overflow-hidden relative">
            {loadError && (
                <ErrorState
                    className="mx-4 md:mx-6 mt-4"
                    message={loadError}
                    onRetry={() => setRefreshToken((t) => t + 1)}
                />
            )}

            <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
                <div
                    className={`
                    w-full lg:w-[320px] xl:w-[380px] flex flex-col bg-card border-r border-border shrink-0 z-10
                    ${selectedId ? 'hidden lg:flex' : 'flex'}
                `}
                >
                    <div className="p-4 md:p-6 lg:max-xl:px-4 flex flex-col h-full overflow-hidden">
                        <div className="flex items-center justify-between gap-2 mb-6">
                            <h3 className="font-bold text-xl text-foreground">Reservas</h3>
                            <div className="flex items-center gap-4 lg:max-xl:gap-2">
                                <button
                                    onClick={() => setCreating(true)}
                                    className="bg-brand text-white min-h-11 px-3 lg:max-xl:px-2 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1.5 lg:max-xl:gap-1 whitespace-nowrap hover:bg-brand/90 transition-colors shadow-sm cursor-pointer"
                                >
                                    <Plus size={16} /> Nova reserva
                                </button>
                                <div className="relative" ref={filterRef}>
                                    <button
                                        onClick={() => setFilterPanelOpen((v) => !v)}
                                        title="Filtrar"
                                        aria-label="Filtrar"
                                        className="inline-flex items-center justify-center min-w-11 min-h-11 relative text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                                    >
                                        <Filter size={20} strokeWidth={1.5} />
                                        {hasExtraFilters && (
                                            <span aria-hidden="true" className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-brand" />
                                        )}
                                    </button>

                                    {filterPanelOpen && (
                                        <div className="absolute right-0 top-full mt-2 w-72 bg-card border border-border rounded-xl shadow-lg p-4 z-30 flex flex-col gap-4">
                                            <div className="flex items-center justify-between">
                                                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                                    Filtros
                                                </p>
                                                <button
                                                    onClick={() => setFilterPanelOpen(false)}
                                                    aria-label="Fechar"
                                                    className="inline-flex items-center justify-center min-w-11 min-h-11 -m-3 text-muted-foreground hover:text-foreground cursor-pointer"
                                                >
                                                    <X size={14} />
                                                </button>
                                            </div>

                                            {activeTab === 'all' && (
                                                <div className="flex flex-col gap-1.5">
                                                    <label className="text-xs font-medium text-foreground">Status</label>
                                                    <select
                                                        value={filterStatus}
                                                        onChange={(e) => changeFilter(setFilterStatus)(e.target.value as ReservationStatus | '')}
                                                        className={selectClass}
                                                    >
                                                        <option value="">Todos os status</option>
                                                        {STATUS_OPTIONS.map((s) => (
                                                            <option key={s} value={s}>
                                                                {STATUS_LABELS[s]}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            )}

                                            <div className="flex flex-col gap-1.5">
                                                <label className="text-xs font-medium text-foreground">Área comum</label>
                                                <select
                                                    value={filterCommonArea}
                                                    onChange={(e) => changeFilter(setFilterCommonArea)(e.target.value)}
                                                    className={selectClass}
                                                >
                                                    <option value="">Todas as áreas</option>
                                                    {commonAreas.map((area) => (
                                                        <option key={area.id} value={area.id}>
                                                            {area.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div className="grid grid-cols-2 gap-2">
                                                <div className="flex flex-col gap-1.5">
                                                    <label className="text-xs font-medium text-foreground">De</label>
                                                    <input
                                                        type="date"
                                                        value={filterDateFrom}
                                                        max={filterDateTo || undefined}
                                                        onChange={(e) => changeFilter(setFilterDateFrom)(e.target.value)}
                                                        className={selectClass}
                                                    />
                                                </div>
                                                <div className="flex flex-col gap-1.5">
                                                    <label className="text-xs font-medium text-foreground">Até</label>
                                                    <input
                                                        type="date"
                                                        value={filterDateTo}
                                                        min={filterDateFrom || undefined}
                                                        onChange={(e) => changeFilter(setFilterDateTo)(e.target.value)}
                                                        className={selectClass}
                                                    />
                                                </div>
                                            </div>

                                            {hasExtraFilters && (
                                                <button
                                                    onClick={clearFilters}
                                                    className="inline-flex items-center min-h-11 text-xs font-semibold text-brand hover:opacity-80 transition-opacity self-start cursor-pointer"
                                                >
                                                    Limpar filtros
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="mb-4">
                            <SegmentedTabs
                                label="Status"
                                value={activeTab}
                                onChange={handleTabChange}
                                options={[
                                    { value: 'pending', label: 'Pendentes', count: counts?.pending ?? 0 },
                                    { value: 'all', label: 'Todos', count: totalCount },
                                ]}
                            />
                        </div>

                        <div className="relative mb-4">
                            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                            <input
                                type="text"
                                value={searchText}
                                onChange={(e) => setSearchText(e.target.value)}
                                maxLength={100}
                                placeholder="Buscar por protocolo (RS-17) ou unidade..."
                                className="w-full pl-9 pr-4 py-2 bg-accent/50 border border-border rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-brand placeholder:text-muted-foreground"
                            />
                        </div>

                        <div
                            className={`flex-1 min-h-0 overflow-y-auto custom-scrollbar -mx-4 md:-mx-6 transition-opacity ${isFetching && list ? 'opacity-60' : ''}`}
                        >
                            {!list && !loadError ? (
                                <p className="px-4 md:px-6 text-sm text-muted-foreground">Carregando...</p>
                            ) : items.length === 0 ? (
                                <EmptyState className="py-12" message="Nenhuma reserva encontrada." />
                            ) : (
                                items.map((res) => (
                                    <button
                                        key={res.id}
                                        type="button"
                                        onClick={() => setSelectedRes(res)}
                                        aria-current={selectedId === res.id ? 'true' : undefined}
                                        className={`block w-full text-left p-4 md:p-6 cursor-pointer transition-colors border-b border-border relative focus-visible:-outline-offset-2
                                            ${selectedId === res.id ? 'bg-background border-l-[3px] border-l-brand' : 'bg-card hover:bg-accent/20 border-l-[3px] border-l-transparent'}
                                        `}
                                    >
                                        <span className="flex justify-between items-start mb-3">
                                            <span className="flex items-center gap-1.5 flex-wrap">
                                                <span className="text-xs font-black text-foreground">{res.protocol}</span>
                                                <StatusBadge status={res.status} />
                                            </span>
                                            <span className="text-[11px] text-muted-foreground font-medium">
                                                {formatDate(res.created_at)}
                                            </span>
                                        </span>
                                        <span className="block font-bold text-sm text-foreground mb-1 leading-tight">
                                            {res.common_area?.name ?? 'Área removida'}
                                        </span>
                                        <span className="text-[11px] text-muted-foreground mb-4 line-clamp-2 leading-relaxed">
                                            {isBlockReservation(res)
                                                ? `Área bloqueada: ${formatPeriod(res.start_time, res.end_time)}.`
                                                : `Reserva solicitada por ${res.user?.full_name ?? 'morador'} para ${formatPeriod(res.start_time, res.end_time)}.`}
                                        </span>
                                        <span className="flex items-center justify-between">
                                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-accent text-[10px] font-bold text-muted-foreground uppercase rounded">
                                                {res.unit ? unitLabel(res.unit, unitBlocks) : isBlockReservation(res) ? 'Condomínio' : '—'}
                                            </span>
                                        </span>
                                    </button>
                                ))
                            )}
                        </div>

                        {meta && (
                            <div className="-mx-4 md:-mx-6 -mb-4 md:-mb-6">
                                <Pagination page={page} lastPage={meta.last_page} total={meta.total} onChange={setPage} />
                            </div>
                        )}
                    </div>
                </div>

                <div
                    className={`
                    flex-1 min-h-0 flex flex-col bg-background min-w-0 relative
                    ${!selectedId ? 'hidden lg:flex' : 'flex'}
                `}
                >
                    <button
                        onClick={() => setSelectedRes(null)}
                        className="lg:hidden absolute top-3 left-4 min-h-11 px-2 cursor-pointer text-brand font-bold flex items-center gap-1 z-20"
                    >
                        &lsaquo; Voltar
                    </button>

                    <div className="flex-1 min-h-0 overflow-y-auto p-6 md:p-8 2xl:p-12 custom-scrollbar bg-background">
                        {selectedRes ? (
                            <div className="w-full">
                                <div className="flex flex-col md:flex-row lg:flex-col xl:flex-row md:items-start justify-between mb-10 gap-6">
                                    <div className="min-w-0">
                                        <span className="block font-black text-foreground text-sm mb-2">{selectedRes.protocol}</span>
                                        <h1 className="text-3xl font-black text-foreground mb-4 tracking-tight">
                                            {selectedRes.common_area?.name ?? 'Área removida'}
                                        </h1>
                                        <StatusBadge status={selectedRes.status} />
                                    </div>

                                    <div className="flex items-center gap-3 shrink-0 mt-2 md:mt-0 flex-wrap">
                                        {selectedRes.status === 'pending' && (
                                            <>
                                                <button
                                                    onClick={() => openReasonPrompt(selectedRes, 'denied')}
                                                    disabled={actioningId === selectedRes.id}
                                                    className="flex items-center gap-2 px-5 py-2.5 cursor-pointer bg-background border border-destructive/40 text-destructive text-sm font-bold rounded-xl hover:bg-destructive/10 transition-colors disabled:opacity-50 shadow-sm"
                                                >
                                                    <X size={16} strokeWidth={2.5} /> Recusar
                                                </button>
                                                <button
                                                    onClick={() => handleAction(selectedRes, 'confirmed')}
                                                    disabled={actioningId === selectedRes.id}
                                                    className="flex items-center gap-2 px-6 py-2.5 cursor-pointer bg-success text-white text-sm font-bold rounded-xl hover:bg-success/90 transition-colors shadow-sm disabled:opacity-50"
                                                >
                                                    <Check size={16} strokeWidth={2.5} /> Aprovar
                                                </button>
                                            </>
                                        )}
                                        {selectedRes.status === 'confirmed' && (
                                            <>
                                                <button
                                                    onClick={() => openReasonPrompt(selectedRes, 'canceled')}
                                                    disabled={actioningId === selectedRes.id}
                                                    className="flex items-center gap-2 px-5 py-2.5 cursor-pointer bg-background border border-destructive/40 text-destructive text-sm font-bold rounded-xl hover:bg-destructive/10 transition-colors disabled:opacity-50 shadow-sm"
                                                >
                                                    <X size={16} strokeWidth={2.5} /> Cancelar
                                                </button>
                                                <button
                                                    onClick={() => handleAction(selectedRes, 'completed')}
                                                    disabled={actioningId === selectedRes.id}
                                                    className="flex items-center gap-2 px-6 py-2.5 cursor-pointer bg-success text-white text-sm font-bold rounded-xl hover:bg-success/90 transition-colors shadow-sm disabled:opacity-50"
                                                >
                                                    <Check size={16} strokeWidth={2.5} /> Marcar como concluída
                                                </button>
                                            </>
                                        )}
                                        {selectedRes.status === 'blocked' && (
                                            <button
                                                onClick={() => openReasonPrompt(selectedRes, 'canceled')}
                                                disabled={actioningId === selectedRes.id}
                                                className="flex items-center gap-2 px-5 py-2.5 cursor-pointer bg-background border border-border text-foreground text-sm font-bold rounded-xl hover:bg-accent transition-colors disabled:opacity-50 shadow-sm"
                                            >
                                                <X size={16} strokeWidth={2.5} /> Remover bloqueio
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Notebooks (lg to 2xl): the requester column is hidden, so its data sits under the title. */}
                                <section
                                    aria-label={isBlockReservation(selectedRes) ? 'Bloqueio da área' : 'Solicitante'}
                                    className="hidden lg:flex 2xl:hidden flex-wrap items-start gap-x-8 gap-y-3 mb-8 bg-background border-2 border-slate-100 rounded-2xl px-6 py-4 shadow-sm"
                                >
                                    <div className="min-w-0">
                                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-0.5">
                                            {isBlockReservation(selectedRes) ? 'Bloqueio da área' : 'Solicitante'}
                                        </p>
                                        <p className="font-bold text-sm text-foreground">
                                            {selectedRes.user?.full_name ??
                                                (isBlockReservation(selectedRes) ? 'Síndico' : 'Morador')}
                                        </p>
                                        {selectedRes.unit && (
                                            <span className="inline-block mt-1 px-2 py-0.5 bg-brand/10 text-brand rounded text-[10px] font-bold uppercase tracking-wider">
                                                {unitLabel(selectedRes.unit, unitBlocks)}
                                                {selectedRes.unit.floor ? ` · ${selectedRes.unit.floor}º andar` : ''}
                                            </span>
                                        )}
                                    </div>
                                    {selectedRes.user?.phone_masked && (
                                        <div className="flex items-start gap-3 text-sm">
                                            <Phone size={16} className="text-muted-foreground mt-0.5 shrink-0" />
                                            <div>
                                                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-0.5">
                                                    Telefone
                                                </p>
                                                <p className="font-medium text-foreground">{selectedRes.user.phone_masked}</p>
                                            </div>
                                        </div>
                                    )}
                                </section>

                                {actionError && !reasonPrompt && <p className="text-sm text-destructive mb-6">{actionError}</p>}

                                {(selectedRes.decided_at || selectedRes.decision_reason || selectedRes.canceled_at || selectedRes.cancel_reason) && (
                                    <div className="mb-8 grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {(selectedRes.decided_at || selectedRes.decision_reason) && (
                                            <div className="p-4 bg-accent/30 rounded-xl border border-border/50">
                                                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1">
                                                    {isBlockReservation(selectedRes)
                                                        ? 'Bloqueio'
                                                        : selectedRes.status === 'denied'
                                                          ? 'Recusa'
                                                          : isApproval
                                                            ? 'Aprovação'
                                                            : 'Decisão'}
                                                    {selectedRes.decided_at ? ` em ${formatDateTime(selectedRes.decided_at)}` : ''}
                                                </p>
                                                {(selectedRes.decision_reason || !isApproval) && (
                                                    <p className="text-sm text-foreground leading-relaxed">
                                                        {selectedRes.decision_reason ?? 'Sem motivo informado.'}
                                                    </p>
                                                )}
                                            </div>
                                        )}
                                        {(selectedRes.canceled_at || selectedRes.cancel_reason) && (
                                            <div className="p-4 bg-accent/30 rounded-xl border border-border/50">
                                                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1">
                                                    Cancelamento
                                                    {selectedRes.canceled_at ? ` em ${formatDateTime(selectedRes.canceled_at)}` : ''}
                                                </p>
                                                <p className="text-sm text-foreground leading-relaxed">
                                                    {selectedRes.cancel_reason ?? 'Sem motivo informado.'}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                )}

                                <div className="grid grid-cols-1 md:grid-cols-2 lg:max-xl:grid-cols-1 gap-6 mb-8">
                                    <div className="bg-background border-2 border-slate-100 rounded-2xl p-6 flex items-center gap-5 shadow-sm">
                                        <div className="w-12 h-12 rounded-full bg-brand/5 text-brand flex items-center justify-center shrink-0">
                                            <CalendarIcon size={24} strokeWidth={1.5} />
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-1">
                                                Data
                                            </p>
                                            <p className="text-base font-bold text-foreground">
                                                {formatDate(selectedRes.start_time)}
                                                {spansDays(selectedRes.start_time, selectedRes.end_time)
                                                    ? ` até ${formatDate(selectedRes.end_time)}`
                                                    : ''}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="bg-background border-2 border-slate-100 rounded-2xl p-6 flex items-center gap-5 shadow-sm">
                                        <div className="w-12 h-12 rounded-full bg-brand/5 text-brand flex items-center justify-center shrink-0">
                                            <Clock size={24} strokeWidth={1.5} />
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-1">
                                                Horário
                                            </p>
                                            <p className="text-base font-bold text-foreground">
                                                {formatTimeRange(selectedRes.start_time, selectedRes.end_time)}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex flex-wrap gap-4 mb-12">
                                    <div className="flex-1 min-w-[160px] bg-accent/30 rounded-2xl p-6 text-center border border-slate-100">
                                        <Users size={18} className="text-brand mx-auto mb-2" />
                                        <p className="text-[11px] text-muted-foreground mb-1 font-bold uppercase tracking-wider">
                                            Capacidade
                                        </p>
                                        <p className="text-xl font-bold text-foreground">
                                            {selectedRes.common_area?.capacity
                                                ? `${selectedRes.common_area.capacity} Pessoas`
                                                : '—'}
                                        </p>
                                    </div>
                                    <div className="flex-1 min-w-[160px] bg-accent/30 rounded-2xl p-6 text-center border border-slate-100">
                                        <Tag size={18} className="text-brand mx-auto mb-2" />
                                        <p className="text-[11px] text-muted-foreground mb-1 font-bold uppercase tracking-wider">
                                            Taxa de Uso
                                        </p>
                                        <p className="text-xl font-bold text-foreground">
                                            {selectedRes.common_area?.booking_rules?.fee
                                                ? `R$ ${selectedRes.common_area.booking_rules.fee.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                                                : 'Gratuito'}
                                        </p>
                                    </div>
                                    <div className="flex-1 min-w-[160px] bg-accent/30 rounded-2xl p-6 text-center border border-slate-100">
                                        <ShieldCheck size={18} className="text-brand mx-auto mb-2" />
                                        <p className="text-[11px] text-muted-foreground mb-1 font-bold uppercase tracking-wider">
                                            Aprovação
                                        </p>
                                        <p className="text-xl font-bold text-foreground">
                                            {selectedRes.common_area?.booking_rules?.requires_approval ? 'Manual' : 'Automática'}
                                        </p>
                                    </div>
                                </div>

                                {timelineRange && day && (
                                    <div className="mb-12 bg-background border-2 border-slate-100 rounded-2xl p-6 shadow-sm">
                                        <h3 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-6">
                                            Disponibilidade do Dia ({formatDate(selectedRes.start_time)})
                                        </h3>
                                        {dayFailed && (
                                            <p className="text-xs text-destructive -mt-3 mb-4">
                                                Não foi possível carregar as outras reservas do dia; a barra mostra só esta.
                                            </p>
                                        )}
                                        <div className="relative w-full h-12 bg-accent/40 rounded-xl overflow-hidden">
                                            {dayReservations.map((res) => (
                                                <div
                                                    key={res.id}
                                                    title={`${res.unit ? `${unitLabel(res.unit, unitBlocks)} · ` : ''}${formatPeriod(res.start_time, res.end_time)} · ${STATUS_LABELS[res.status]}`}
                                                    style={timelineBlockStyle(res, day, timelineRange)}
                                                    className={`absolute top-0.5 bottom-0.5 rounded-md border flex items-center justify-center px-1 transition-all
                                                        ${res.id === selectedRes.id ? `${SELECTED_BAR_COLORS} z-10` : STATUS_BAR_COLORS[res.status]}
                                                    `}
                                                >
                                                    <span className="text-xs font-bold uppercase tracking-wide truncate">
                                                        {res.id === selectedRes.id ? 'Selecionada' : STATUS_LABELS[res.status]}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                        <div className="relative w-full h-4 mt-3">
                                            <span className="absolute left-0 text-[11px] text-muted-foreground font-medium">
                                                {minutesToHM(timelineRange.opens)}
                                            </span>
                                            <span className="absolute right-0 text-[11px] text-muted-foreground font-medium">
                                                {minutesToHM(timelineRange.closes)}
                                            </span>
                                            {timeMarks.map(({ minute, isSelected }) => (
                                                <span
                                                    key={`label-${minute}`}
                                                    className={`absolute -translate-x-1/2 text-[11px] font-medium whitespace-nowrap ${
                                                        isSelected ? 'text-brand font-bold' : 'text-muted-foreground'
                                                    }`}
                                                    style={{ left: `${tickPercent(minute, timelineRange)}%` }}
                                                >
                                                    {minutesToHM(minute)}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {selectedRes.notes && (
                                    <div className="mb-12">
                                        <h3 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-3">
                                            Observações
                                        </h3>
                                        <div className="p-4 bg-accent/30 rounded-xl italic text-sm text-foreground leading-relaxed border border-border/50">
                                            {selectedRes.notes}
                                        </div>
                                    </div>
                                )}

                                {otherSameDay.length > 0 && (
                                    <>
                                        <h3 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-6 flex items-center gap-2">
                                            <Clock size={14} /> Outras reservas no dia
                                        </h3>
                                        <div className="space-y-4">
                                            {otherSameDay.map((other) => (
                                                <div
                                                    key={other.id}
                                                    className="flex justify-between items-center p-5 border-2 border-slate-100 rounded-2xl bg-background shadow-sm"
                                                >
                                                    <div>
                                                        <h4 className="font-bold text-base text-foreground mb-1.5">
                                                            {spansDays(other.start_time, other.end_time)
                                                                ? formatPeriod(other.start_time, other.end_time)
                                                                : formatTimeRange(other.start_time, other.end_time)}
                                                        </h4>
                                                        <p className="text-[13px] text-muted-foreground font-medium">
                                                            {other.unit ? unitLabel(other.unit, unitBlocks) : '—'}
                                                        </p>
                                                    </div>
                                                    <StatusBadge status={other.status} />
                                                </div>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </div>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-center p-12">
                                <div className="w-16 h-16 rounded-full bg-accent text-muted-foreground flex items-center justify-center mb-4">
                                    <CalendarIcon size={32} />
                                </div>
                                <p className="text-sm text-muted-foreground">Selecione uma reserva para visualizar detalhes</p>
                            </div>
                        )}
                    </div>
                </div>

                {selectedRes && (
                    <div className="w-[300px] bg-card p-6 shrink-0 overflow-y-auto custom-scrollbar hidden 2xl:block border-l border-border">
                        <div className="space-y-6">
                            <h3 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-6">
                                {isBlockReservation(selectedRes) ? 'Bloqueio da área' : 'Solicitante'}
                            </h3>

                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-12 h-12 rounded-full bg-brand/10 text-brand flex items-center justify-center font-bold text-base shrink-0">
                                    {(selectedRes.user?.full_name ?? '??')
                                        .split(' ')
                                        .slice(0, 2)
                                        .map((p) => p[0]?.toUpperCase())
                                        .join('')}
                                </div>
                                <div>
                                    <p className="font-bold text-sm text-foreground leading-tight mb-1">
                                        {selectedRes.user?.full_name ??
                                            (isBlockReservation(selectedRes) ? 'Síndico' : 'Morador')}
                                    </p>
                                    {selectedRes.unit && (
                                        <span className="inline-block px-2 py-0.5 bg-brand/10 text-brand rounded text-[10px] font-bold uppercase tracking-wider">
                                            {unitLabel(selectedRes.unit, unitBlocks)}
                                            {selectedRes.unit.floor ? ` · ${selectedRes.unit.floor}º andar` : ''}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {selectedRes.user?.phone_masked && (
                                <div className="flex items-start gap-3 text-sm border-t border-border pt-4">
                                    <Phone size={16} className="text-muted-foreground mt-0.5 shrink-0" />
                                    <div>
                                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-0.5">
                                            Telefone
                                        </p>
                                        <p className="font-medium text-foreground">{selectedRes.user.phone_masked}</p>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {creating && activeCondoId && (
                <Suspense fallback={null}>
                    <ReservationFormDrawer
                        condominiumId={activeCondoId}
                        onClose={() => setCreating(false)}
                        onCreated={handleCreated}
                    />
                </Suspense>
            )}

            {reasonPrompt && (
                <>
                    <div className="fixed inset-0 bg-black/30 z-40" onClick={() => !isActioningPrompt && setReasonPrompt(null)} />
                    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 pointer-events-none">
                        <form
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="reservation-reason-title"
                            onKeyDown={(e) => {
                                if (e.key === 'Escape' && !isActioningPrompt) setReasonPrompt(null);
                            }}
                            onSubmit={(e) => {
                                e.preventDefault();
                                void submitReasonPrompt();
                            }}
                            className="pointer-events-auto bg-card border border-border rounded-2xl shadow-2xl w-full max-w-md p-6 flex flex-col gap-4"
                        >
                            <div>
                                <h2 id="reservation-reason-title" className="text-base font-semibold text-foreground">
                                    {promptTitle}
                                </h2>
                                <p className="text-sm text-muted-foreground mt-1">
                                    {reasonPrompt.reservation.protocol} ·{' '}
                                    {reasonPrompt.reservation.common_area?.name ?? 'Área removida'}
                                </p>
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="reservation-reason" className="text-xs font-medium text-foreground">
                                    {reasonRequired ? 'Motivo (obrigatório)' : 'Motivo (opcional)'}
                                </label>
                                <textarea
                                    id="reservation-reason"
                                    value={reasonText}
                                    onChange={(e) => setReasonText(e.target.value)}
                                    maxLength={1000}
                                    autoFocus
                                    placeholder={
                                        reasonRequired ? 'Ex.: O salão está em manutenção nessa data.' : 'Ex.: Pedido do morador.'
                                    }
                                    className="w-full h-28 p-3 bg-input-background border border-border rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand/60 transition-colors placeholder:text-muted-foreground"
                                />
                                {!promptIsBlock && (
                                    <p className="text-[11px] text-muted-foreground">O morador recebe o motivo pelo WhatsApp.</p>
                                )}
                            </div>
                            {actionError && <p className="text-xs text-destructive">{actionError}</p>}
                            <div className="flex items-center gap-3 justify-end pt-2">
                                <button
                                    type="button"
                                    onClick={() => setReasonPrompt(null)}
                                    disabled={isActioningPrompt}
                                    className="px-4 py-2 border border-border text-sm font-medium text-foreground rounded-lg hover:bg-accent transition-colors disabled:opacity-50 cursor-pointer"
                                >
                                    Voltar
                                </button>
                                <button
                                    type="submit"
                                    disabled={isActioningPrompt || (reasonRequired && !reasonText.trim())}
                                    className="px-4 py-2 text-sm font-semibold rounded-lg transition-opacity disabled:opacity-50 disabled:cursor-not-allowed text-white bg-destructive hover:opacity-90 cursor-pointer"
                                >
                                    {isActioningPrompt ? 'Aguarde...' : promptConfirmLabel}
                                </button>
                            </div>
                        </form>
                    </div>
                </>
            )}
        </div>
    );
}
