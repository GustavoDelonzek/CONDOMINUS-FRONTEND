import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
    Filter,
    Phone,
    Mail,
    Clock,
    FileText,
    X,
    Tag,
    MessageSquare,
    RefreshCw,
    Lock,
    Send,
    Eye,
    EyeOff,
    ChevronLeft,
    CheckCircle2,
    Hourglass,
    Inbox,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCondo } from '../../contexts/CondoContext';
import { useDashboardSummary, usePendingCounts } from '../../contexts/DashboardSummaryContext';
import { describeApiError, fieldErrors } from '../../lib/apiErrors';
import { isSplitView } from '../../lib/layout';
import { toast } from '../../lib/toast';
import { useMasterDetailFocus } from '../../hooks/useMasterDetailFocus';
import { UNANSWERED_FILTER_PARAM, UNANSWERED_FILTER_VALUE } from '../../lib/inboxLinks';
import * as occurrenceService from '../../services/occurrenceService';
import { findResidentPhone } from '../../services/residentService';
import { CATEGORY_LABELS } from '../../services/occurrenceService';
import type {
    BackendOccurrence,
    OccurrenceCloseReason,
    OccurrenceCategory,
    OccurrenceEvent,
    OccurrenceListMeta,
    OccurrenceSort,
    OccurrenceStatus,
    OccurrencePriority,
} from '../../services/occurrenceService';
import { formatAge, formatDate, formatDateTime } from '../../lib/format';
import { OCCURRENCE_PRIORITY, OCCURRENCE_STATUS } from '../../lib/status';
import { occurrenceTitle } from '../../lib/occurrenceTitle';
import { isAwaitingFirstResponse, responseDeadline } from '../../lib/responseDeadline';
import { initialsFor, colorFor } from '../../lib/avatar';
import { useDebouncedValue, useNow } from '../../hooks/useDebouncedValue';
import { InitialsAvatar } from '../../components/ui/InitialsAvatar';
import { SegmentedTabs } from '../../components/ui/SegmentedTabs';
import { Pagination } from '../../components/ui/Pagination';
import { OccurrenceMediaGallery } from '../../components/tickets/OccurrenceMediaGallery';
import { OccurrenceConversation } from '../../components/tickets/OccurrenceConversation';
import { ResponseDeadlineBadge } from '../../components/tickets/ResponseDeadlineBadge';
import { OccurrencePriorityBadge, OccurrenceStatusBadge } from '../../components/tickets/OccurrenceBadges';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { FilterChip } from '@/components/ui/FilterChip';
import { FormField } from '@/components/ui/FormField';
import { IconButton } from '@/components/ui/IconButton';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Sheet, SheetBody, SheetContent, SheetFooter, SheetHeader } from '@/components/ui/Sheet';
import { Card } from '@/components/ui/Card';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/PageHeader';
import { SkeletonList } from '@/components/ui/Skeleton';
import { DateRangePicker } from '@/components/ui/DateRangePicker';
import { isInsidePopover } from '@/components/ui/popoverTarget';
import { formatDateRange, todayIso, type DateRange } from '@/lib/dateInput';

const PER_PAGE = 20;
/** How long after a save with a WhatsApp notice to look for its outcome (CONDOMINUS#95). */
const SEND_OUTCOME_REFRESH_MS = 5000;

const STATUS_OPTIONS: OccurrenceStatus[] = ['open', 'in_progress', 'resolved', 'closed'];
const PRIORITY_OPTIONS: OccurrencePriority[] = ['low', 'medium', 'high'];
const CATEGORY_OPTIONS = Object.keys(CATEGORY_LABELS) as OccurrenceCategory[];

/**
 * Abertas · Andamento · Resolvidas · Todas (FRONT #63): quatro cabem na coluna da lista sem rolagem
 * lateral. "Encerrada" é escolhida no filtro de status e aparece em "Todas".
 */
type InboxTab = 'open' | 'in_progress' | 'resolved' | 'all';
const TAB_STATUSES: OccurrenceStatus[] = ['open', 'in_progress', 'resolved'];
type ComposerMode = 'public_reply' | 'internal_note';

const TAB_DEFAULT_SORT: Record<InboxTab, OccurrenceSort> = {
    // The queue tabs show the oldest first; the finished ones and "Todas" the newest.
    open: 'oldest',
    in_progress: 'oldest',
    resolved: 'newest',
    all: 'newest',
};

function unitLabel(occ: BackendOccurrence) {
    // No unit: registered by the porter (CONDOMINUS#90).
    if (!occ.unit_id) return 'Portaria';
    if (!occ.unit) return '—';
    const block = occ.unit.block?.name ? `${occ.unit.block.name} · ` : '';
    return `${block}Apt ${occ.unit.number}`;
}

function occurrenceHeading(occ: BackendOccurrence) {
    return occurrenceTitle(occ.title, occ.category_label);
}

/**
 * Datas do atendimento (FRONT #63): fato no passado ("Respondida em") e prazo no futuro ("Responder
 * até") não se misturam. Sem resposta e ainda no prazo, mostra até quando responder.
 */
function ServiceDates({ occ, dueAt }: { occ: BackendOccurrence; dueAt: Date | null }) {
    return (
        <dl className="text-caption space-y-1">
            {occ.first_response_at ? (
                <div className="flex flex-wrap gap-x-1">
                    <dt className="text-muted-foreground">Respondida em</dt>
                    <dd className="font-medium text-foreground">{formatDateTime(occ.first_response_at)}</dd>
                </div>
            ) : (
                dueAt && (
                    <div className="flex flex-wrap gap-x-1">
                        <dt className="text-muted-foreground">Responder até</dt>
                        <dd className="font-medium text-foreground">{formatDateTime(dueAt.toISOString())}</dd>
                    </div>
                )
            )}
            {occ.resolved_at && (
                <div className="flex flex-wrap gap-x-1">
                    <dt className="text-muted-foreground">Resolvida em</dt>
                    <dd className="font-medium text-foreground">{formatDate(occ.resolved_at)}</dd>
                </div>
            )}
            {occ.closed_at && (
                <div className="flex flex-wrap gap-x-1">
                    <dt className="text-muted-foreground">Encerrada em</dt>
                    <dd className="font-medium text-foreground">{formatDate(occ.closed_at)}</dd>
                </div>
            )}
        </dl>
    );
}

/** The full number, fetched only when the syndic asks for it (FRONT #28). */
type PhoneReveal =
    | { id: string; state: 'loading' }
    | { id: string; state: 'shown'; phone: string }
    | { id: string; state: 'missing' }
    | { id: string; state: 'error' };

