import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useOverlayPresence } from '@/components/ui/useOverlayPresence';
import { Clock, Calendar as CalendarIcon, Filter, Phone, X, Check, Users, Tag, ShieldCheck, Plus, ChevronLeft, MapPin } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCondo } from '../../contexts/CondoContext';
import { describeApiError, isRetryable } from '../../lib/apiErrors';
import { toast } from '../../lib/toast';
import { isSplitView } from '../../lib/layout';
import { useMasterDetailFocus } from '../../hooks/useMasterDetailFocus';
import * as reservationService from '../../services/reservationService';
import type { BackendReservation, ReservationListMeta, ReservationStatus } from '../../services/reservationService';
import * as commonAreaService from '../../services/commonAreaService';
import * as blockService from '../../services/blockService';
import * as unitService from '../../services/unitService';
import type { BackendCommonArea, BookingRules } from '../../services/commonAreaService';
import { formatDate, formatDateTime, toLocalDateString } from '../../lib/format';
import { RESERVATION_AVAILABILITY_TONE, RESERVATION_STATUS } from '../../lib/status';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { lazyModal } from '../../lib/lazyModal';
import { SegmentedTabs } from '../../components/ui/SegmentedTabs';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Badge } from '@/components/ui/Badge';
import { borderToneClasses, softToneClasses } from '@/components/ui/badgeVariants';
import { Button } from '@/components/ui/Button';
import { FieldGroup, FormField } from '@/components/ui/FormField';
import { IconButton } from '@/components/ui/IconButton';
import { Input } from '@/components/ui/Input';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog';
import { Card } from '@/components/ui/Card';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/PageHeader';
import { SkeletonList } from '@/components/ui/Skeleton';
import { StatCard } from '@/components/ui/StatCard';
import { ReservationWeekCalendar } from '../../components/reservations/ReservationWeekCalendar';
import type { ReservationFormInitial } from '../../components/reservations/ReservationFormDrawer';
import { startOfWeek } from '../../lib/reservationCalendar';

// Loaded on open: it brings react-hook-form and zod, kept out of the main bundle.
const ReservationFormDrawer = lazyModal(() =>
    import('../../components/reservations/ReservationFormDrawer').then((m) => m.ReservationFormDrawer),
);

/** "Lista | Calendário" (#53): the view lives in the URL (?visao=calendario), so a reload keeps it. */
type ReservationView = 'list' | 'calendar';
const VIEW_PARAM = 'visao';
const VIEW_OPTIONS: { value: ReservationView; label: string }[] = [
    { value: 'list', label: 'Lista' },
    { value: 'calendar', label: 'Calendário' },
];

/** Availability bar (FRONT #39): the selected reservation is brand, solid with white text (5,6:1). */
const SELECTED_BAR_COLORS = 'bg-brand border-brand text-primary-foreground';

