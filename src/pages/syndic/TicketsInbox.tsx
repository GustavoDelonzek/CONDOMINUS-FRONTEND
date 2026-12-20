import { useEffect, useMemo, useRef, useState } from 'react';
import {
    Search,
    Filter,
    Phone,
    Mail,
    Clock,
    FileText,
    X,
    Tag,
    MapPin,
    MessageSquare,
    RefreshCw,
    Lock,
    Send,
    AlertTriangle,
    Eye,
    EyeOff,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useCondo } from '../../contexts/CondoContext';
import { usePendingCounts } from '../../contexts/DashboardSummaryContext';
import { describeApiError, fieldErrors } from '../../lib/apiErrors';
import { isSplitView } from '../../lib/layout';
import { UNANSWERED_FILTER_PARAM, UNANSWERED_FILTER_VALUE } from '../../lib/inboxLinks';
import * as occurrenceService from '../../services/occurrenceService';
import { findResidentPhone } from '../../services/residentService';
import { CATEGORY_LABELS } from '../../services/occurrenceService';
import type {
    BackendOccurrence,
    CloseReasonOption,
    OccurrenceCloseReason,
    OccurrenceCategory,
    OccurrenceEvent,
    OccurrenceListMeta,
    OccurrenceSort,
    OccurrenceStatus,
    OccurrencePriority,
} from '../../services/occurrenceService';
import { formatAge, formatDate, formatDateTime } from '../../lib/format';
import { initialsFor, colorFor } from '../../lib/avatar';
import { useDebouncedValue, useNow } from '../../hooks/useDebouncedValue';
import { InitialsAvatar } from '../../components/ui/InitialsAvatar';
import { SegmentedTabs } from '../../components/ui/SegmentedTabs';
import { Pagination } from '../../components/ui/Pagination';
import { OccurrenceMediaGallery } from '../../components/ui/OccurrenceMediaGallery';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';

const PER_PAGE = 20;

/**
 * Hours an open occurrence may wait for the first answer before the inbox
 * highlights it (pesquisa-2, §4). Fixed for now: the API does not expose a
 * per-condominium limit yet.
 */
const FIRST_RESPONSE_LIMIT_HOURS = 48;

const STATUS_LABELS: Record<OccurrenceStatus, string> = {
    open: 'Aberta',
    in_progress: 'Em andamento',
    resolved: 'Resolvida',
    closed: 'Encerrada',
};

const STATUS_STYLES: Record<OccurrenceStatus, string> = {
    open: 'text-brand border-brand/20 bg-brand/10',
    in_progress: 'text-amber-600 border-amber-200 bg-amber-50',
    resolved: 'text-emerald-600 border-emerald-200 bg-emerald-50',
    closed: 'text-muted-foreground border-border bg-accent',
};

const PRIORITY_LABELS: Record<OccurrencePriority, string> = {
    low: 'Baixa',
    medium: 'Média',
    high: 'Alta',
};

const PRIORITY_STYLES: Record<OccurrencePriority, string> = {
    low: 'bg-emerald-50 text-emerald-600 border border-emerald-500/20',
    medium: 'bg-amber-50 text-amber-600 border border-amber-500/20',
    high: 'bg-red-50 text-red-500 border border-red-500/20',
};

const STATUS_OPTIONS: OccurrenceStatus[] = ['open', 'in_progress', 'resolved', 'closed'];
const PRIORITY_OPTIONS: OccurrencePriority[] = ['low', 'medium', 'high'];
const CATEGORY_OPTIONS = Object.keys(CATEGORY_LABELS) as OccurrenceCategory[];

const CHANNEL_LABELS: Record<string, string> = {
    whatsapp: 'WhatsApp',
    panel: 'painel',
};

const NOTIFICATION_FAILURE_REASONS: Record<string, string> = {
    no_recipient: 'morador sem telefone cadastrado',
    no_instance: 'condomínio sem WhatsApp conectado',
    send_failed: 'o WhatsApp não aceitou a mensagem',
};

type InboxTab = 'open' | 'in_progress' | 'resolved' | 'closed' | 'all';
type ComposerMode = 'public_reply' | 'internal_note';

const TAB_DEFAULT_SORT: Record<InboxTab, OccurrenceSort> = {
    // The queue tabs show the oldest first; the finished ones and "Todas" the newest.
    open: 'oldest',
    in_progress: 'oldest',
    resolved: 'newest',
    closed: 'newest',
    all: 'newest',
};

const selectClass =
    'px-3 py-1.5 text-sm bg-input-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand/60 transition-colors';

function StatusBadge({ status }: { status: OccurrenceStatus }) {
    return (
        <span
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${STATUS_STYLES[status]}`}
        >
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            {STATUS_LABELS[status]}
        </span>
    );
}

function PriorityBadge({ priority }: { priority: OccurrencePriority }) {
    return (
        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${PRIORITY_STYLES[priority]}`}>
            {PRIORITY_LABELS[priority]}
        </span>
    );
}

function InfoCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
    return (
        <div className="bg-background border-2 border-slate-100 rounded-2xl p-6 flex items-center gap-5 shadow-sm">
            <div className="w-12 h-12 rounded-full bg-brand/5 text-brand flex items-center justify-center shrink-0">
                {icon}
            </div>
            <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-1">{label}</p>
                <p className="text-base font-bold text-foreground">{value}</p>
            </div>
        </div>
    );
}

function unitLabel(occ: BackendOccurrence) {
    // No unit: registered by the porter (CONDOMINUS#90).
    if (!occ.unit_id) return 'Portaria';
    if (!occ.unit) return '—';
    const block = occ.unit.block?.name ? `${occ.unit.block.name} · ` : '';
    return `${block}Apt ${occ.unit.number}`;
}