function RequesterPhone({
    masked,
    reveal,
    canReveal,
    onReveal,
    onHide,
}: {
    masked: string;
    reveal: PhoneReveal | null;
    canReveal: boolean;
    onReveal: () => void;
    onHide: () => void;
}) {
    const shown = reveal?.state === 'shown' ? reveal.phone : null;
    return (
        <div className="flex items-start gap-3 text-body-sm">
            <Phone size={16} className="text-muted-foreground mt-0.5 shrink-0" />
            <div className="min-w-0">
                <p className="text-overline text-muted-foreground mb-0.5">Telefone</p>
                <div className="flex items-center gap-1 flex-wrap">
                    <p className="font-medium text-foreground">{shown ?? masked}</p>
                    {canReveal && (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={shown ? onHide : onReveal}
                            loading={reveal?.state === 'loading'}
                            leftIcon={shown ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                        >
                            {reveal?.state === 'loading' ? 'Carregando...' : shown ? 'Ocultar' : 'Mostrar'}
                            {reveal?.state !== 'loading' && (
                                <span className="sr-only">{shown ? ' telefone' : ' telefone completo'}</span>
                            )}
                        </Button>
                    )}
                </div>
                {reveal?.state === 'missing' && (
                    <p className="text-caption text-muted-foreground mt-1">
                        Número completo indisponível: o morador não está mais vinculado a esta unidade.
                    </p>
                )}
                {reveal?.state === 'error' && (
                    <p className="text-caption text-destructive mt-1">Não foi possível carregar o telefone.</p>
                )}
            </div>
        </div>
    );
}

/**
 * Vazio da lista de ocorrências (FRONT #54): com busca ou filtro, "nenhum resultado" com
 * "Limpar filtros"; sem nada aberto ou sem resposta pendente, "tudo resolvido"; nas outras abas,
 * o que aparece ali. Como as ocorrências chegam pelo WhatsApp, a ação de "Todas" leva ao bot.
 */
type InboxEmptyView = { tab: InboxTab; unansweredOnly: boolean; filtered: boolean };

function InboxEmptyState({
    tab,
    unansweredOnly,
    filtered,
    onClearFilters,
}: InboxEmptyView & { onClearFilters: () => void }) {
    if (filtered) {
        return (
            <EmptyState
                size="sm"
                variant="no-results"
                title="Nenhuma ocorrência encontrada"
                description="Nenhuma ocorrência desta aba combina com a busca e os filtros escolhidos."
                onClearFilters={onClearFilters}
            />
        );
    }
    if (tab === 'open') {
        return unansweredOnly ? (
            <EmptyState
                size="sm"
                variant="all-clear"
                title="Todas as abertas foram respondidas"
                description="Nenhum morador espera a primeira resposta. As novas ocorrências aparecem aqui."
            />
        ) : (
            <EmptyState
                size="sm"
                variant="all-clear"
                title="Nenhuma ocorrência aberta"
                description="Tudo em dia. Quando um morador registrar uma ocorrência pelo WhatsApp, ela aparece aqui."
            />
        );
    }
    if (tab === 'in_progress') {
        return (
            <EmptyState
                size="sm"
                icon={Hourglass}
                title="Nenhuma ocorrência em andamento"
                description="Ao mudar o status de uma ocorrência aberta para em andamento, ela passa para esta aba."
            />
        );
    }
    if (tab === 'resolved') {
        return (
            <EmptyState
                size="sm"
                icon={CheckCircle2}
                title="Nenhuma ocorrência resolvida"
                description="As ocorrências que você marcar como resolvidas ficam aqui."
            />
        );
    }
    return (
        <EmptyState
            size="sm"
            icon={Inbox}
            title="Nenhuma ocorrência registrada"
            description="Os moradores registram ocorrências pelo WhatsApp do condomínio. Confira se o número do bot está conectado."
            action={
                <Button asChild variant="secondary">
                    <Link to="/syndic/whatsapp">Ver o WhatsApp do condomínio</Link>
                </Button>
            }
        />
    );
}

export function TicketsInbox() {
    const { activeCondoId } = useCondo();
    const now = useNow();
    const pendingCounts = usePendingCounts();
    const { invalidate: invalidateSummary } = useDashboardSummary();

    // Listing: every filter, the search, the counters and the pagination come from the API.
    // ?aba=all (the global search, FRONT #62): the linked occurrence may be closed, outside "Abertas".
    const [linkParams] = useSearchParams();
    const [activeTab, setActiveTab] = useState<InboxTab>(() => {
        const tab = linkParams.get('aba');
        return tab && tab in TAB_DEFAULT_SORT ? (tab as InboxTab) : 'open';
    });
    // "Sem resposta" inside "Abertas": the open ones the menu badge counts (FRONT #30).
    const [onlyUnanswered, setOnlyUnanswered] = useState(false);
    const [filterPanelOpen, setFilterPanelOpen] = useState(false);
    const [filterStatus, setFilterStatus] = useState<OccurrenceStatus | ''>('');
    const [filterPriority, setFilterPriority] = useState<OccurrencePriority | ''>('');
    const [filterCategory, setFilterCategory] = useState<OccurrenceCategory | ''>('');
    const [filterDateFrom, setFilterDateFrom] = useState('');
    const [filterDateTo, setFilterDateTo] = useState('');
    const [sort, setSort] = useState<OccurrenceSort>(() => TAB_DEFAULT_SORT[activeTab]);
    // ?busca=OC-42&id=<uuid> (a link from the home) opens the screen searching
    // for it; the first load then selects that occurrence (or, on wide screens, the first found).
    // The params are read once and then removed from the URL, so clearing the
    // search and reloading does not bring it back.
    const [searchParams, setSearchParams] = useSearchParams();
    const [searchText, setSearchText] = useState(() => searchParams.get('busca') ?? '');
    const [linkedId] = useState(() => searchParams.get('id'));
    useEffect(() => {
        if (searchParams.has('busca') || searchParams.has('id') || searchParams.has('aba') || searchParams.has(UNANSWERED_FILTER_PARAM)) {
            setSearchParams({}, { replace: true });
        }
    }, [searchParams, setSearchParams]);
    const search = useDebouncedValue(searchText.trim());
    const [page, setPage] = useState(1);
    // The badge may be clicked with the inbox already open, so the filter
    // param is read on every change, not only on the first render. Search and
    // extra filters are cleared too, so the list matches the badge count.
    const wantsUnanswered = searchParams.get(UNANSWERED_FILTER_PARAM) === UNANSWERED_FILTER_VALUE;
    if (
        wantsUnanswered &&
        (activeTab !== 'open' ||
            !onlyUnanswered ||
            sort !== TAB_DEFAULT_SORT.open ||
            page !== 1 ||
            searchText !== '' ||
            filterStatus !== '' ||
            filterPriority !== '' ||
            filterCategory !== '' ||
            filterDateFrom !== '' ||
            filterDateTo !== '')
    ) {
        setActiveTab('open');
        setOnlyUnanswered(true);
        setSort(TAB_DEFAULT_SORT.open);
        setSearchText('');
        setFilterStatus('');
        setFilterPriority('');
        setFilterCategory('');
        setFilterDateFrom('');
        setFilterDateTo('');
        setPage(1);
    }
    const [refreshToken, setRefreshToken] = useState(0);
    const filterRef = useRef<HTMLDivElement>(null);
    const filterButtonRef = useRef<HTMLButtonElement>(null);
    const filterPanelRef = useRef<HTMLDivElement>(null);
    const listColumnRef = useRef<HTMLDivElement>(null);
    const appliedChipsRef = useRef<HTMLDivElement>(null);
    // Where the focus goes after a filter chip (or "Limpar filtros") unmounts (§9.5): the chip now at
    // that position, the previous one, or the "Filtrar" button when none is left.
    const pendingChipFocusRef = useRef<number | 'filter' | null>(null);
    // The filter panel is clipped by the page (overflow hidden): it never goes past the viewport and
    // scrolls inside when the screen is short (FRONT #63).
    const [filterPanelMaxHeight, setFilterPanelMaxHeight] = useState<number | undefined>(undefined);
    // The first occurrence is opened only on the first load of a condominium (and only on wide screens);
    // later fetches (page, search, filters) must not open one, or on small
    // screens the list would be hidden behind a detail the user did not pick.
    const autoSelectedCondoRef = useRef<string | null>(null);

    /**
     * `view` holds the tab and filters the list was fetched with: the empty state follows the
     * list on screen, not the inputs, so "Limpar filtros" never flashes a false "nothing here"
     * while the new page loads (DS-19 review).
     */
    const [list, setList] = useState<{
        key: string;
        view: InboxEmptyView;
        items: BackendOccurrence[];
        meta: OccurrenceListMeta;
    } | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);

    // The selected occurrence is kept apart from the page: it stays open when a
    // filter or a status change takes it out of the current list.
    const [selected, setSelected] = useState<BackendOccurrence | null>(null);
    const detailFocus = useMasterDetailFocus();

    const [events, setEvents] = useState<{ key: string; items: OccurrenceEvent[] } | null>(null);
    const [eventsError, setEventsError] = useState<{ key: string; message: string } | null>(null);
    const [eventsToken, setEventsToken] = useState(0);

    const [composerMode, setComposerMode] = useState<ComposerMode>('public_reply');
    const [composerText, setComposerText] = useState('');
    const [notifyOnReply, setNotifyOnReply] = useState(true);
    const [isSending, setIsSending] = useState(false);
    const [sendError, setSendError] = useState<string | null>(null);
    const [phoneReveal, setPhoneReveal] = useState<PhoneReveal | null>(null);
    const composerRef = useRef<HTMLTextAreaElement>(null);

    const [statusDrawerOpen, setStatusDrawerOpen] = useState(false);
    const [pendingStatus, setPendingStatus] = useState<OccurrenceStatus>('open');
    const [pendingPriority, setPendingPriority] = useState<OccurrencePriority>('medium');
    const [statusMessage, setStatusMessage] = useState('');
    const [notifyOnStatus, setNotifyOnStatus] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);
    // Reason for a direct close (CONDOMINUS#74); the list comes from the API.
    const [closeReason, setCloseReason] = useState<OccurrenceCloseReason | ''>('');
    const [closeReasonNote, setCloseReasonNote] = useState('');
    const [closeErrors, setCloseErrors] = useState<{ close_reason?: string; close_reason_note?: string }>({});

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            // The calendar opened from the panel lives in a portal: a click in it is not "outside".
            if (filterRef.current && !filterRef.current.contains(event.target as Node) && !isInsidePopover(event.target)) {
                setFilterPanelOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useLayoutEffect(() => {
        if (!filterPanelOpen) return;
        function fitPanel() {
            const panel = filterPanelRef.current;
            if (!panel) return;
            // Bounded by the list column (it ends above the mobile bottom bar), 16 px from its bottom edge.
            const columnBottom = listColumnRef.current?.getBoundingClientRect().bottom ?? window.innerHeight;
            const bottomGap = 16;
            const limit = Math.min(columnBottom, window.innerHeight);
            setFilterPanelMaxHeight(Math.max(0, Math.floor(limit - panel.getBoundingClientRect().top - bottomGap)));
        }
        fitPanel();
        window.addEventListener('resize', fitPanel);
        return () => window.removeEventListener('resize', fitPanel);
    }, [filterPanelOpen]);

    // Another condominium: nothing of the previous one stays on screen.
    const [listedCondoId, setListedCondoId] = useState(activeCondoId);
    if (activeCondoId !== listedCondoId) {
        setListedCondoId(activeCondoId);
        setList(null);
        setSelected(null);
        setPage(1);
    }

    // A new search starts again from the first page.
    const [searchedFor, setSearchedFor] = useState(search);
    if (search !== searchedFor) {
        setSearchedFor(search);
        setPage(1);
    }

    const params = useMemo<occurrenceService.ListOccurrencesParams>(
        () => ({
            status: activeTab === 'all' ? filterStatus || undefined : activeTab,
            priority: filterPriority || undefined,
            category: filterCategory || undefined,
            dateFrom: filterDateFrom || undefined,
            dateTo: filterDateTo || undefined,
            search: search || undefined,
            sort,
            page,
            perPage: PER_PAGE,
        }),
        [activeTab, filterStatus, filterPriority, filterCategory, filterDateFrom, filterDateTo, search, sort, page],
    );
    const unansweredOnly = activeTab === 'open' && onlyUnanswered;
    const filterPeriod =
        filterDateFrom || filterDateTo
            ? { from: filterDateFrom || filterDateTo, to: filterDateTo || filterDateFrom }
            : null;
    // Filtros do funil já aplicados: viram chips removíveis acima da lista e o número no funil (FRONT #63).
    const appliedFilters: { key: string; label: string; remove: () => void }[] = [
        ...(filterStatus
            ? [{ key: 'status', label: `Status: ${OCCURRENCE_STATUS[filterStatus].label}`, remove: () => changeFilter(setFilterStatus)('') }]
            : []),
        ...(filterCategory
            ? [{ key: 'category', label: `Categoria: ${CATEGORY_LABELS[filterCategory]}`, remove: () => changeFilter(setFilterCategory)('') }]
            : []),
        ...(filterPriority
            ? [{ key: 'priority', label: `Prioridade: ${OCCURRENCE_PRIORITY[filterPriority].label}`, remove: () => changeFilter(setFilterPriority)('') }]
            : []),
        ...(filterPeriod
            ? [{ key: 'period', label: `Abertura: ${formatDateRange(filterPeriod)}`, remove: () => changePeriodFilter(null) }]
            : []),
    ];
    const hasExtraFilters = appliedFilters.length > 0;

    useEffect(() => {
        const pending = pendingChipFocusRef.current;
        if (pending === null) return;
        pendingChipFocusRef.current = null;
        const chips = appliedChipsRef.current?.querySelectorAll<HTMLButtonElement>('[data-applied-filter]');
        const target = pending === 'filter' ? null : (chips?.[pending] ?? chips?.[pending - 1] ?? null);
        (target ?? filterButtonRef.current)?.focus();
    }, [appliedFilters.length]);
    const listKey = `${activeCondoId}|${refreshToken}|${unansweredOnly}|${JSON.stringify(params)}`;

    useEffect(() => {
        if (!activeCondoId) return;
        let cancelled = false;
        const key = `${activeCondoId}|${refreshToken}|${unansweredOnly}|${JSON.stringify(params)}`;
        const view: InboxEmptyView = { tab: activeTab, unansweredOnly, filtered: !!params.search || hasExtraFilters };
        const request = unansweredOnly
            ? occurrenceService.listUnansweredOccurrences(activeCondoId, params)
            : occurrenceService.listOccurrences(activeCondoId, params);
        request
            .then((result) => {
                if (cancelled) return;
                // The list shrank under the current page (e.g. its last item changed status).
                if (result.meta.current_page > result.meta.last_page) {
                    setPage(result.meta.last_page);
                    return;
                }
                setList({ key, view, ...result });
                setLoadError(null);
                const firstLoad = autoSelectedCondoRef.current !== activeCondoId;
                autoSelectedCondoRef.current = activeCondoId;
                setSelected((current) => {
                    if (!current) {
                        if (!firstLoad) return null;
                        const linked = result.items.find((o) => o.id === linkedId);
                        if (linked) return linked;
                        // On small screens the screen opens on the list (FRONT #10).
                        return isSplitView() ? (result.items[0] ?? null) : null;
                    }
                    return result.items.find((o) => o.id === current.id) ?? current;
                });
            })
            .catch((err) => {
                if (cancelled) return;
                setLoadError(describeApiError(err, 'Não foi possível carregar as ocorrências.'));
            });
        return () => {
            cancelled = true;
        };
    }, [activeCondoId, params, refreshToken, linkedId, unansweredOnly, activeTab, hasExtraFilters]);

    const selectedId = selected?.id ?? null;
    // Read after an await: a reply must not touch the box of an occurrence
    // picked while it was being sent.
    const selectedIdRef = useRef<string | null>(null);
    useEffect(() => {
        selectedIdRef.current = selectedId;
    }, [selectedId]);
    const eventsKey = `${selectedId}|${eventsToken}`;

    useEffect(() => {
        if (!activeCondoId || !selectedId) return;
        let cancelled = false;
        const key = `${selectedId}|${eventsToken}`;
        occurrenceService
            .listOccurrenceEvents(activeCondoId, selectedId)
            .then((items) => {
                if (!cancelled) setEvents({ key, items });
            })
            .catch((err) => {
                if (cancelled) return;
                setEventsError({
                    key,
                    message: describeApiError(err, 'Não foi possível carregar o histórico.'),
                });
            });
        return () => {
            cancelled = true;
        };
    }, [activeCondoId, selectedId, eventsToken]);

    // Reset the reply box only when another occurrence is selected (not when
    // the list is refetched), adjusting state during render instead of in an effect.
    const [syncedSelectedId, setSyncedSelectedId] = useState<string | null>(null);
    if (selectedId !== syncedSelectedId) {
        setSyncedSelectedId(selectedId);
        setComposerMode('public_reply');
        setComposerText('');
        setNotifyOnReply(true);
        setPhoneReveal(null);
        setSendError(null);
        setSaveError(null);
        setStatusDrawerOpen(false);
    }

    const items = list?.items ?? [];
    const meta = list?.meta ?? null;
    const isFetching = list?.key !== listKey && !loadError;
    const counts = meta?.counts;
    // null while the first page loads: the tabs show "–", never a provisional "(0)" (§9.5).
    const totalCount = counts ? STATUS_OPTIONS.reduce((sum, s) => sum + (counts[s] ?? 0), 0) : null;

    const isClosed = selected?.status === 'closed';
    const effectiveMode: ComposerMode = isClosed ? 'internal_note' : composerMode;
    const timeline = events?.key === eventsKey ? events.items : null;
    const timelineError = eventsError?.key === eventsKey ? eventsError.message : null;
    const statusChoices: OccurrenceStatus[] = selected ? [selected.status, ...selected.allowed_transitions] : [];
    const closeReasons = meta?.close_reasons ?? [];
    const needsReason = !!selected && (selected.transitions_requiring_reason ?? []).includes(pendingStatus);
    const selectedReason = closeReasons.find((r) => r.value === closeReason) ?? null;
    const hasPhone = !!selected?.user?.phone_masked;
    // The status changes only in the "Atualizar status" drawer, the one with
    // the note, the notice and the close reason (FRONT #43).
    const canSend = !!composerText.trim();
    const currentPhoneReveal = phoneReveal?.id === selectedId ? phoneReveal : null;
    const canRevealPhone = !!selected?.user;
    const selectedDeadline = selected ? responseDeadline(selected, now) : null;

    /**
     * Atalhos de uma tecla (FRONT #52), só com o foco dentro da área deles (WCAG 2.1.4): j/k
     * passam para a próxima ou a anterior na lista (lado a lado, abrindo-a no detalhe) e r, no
     * detalhe, leva ao campo de resposta. Nunca valem dentro de campo de texto.
     */
    function isPlainKey(event: KeyboardEvent<HTMLElement>) {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return false;
        const target = event.target as HTMLElement;
        return !target.closest('input, textarea, select, [contenteditable="true"]');
    }

    function handleListKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        if (!isPlainKey(event) || (event.key !== 'j' && event.key !== 'k')) return;
        const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[data-list-item-id]')];
        if (buttons.length === 0) return;
        const current = buttons.indexOf((event.target as HTMLElement).closest('[data-list-item-id]') as HTMLButtonElement);
        const next = current === -1 ? 0 : Math.min(buttons.length - 1, Math.max(0, current + (event.key === 'j' ? 1 : -1)));
        event.preventDefault();
        buttons[next].focus();
        if (isSplitView()) {
            const occ = items.find((o) => o.id === buttons[next].dataset.listItemId);
            if (occ) setSelected(occ);
        }
    }

    function handleDetailKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        if (!isPlainKey(event) || event.key !== 'r' || !composerRef.current) return;
        event.preventDefault();
        composerRef.current.focus();
    }

    function changePeriodFilter(range: DateRange | null) {
        setFilterDateFrom(range?.from ?? '');
        setFilterDateTo(range?.to ?? '');
        setPage(1);
    }

    function changeFilter<T>(setter: (value: T) => void) {
        return (value: T) => {
            setter(value);
            setPage(1);
        };
    }

    function handleTabChange(tab: InboxTab) {
        setActiveTab(tab);
        setOnlyUnanswered(false);
        setSort(TAB_DEFAULT_SORT[tab]);
        setFilterStatus('');
        setPage(1);
    }

    /**
     * O status do funil e as abas são o mesmo filtro: Aberta, Em andamento e Resolvida levam à aba;
     * Encerrada (sem aba) e "Todos os status" ficam em "Todas" (FRONT #63).
     */
    function changeStatusFilter(status: OccurrenceStatus | '') {
        if (status && (TAB_STATUSES as string[]).includes(status)) {
            handleTabChange(status as InboxTab);
            return;
        }
        if (activeTab !== 'all') {
            setActiveTab('all');
            setOnlyUnanswered(false);
            setSort(TAB_DEFAULT_SORT.all);
        }
        setFilterStatus(status);
        setPage(1);
    }

    function toggleUnanswered() {
        setOnlyUnanswered((v) => !v);
        setPage(1);
    }

    function removeAppliedFilter(index: number, remove: () => void) {
        pendingChipFocusRef.current = index;
        remove();
    }

    /** Fecha o funil pelo teclado ou pelo X e devolve o foco ao botão que o abriu (§1.8). */
    function closeFilterPanel() {
        setFilterPanelOpen(false);
        filterButtonRef.current?.focus();
    }

    function handleFilterKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        // Esc num calendário ou numa lista aberta de dentro do painel fecha só ela (o Radix marca o evento).
        if (event.key !== 'Escape' || !filterPanelOpen || event.defaultPrevented || isInsidePopover(event.target)) return;
        event.preventDefault();
        closeFilterPanel();
    }

    function clearFiltersAndFocusFilter() {
        pendingChipFocusRef.current = 'filter';
        clearFilters();
    }

    function clearFilters() {
        setFilterStatus('');
        setFilterPriority('');
        setFilterCategory('');
        setFilterDateFrom('');
        setFilterDateTo('');
        setPage(1);
    }

    // After a reply or a status change (and after the send outcome), the menu counter follows at
    // once instead of at the next poll (FRONT #58).
    function refreshAll() {
        setRefreshToken((t) => t + 1);
        setEventsToken((t) => t + 1);
        invalidateSummary();
    }

    // A reply sent to the resident only counts as answered once WhatsApp takes the message
    // (CONDOMINUS#95), in a job that runs after the request: look again a moment later to
    // show the outcome ("Morador avisado" or "Não foi enviado") and the unanswered state.
    const outcomeRefreshRef = useRef<number | null>(null);
    useEffect(() => () => window.clearTimeout(outcomeRefreshRef.current ?? undefined), []);
    function refreshForSendOutcome() {
        window.clearTimeout(outcomeRefreshRef.current ?? undefined);
        outcomeRefreshRef.current = window.setTimeout(refreshAll, SEND_OUTCOME_REFRESH_MS);
    }

    async function handleSend() {
        if (!activeCondoId || !selected || !canSend) return;
        const sentFor = selected.id;
        const body = composerText.trim();
        setIsSending(true);
        setSendError(null);
        try {
            const event = await occurrenceService.createOccurrenceEvent(activeCondoId, sentFor, {
                type: effectiveMode,
                body,
                ...(effectiveMode === 'public_reply' ? { notify_resident: notifyOnReply } : {}),
            });
            // A reply with the notice off counts as the answer right away (CONDOMINUS#95);
            // one sent by WhatsApp only once the message is taken, so it is left to the
            // refetch. Mirror it here: the refetch below only refreshes the selected one
            // when it is on the current page (there is no GET /occurrences/{id}).
            if (effectiveMode === 'public_reply' && !notifyOnReply) {
                setSelected((current) =>
                    current && current.id === event.occurrence_id
                        ? {
                              ...current,
                              admin_response: body,
                              responded_at: event.created_at,
                              first_response_at: current.first_response_at ?? event.created_at,
                          }
                        : current,
                );
            }
            if (selectedIdRef.current === sentFor) {
                setComposerText('');
                setNotifyOnReply(true);
            }
            if (effectiveMode === 'public_reply') {
                toast.success('Resposta registrada', {
                    description: notifyOnReply
                        ? 'O morador é avisado pelo WhatsApp. Conta como respondida quando o envio der certo.'
                        : undefined,
                });
                if (notifyOnReply) refreshForSendOutcome();
            } else {
                toast.success('Nota interna registrada');
            }
            refreshAll();
        } catch (err) {
            if (selectedIdRef.current === sentFor) {
                setSendError(describeApiError(err, 'Não foi possível registrar a mensagem.'));
            }
        } finally {
            setIsSending(false);
        }
    }

    async function revealPhone() {
        if (!activeCondoId || !selected?.user) return;
        const forId = selected.id;
        setPhoneReveal({ id: forId, state: 'loading' });
        try {
            // libphonenumber-js is loaded only here, out of the inbox bundle.
            const [phone, { formatPhone }] = await Promise.all([
                findResidentPhone(activeCondoId, selected.unit_id ?? null, selected.user.id),
                import('../../lib/phone'),
            ]);
            if (selectedIdRef.current !== forId) return;
            setPhoneReveal(phone ? { id: forId, state: 'shown', phone: formatPhone(phone) } : { id: forId, state: 'missing' });
        } catch {
            if (selectedIdRef.current === forId) setPhoneReveal({ id: forId, state: 'error' });
        }
    }

    function openStatusDrawer() {
        if (!selected) return;
        setPendingStatus(selected.status);
        setPendingPriority(selected.priority);
        setStatusMessage('');
        setNotifyOnStatus(true);
        setSaveError(null);
        setCloseReason('');
        setCloseReasonNote('');
        setCloseErrors({});
        setStatusDrawerOpen(true);
    }

    async function handleSaveStatus() {
        if (!activeCondoId || !selected) return;
        const note = closeReasonNote.trim();
        if (needsReason) {
            // Same rule and texts as OccurrenceService::transition in the API, checked here to spare a round trip.
            if (!closeReason) {
                setCloseErrors({ close_reason: 'Informe o motivo do encerramento.' });
                return;
            }
            if (selectedReason?.requires_note && !note) {
                setCloseErrors({ close_reason_note: 'Descreva o motivo.' });
                return;
            }
        }
        setIsSaving(true);
        setSaveError(null);
        setCloseErrors({});
        try {
            const updated = await occurrenceService.updateOccurrence(activeCondoId, selected.id, {
                status: pendingStatus,
                priority: pendingPriority,
                admin_response: statusMessage.trim() ? statusMessage.trim() : undefined,
                notify_resident: notifyOnStatus,
                ...(needsReason && closeReason
                    ? { close_reason: closeReason, ...(note ? { close_reason_note: note } : {}) }
                    : {}),
            });
            setSelected(updated);
            refreshAll();
            if (notifyOnStatus) refreshForSendOutcome();
            setStatusDrawerOpen(false);
            toast.success('Ocorrência atualizada', {
                description: `${updated.protocol} · ${OCCURRENCE_STATUS[updated.status].label}`,
            });
        } catch (err) {
            const fields = fieldErrors(err);
            if (fields.close_reason || fields.close_reason_note) {
                setCloseErrors({ close_reason: fields.close_reason, close_reason_note: fields.close_reason_note });
                if (!needsReason) {
                    // The reason fields are not on screen: our copy of the occurrence is stale.
                    setSaveError('A ocorrência mudou. Atualize a página e tente novamente.');
                }
            } else {
                setSaveError(describeApiError(err, 'Não foi possível salvar as alterações.'));
            }
        } finally {
            setIsSaving(false);
        }
    }

    return (
        <PageContainer fill className="relative lg:flex-row">
            <div
                ref={listColumnRef}
                className={`
        w-full lg:w-80 xl:w-96 flex flex-col flex-1 lg:flex-none min-h-0 bg-card border-r border-border lg:shrink-0 z-sticky
        ${selectedId ? 'hidden lg:flex' : 'flex'}
      `}
            >
                <div className="p-4 md:p-6 border-b border-border">
                    <PageHeader
                        title="Ocorrências"
                        className="flex-row items-center justify-between mb-6 md:items-center"
                        actions={
                            <div className="relative" ref={filterRef} onKeyDown={handleFilterKeyDown}>
                                <IconButton
                                    ref={filterButtonRef}
                                    onClick={() => setFilterPanelOpen((v) => !v)}
                                    title="Filtrar"
                                    aria-label={
                                        appliedFilters.length > 0
                                            ? `Filtrar (${appliedFilters.length} ${appliedFilters.length === 1 ? 'filtro ativo' : 'filtros ativos'})`
                                            : 'Filtrar'
                                    }
                                    aria-expanded={filterPanelOpen}
                                    icon={<Filter className="size-5" strokeWidth={1.75} />}
                                />
                                {/* Quantos filtros do funil estão aplicados (o nome acessível do botão já diz). */}
                                {appliedFilters.length > 0 && (
                                    <Badge
                                        tone="brand"
                                        variant="solid"
                                        aria-hidden="true"
                                        className="pointer-events-none absolute top-0 right-0 min-w-5 justify-center rounded-full px-1 tabular-nums"
                                    >
                                        {appliedFilters.length}
                                    </Badge>
                                )}

                                {filterPanelOpen && (
                                    <div
                                        ref={filterPanelRef}
                                        style={{ maxHeight: filterPanelMaxHeight }}
                                        className="absolute right-0 top-full mt-2 w-72 overflow-y-auto overscroll-contain custom-scrollbar bg-card border border-border rounded-xl shadow-md p-4 z-dropdown flex flex-col gap-4"
                                    >
                                        <div className="flex items-center justify-between">
                                            <p className="text-overline text-muted-foreground">Filtros</p>
                                            <IconButton
                                                className="-m-3"
                                                onClick={closeFilterPanel}
                                                aria-label="Fechar filtros"
                                                icon={<X />}
                                            />
                                        </div>

                                        <FormField label="Status">
                                            <Select
                                                value={activeTab === 'all' ? filterStatus : activeTab}
                                                onChange={(e) => changeStatusFilter(e.target.value as OccurrenceStatus | '')}
                                            >
                                                <option value="">Todos os status</option>
                                                {STATUS_OPTIONS.map((s) => (
                                                    <option key={s} value={s}>
                                                        {OCCURRENCE_STATUS[s].label}
                                                    </option>
                                                ))}
                                            </Select>
                                        </FormField>

                                        <FormField label="Categoria">
                                            <Select
                                                value={filterCategory}
                                                onChange={(e) => changeFilter(setFilterCategory)(e.target.value as OccurrenceCategory | '')}
                                            >
                                                <option value="">Todas as categorias</option>
                                                {CATEGORY_OPTIONS.map((c) => (
                                                    <option key={c} value={c}>
                                                        {CATEGORY_LABELS[c]}
                                                    </option>
                                                ))}
                                            </Select>
                                        </FormField>

                                        <FormField label="Prioridade">
                                            <Select
                                                value={filterPriority}
                                                onChange={(e) => changeFilter(setFilterPriority)(e.target.value as OccurrencePriority | '')}
                                            >
                                                <option value="">Todas as prioridades</option>
                                                {PRIORITY_OPTIONS.map((p) => (
                                                    <option key={p} value={p}>
                                                        {OCCURRENCE_PRIORITY[p].label}
                                                    </option>
                                                ))}
                                            </Select>
                                        </FormField>

                                        <FormField label="Data de abertura">
                                            <DateRangePicker
                                                variant="field"
                                                clearable
                                                value={filterPeriod}
                                                onChange={changePeriodFilter}
                                                max={todayIso()}
                                            />
                                        </FormField>

                                        <FormField label="Ordenar">
                                            <Select
                                                value={sort}
                                                onChange={(e) => changeFilter(setSort)(e.target.value as OccurrenceSort)}
                                            >
                                                <option value="oldest">Mais antigas primeiro</option>
                                                <option value="newest">Mais recentes primeiro</option>
                                            </Select>
                                        </FormField>

                                        {hasExtraFilters && (
                                            <Button variant="ghost" size="sm" className="self-start" onClick={clearFiltersAndFocusFilter}>
                                                Limpar filtros
                                            </Button>
                                        )}
                                    </div>
                                )}
                            </div>
                        }
                    />

                    <div className="mb-4">
                        <SegmentedTabs
                            label="Status"
                            layout="stacked"
                            value={activeTab}
                            onChange={handleTabChange}
                            options={[
                                { value: 'open', label: 'Abertas', count: counts ? (counts.open ?? 0) : null },
                                { value: 'in_progress', label: 'Andamento', count: counts ? (counts.in_progress ?? 0) : null },
                                { value: 'resolved', label: 'Resolvidas', count: counts ? (counts.resolved ?? 0) : null },
                                { value: 'all', label: 'Todas', count: totalCount },
                            ]}
                        />
                    </div>

                    <SearchInput
                        aria-label="Buscar ocorrência por protocolo ou texto"
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                        maxLength={100}
                        placeholder="Buscar por protocolo (OC-42) ou texto..."
                    />

                    {/* Recortes e filtros aplicados, todos como chip (FRONT #63): "Sem resposta" liga e desliga; os do funil saem no X. */}
                    {(activeTab === 'open' || hasExtraFilters) && (
                        <div ref={appliedChipsRef} role="group" aria-label="Filtros aplicados" className="flex flex-wrap items-center gap-2 mt-3">
                            {activeTab === 'open' && (
                                <FilterChip
                                    pressed={onlyUnanswered}
                                    onClick={toggleUnanswered}
                                    title="Abertas que ainda não receberam resposta: o mesmo número do menu"
                                    icon={<MessageSquare />}
                                >
                                    Sem resposta{' '}
                                    {pendingCounts ? (
                                        `(${pendingCounts.occurrences})`
                                    ) : (
                                        <>
                                            <span aria-hidden="true">(–)</span>
                                            <span className="sr-only">(carregando)</span>
                                        </>
                                    )}
                                </FilterChip>
                            )}
                            {appliedFilters.map((filter, index) => (
                                <FilterChip
                                    key={filter.key}
                                    data-applied-filter=""
                                    onRemove={() => removeAppliedFilter(index, filter.remove)}
                                    removeLabel={`Remover filtro ${filter.label}`}
                                >
                                    {filter.label}
                                </FilterChip>
                            ))}
                            {hasExtraFilters && (
                                <Button variant="ghost" size="sm" onClick={clearFiltersAndFocusFilter}>
                                    Limpar filtros
                                </Button>
                            )}
                        </div>
                    )}
                </div>

                <div
                    onKeyDown={handleListKeyDown}
                    className={`flex-1 overflow-y-auto custom-scrollbar transition-opacity ${isFetching && list ? 'opacity-60' : ''}`}
                >
                    {loadError && (
                        <ErrorState
                            className="m-4 md:m-6"
                            message={loadError}
                            onRetry={() => setRefreshToken((t) => t + 1)}
                        />
                    )}
                    {loadError && !list ? null : !list ? (
                        <SkeletonList label="Carregando ocorrências..." />
                    ) : items.length === 0 ? (
                        <InboxEmptyState
                            {...list.view}
                            onClearFilters={() => {
                                clearFilters();
                                setSearchText('');
                            }}
                        />
                    ) : (
                        items.map((occ) => {
                            const deadline = responseDeadline(occ, now);
                            const unanswered = isAwaitingFirstResponse(occ);
                            return (
                                <button
                                    key={occ.id}
                                    type="button"
                                    data-list-item-id={occ.id}
                                    onClick={() => {
                                        setSelected(occ);
                                        detailFocus.toDetail();
                                    }}
                                    aria-current={selectedId === occ.id ? 'true' : undefined}
                                    aria-keyshortcuts="j k"
                                    className={`block w-full text-left p-4 md:p-5 border-b border-border cursor-pointer transition-colors relative focus-visible:-outline-offset-2
                ${selectedId === occ.id ? 'bg-primary-soft border-l-4 border-l-brand' : 'hover:bg-accent border-l-4 border-l-transparent'}
              `}
                                >
                                    <span className="flex justify-between items-start gap-2 mb-2">
                                        <span className="flex items-center gap-1 flex-wrap">
                                            <span className="text-caption font-semibold text-foreground">{occ.protocol}</span>
                                            <OccurrenceStatusBadge status={occ.status} />
                                            <OccurrencePriorityBadge priority={occ.priority} />
                                        </span>
                                        <span
                                            title={`Registrada em ${formatDateTime(occ.created_at)}`}
                                            className="text-caption text-muted-foreground shrink-0"
                                        >
                                            {formatAge(occ.created_at, now)}
                                        </span>
                                    </span>
                                    {/* Sem resposta: negrito e ponto, como mensagem não lida (Front, Intercom). */}
                                    <span
                                        className={`flex items-start gap-2 text-body-sm text-foreground leading-tight ${unanswered ? 'font-semibold' : 'font-normal'}`}
                                    >
                                        {unanswered && (
                                            <>
                                                <span aria-hidden="true" className="mt-1 size-2 shrink-0 rounded-full bg-brand" />
                                                <span className="sr-only">Sem resposta: </span>
                                            </>
                                        )}
                                        <span className="line-clamp-2">{occurrenceHeading(occ)}</span>
                                    </span>

                                    {deadline && (
                                        <span className="flex mt-2">
                                            <ResponseDeadlineBadge deadline={deadline} />
                                        </span>
                                    )}

                                    <span className="flex items-center justify-between gap-2 mt-2">
                                        <Badge tone="neutral">{occ.category_label}</Badge>
                                        <span className="text-caption font-medium text-muted-foreground">
                                            {unitLabel(occ)}
                                        </span>
                                    </span>
                                </button>
                            );
                        })
                    )}
                </div>

                {meta && (
                    <Pagination page={page} lastPage={meta.last_page} total={meta.total} onChange={setPage} />
                )}
            </div>

            <div
                onKeyDown={handleDetailKeyDown}
                className={`
        flex-1 flex flex-col bg-card min-w-0 min-h-0 border-r border-border relative
        ${!selectedId ? 'hidden lg:flex' : 'flex'}
      `}
            >
                {/* Below lg the list (and its PageHeader h1) is hidden while the detail is open: the page keeps
                    one h1 for screen readers (§1 rule 5; axe page-has-heading-one, FRONT #42). */}
                <h1 className="sr-only lg:hidden">Ocorrências</h1>
                <Button
                    variant="ghost"
                    className="lg:hidden absolute top-3 left-4 z-sticky"
                    onClick={() => {
                        detailFocus.toItem(selectedId);
                        setSelected(null);
                    }}
                    leftIcon={<ChevronLeft aria-hidden="true" />}
                >
                    Voltar
                </Button>

                <div className="flex-1 overflow-y-auto p-6 md:p-8 2xl:p-12 mt-10 lg:mt-0 custom-scrollbar">
                    <div className="w-full">
                        {selected ? (
                            <>
                                <div className="flex flex-col md:flex-row lg:flex-col xl:flex-row md:items-start justify-between mb-8 gap-4">
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-3 mb-3 flex-wrap">
                                            <span className="font-semibold text-foreground text-body-sm">{selected.protocol}</span>
                                            <OccurrenceStatusBadge status={selected.status} />
                                            <OccurrencePriorityBadge priority={selected.priority} />
                                            {/* A categoria fica aqui e no chip da lista; não se repete no título (FRONT #63). */}
                                            <Badge tone="neutral">
                                                <Tag aria-hidden="true" />
                                                <span className="sr-only">Categoria: </span>
                                                {selected.category_label}
                                            </Badge>
                                        </div>
                                        <h2 ref={detailFocus.headingRef} tabIndex={-1} className="text-h2 text-foreground mb-2">
                                            {occurrenceHeading(selected)}
                                        </h2>
                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                                            <span className="flex items-center gap-1 text-caption text-muted-foreground">
                                                <Clock size={12} aria-hidden="true" /> Registrada em {formatDateTime(selected.created_at)} (
                                                {formatAge(selected.created_at, now)})
                                            </span>
                                            {selectedDeadline && <ResponseDeadlineBadge deadline={selectedDeadline} />}
                                        </div>
                                    </div>

                                    <Button
                                        size="lg"
                                        onClick={openStatusDrawer}
                                        disabled={selected.allowed_transitions.length === 0}
                                        title={
                                            selected.allowed_transitions.length === 0
                                                ? 'Ocorrência encerrada — não pode mais ser alterada'
                                                : undefined
                                        }
                                        leftIcon={<MessageSquare aria-hidden="true" />}
                                    >
                                        Atualizar status
                                    </Button>
                                </div>

                                {/* Notebooks (lg to 2xl): the requester column is hidden, so its data sits under the title. */}
                                <section
                                    aria-label="Solicitante e prazos"
                                    className="hidden lg:flex 2xl:hidden flex-wrap items-start gap-x-8 gap-y-3 mb-8 rounded-lg border border-border bg-card px-6 py-4"
                                >
                                    <div className="min-w-0">
                                        <p className="text-overline text-muted-foreground mb-0.5">Solicitante</p>
                                        <p className="font-semibold text-body-sm text-foreground">{selected.user?.full_name ?? 'Morador'}</p>
                                        {(selected.unit || !selected.unit_id) && (
                                            <Badge tone="brand" className="mt-1">
                                                {unitLabel(selected)}
                                            </Badge>
                                        )}
                                    </div>
                                    {selected.user?.phone_masked && (
                                        <RequesterPhone
                                            masked={selected.user.phone_masked}
                                            reveal={currentPhoneReveal}
                                            canReveal={canRevealPhone}
                                            onReveal={() => void revealPhone()}
                                            onHide={() => setPhoneReveal(null)}
                                        />
                                    )}
                                    {selected.user?.email && (
                                        <div className="flex items-start gap-3 text-body-sm min-w-0">
                                            <Mail size={16} className="text-muted-foreground mt-0.5 shrink-0" />
                                            <div className="min-w-0">
                                                <p className="text-overline text-muted-foreground mb-0.5">
                                                    Email
                                                </p>
                                                <p className="font-medium text-foreground break-all">{selected.user.email}</p>
                                            </div>
                                        </div>
                                    )}
                                    <div className="min-w-0">
                                        <p className="text-overline text-muted-foreground mb-1">Atendimento</p>
                                        <ServiceDates occ={selected} dueAt={selectedDeadline?.dueAt ?? null} />
                                    </div>
                                </section>

                                {/* The requester column is only on wide screens: here the contact stays reachable. */}
                                <Card as="section" flat className="lg:hidden mb-8 space-y-3">
                                    <h3 className="text-overline text-muted-foreground">Solicitante</h3>
                                    <p className="font-semibold text-body-sm text-foreground">{selected.user?.full_name ?? 'Morador'}</p>
                                    {(selected.unit || !selected.unit_id) && (
                                        <Badge tone="brand">
                                            {unitLabel(selected)}
                                        </Badge>
                                    )}
                                    {selected.user?.phone_masked && (
                                        <RequesterPhone
                                            masked={selected.user.phone_masked}
                                            reveal={currentPhoneReveal}
                                            canReveal={canRevealPhone}
                                            onReveal={() => void revealPhone()}
                                            onHide={() => setPhoneReveal(null)}
                                        />
                                    )}
                                    <div className="border-t border-border pt-3">
                                        <p className="text-overline text-muted-foreground mb-1">Atendimento</p>
                                        <ServiceDates occ={selected} dueAt={selectedDeadline?.dueAt ?? null} />
                                    </div>
                                </Card>

                                {selected.occurrence_media.length > 0 && activeCondoId && (
                                    <Card as="section" flat className="mb-8">
                                        <h3 className="text-overline text-muted-foreground mb-4">
                                            Evidências anexadas
                                        </h3>
                                        {/* Keyed by occurrence: switching drops the previous files and their object URLs. */}
                                        <OccurrenceMediaGallery
                                            key={selected.id}
                                            condominiumId={activeCondoId}
                                            occurrenceId={selected.id}
                                            protocol={selected.protocol}
                                            media={selected.occurrence_media}
                                        />
                                    </Card>
                                )}

                                <Card as="section" flat aria-labelledby="occurrence-conversation-title" className="mb-8">
                                    <div className="flex items-center justify-between gap-4 mb-6">
                                        <h3 id="occurrence-conversation-title" className="text-overline text-muted-foreground">
                                            Conversa
                                        </h3>
                                        <IconButton
                                            onClick={() => setEventsToken((t) => t + 1)}
                                            title="Atualizar conversa"
                                            aria-label="Atualizar conversa"
                                            icon={<RefreshCw />}
                                        />
                                    </div>

                                    <OccurrenceConversation
                                        occurrence={selected}
                                        events={timeline}
                                        error={timelineError}
                                        reasons={closeReasons}
                                        onRetry={() => setEventsToken((t) => t + 1)}
                                    />

                                    <section aria-label="Responder" className="mt-6 border-t border-border pt-6">
                                        {/* O mesmo SegmentedTabs das abas de status (FRONT #63). */}
                                        <div className="mb-4 w-full sm:w-72">
                                            <SegmentedTabs
                                                label="Tipo de mensagem"
                                                value={effectiveMode}
                                                onChange={setComposerMode}
                                                options={[
                                                    {
                                                        value: 'public_reply',
                                                        label: 'Responder',
                                                        disabled: isClosed,
                                                        title: isClosed ? 'Ocorrência encerrada: não aceita novas respostas' : undefined,
                                                    },
                                                    { value: 'internal_note', label: 'Nota interna' },
                                                ]}
                                            />
                                        </div>

                                        <Textarea
                                            ref={composerRef}
                                            aria-keyshortcuts="r"
                                            aria-label={effectiveMode === 'public_reply' ? 'Resposta ao morador' : 'Nota interna'}
                                            value={composerText}
                                            onChange={(e) => setComposerText(e.target.value)}
                                            maxLength={5000}
                                            placeholder={
                                                effectiveMode === 'public_reply'
                                                    ? 'Escreva uma resposta para o morador...'
                                                    : 'Anotação visível só para a administração...'
                                            }
                                            className={`h-28 resize-none ${effectiveMode === 'internal_note' ? 'bg-warning-soft' : ''}`}
                                        />

                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-3">
                                            {effectiveMode === 'public_reply' ? (
                                                <Checkbox
                                                    checked={notifyOnReply}
                                                    onCheckedChange={(checked) => setNotifyOnReply(checked === true)}
                                                    label="Notificar morador via WhatsApp"
                                                    description={hasPhone ? undefined : 'Morador sem telefone cadastrado.'}
                                                />
                                            ) : (
                                                <p className="flex items-center gap-1 text-caption text-warning-soft-foreground">
                                                    <Lock size={12} aria-hidden="true" /> O morador não vê notas internas.
                                                </p>
                                            )}
                                            <Button
                                                onClick={handleSend}
                                                disabled={!canSend}
                                                loading={isSending}
                                                leftIcon={<Send aria-hidden="true" />}
                                            >
                                                {isSending
                                                    ? 'Enviando...'
                                                    : effectiveMode === 'internal_note'
                                                      ? 'Salvar nota'
                                                      : 'Enviar resposta'}
                                            </Button>
                                        </div>

                                        {sendError && <p role="alert" className="text-caption text-destructive mt-2">{sendError}</p>}
                                    </section>
                                </Card>

                            </>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-center p-12 opacity-50">
                                <FileText size={48} className="mb-4 text-muted-foreground" />
                                <h2 className="text-h2">Selecione uma ocorrência</h2>
                                <p className="text-body-sm">Escolha uma ocorrência na lista para visualizar os detalhes.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {selected && (
                <div className="w-72 bg-card border-l border-border p-6 shrink-0 overflow-y-auto custom-scrollbar hidden 2xl:block">
                    <div className="space-y-6">
                        <h3 className="text-overline text-muted-foreground mb-2">Solicitante</h3>

                        <div className="flex items-center gap-3">
                            <InitialsAvatar
                                initials={initialsFor(selected.user?.full_name ?? '??')}
                                color={colorFor(selected.user?.id ?? selected.id)}
                                size="md"
                            />
                            <div>
                                <p className="font-semibold text-body-sm text-foreground">{selected.user?.full_name ?? 'Morador'}</p>
                                {(selected.unit || !selected.unit_id) && (
                                    <Badge tone="brand" className="mt-1">
                                        {unitLabel(selected)}
                                    </Badge>
                                )}
                            </div>
                        </div>

                        <div className="space-y-4">
                            {selected.user?.phone_masked && (
                                <div className="border-t border-border pt-4">
                                    <RequesterPhone
                                        masked={selected.user.phone_masked}
                                        reveal={currentPhoneReveal}
                                        canReveal={canRevealPhone}
                                        onReveal={() => void revealPhone()}
                                        onHide={() => setPhoneReveal(null)}
                                    />
                                </div>
                            )}
                            {selected.user?.email && (
                                <div className="flex items-start gap-3 text-body-sm">
                                    <Mail size={16} className="text-muted-foreground mt-0.5 shrink-0" />
                                    <div>
                                        <p className="text-overline text-muted-foreground mb-0.5">
                                            Email
                                        </p>
                                        <p className="font-medium text-foreground truncate w-40">{selected.user.email}</p>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="space-y-2 border-t border-border pt-4">
                            <p className="text-overline text-muted-foreground">Atendimento</p>
                            <ServiceDates occ={selected} dueAt={selectedDeadline?.dueAt ?? null} />
                        </div>
                    </div>
                </div>
            )}

            <Sheet
                open={statusDrawerOpen}
                onOpenChange={(open) => {
                    if (!open && !isSaving) setStatusDrawerOpen(false);
                }}
            >
                <SheetContent size="md">
                    <SheetHeader
                        title="Atualizar status"
                        description={selected && `${selected.protocol} · ${selected.category_label}`}
                        closeDisabled={isSaving}
                    />

                    <SheetBody className="flex flex-col gap-5">
                        <div className="grid grid-cols-2 gap-4">
                            <FormField label="Status" required>
                                <Select
                                    value={pendingStatus}
                                    onChange={(e) => {
                                        setPendingStatus(e.target.value as OccurrenceStatus);
                                        setCloseErrors({});
                                    }}
                                >
                                    {statusChoices.map((s) => (
                                        <option key={s} value={s}>
                                            {OCCURRENCE_STATUS[s].label}
                                        </option>
                                    ))}
                                </Select>
                            </FormField>
                            <FormField label="Prioridade" required>
                                <Select
                                    value={pendingPriority}
                                    onChange={(e) => setPendingPriority(e.target.value as OccurrencePriority)}
                                >
                                    {PRIORITY_OPTIONS.map((p) => (
                                        <option key={p} value={p}>
                                            {OCCURRENCE_PRIORITY[p].label}
                                        </option>
                                    ))}
                                </Select>
                            </FormField>
                        </div>

                        {needsReason && (
                            <div className="flex flex-col gap-4 bg-accent/50 border border-border rounded-lg p-4">
                                <p className="text-caption text-muted-foreground">
                                    Fechar direto pede um motivo. Ele fica só no histórico do painel; o morador não vê.
                                </p>
                                <FormField
                                    label="Motivo do encerramento"
                                    required
                                    error={
                                        closeErrors.close_reason ??
                                        (closeReasons.length === 0
                                            ? 'Não foi possível carregar os motivos. Atualize a página.'
                                            : undefined)
                                    }
                                >
                                    <Select
                                        value={closeReason}
                                        onChange={(e) => {
                                            setCloseReason(e.target.value as OccurrenceCloseReason | '');
                                            setCloseErrors({});
                                        }}
                                    >
                                        <option value="">Selecione...</option>
                                        {closeReasons.map((r) => (
                                            <option key={r.value} value={r.value}>
                                                {r.label}
                                            </option>
                                        ))}
                                    </Select>
                                </FormField>
                                {closeReason && (
                                    <FormField
                                        label={selectedReason?.requires_note ? 'Descreva o motivo' : 'Detalhe'}
                                        required={selectedReason?.requires_note}
                                        optional={!selectedReason?.requires_note}
                                        error={closeErrors.close_reason_note}
                                    >
                                        <Textarea
                                            value={closeReasonNote}
                                            maxLength={500}
                                            onChange={(e) => {
                                                setCloseReasonNote(e.target.value);
                                                setCloseErrors({});
                                            }}
                                            placeholder={closeReason === 'duplicate' ? 'Ex.: Duplicada da OC-12.' : undefined}
                                            className="h-20 resize-none"
                                        />
                                    </FormField>
                                )}
                            </div>
                        )}

                        <FormField
                            label="Mensagem ao morador"
                            optional
                            hint="Entra no histórico como resposta ao morador."
                        >
                            <Textarea
                                value={statusMessage}
                                onChange={(e) => setStatusMessage(e.target.value)}
                                placeholder="Ex.: O encanador vem amanhã às 9h."
                                className="h-28 resize-none"
                            />
                        </FormField>

                        <Checkbox
                            checked={notifyOnStatus}
                            onCheckedChange={(checked) => setNotifyOnStatus(checked === true)}
                            label="Notificar morador via WhatsApp"
                            description={hasPhone ? undefined : 'Morador sem telefone cadastrado.'}
                        />

                        {saveError && <p className="text-caption text-destructive">{saveError}</p>}
                    </SheetBody>

                    <SheetFooter>
                        <Button variant="secondary" size="lg" onClick={() => setStatusDrawerOpen(false)} disabled={isSaving}>
                            Cancelar
                        </Button>
                        <Button size="lg" onClick={handleSaveStatus} loading={isSaving}>
                            {isSaving ? 'Salvando...' : 'Salvar alterações'}
                        </Button>
                    </SheetFooter>
                </SheetContent>
            </Sheet>
        </PageContainer>
    );
}