/** The others: soft surface with the tone's text (AA, see badgeVariants.ts) and an accent border. */
function availabilityBarClasses(status: ReservationStatus) {
    const tone = RESERVATION_AVAILABILITY_TONE[status];
    return `${softToneClasses[tone]} ${borderToneClasses[tone]}`;
}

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
    const info = RESERVATION_STATUS[status];
    return (
        <Badge tone={info.tone} dot>
            {info.label}
        </Badge>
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

/** Toast title after a status change. */
function actionDoneLabel(reservation: BackendReservation, status: ActionStatus) {
    if (status === 'confirmed') return 'Reserva aprovada';
    if (status === 'denied') return 'Reserva recusada';
    if (status === 'completed') return 'Reserva concluída';
    return isBlockReservation(reservation) ? 'Bloqueio removido' : 'Reserva cancelada';
}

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
            const rest = new URLSearchParams(searchParams);
            rest.delete('busca');
            rest.delete('id');
            setSearchParams(rest, { replace: true });
        }
    }, [searchParams, setSearchParams]);
    const view: ReservationView = searchParams.get(VIEW_PARAM) === 'calendario' ? 'calendar' : 'list';
    // The calendar is mounted on its first opening and then kept, so coming back from a detail finds it loaded.
    const [calendarMounted, setCalendarMounted] = useState(view === 'calendar');
    if (view === 'calendar' && !calendarMounted) setCalendarMounted(true);
    const [calendarAreaId, setCalendarAreaId] = useState('');
    const [weekStart, setWeekStart] = useState(() => startOfWeek(toLocalDateString(new Date().toISOString())));
    // A reservation opened from the calendar: its detail offers the way back.
    const [fromCalendar, setFromCalendar] = useState(false);
    const calendarFocusId = useRef<string | null>(null);
    const search = useDebouncedValue(searchText.trim());
    const [page, setPage] = useState(1);
    const [refreshToken, setRefreshToken] = useState(0);
    const filterRef = useRef<HTMLDivElement>(null);
    // The first reservation is opened only on the first load of a condominium;
    // later fetches must not open one (on small screens it hides the list).
    const autoSelectedCondoRef = useRef<string | null>(null);

    /**
     * `view` holds the tab and filters the list was fetched with: the empty state follows the
     * list on screen, not the inputs, so "Limpar filtros" never flashes a false "nothing here"
     * while the new page loads (DS-19 review).
     */
    const [list, setList] = useState<{
        key: string;
        view: { filtered: boolean; pending: boolean };
        items: BackendReservation[];
        meta: ReservationListMeta;
    } | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    // null while they load: the calendar waits for them; the area filter shows none.
    const [commonAreas, setCommonAreas] = useState<BackendCommonArea[] | null>(null);
    const [commonAreasError, setCommonAreasError] = useState<string | null>(null);
    const [commonAreasToken, setCommonAreasToken] = useState(0);
    const [blockByUnit, setBlockByUnit] = useState<{ condoId: string; map: Map<string, string> } | null>(null);

    // Kept apart from the page: stays open when a filter or an action takes it out of the list.
    const [selectedRes, setSelectedRes] = useState<BackendReservation | null>(null);
    const detailFocus = useMasterDetailFocus();
    const [dayList, setDayList] = useState<{ key: string; items: BackendReservation[]; failed: boolean } | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [actioningId, setActioningId] = useState<string | null>(null);
    const [reasonPrompt, setReasonPrompt] = useState<ReasonPrompt | null>(null);
    // Mantém o diálogo do motivo montado na saída, com o texto da reserva que estava aberta (§7.4).
    const promptPresence = useOverlayPresence(reasonPrompt, reasonPrompt !== null);
    const [reasonText, setReasonText] = useState('');
    const [creating, setCreating] = useState(false);
    const creatingPresence = useOverlayPresence(true, creating);
    // Area, day and period picked on the calendar for "Nova reserva".
    const [bookingInitial, setBookingInitial] = useState<ReservationFormInitial | undefined>(undefined);
    const [approving, setApproving] = useState<BackendReservation | null>(null);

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
        setCommonAreas(null);
        setCommonAreasError(null);
        setCalendarAreaId('');
        setFromCalendar(false);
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
                if (cancelled) return;
                setCommonAreas(result.items);
                setCommonAreasError(null);
            })
            .catch((err) => {
                // The listing still works without them; the calendar shows the error.
                if (!cancelled) setCommonAreasError(describeApiError(err, 'Não foi possível carregar as áreas comuns.'));
            });
        return () => {
            cancelled = true;
        };
    }, [activeCondoId, commonAreasToken]);

    useEffect(() => {
        if (!activeCondoId) return;
        let cancelled = false;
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
    const hasExtraFilters = !!filterStatus || !!filterCommonArea || !!filterDateFrom || !!filterDateTo;
    const listKey = `${activeCondoId}|${refreshToken}|${JSON.stringify(params)}`;

    useEffect(() => {
        if (!activeCondoId) return;
        let cancelled = false;
        const key = `${activeCondoId}|${refreshToken}|${JSON.stringify(params)}`;
        const view = { filtered: !!params.search || hasExtraFilters, pending: activeTab === 'pending' };
        reservationService
            .listReservations(activeCondoId, params)
            .then((result) => {
                if (cancelled) return;
                // The list shrank under the current page (e.g. its last item was approved).
                if (result.meta.current_page > result.meta.last_page) {
                    setPage(result.meta.last_page);
                    return;
                }
                setList({ key, view, ...result });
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
    }, [activeCondoId, params, refreshToken, linkedId, activeTab, hasExtraFilters]);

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

    // Back from a detail: the focus returns to the same reservation on the calendar once it is there.
    useEffect(() => {
        const id = calendarFocusId.current;
        if (!id || view !== 'calendar') return;
        const target = Array.from(
            document.querySelectorAll<HTMLElement>(`[data-calendar-reservation-id="${CSS.escape(id)}"]`),
        ).find((el) => el.offsetParent !== null);
        if (target) {
            target.focus();
            calendarFocusId.current = null;
        }
    });

    const items = list?.items ?? [];
    const meta = list?.meta ?? null;
    const counts = meta?.counts;
    // null while the first page loads: the tabs show "–", never a provisional "(0)" (§9.5).
    const totalCount = counts ? STATUS_OPTIONS.reduce((sum, s) => sum + (counts[s] ?? 0), 0) : null;
    const isFetching = list?.key !== listKey && !loadError;
    // Empty-state variant of the list on screen (falls back to the inputs only when nothing loaded).
    const emptyView = list?.view ?? { filtered: !!search || hasExtraFilters, pending: activeTab === 'pending' };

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

    /**
     * Changes the status. Feedback in a toast (§9.6); with `inDialog`, an error stays in the reason
     * dialog, which remains open with the typed reason.
     */
    async function handleAction(
        reservation: BackendReservation,
        status: ActionStatus,
        reason?: string,
        inDialog = false,
    ): Promise<boolean> {
        if (!activeCondoId) return false;
        setActioningId(reservation.id);
        setActionError(null);
        try {
            const updated = await reservationService.updateReservationStatus(activeCondoId, reservation.id, status, reason);
            toast.success(actionDoneLabel(reservation, status), { description: reservation.protocol });
            // Only if it is still the one open: another may have been picked meanwhile.
            setSelectedRes((current) => (current?.id === updated.id ? updated : current));
            setRefreshToken((t) => t + 1);
            return true;
        } catch (err) {
            const message = describeApiError(err, 'Não foi possível atualizar a reserva.');
            if (inDialog) setActionError(message);
            else
                toast.error(message, {
                    onRetry: isRetryable(err) ? () => void handleAction(reservation, status, reason) : undefined,
                });
            return false;
        } finally {
            setActioningId(null);
        }
    }

    async function confirmApproval() {
        if (!approving) return;
        await handleAction(approving, 'confirmed');
        setApproving(null);
    }

    // Made by the syndic, it is already confirmed: shown under "Todos", open in the details. Made from
    // the calendar, it stays on the calendar, which loads again and shows it in its period.
    function handleCreated(reservation: BackendReservation) {
        toast.success('Reserva criada', { description: reservation.protocol });
        setCreating(false);
        setActionError(null);
        if (view === 'calendar') {
            setRefreshToken((t) => t + 1);
            return;
        }
        setActiveTab('all');
        setFilterStatus('');
        setPage(1);
        setSelectedRes(reservation);
        setRefreshToken((t) => t + 1);
    }

    function changeView(next: ReservationView) {
        setFromCalendar(false);
        if (next === 'list') calendarFocusId.current = null;
        setSearchParams(
            (current) => {
                const params = new URLSearchParams(current);
                if (next === 'calendar') params.set(VIEW_PARAM, 'calendario');
                else params.delete(VIEW_PARAM);
                return params;
            },
            { replace: true },
        );
    }

    function openFromCalendar(reservation: BackendReservation) {
        setActionError(null);
        setSelectedRes(reservation);
        changeView('list');
        setFromCalendar(true);
        // The calendar leaves the page: the focus goes to the detail at every width.
        detailFocus.toDetail(true);
    }

    function backToCalendar() {
        calendarFocusId.current = selectedId;
        setSelectedRes(null);
        changeView('calendar');
    }

    function openNewReservation(initial?: ReservationFormInitial) {
        setBookingInitial(initial);
        setCreating(true);
    }

    function openReasonPrompt(reservation: BackendReservation, status: ReasonPrompt['status']) {
        setReasonText('');
        setActionError(null);
        setReasonPrompt({ reservation, status });
    }

    async function submitReasonPrompt() {
        if (!reasonPrompt) return;
        if (reasonPrompt.status === 'denied' && !reasonText.trim()) return;
        const done = await handleAction(reasonPrompt.reservation, reasonPrompt.status, reasonText, true);
        if (done) setReasonPrompt(null);
    }

    const shownPrompt = promptPresence.value;
    const reasonRequired = shownPrompt?.status === 'denied';
    const promptIsBlock = shownPrompt?.reservation.status === 'blocked';
    const promptTitle = reasonRequired ? 'Recusar reserva' : promptIsBlock ? 'Remover bloqueio' : 'Cancelar reserva';
    const promptConfirmLabel = reasonRequired ? 'Recusar' : promptIsBlock ? 'Remover bloqueio' : 'Cancelar reserva';
    const isActioningPrompt = !!reasonPrompt && actioningId === reasonPrompt.reservation.id;
    const isApproval =
        !!selectedRes &&
        !isBlockReservation(selectedRes) &&
        (selectedRes.status === 'confirmed' || selectedRes.status === 'completed');

    const unitOf = (res: BackendReservation) =>
        res.unit ? unitLabel(res.unit, unitBlocks) : isBlockReservation(res) ? 'Condomínio' : '—';
    const calendarAreas = commonAreas ?? null;
    const defaultCalendarArea = calendarAreas?.find((a) => a.is_active) ?? calendarAreas?.[0];
    const effectiveCalendarAreaId =
        calendarAreas?.some((a) => a.id === calendarAreaId) ? calendarAreaId : (defaultCalendarArea?.id ?? '');
    const viewToggle = (
        <SegmentedTabs label="Visualização" value={view} onChange={changeView} options={VIEW_OPTIONS} />
    );

    return (
        <>
            {calendarMounted && (
                <PageContainer className={view === 'calendar' ? undefined : 'hidden'}>
                    <PageHeader
                        title="Reservas"
                        description="Semana de cada área comum: horários livres, pendentes e confirmados."
                        actions={
                            <Button onClick={() => openNewReservation()} leftIcon={<Plus aria-hidden="true" />}>
                                Nova reserva
                            </Button>
                        }
                    />
                    <div className="w-full sm:w-72">{viewToggle}</div>
                    {activeCondoId && (
                        <ReservationWeekCalendar
                            condominiumId={activeCondoId}
                            areas={calendarAreas}
                            areasError={commonAreasError}
                            onRetryAreas={() => {
                                setCommonAreasError(null);
                                setCommonAreasToken((t) => t + 1);
                            }}
                            areaId={effectiveCalendarAreaId}
                            onAreaChange={setCalendarAreaId}
                            weekStart={weekStart}
                            onWeekChange={setWeekStart}
                            refreshToken={refreshToken}
                            unitLabel={unitOf}
                            onOpenReservation={openFromCalendar}
                            onBook={(booking) => openNewReservation(booking)}
                        />
                    )}
                </PageContainer>
            )}
            <PageContainer fill className={view === 'list' ? 'relative' : 'hidden'}>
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
                        w-full lg:w-80 xl:w-96 flex flex-col bg-card border-r border-border shrink-0 z-sticky
                        ${selectedId ? 'hidden lg:flex' : 'flex'}
                    `}
                    >
                        <div className="p-4 md:p-6 lg:max-xl:px-4 flex flex-col h-full overflow-hidden">
                            <PageHeader
                                title="Reservas"
                                className="flex-row items-center justify-between gap-2 mb-6 md:items-center"
                                actions={
                                    <div className="flex items-center gap-4 lg:max-xl:gap-2">
                                        <Button
                                            className="lg:max-xl:gap-1 lg:max-xl:px-2"
                                            onClick={() => openNewReservation()}
                                            leftIcon={<Plus aria-hidden="true" />}
                                        >
                                            Nova reserva
                                        </Button>
                                        <div className="relative" ref={filterRef}>
                                            <IconButton
                                                className="relative"
                                                onClick={() => setFilterPanelOpen((v) => !v)}
                                                title="Filtrar"
                                                aria-label="Filtrar"
                                                aria-expanded={filterPanelOpen}
                                                icon={
                                                    <>
                                                        <Filter className="size-5" strokeWidth={1.75} />
                                                        {hasExtraFilters && (
                                                            <span className="absolute top-2 right-2 size-2 rounded-full bg-brand" />
                                                        )}
                                                    </>
                                                }
                                            />

                                            {filterPanelOpen && (
                                                <div className="absolute right-0 top-full mt-2 w-72 bg-card border border-border rounded-xl shadow-md p-4 z-dropdown flex flex-col gap-4">
                                                    <div className="flex items-center justify-between">
                                                        <p className="text-overline text-muted-foreground">
                                                            Filtros
                                                        </p>
                                                        <IconButton
                                                            className="-m-3"
                                                            onClick={() => setFilterPanelOpen(false)}
                                                            aria-label="Fechar filtros"
                                                            icon={<X />}
                                                        />
                                                    </div>

                                                    {activeTab === 'all' && (
                                                        <FormField label="Status">
                                                            <Select
                                                                value={filterStatus}
                                                                onChange={(e) => changeFilter(setFilterStatus)(e.target.value as ReservationStatus | '')}
                                                            >
                                                                <option value="">Todos os status</option>
                                                                {STATUS_OPTIONS.map((s) => (
                                                                    <option key={s} value={s}>
                                                                        {RESERVATION_STATUS[s].label}
                                                                    </option>
                                                                ))}
                                                            </Select>
                                                        </FormField>
                                                    )}

                                                    <FormField label="Área comum">
                                                        <Select
                                                            value={filterCommonArea}
                                                            onChange={(e) => changeFilter(setFilterCommonArea)(e.target.value)}
                                                        >
                                                            <option value="">Todas as áreas</option>
                                                            {(commonAreas ?? []).map((area) => (
                                                                <option key={area.id} value={area.id}>
                                                                    {area.name}
                                                                </option>
                                                            ))}
                                                        </Select>
                                                    </FormField>

                                                    {/* Período: legenda dá o contexto de "De" e "Até"; um campo por linha, para a data caber no painel (FRONT #43). */}
                                                    <FieldGroup legend="Data da reserva">
                                                        <FormField label="De">
                                                            <Input
                                                                type="date"
                                                                value={filterDateFrom}
                                                                max={filterDateTo || undefined}
                                                                onChange={(e) => changeFilter(setFilterDateFrom)(e.target.value)}
                                                            />
                                                        </FormField>
                                                        <FormField label="Até">
                                                            <Input
                                                                type="date"
                                                                value={filterDateTo}
                                                                min={filterDateFrom || undefined}
                                                                onChange={(e) => changeFilter(setFilterDateTo)(e.target.value)}
                                                            />
                                                        </FormField>
                                                    </FieldGroup>

                                                    {hasExtraFilters && (
                                                        <Button variant="ghost" size="sm" className="self-start" onClick={clearFilters}>
                                                            Limpar filtros
                                                        </Button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                }
                            />

                            <div className="mb-3">{viewToggle}</div>

                            <div className="mb-4">
                                <SegmentedTabs
                                    label="Status"
                                    value={activeTab}
                                    onChange={handleTabChange}
                                    options={[
                                        { value: 'pending', label: 'Pendentes', count: counts ? (counts.pending ?? 0) : null },
                                        { value: 'all', label: 'Todos', count: totalCount },
                                    ]}
                                />
                            </div>

                            <SearchInput
                                aria-label="Buscar reserva por protocolo ou unidade"
                                value={searchText}
                                onChange={(e) => setSearchText(e.target.value)}
                                maxLength={100}
                                placeholder="Buscar por protocolo (RS-17) ou unidade..."
                                className="mb-4"
                            />

                            <div
                                className={`flex-1 min-h-0 overflow-y-auto custom-scrollbar -mx-4 md:-mx-6 transition-opacity ${isFetching && list ? 'opacity-60' : ''}`}
                            >
                                {!list && !loadError ? (
                                    <SkeletonList label="Carregando reservas..." />
                                ) : items.length === 0 ? (
                                    emptyView.filtered ? (
                                        <EmptyState
                                            size="sm"
                                            variant="no-results"
                                            title="Nenhuma reserva encontrada"
                                            description="Nenhuma reserva desta aba combina com a busca e os filtros escolhidos."
                                            onClearFilters={() => {
                                                clearFilters();
                                                setSearchText('');
                                            }}
                                        />
                                    ) : commonAreas?.length === 0 ? (
                                        <EmptyState
                                            size="sm"
                                            icon={MapPin}
                                            title="Cadastre uma área comum primeiro"
                                            description="As reservas são de áreas comuns, como o salão de festas. Cadastre uma para os moradores poderem reservar."
                                            action={
                                                <Button asChild>
                                                    <Link to="/syndic/common-areas">
                                                        <Plus aria-hidden="true" />
                                                        Cadastrar área comum
                                                    </Link>
                                                </Button>
                                            }
                                        />
                                    ) : emptyView.pending ? (
                                        <EmptyState
                                            size="sm"
                                            variant="all-clear"
                                            title="Nenhuma reserva para decidir"
                                            description="Tudo em dia. Os pedidos que os moradores fizerem pelo WhatsApp aparecem aqui para aprovar ou recusar."
                                        />
                                    ) : (
                                        <EmptyState
                                            size="sm"
                                            icon={CalendarIcon}
                                            title="Nenhuma reserva ainda"
                                            description="Os moradores pedem reservas das áreas comuns pelo WhatsApp. Você também pode registrar uma aqui."
                                            action={
                                                <Button onClick={() => openNewReservation()} leftIcon={<Plus aria-hidden="true" />}>
                                                    Registrar reserva
                                                </Button>
                                            }
                                        />
                                    )
                                ) : (
                                    items.map((res) => (
                                        <button
                                            key={res.id}
                                            type="button"
                                            data-list-item-id={res.id}
                                            onClick={() => {
                                                setSelectedRes(res);
                                                setFromCalendar(false);
                                                detailFocus.toDetail();
                                            }}
                                            aria-current={selectedId === res.id ? 'true' : undefined}
                                            className={`block w-full text-left p-4 md:p-6 cursor-pointer transition-colors border-b border-border relative focus-visible:-outline-offset-2
                                                ${selectedId === res.id ? 'bg-background border-l-4 border-l-brand' : 'bg-card hover:bg-accent/20 border-l-4 border-l-transparent'}
                                            `}
                                        >
                                            <span className="flex justify-between items-start mb-3">
                                                <span className="flex items-center gap-2 flex-wrap">
                                                    <span className="text-caption font-semibold text-foreground">{res.protocol}</span>
                                                    <StatusBadge status={res.status} />
                                                </span>
                                                <span className="text-caption text-muted-foreground font-medium">
                                                    {formatDate(res.created_at)}
                                                </span>
                                            </span>
                                            <span className="block font-semibold text-body-sm text-foreground mb-1">
                                                {res.common_area?.name ?? 'Área removida'}
                                            </span>
                                            <span className="text-caption text-muted-foreground mb-4 line-clamp-2">
                                                {isBlockReservation(res)
                                                    ? `Área bloqueada: ${formatPeriod(res.start_time, res.end_time)}.`
                                                    : `Reserva solicitada por ${res.user?.full_name ?? 'morador'} para ${formatPeriod(res.start_time, res.end_time)}.`}
                                            </span>
                                            <span className="flex items-center justify-between">
                                                <Badge tone="neutral">
                                                    {res.unit ? unitLabel(res.unit, unitBlocks) : isBlockReservation(res) ? 'Condomínio' : '—'}
                                                </Badge>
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
                        {/* Below lg the list (and its PageHeader h1) is hidden while the detail is open: the page keeps
                            one h1 for screen readers (§1 rule 5; axe page-has-heading-one, FRONT #42). */}
                        <h1 className="sr-only lg:hidden">Reservas</h1>
                        {fromCalendar && selectedRes ? (
                            <Button
                                variant="ghost"
                                className="absolute top-3 left-4 z-sticky"
                                onClick={backToCalendar}
                                leftIcon={<ChevronLeft aria-hidden="true" />}
                            >
                                Voltar ao calendário
                            </Button>
                        ) : (
                            <Button
                                variant="ghost"
                                className="lg:hidden absolute top-3 left-4 z-sticky"
                                onClick={() => {
                                    detailFocus.toItem(selectedId);
                                    setSelectedRes(null);
                                }}
                                leftIcon={<ChevronLeft aria-hidden="true" />}
                            >
                                Voltar
                            </Button>
                        )}

                        <div
                            className={`flex-1 min-h-0 overflow-y-auto p-6 md:p-8 2xl:p-12 mt-12 custom-scrollbar bg-background ${
                                fromCalendar && selectedRes ? '' : 'lg:mt-0'
                            }`}
                        >
                            {selectedRes ? (
                                <div className="w-full">
                                    <div className="flex flex-col md:flex-row lg:flex-col xl:flex-row md:items-start justify-between mb-10 gap-6">
                                        <div className="min-w-0">
                                            <span className="block font-semibold text-foreground text-body-sm mb-2">{selectedRes.protocol}</span>
                                            <h2 ref={detailFocus.headingRef} tabIndex={-1} className="text-h2 text-foreground mb-4">
                                                {selectedRes.common_area?.name ?? 'Área removida'}
                                            </h2>
                                            <StatusBadge status={selectedRes.status} />
                                        </div>

                                        <div className="flex items-center gap-3 shrink-0 mt-2 md:mt-0 flex-wrap">
                                            {selectedRes.status === 'pending' && (
                                                <>
                                                    <Button
                                                        variant="secondary"
                                                        size="lg"
                                                        onClick={() => openReasonPrompt(selectedRes, 'denied')}
                                                        disabled={actioningId === selectedRes.id}
                                                        leftIcon={<X aria-hidden="true" />}
                                                    >
                                                        Recusar
                                                    </Button>
                                                    <Button
                                                        variant="success"
                                                        size="lg"
                                                        onClick={() => setApproving(selectedRes)}
                                                        disabled={actioningId === selectedRes.id}
                                                        leftIcon={<Check aria-hidden="true" />}
                                                    >
                                                        Aprovar
                                                    </Button>
                                                </>
                                            )}
                                            {selectedRes.status === 'confirmed' && (
                                                <>
                                                    <Button
                                                        variant="secondary"
                                                        size="lg"
                                                        onClick={() => openReasonPrompt(selectedRes, 'canceled')}
                                                        disabled={actioningId === selectedRes.id}
                                                        leftIcon={<X aria-hidden="true" />}
                                                    >
                                                        Cancelar reserva
                                                    </Button>
                                                    <Button
                                                        variant="success"
                                                        size="lg"
                                                        onClick={() => handleAction(selectedRes, 'completed')}
                                                        disabled={actioningId === selectedRes.id}
                                                        leftIcon={<Check aria-hidden="true" />}
                                                    >
                                                        Marcar como concluída
                                                    </Button>
                                                </>
                                            )}
                                            {selectedRes.status === 'blocked' && (
                                                <Button
                                                    variant="secondary"
                                                    size="lg"
                                                    onClick={() => openReasonPrompt(selectedRes, 'canceled')}
                                                    disabled={actioningId === selectedRes.id}
                                                    leftIcon={<X aria-hidden="true" />}
                                                >
                                                    Remover bloqueio
                                                </Button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Notebooks (lg to 2xl): the requester column is hidden, so its data sits under the title. */}
                                    <section
                                        aria-label={isBlockReservation(selectedRes) ? 'Bloqueio da área' : 'Solicitante'}
                                        className="hidden lg:flex 2xl:hidden flex-wrap items-start gap-x-8 gap-y-3 mb-8 rounded-lg border border-border bg-card px-6 py-4 shadow-xs"
                                    >
                                        <div className="min-w-0">
                                            <p className="text-overline text-muted-foreground mb-1">
                                                {isBlockReservation(selectedRes) ? 'Bloqueio da área' : 'Solicitante'}
                                            </p>
                                            <p className="font-semibold text-body-sm text-foreground">
                                                {selectedRes.user?.full_name ??
                                                    (isBlockReservation(selectedRes) ? 'Síndico' : 'Morador')}
                                            </p>
                                            {selectedRes.unit && (
                                                <Badge tone="brand" className="mt-1">
                                                    {unitLabel(selectedRes.unit, unitBlocks)}
                                                    {selectedRes.unit.floor ? ` · ${selectedRes.unit.floor}º andar` : ''}
                                                </Badge>
                                            )}
                                        </div>
                                        {selectedRes.user?.phone_masked && (
                                            <div className="flex items-start gap-3 text-body-sm">
                                                <Phone size={16} className="text-muted-foreground mt-0.5 shrink-0" />
                                                <div>
                                                    <p className="text-overline text-muted-foreground mb-1">
                                                        Telefone
                                                    </p>
                                                    <p className="font-medium text-foreground">{selectedRes.user.phone_masked}</p>
                                                </div>
                                            </div>
                                        )}
                                    </section>

                                    {(selectedRes.decided_at || selectedRes.decision_reason || selectedRes.canceled_at || selectedRes.cancel_reason) && (
                                        <div className="mb-8 grid grid-cols-1 md:grid-cols-2 gap-4">
                                            {(selectedRes.decided_at || selectedRes.decision_reason) && (
                                                <div className="p-4 bg-accent/30 rounded-lg border border-border/50">
                                                    <p className="text-overline text-muted-foreground mb-1">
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
                                                        <p className="text-body-sm text-foreground">
                                                            {selectedRes.decision_reason ?? 'Sem motivo informado.'}
                                                        </p>
                                                    )}
                                                </div>
                                            )}
                                            {(selectedRes.canceled_at || selectedRes.cancel_reason) && (
                                                <div className="p-4 bg-accent/30 rounded-lg border border-border/50">
                                                    <p className="text-overline text-muted-foreground mb-1">
                                                        Cancelamento
                                                        {selectedRes.canceled_at ? ` em ${formatDateTime(selectedRes.canceled_at)}` : ''}
                                                    </p>
                                                    <p className="text-body-sm text-foreground">
                                                        {selectedRes.cancel_reason ?? 'Sem motivo informado.'}
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                                        <StatCard
                                            size="sm"
                                            icon={<CalendarIcon strokeWidth={1.75} />}
                                            label="Data"
                                            value={`${formatDate(selectedRes.start_time)}${
                                                spansDays(selectedRes.start_time, selectedRes.end_time)
                                                    ? ` até ${formatDate(selectedRes.end_time)}`
                                                    : ''
                                            }`}
                                        />
                                        <StatCard
                                            size="sm"
                                            icon={<Clock strokeWidth={1.75} />}
                                            label="Horário"
                                            value={formatTimeRange(selectedRes.start_time, selectedRes.end_time)}
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 lg:max-xl:grid-cols-2 gap-4 mb-8">
                                        <StatCard
                                            size="sm"
                                            icon={<Users strokeWidth={1.75} />}
                                            label="Capacidade"
                                            value={
                                                selectedRes.common_area?.capacity
                                                    ? `${selectedRes.common_area.capacity} pessoas`
                                                    : '—'
                                            }
                                        />
                                        <StatCard
                                            size="sm"
                                            icon={<Tag strokeWidth={1.75} />}
                                            label="Taxa de uso"
                                            value={
                                                selectedRes.common_area?.booking_rules?.fee
                                                    ? `R$ ${selectedRes.common_area.booking_rules.fee.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                                                    : 'Gratuito'
                                            }
                                        />
                                        <StatCard
                                            size="sm"
                                            icon={<ShieldCheck strokeWidth={1.75} />}
                                            label="Aprovação"
                                            value={selectedRes.common_area?.booking_rules?.requires_approval ? 'Manual' : 'Automática'}
                                        />
                                    </div>

                                    {timelineRange && day && (
                                        <Card as="section" className="mb-8">
                                            <h3 className="text-overline text-muted-foreground mb-6">
                                                Disponibilidade do dia ({formatDate(selectedRes.start_time)})
                                            </h3>
                                            {dayFailed && (
                                                <p className="text-caption text-danger -mt-3 mb-4">
                                                    Não foi possível carregar as outras reservas do dia; a barra mostra só esta.
                                                </p>
                                            )}
                                            <div className="relative w-full h-12 bg-accent/40 rounded-lg overflow-hidden">
                                                {dayReservations.map((res) => (
                                                    <div
                                                        key={res.id}
                                                        title={`${res.unit ? `${unitLabel(res.unit, unitBlocks)} · ` : ''}${formatPeriod(res.start_time, res.end_time)} · ${RESERVATION_STATUS[res.status].label}`}
                                                        style={timelineBlockStyle(res, day, timelineRange)}
                                                        className={`absolute top-0.5 bottom-0.5 rounded-md border flex items-center justify-center px-1 transition-all
                                                            ${res.id === selectedRes.id ? `${SELECTED_BAR_COLORS} z-sticky` : availabilityBarClasses(res.status)}
                                                        `}
                                                    >
                                                        <span className="text-caption font-medium truncate">
                                                            {res.id === selectedRes.id ? 'Selecionada' : RESERVATION_STATUS[res.status].label}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                            <div className="relative w-full h-4 mt-3">
                                                <span className="absolute left-0 text-caption text-muted-foreground font-medium">
                                                    {minutesToHM(timelineRange.opens)}
                                                </span>
                                                <span className="absolute right-0 text-caption text-muted-foreground font-medium">
                                                    {minutesToHM(timelineRange.closes)}
                                                </span>
                                                {timeMarks.map(({ minute, isSelected }) => (
                                                    <span
                                                        key={`label-${minute}`}
                                                        className={`absolute -translate-x-1/2 text-caption font-medium whitespace-nowrap ${
                                                            isSelected ? 'text-brand font-semibold' : 'text-muted-foreground'
                                                        }`}
                                                        style={{ left: `${tickPercent(minute, timelineRange)}%` }}
                                                    >
                                                        {minutesToHM(minute)}
                                                    </span>
                                                ))}
                                            </div>
                                        </Card>
                                    )}

                                    {selectedRes.notes && (
                                        <div className="mb-8">
                                            <h3 className="text-overline text-muted-foreground mb-3">
                                                Observações
                                            </h3>
                                            <div className="p-4 bg-accent/30 rounded-lg italic text-body-sm text-foreground border border-border/50">
                                                {selectedRes.notes}
                                            </div>
                                        </div>
                                    )}

                                    {otherSameDay.length > 0 && (
                                        <>
                                            <h3 className="text-overline text-muted-foreground mb-6 flex items-center gap-2">
                                                <Clock size={14} /> Outras reservas no dia
                                            </h3>
                                            <div className="space-y-4">
                                                {otherSameDay.map((other) => (
                                                    <Card
                                                        key={other.id}
                                                        padding="sm"
                                                        className="flex justify-between items-center gap-3"
                                                    >
                                                        <div>
                                                            <h4 className="text-h3 text-foreground mb-1">
                                                                {spansDays(other.start_time, other.end_time)
                                                                    ? formatPeriod(other.start_time, other.end_time)
                                                                    : formatTimeRange(other.start_time, other.end_time)}
                                                            </h4>
                                                            <p className="text-body-sm text-muted-foreground font-medium">
                                                                {other.unit ? unitLabel(other.unit, unitBlocks) : '—'}
                                                            </p>
                                                        </div>
                                                        <StatusBadge status={other.status} />
                                                    </Card>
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
                                    <p className="text-body-sm text-muted-foreground">Selecione uma reserva para visualizar detalhes</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {selectedRes && (
                        <div className="w-72 bg-card p-6 shrink-0 overflow-y-auto custom-scrollbar hidden 2xl:block border-l border-border">
                            <div className="space-y-6">
                                <h3 className="text-overline text-muted-foreground mb-6">
                                    {isBlockReservation(selectedRes) ? 'Bloqueio da área' : 'Solicitante'}
                                </h3>

                                <div className="flex items-center gap-3 mb-6">
                                    <div className="w-12 h-12 rounded-full bg-primary-soft text-primary flex items-center justify-center font-semibold text-body shrink-0">
                                        {(selectedRes.user?.full_name ?? '??')
                                            .split(' ')
                                            .slice(0, 2)
                                            .map((p) => p[0]?.toUpperCase())
                                            .join('')}
                                    </div>
                                    <div>
                                        <p className="font-semibold text-body-sm text-foreground mb-1">
                                            {selectedRes.user?.full_name ??
                                                (isBlockReservation(selectedRes) ? 'Síndico' : 'Morador')}
                                        </p>
                                        {selectedRes.unit && (
                                            <Badge tone="brand">
                                                {unitLabel(selectedRes.unit, unitBlocks)}
                                                {selectedRes.unit.floor ? ` · ${selectedRes.unit.floor}º andar` : ''}
                                            </Badge>
                                        )}
                                    </div>
                                </div>

                                {selectedRes.user?.phone_masked && (
                                    <div className="flex items-start gap-3 text-body-sm border-t border-border pt-4">
                                        <Phone size={16} className="text-muted-foreground mt-0.5 shrink-0" />
                                        <div>
                                            <p className="text-overline text-muted-foreground mb-1">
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

                {creatingPresence.mounted && activeCondoId && (
                    <Suspense fallback={null}>
                        <ReservationFormDrawer
                            open={creatingPresence.open}
                            condominiumId={activeCondoId}
                            initial={bookingInitial}
                            onClose={() => setCreating(false)}
                            onCreated={handleCreated}
                        />
                    </Suspense>
                )}

                {promptPresence.mounted && shownPrompt && (
                    <Dialog
                        open={promptPresence.open}
                        onOpenChange={(open) => {
                            if (!open && !isActioningPrompt) setReasonPrompt(null);
                        }}
                    >
                        <DialogContent size="md">
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    void submitReasonPrompt();
                                }}
                                className="flex min-h-0 flex-auto flex-col"
                            >
                                <DialogHeader
                                    title={promptTitle}
                                    description={`${shownPrompt.reservation.protocol} · ${
                                        shownPrompt.reservation.common_area?.name ?? 'Área removida'
                                    }`}
                                    closeDisabled={isActioningPrompt}
                                />
                                <DialogBody className="flex flex-col gap-4">
                                    <FormField
                                        label="Motivo"
                                        required={reasonRequired}
                                        optional={!reasonRequired}
                                        hint={promptIsBlock ? undefined : 'O morador recebe o motivo pelo WhatsApp.'}
                                    >
                                        <Textarea
                                            value={reasonText}
                                            onChange={(e) => setReasonText(e.target.value)}
                                            maxLength={1000}
                                            data-autofocus
                                            placeholder={
                                                reasonRequired ? 'Ex.: O salão está em manutenção nessa data.' : 'Ex.: Pedido do morador.'
                                            }
                                            className="h-28 resize-none"
                                        />
                                    </FormField>
                                    {actionError && <p className="text-caption text-danger">{actionError}</p>}
                                </DialogBody>
                                <DialogFooter>
                                    <Button variant="secondary" onClick={() => setReasonPrompt(null)} disabled={isActioningPrompt}>
                                        Voltar
                                    </Button>
                                    <Button
                                        type="submit"
                                        variant="danger"
                                        disabled={reasonRequired && !reasonText.trim()}
                                        loading={isActioningPrompt}
                                    >
                                        {isActioningPrompt ? 'Aguarde...' : promptConfirmLabel}
                                    </Button>
                                </DialogFooter>
                            </form>
                        </DialogContent>
                    </Dialog>
                )}

                <ConfirmDialog
                    open={approving !== null}
                    title={`Aprovar a reserva ${approving?.protocol ?? ''}?`}
                    message={
                        approving
                            ? `${approving.common_area?.name ?? 'Área removida'}, ${formatPeriod(approving.start_time, approving.end_time)}. O morador é avisado pelo WhatsApp.`
                            : ''
                    }
                    confirmLabel="Aprovar"
                    loading={approving !== null && actioningId === approving.id}
                    onConfirm={confirmApproval}
                    onCancel={() => setApproving(null)}
                />
            </PageContainer>
        </>
    );
}