function occurrenceHeading(occ: BackendOccurrence) {
    return occ.title ?? occ.category_label;
}

/** Still waiting for the first answer past the limit. */
function isOverdue(occ: BackendOccurrence, now: number) {
    if (occ.first_response_at || (occ.status !== 'open' && occ.status !== 'in_progress')) return false;
    return now - new Date(occ.created_at).getTime() > FIRST_RESPONSE_LIMIT_HOURS * 3_600_000;
}

function statusLabel(value: unknown) {
    return typeof value === 'string' && value in STATUS_LABELS ? STATUS_LABELS[value as OccurrenceStatus] : String(value);
}

/** "Motivo: Duplicada — Duplicada da OC-12", from a direct close's payload (CONDOMINUS#74). */
function closeReasonText(payload: OccurrenceEvent['payload'], reasons: CloseReasonOption[]) {
    if (typeof payload.reason !== 'string') return null;
    const label = reasons.find((r) => r.value === payload.reason)?.label ?? payload.reason;
    const note = typeof payload.reason_note === 'string' && payload.reason_note.trim() ? payload.reason_note.trim() : null;
    return `Motivo: ${label}${note ? ` — ${note}` : ''}`;
}

function describeEvent(
    event: OccurrenceEvent,
    occ: BackendOccurrence,
    reasons: CloseReasonOption[],
): { title: string; detail: string | null } {
    const who = event.actor?.full_name;
    switch (event.type) {
        case 'created': {
            const channel = typeof event.payload.channel === 'string' ? event.payload.channel : null;
            const via = channel ? ` via ${CHANNEL_LABELS[channel] ?? channel}` : '';
            return {
                title: 'Ocorrência registrada',
                detail: `Registrada${via} por ${who ?? occ.user?.full_name ?? 'morador'}.`,
            };
        }
        case 'status_changed': {
            const lines = [closeReasonText(event.payload, reasons), who ? `Por ${who}.` : null].filter(Boolean);
            return {
                title: `Status: ${statusLabel(event.payload.from)} → ${statusLabel(event.payload.to)}${event.payload.reopened ? ' (reaberta)' : ''}`,
                detail: lines.length ? lines.join('\n') : null,
            };
        }
        case 'public_reply':
            return { title: `Resposta ao morador${who ? ` · ${who}` : ''}`, detail: event.body };
        case 'internal_note':
            return { title: `Nota interna${who ? ` · ${who}` : ''}`, detail: event.body };
        case 'resident_info':
            return { title: 'Informação do morador', detail: event.body };
        case 'attachment_added':
            return { title: 'Anexo adicionado', detail: event.body };
        case 'notification_sent':
            return { title: 'Morador notificado via WhatsApp', detail: null };
        case 'notification_failed': {
            const reason = typeof event.payload.reason === 'string' ? event.payload.reason : '';
            return {
                title: 'Falha ao notificar o morador',
                detail: NOTIFICATION_FAILURE_REASONS[reason] ?? (typeof event.payload.error === 'string' ? event.payload.error : null),
            };
        }
        default:
            return { title: event.type, detail: event.body };
    }
}

const EVENT_DOT_STYLES: Partial<Record<OccurrenceEvent['type'], string>> = {
    internal_note: 'bg-amber-100 text-amber-500',
    notification_sent: 'bg-emerald-100 text-emerald-500',
    notification_failed: 'bg-red-100 text-red-500',
    resident_info: 'bg-sky-100 text-sky-500',
};

function TimelineItem({
    event,
    occurrence,
    reasons,
}: {
    event: OccurrenceEvent;
    occurrence: BackendOccurrence;
    reasons: CloseReasonOption[];
}) {
    const { title, detail } = describeEvent(event, occurrence, reasons);
    const isInternal = event.visibility === 'internal';

    return (
        <li className="flex items-start gap-4">
            <div
                className={`flex items-center justify-center w-6 h-6 rounded-full shrink-0 mt-0.5 ${EVENT_DOT_STYLES[event.type] ?? 'bg-brand/10 text-brand'}`}
            >
                <div className="w-2 h-2 rounded-full bg-current" />
            </div>
            <div
                className={`flex-1 min-w-0 ${isInternal ? 'bg-amber-50 border border-amber-200 rounded-lg px-3 py-2' : ''}`}
            >
                <div className="flex justify-between items-start gap-4">
                    <h4 className="font-bold text-sm text-foreground flex items-center gap-1.5">
                        {isInternal && <Lock size={12} className="text-amber-500 shrink-0" />}
                        {title}
                    </h4>
                    <span className="text-[10px] font-medium text-muted-foreground whitespace-nowrap">
                        {formatDateTime(event.created_at)}
                    </span>
                </div>
                {detail && <p className="text-xs text-muted-foreground mt-1 whitespace-pre-wrap break-words">{detail}</p>}
            </div>
        </li>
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
        <div className="flex items-start gap-3 text-sm">
            <Phone size={16} className="text-muted-foreground mt-0.5 shrink-0" />
            <div className="min-w-0">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-0.5">Telefone</p>
                <div className="flex items-center gap-1 flex-wrap">
                    <p className="font-medium text-foreground">{shown ?? masked}</p>
                    {canReveal && (
                        <button
                            type="button"
                            onClick={shown ? onHide : onReveal}
                            disabled={reveal?.state === 'loading'}
                            aria-label={shown ? 'Ocultar telefone' : 'Mostrar telefone completo'}
                            className="inline-flex items-center gap-1 min-h-11 px-2 text-xs font-bold text-brand hover:opacity-80 transition-opacity disabled:opacity-50 cursor-pointer"
                        >
                            {shown ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
                            {reveal?.state === 'loading' ? 'Carregando...' : shown ? 'Ocultar' : 'Mostrar'}
                        </button>
                    )}
                </div>
                {reveal?.state === 'missing' && (
                    <p className="text-xs text-muted-foreground mt-1">
                        Número completo indisponível: o morador não está mais vinculado a esta unidade.
                    </p>
                )}
                {reveal?.state === 'error' && (
                    <p className="text-xs text-destructive mt-1">Não foi possível carregar o telefone.</p>
                )}
            </div>
        </div>
    );
}

export function TicketsInbox() {
    const { activeCondoId } = useCondo();
    const now = useNow();
    const pendingCounts = usePendingCounts();

    // Listing: every filter, the search, the counters and the pagination come from the API.
    const [activeTab, setActiveTab] = useState<InboxTab>('open');
    // "Sem resposta" inside "Abertas": the open ones the menu badge counts (FRONT #30).
    const [onlyUnanswered, setOnlyUnanswered] = useState(false);
    const [filterPanelOpen, setFilterPanelOpen] = useState(false);
    const [filterStatus, setFilterStatus] = useState<OccurrenceStatus | ''>('');
    const [filterPriority, setFilterPriority] = useState<OccurrencePriority | ''>('');
    const [filterCategory, setFilterCategory] = useState<OccurrenceCategory | ''>('');
    const [filterDateFrom, setFilterDateFrom] = useState('');
    const [filterDateTo, setFilterDateTo] = useState('');
    const [sort, setSort] = useState<OccurrenceSort>(TAB_DEFAULT_SORT.open);
    // ?busca=OC-42&id=<uuid> (a link from the home) opens the screen searching
    // for it; the first load then selects that occurrence (or, on wide screens, the first found).
    // The params are read once and then removed from the URL, so clearing the
    // search and reloading does not bring it back.
    const [searchParams, setSearchParams] = useSearchParams();
    const [searchText, setSearchText] = useState(() => searchParams.get('busca') ?? '');
    const [linkedId] = useState(() => searchParams.get('id'));
    useEffect(() => {
        if (searchParams.has('busca') || searchParams.has('id') || searchParams.has(UNANSWERED_FILTER_PARAM)) {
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
    // The first occurrence is opened only on the first load of a condominium (and only on wide screens);
    // later fetches (page, search, filters) must not open one, or on small
    // screens the list would be hidden behind a detail the user did not pick.
    const autoSelectedCondoRef = useRef<string | null>(null);

    const [list, setList] = useState<{ key: string; items: BackendOccurrence[]; meta: OccurrenceListMeta } | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);

    // The selected occurrence is kept apart from the page: it stays open when a
    // filter or a status change takes it out of the current list.
    const [selected, setSelected] = useState<BackendOccurrence | null>(null);

    const [events, setEvents] = useState<{ key: string; items: OccurrenceEvent[] } | null>(null);
    const [eventsError, setEventsError] = useState<{ key: string; message: string } | null>(null);
    const [eventsToken, setEventsToken] = useState(0);

    const [composerMode, setComposerMode] = useState<ComposerMode>('public_reply');
    const [composerText, setComposerText] = useState('');
    const [notifyOnReply, setNotifyOnReply] = useState(true);
    const [isSending, setIsSending] = useState(false);
    const [sendError, setSendError] = useState<string | null>(null);
    // Status to move to with the reply: answer and status change in one step (FRONT #28).
    const [replyStatus, setReplyStatus] = useState<OccurrenceStatus | ''>('');
    const [phoneReveal, setPhoneReveal] = useState<PhoneReveal | null>(null);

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
    const listKey = `${activeCondoId}|${refreshToken}|${unansweredOnly}|${JSON.stringify(params)}`;

    useEffect(() => {
        if (!activeCondoId) return;
        let cancelled = false;
        const key = `${activeCondoId}|${refreshToken}|${unansweredOnly}|${JSON.stringify(params)}`;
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
                setList({ key, ...result });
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
    }, [activeCondoId, params, refreshToken, linkedId, unansweredOnly]);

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
        setReplyStatus('');
        setPhoneReveal(null);
        setSendError(null);
        setSaveError(null);
        setStatusDrawerOpen(false);
    }

    const items = list?.items ?? [];
    const meta = list?.meta ?? null;
    const isFetching = list?.key !== listKey && !loadError;
    const counts = meta?.counts;
    const totalCount = counts ? STATUS_OPTIONS.reduce((sum, s) => sum + (counts[s] ?? 0), 0) : 0;
    const hasExtraFilters =
        !!filterStatus || !!filterPriority || !!filterCategory || !!filterDateFrom || !!filterDateTo;

    const isClosed = selected?.status === 'closed';
    const effectiveMode: ComposerMode = isClosed ? 'internal_note' : composerMode;
    const timeline = events?.key === eventsKey ? events.items : null;
    const timelineError = eventsError?.key === eventsKey ? eventsError.message : null;
    const statusChoices: OccurrenceStatus[] = selected ? [selected.status, ...selected.allowed_transitions] : [];
    const closeReasons = meta?.close_reasons ?? [];
    const needsReason = !!selected && (selected.transitions_requiring_reason ?? []).includes(pendingStatus);
    const selectedReason = closeReasons.find((r) => r.value === closeReason) ?? null;
    const hasPhone = !!selected?.user?.phone_masked;
    // A direct close needs a reason: that stays in the "Atualizar status" drawer.
    const replyStatusChoices = selected
        ? selected.allowed_transitions.filter((s) => !(selected.transitions_requiring_reason ?? []).includes(s))
        : [];
    const nextStatus =
        effectiveMode === 'public_reply' && replyStatus && replyStatusChoices.includes(replyStatus) ? replyStatus : null;
    const canSend = !!composerText.trim() || !!nextStatus;
    const currentPhoneReveal = phoneReveal?.id === selectedId ? phoneReveal : null;
    const canRevealPhone = !!selected?.user;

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

    function toggleUnanswered() {
        setOnlyUnanswered((v) => !v);
        setPage(1);
    }

    function clearFilters() {
        setFilterStatus('');
        setFilterPriority('');
        setFilterCategory('');
        setFilterDateFrom('');
        setFilterDateTo('');
        setPage(1);
    }

    function refreshAll() {
        setRefreshToken((t) => t + 1);
        setEventsToken((t) => t + 1);
    }

    async function handleSend() {
        if (!activeCondoId || !selected || !canSend) return;
        const sentFor = selected.id;
        const body = composerText.trim();
        setIsSending(true);
        setSendError(null);
        try {
            if (nextStatus) {
                // Reply and status change together: one save, one message to the resident (CONDOMINUS#16).
                const updated = await occurrenceService.updateOccurrence(activeCondoId, sentFor, {
                    status: nextStatus,
                    ...(body ? { admin_response: body } : {}),
                    notify_resident: notifyOnReply,
                });
                setSelected((current) => (current && current.id === updated.id ? updated : current));
            } else {
                const event = await occurrenceService.createOccurrenceEvent(activeCondoId, sentFor, {
                    type: effectiveMode,
                    body,
                    ...(effectiveMode === 'public_reply' ? { notify_resident: notifyOnReply } : {}),
                });
                // A public reply changes first_response_at/admin_response on the occurrence.
                // Mirror it here: the refetch below only refreshes the selected one
                // when it is on the current page (there is no GET /occurrences/{id}).
                if (effectiveMode === 'public_reply') {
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
            }
            if (selectedIdRef.current === sentFor) {
                setComposerText('');
                setNotifyOnReply(true);
                setReplyStatus('');
            }
            refreshAll();
        } catch (err) {
            if (selectedIdRef.current === sentFor) {
                const fields = fieldErrors(err);
                setSendError(
                    fields.close_reason || fields.close_reason_note
                        ? 'A ocorrência mudou. Atualize a página e tente novamente.'
                        : describeApiError(err, 'Não foi possível registrar a mensagem.'),
                );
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
            setStatusDrawerOpen(false);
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
        <div className="flex flex-col lg:flex-row h-full bg-background overflow-hidden relative">
            <div
                className={`
        w-full lg:w-[320px] xl:w-[380px] flex flex-col bg-card border-r border-border shrink-0 z-10 shadow-[2px_0_8px_rgba(0,0,0,0.02)]
        ${selectedId ? 'hidden lg:flex' : 'flex'}
      `}
            >
                <div className="p-4 md:p-6 border-b border-border">
                    <div className="flex items-center justify-between mb-6">
                        <h2 className="text-xl font-bold text-foreground">Ocorrências</h2>
                        <div className="relative" ref={filterRef}>
                            <button
                                onClick={() => setFilterPanelOpen((v) => !v)}
                                title="Filtrar"
                                aria-label="Filtrar"
                                className="inline-flex items-center justify-center min-w-11 min-h-11 relative text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                            >
                                <Filter size={18} />
                                {hasExtraFilters && (
                                    <span aria-hidden="true" className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-brand" />
                                )}
                            </button>

                            {filterPanelOpen && (
                                <div className="absolute right-0 top-full mt-2 w-72 bg-card border border-border rounded-xl shadow-lg p-4 z-30 flex flex-col gap-4">
                                    <div className="flex items-center justify-between">
                                        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Filtros</p>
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
                                                onChange={(e) => changeFilter(setFilterStatus)(e.target.value as OccurrenceStatus | '')}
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
                                        <label className="text-xs font-medium text-foreground">Categoria</label>
                                        <select
                                            value={filterCategory}
                                            onChange={(e) => changeFilter(setFilterCategory)(e.target.value as OccurrenceCategory | '')}
                                            className={selectClass}
                                        >
                                            <option value="">Todas as categorias</option>
                                            {CATEGORY_OPTIONS.map((c) => (
                                                <option key={c} value={c}>
                                                    {CATEGORY_LABELS[c]}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="flex flex-col gap-1.5">
                                        <label className="text-xs font-medium text-foreground">Prioridade</label>
                                        <select
                                            value={filterPriority}
                                            onChange={(e) => changeFilter(setFilterPriority)(e.target.value as OccurrencePriority | '')}
                                            className={selectClass}
                                        >
                                            <option value="">Todas as prioridades</option>
                                            {PRIORITY_OPTIONS.map((p) => (
                                                <option key={p} value={p}>
                                                    {PRIORITY_LABELS[p]}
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

                                    <div className="flex flex-col gap-1.5">
                                        <label className="text-xs font-medium text-foreground">Ordenar</label>
                                        <select
                                            value={sort}
                                            onChange={(e) => changeFilter(setSort)(e.target.value as OccurrenceSort)}
                                            className={selectClass}
                                        >
                                            <option value="oldest">Mais antigas primeiro</option>
                                            <option value="newest">Mais recentes primeiro</option>
                                        </select>
                                    </div>

                                    {hasExtraFilters && (
                                        <button
                                            onClick={clearFilters}
                                            className="text-xs font-semibold text-brand hover:opacity-80 transition-opacity self-start cursor-pointer"
                                        >
                                            Limpar filtros
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="mb-4">
                        <SegmentedTabs
                            value={activeTab}
                            onChange={handleTabChange}
                            options={[
                                { value: 'open', label: 'Abertas', count: counts?.open ?? 0 },
                                { value: 'in_progress', label: 'Andamento', count: counts?.in_progress ?? 0 },
                                { value: 'resolved', label: 'Resolvidas', count: counts?.resolved ?? 0 },
                                { value: 'closed', label: 'Encerradas', count: counts?.closed ?? 0 },
                                { value: 'all', label: 'Todas', count: totalCount },
                            ]}
                        />
                        {activeTab === 'open' && (
                            <button
                                type="button"
                                onClick={toggleUnanswered}
                                aria-pressed={onlyUnanswered}
                                title="Abertas que ainda não receberam resposta: o mesmo número do menu"
                                className={`mt-2 inline-flex items-center gap-1.5 min-h-11 px-3 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                                    onlyUnanswered
                                        ? 'bg-brand/10 border-brand/30 text-brand'
                                        : 'bg-card border-border text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                <MessageSquare size={14} aria-hidden="true" />
                                Sem resposta ({pendingCounts?.occurrences ?? 0})
                            </button>
                        )}
                    </div>

                    <div className="relative">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                        <input
                            type="text"
                            value={searchText}
                            onChange={(e) => setSearchText(e.target.value)}
                            maxLength={100}
                            placeholder="Buscar por protocolo (OC-42) ou texto..."
                            className="w-full pl-9 pr-4 py-2 bg-accent/50 border border-border rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-brand placeholder:text-muted-foreground"
                        />
                    </div>
                </div>

                <div className={`flex-1 overflow-y-auto custom-scrollbar transition-opacity ${isFetching && list ? 'opacity-60' : ''}`}>
                    {loadError && (
                        <ErrorState
                            className="m-4 md:m-6"
                            message={loadError}
                            onRetry={() => setRefreshToken((t) => t + 1)}
                        />
                    )}
                    {loadError && !list ? null : !list ? (
                        <p className="p-4 md:p-6 text-sm text-muted-foreground">Carregando...</p>
                    ) : items.length === 0 ? (
                        <EmptyState
                            className="py-12"
                            message={
                                unansweredOnly && !search && !hasExtraFilters
                                    ? 'Nenhuma ocorrência aberta sem resposta.'
                                    : 'Nenhuma ocorrência encontrada.'
                            }
                        />
                    ) : (
                        items.map((occ) => {
                            const overdue = isOverdue(occ, now);
                            return (
                                <div
                                    key={occ.id}
                                    onClick={() => setSelected(occ)}
                                    className={`p-4 md:p-5 border-b border-border cursor-pointer transition-colors relative
                ${selectedId === occ.id ? 'bg-brand/5 border-l-4 border-l-brand' : 'hover:bg-accent/50 border-l-4 border-l-transparent'}
              `}
                                >
                                    <div className="flex justify-between items-start mb-2">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className="text-xs font-black text-foreground">{occ.protocol}</span>
                                            <StatusBadge status={occ.status} />
                                            <PriorityBadge priority={occ.priority} />
                                        </div>
                                        <span
                                            title={
                                                overdue
                                                    ? `Sem resposta há mais de ${FIRST_RESPONSE_LIMIT_HOURS} h`
                                                    : `Registrada em ${formatDateTime(occ.created_at)}`
                                            }
                                            className={`inline-flex items-center gap-1 text-xs font-medium shrink-0 ml-2 ${overdue ? 'text-red-500 font-bold' : 'text-muted-foreground'}`}
                                        >
                                            {overdue && <AlertTriangle size={12} />}
                                            {formatAge(occ.created_at, now)}
                                        </span>
                                    </div>
                                    <p className="font-bold text-sm text-foreground mb-1 leading-tight line-clamp-2">
                                        {occurrenceHeading(occ)}
                                    </p>

                                    <div className="flex items-center justify-between mt-2">
                                        <span className="inline-flex items-center gap-1 bg-accent px-2 py-1 rounded text-[10px] font-bold text-muted-foreground uppercase">
                                            {occ.category_label}
                                        </span>
                                        <span className="text-xs font-semibold text-muted-foreground tracking-wide">
                                            {unitLabel(occ)}
                                        </span>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                {meta && (
                    <Pagination page={page} lastPage={meta.last_page} total={meta.total} onChange={setPage} />
                )}
            </div>

            <div
                className={`
        flex-1 flex flex-col bg-card min-w-0 border-r border-border relative
        ${!selectedId ? 'hidden lg:flex' : 'flex'}
      `}
            >
                <button
                    onClick={() => setSelected(null)}
                    className="lg:hidden absolute top-3 left-4 min-h-11 px-2 text-brand font-bold flex items-center gap-1 z-20 cursor-pointer"
                >
                    &lsaquo; Voltar
                </button>

                <div className="flex-1 overflow-y-auto p-6 md:p-8 2xl:p-12 mt-10 lg:mt-0 custom-scrollbar">
                    <div className="w-full">
                        {selected ? (
                            <>
                                <div className="flex flex-col md:flex-row lg:flex-col xl:flex-row md:items-start justify-between mb-8 gap-4">
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-3 mb-3 flex-wrap">
                                            <span className="font-black text-foreground text-sm">{selected.protocol}</span>
                                            <StatusBadge status={selected.status} />
                                            <PriorityBadge priority={selected.priority} />
                                        </div>
                                        <h1 className="text-3xl font-black text-foreground mb-2 tracking-tight">
                                            {occurrenceHeading(selected)}
                                        </h1>
                                        <span
                                            className={`flex items-center gap-1 text-xs ${isOverdue(selected, now) ? 'text-red-500 font-bold' : 'text-muted-foreground'}`}
                                        >
                                            <Clock size={12} /> Registrada em {formatDateTime(selected.created_at)} (
                                            {formatAge(selected.created_at, now)})
                                            {isOverdue(selected, now) && ' · sem resposta'}
                                        </span>
                                    </div>

                                    <button
                                        onClick={openStatusDrawer}
                                        disabled={selected.allowed_transitions.length === 0}
                                        title={
                                            selected.allowed_transitions.length === 0
                                                ? 'Ocorrência encerrada — não pode mais ser alterada'
                                                : undefined
                                        }
                                        className="flex items-center gap-2 px-5 py-2.5 shrink-0 bg-brand text-white text-sm font-bold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-sm"
                                    >
                                        <MessageSquare size={16} strokeWidth={2.5} /> Atualizar status
                                    </button>
                                </div>

                                {/* Notebooks (lg to 2xl): the requester column is hidden, so its data sits under the title. */}
                                <section
                                    aria-label="Solicitante e prazos"
                                    className="hidden lg:flex 2xl:hidden flex-wrap items-start gap-x-8 gap-y-3 mb-8 bg-background border-2 border-slate-100 rounded-2xl px-6 py-4 shadow-sm"
                                >
                                    <div className="min-w-0">
                                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-0.5">Solicitante</p>
                                        <p className="font-bold text-sm text-foreground">{selected.user?.full_name ?? 'Morador'}</p>
                                        {(selected.unit || !selected.unit_id) && (
                                            <span className="inline-block mt-1 px-2 py-0.5 bg-brand/10 text-brand rounded text-[10px] font-bold uppercase tracking-wider">
                                                {unitLabel(selected)}
                                            </span>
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
                                        <div className="flex items-start gap-3 text-sm min-w-0">
                                            <Mail size={16} className="text-muted-foreground mt-0.5 shrink-0" />
                                            <div className="min-w-0">
                                                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-0.5">
                                                    Email
                                                </p>
                                                <p className="font-medium text-foreground break-all">{selected.user.email}</p>
                                            </div>
                                        </div>
                                    )}
                                    <div className="text-xs space-y-1">
                                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Prazos</p>
                                        <p className="text-muted-foreground">
                                            Primeira resposta:{' '}
                                            <span className="font-medium text-foreground">
                                                {selected.first_response_at ? formatDateTime(selected.first_response_at) : 'pendente'}
                                            </span>
                                        </p>
                                        {selected.resolved_at && (
                                            <p className="text-muted-foreground">
                                                Resolvida em:{' '}
                                                <span className="font-medium text-foreground">{formatDate(selected.resolved_at)}</span>
                                            </p>
                                        )}
                                        {selected.closed_at && (
                                            <p className="text-muted-foreground">
                                                Encerrada em:{' '}
                                                <span className="font-medium text-foreground">{formatDate(selected.closed_at)}</span>
                                            </p>
                                        )}
                                    </div>
                                </section>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                                    <InfoCard icon={<Tag size={22} strokeWidth={1.5} />} label="Categoria" value={selected.category_label} />
                                    <InfoCard icon={<MapPin size={22} strokeWidth={1.5} />} label={selected.unit_id ? 'Unidade' : 'Origem'} value={unitLabel(selected)} />
                                </div>

                                <section className="mb-8 bg-background border-2 border-slate-100 rounded-2xl p-6 shadow-sm">
                                    <h3 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-3">
                                        Detalhes da Ocorrência
                                    </h3>
                                    <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                                        {selected.description ?? 'Sem descrição.'}
                                    </p>
                                </section>

                                <section aria-label="Responder" className="mb-8 bg-background border-2 border-slate-100 rounded-2xl p-6 shadow-sm">
                                    <div className="flex gap-1 mb-4 bg-accent/50 rounded-xl p-1 w-fit">
                                        <button
                                            onClick={() => setComposerMode('public_reply')}
                                            disabled={isClosed}
                                            title={isClosed ? 'Ocorrência encerrada: não aceita novas respostas' : undefined}
                                            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                                effectiveMode === 'public_reply' ? 'bg-card text-brand shadow-sm' : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            Responder
                                        </button>
                                        <button
                                            onClick={() => setComposerMode('internal_note')}
                                            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                                                effectiveMode === 'internal_note' ? 'bg-card text-amber-600 shadow-sm' : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            Nota interna
                                        </button>
                                    </div>

                                    <textarea
                                        value={composerText}
                                        onChange={(e) => setComposerText(e.target.value)}
                                        maxLength={5000}
                                        placeholder={
                                            effectiveMode === 'public_reply'
                                                ? 'Escreva uma resposta para o morador...'
                                                : 'Anotação visível só para a administração...'
                                        }
                                        className={`w-full h-28 p-3 border rounded-lg text-sm resize-none focus:outline-none focus:ring-2 transition-colors placeholder:text-muted-foreground ${
                                            effectiveMode === 'internal_note'
                                                ? 'bg-amber-50 border-amber-200 focus:ring-amber-300/40'
                                                : 'bg-input-background border-border focus:ring-brand/30 focus:border-brand/60'
                                        }`}
                                    />

                                    {effectiveMode === 'public_reply' && replyStatusChoices.length > 0 && (
                                        <div className="flex flex-wrap items-center gap-2 mt-3">
                                            <label htmlFor="reply-status" className="text-sm font-medium text-foreground">
                                                Status
                                            </label>
                                            <select
                                                id="reply-status"
                                                value={nextStatus ?? ''}
                                                onChange={(e) => setReplyStatus(e.target.value as OccurrenceStatus | '')}
                                                className={`${selectClass} min-h-11`}
                                            >
                                                <option value="">Manter como {STATUS_LABELS[selected.status]}</option>
                                                {replyStatusChoices.map((s) => (
                                                    <option key={s} value={s}>
                                                        Mudar para {STATUS_LABELS[s]}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}

                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-3">
                                        {effectiveMode === 'public_reply' ? (
                                            <label className="flex items-center gap-2 text-sm font-medium text-foreground cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={notifyOnReply}
                                                    onChange={(e) => setNotifyOnReply(e.target.checked)}
                                                    className="w-4 h-4 rounded border border-border"
                                                />
                                                Notificar morador via WhatsApp
                                                {!hasPhone && (
                                                    <span className="text-xs text-muted-foreground">(morador sem telefone)</span>
                                                )}
                                            </label>
                                        ) : (
                                            <p className="flex items-center gap-1.5 text-xs text-amber-600">
                                                <Lock size={12} /> O morador não vê notas internas.
                                            </p>
                                        )}
                                        <button
                                            onClick={handleSend}
                                            disabled={isSending || !canSend}
                                            className="flex items-center justify-center gap-2 px-5 py-2 bg-brand text-white text-sm font-bold rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                        >
                                            <Send size={14} />
                                            {isSending
                                                ? 'Enviando...'
                                                : effectiveMode === 'internal_note'
                                                  ? 'Salvar nota'
                                                  : nextStatus && composerText.trim()
                                                    ? 'Enviar e mudar status'
                                                    : nextStatus
                                                      ? 'Mudar status'
                                                      : 'Enviar resposta'}
                                        </button>
                                    </div>

                                    {sendError && <p className="text-xs text-destructive mt-2">{sendError}</p>}
                                </section>

                                {/* The requester column is only on wide screens: here the contact stays reachable. */}
                                <section className="lg:hidden mb-8 bg-background border-2 border-slate-100 rounded-2xl p-6 shadow-sm space-y-3">
                                    <h3 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Solicitante</h3>
                                    <p className="font-bold text-sm text-foreground">{selected.user?.full_name ?? 'Morador'}</p>
                                    {(selected.unit || !selected.unit_id) && (
                                        <span className="inline-block px-2 py-0.5 bg-brand/10 text-brand rounded text-[10px] font-bold uppercase tracking-wider">
                                            {unitLabel(selected)}
                                        </span>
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
                                </section>

                                {selected.occurrence_media.length > 0 && activeCondoId && (
                                    <section className="mb-8 bg-background border-2 border-slate-100 rounded-2xl p-6 shadow-sm">
                                        <h3 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-4">
                                            Evidências Anexadas
                                        </h3>
                                        {/* Keyed by occurrence: switching drops the previous files and their object URLs. */}
                                        <OccurrenceMediaGallery
                                            key={selected.id}
                                            condominiumId={activeCondoId}
                                            occurrenceId={selected.id}
                                            protocol={selected.protocol}
                                            media={selected.occurrence_media}
                                        />
                                    </section>
                                )}

                                <section className="mb-8 bg-background border-2 border-slate-100 rounded-2xl p-6 shadow-sm">
                                    <div className="flex items-center justify-between mb-6">
                                        <h3 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                                            Histórico
                                        </h3>
                                        <button
                                            onClick={() => setEventsToken((t) => t + 1)}
                                            title="Atualizar histórico"
                                            aria-label="Atualizar histórico"
                                            className="inline-flex items-center justify-center min-w-11 min-h-11 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                                        >
                                            <RefreshCw size={14} />
                                        </button>
                                    </div>

                                    {timelineError ? (
                                        <p className="text-xs text-destructive">{timelineError}</p>
                                    ) : !timeline ? (
                                        <p className="text-xs text-muted-foreground">Carregando histórico...</p>
                                    ) : timeline.length === 0 ? (
                                        <p className="text-xs text-muted-foreground italic">Sem eventos registrados.</p>
                                    ) : (
                                        <ol className="space-y-5">
                                            {timeline.map((event) => (
                                                <TimelineItem key={event.id} event={event} occurrence={selected} reasons={closeReasons} />
                                            ))}
                                        </ol>
                                    )}
                                </section>

                            </>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-center p-12 opacity-50">
                                <FileText size={48} className="mb-4 text-muted-foreground" />
                                <h3 className="text-lg font-bold">Selecione uma Ocorrência</h3>
                                <p className="text-sm">Escolha uma ocorrência na lista para visualizar os detalhes.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {selected && (
                <div className="w-[300px] bg-card border-l border-border p-6 shrink-0 overflow-y-auto custom-scrollbar shadow-[0_0_8px_rgba(0,0,0,0.02)] hidden 2xl:block">
                    <div className="space-y-6">
                        <h3 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Solicitante</h3>

                        <div className="flex items-center gap-3">
                            <InitialsAvatar
                                initials={initialsFor(selected.user?.full_name ?? '??')}
                                color={colorFor(selected.user?.id ?? selected.id)}
                                size="md"
                            />
                            <div>
                                <p className="font-bold text-sm text-foreground">{selected.user?.full_name ?? 'Morador'}</p>
                                {(selected.unit || !selected.unit_id) && (
                                    <span className="inline-block mt-1 px-2 py-0.5 bg-brand/10 text-brand rounded text-[10px] font-bold uppercase tracking-wider">
                                        {unitLabel(selected)}
                                    </span>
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
                                <div className="flex items-start gap-3 text-sm">
                                    <Mail size={16} className="text-muted-foreground mt-0.5 shrink-0" />
                                    <div>
                                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-0.5">
                                            Email
                                        </p>
                                        <p className="font-medium text-foreground truncate w-40">{selected.user.email}</p>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="space-y-2 border-t border-border pt-4 text-xs">
                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Prazos</p>
                            <p className="text-muted-foreground">
                                Primeira resposta:{' '}
                                <span className="font-medium text-foreground">
                                    {selected.first_response_at ? formatDateTime(selected.first_response_at) : 'pendente'}
                                </span>
                            </p>
                            {selected.resolved_at && (
                                <p className="text-muted-foreground">
                                    Resolvida em:{' '}
                                    <span className="font-medium text-foreground">{formatDate(selected.resolved_at)}</span>
                                </p>
                            )}
                            {selected.closed_at && (
                                <p className="text-muted-foreground">
                                    Encerrada em:{' '}
                                    <span className="font-medium text-foreground">{formatDate(selected.closed_at)}</span>
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <div
                className={`fixed inset-0 bg-black/30 z-40 transition-opacity duration-300 ${statusDrawerOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
                onClick={() => !isSaving && setStatusDrawerOpen(false)}
            />

            <aside
                className={`
                    fixed top-0 right-0 h-full w-full sm:w-[420px] bg-card border-l border-border
                    z-50 flex flex-col shadow-2xl
                    transition-transform duration-300 ease-in-out
                    ${statusDrawerOpen ? 'translate-x-0' : 'translate-x-full'}
                `}
            >
                <div className="flex items-start justify-between px-6 pt-6 pb-5 border-b border-border">
                    <div>
                        <h2 className="text-base font-semibold text-foreground">Atualizar status</h2>
                        {selected && (
                            <p className="text-xs text-muted-foreground mt-0.5">
                                {selected.protocol} · {selected.category_label}
                            </p>
                        )}
                    </div>
                    <button
                        onClick={() => setStatusDrawerOpen(false)}
                        aria-label="Fechar"
                        className="inline-flex items-center justify-center min-w-11 min-h-11 -m-2.5 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                    >
                        <X size={18} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-5">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-medium text-foreground">Status</label>
                            <select
                                value={pendingStatus}
                                onChange={(e) => {
                                    setPendingStatus(e.target.value as OccurrenceStatus);
                                    setCloseErrors({});
                                }}
                                className={`${selectClass} py-2`}
                            >
                                {statusChoices.map((s) => (
                                    <option key={s} value={s}>
                                        {STATUS_LABELS[s]}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-medium text-foreground">Prioridade</label>
                            <select
                                value={pendingPriority}
                                onChange={(e) => setPendingPriority(e.target.value as OccurrencePriority)}
                                className={`${selectClass} py-2`}
                            >
                                {PRIORITY_OPTIONS.map((p) => (
                                    <option key={p} value={p}>
                                        {PRIORITY_LABELS[p]}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {needsReason && (
                        <div className="flex flex-col gap-4 bg-accent/50 border border-border rounded-lg p-4">
                            <p className="text-[11px] text-muted-foreground">
                                Fechar direto pede um motivo. Ele fica só no histórico do painel; o morador não vê.
                            </p>
                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="close-reason" className="text-xs font-medium text-foreground">
                                    Motivo do encerramento
                                </label>
                                <select
                                    id="close-reason"
                                    value={closeReason}
                                    onChange={(e) => {
                                        setCloseReason(e.target.value as OccurrenceCloseReason | '');
                                        setCloseErrors({});
                                    }}
                                    className={`${selectClass} py-2`}
                                >
                                    <option value="">Selecione...</option>
                                    {closeReasons.map((r) => (
                                        <option key={r.value} value={r.value}>
                                            {r.label}
                                        </option>
                                    ))}
                                </select>
                                {closeReasons.length === 0 && (
                                    <p className="text-xs text-destructive">
                                        Não foi possível carregar os motivos. Atualize a página.
                                    </p>
                                )}
                                {closeErrors.close_reason && (
                                    <p className="text-xs text-destructive">{closeErrors.close_reason}</p>
                                )}
                            </div>
                            {closeReason && (
                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="close-reason-note" className="text-xs font-medium text-foreground">
                                        {selectedReason?.requires_note ? 'Descreva o motivo' : 'Detalhe (opcional)'}
                                    </label>
                                    <textarea
                                        id="close-reason-note"
                                        value={closeReasonNote}
                                        maxLength={500}
                                        onChange={(e) => {
                                            setCloseReasonNote(e.target.value);
                                            setCloseErrors({});
                                        }}
                                        placeholder={closeReason === 'duplicate' ? 'Ex.: Duplicada da OC-12.' : undefined}
                                        className="w-full h-20 p-3 bg-input-background border border-border rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand/60 transition-colors placeholder:text-muted-foreground"
                                    ></textarea>
                                    {closeErrors.close_reason_note && (
                                        <p className="text-xs text-destructive">{closeErrors.close_reason_note}</p>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-medium text-foreground">Mensagem ao morador (opcional)</label>
                        <textarea
                            value={statusMessage}
                            onChange={(e) => setStatusMessage(e.target.value)}
                            placeholder="Ex.: O encanador vem amanhã às 9h."
                            className="w-full h-28 p-3 bg-input-background border border-border rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand/60 transition-colors placeholder:text-muted-foreground"
                        ></textarea>
                        <p className="text-[11px] text-muted-foreground">Entra no histórico como resposta ao morador.</p>
                    </div>

                    <label className="flex items-center gap-2 text-sm font-medium text-foreground cursor-pointer">
                        <input
                            type="checkbox"
                            checked={notifyOnStatus}
                            onChange={(e) => setNotifyOnStatus(e.target.checked)}
                            className="w-4 h-4 rounded border border-border"
                        />
                        Notificar morador via WhatsApp
                        {!hasPhone && <span className="text-xs text-muted-foreground">(morador sem telefone)</span>}
                    </label>

                    {saveError && <p className="text-xs text-destructive">{saveError}</p>}
                </div>

                <div className="px-6 py-4 border-t border-border flex items-center gap-3">
                    <button
                        onClick={handleSaveStatus}
                        disabled={isSaving}
                        className="flex-1 py-2.5 bg-brand text-white text-sm font-semibold rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                        {isSaving ? 'Salvando...' : 'Salvar Alterações'}
                    </button>
                    <button
                        onClick={() => setStatusDrawerOpen(false)}
                        disabled={isSaving}
                        className="px-5 py-2.5 border border-border text-sm font-medium text-foreground rounded-lg hover:bg-accent transition-colors disabled:opacity-50 cursor-pointer"
                    >
                        Cancelar
                    </button>
                </div>
            </aside>
        </div>
    );
}
