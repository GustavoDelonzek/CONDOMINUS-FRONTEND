import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Building, Calendar, CalendarPlus, Search, Wrench, X } from 'lucide-react';
import { useCondo } from '../../contexts/CondoContext';
import { useDebouncedValue, useNow } from '../../hooks/useDebouncedValue';
import { describeApiError } from '../../lib/apiErrors';
import { colorFor, initialsFor } from '../../lib/avatar';
import { formatAge } from '../../lib/format';
import { occurrenceTitle } from '../../lib/occurrenceTitle';
import { formatReservationSlot } from '../../lib/reservationPeriod';
import { OCCURRENCE_STATUS, RESERVATION_STATUS, RESIDENT_RELATIONSHIP, RESIDENT_ROLE } from '../../lib/status';
import { CATEGORY_LABELS } from '../../services/occurrenceService';
import * as searchService from '../../services/searchService';
import type {
    SearchOccurrence,
    SearchReservation,
    SearchResident,
    SearchResults,
    SearchScope,
    SearchUnitResult,
} from '../../services/searchService';
import { SYNDIC_NAV } from '../layout/navigation';
import { Badge } from '@/components/ui/Badge';
import { softToneClasses } from '@/components/ui/badgeVariants';
import {
    CommandDialog,
    CommandFooter,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandItemIcon,
    CommandList,
} from '@/components/ui/CommandDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { FilterChip } from '@/components/ui/FilterChip';
import { IconButton } from '@/components/ui/IconButton';
import { InitialsAvatar } from '@/components/ui/InitialsAvatar';
import { Kbd } from '@/components/ui/Kbd';
import { SkeletonList } from '@/components/ui/Skeleton';
import { Spinner } from '@/components/ui/Spinner';
import { nextGlobalSearchState } from './GlobalSearchContext';

const SCOPES: { value: SearchScope; label: string }[] = [
    { value: 'all', label: 'Tudo' },
    { value: 'residents', label: 'Moradores' },
    { value: 'units', label: 'Unidades' },
    { value: 'occurrences', label: 'Ocorrências' },
    { value: 'reservations', label: 'Reservas' },
];

const PLACEHOLDER = 'Buscar morador, unidade, ocorrência ou reserva';

/** Páginas do síndico para "Ir para …", com o WhatsApp, que saiu do menu (FRONT #60). */
const PAGES = [
    ...SYNDIC_NAV.flatMap((section) => section.items),
    { id: 'whatsapp', label: 'WhatsApp', to: '/syndic/whatsapp' },
];

/** Aba de Ocorrências onde o status aparece; encerrada só em "Todas". */
const OCCURRENCE_TAB: Partial<Record<SearchOccurrence['status'], string>> = {
    open: 'open',
    in_progress: 'in_progress',
    resolved: 'resolved',
};

/** Minúsculas e sem acento: "relatorio" acha "Relatório". */
function normalize(text: string) {
    return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

function plural(count: number, one: string, many: string) {
    return `${count} ${count === 1 ? one : many}`;
}

function residentDescription(resident: SearchResident) {
    const kind =
        resident.role === 'porter'
            ? RESIDENT_ROLE.porter.label
            : resident.relationship
              ? RESIDENT_RELATIONSHIP[resident.relationship].label
              : RESIDENT_ROLE.resident.label;
    return [kind, resident.location, resident.phone_masked].filter(Boolean).join(' · ');
}

function unitDescription(unit: SearchUnitResult) {
    if (unit.residents_count === 0) return 'Sem morador ativo';
    const more = unit.residents_count - unit.residents.length;
    return more > 0 ? `${unit.residents.join(', ')} e mais ${more}` : unit.residents.join(', ');
}

function occurrenceDescription(occurrence: SearchOccurrence, now: number) {
    return [
        occurrence.resident?.name ? `Aberta por ${occurrence.resident.name}` : null,
        occurrence.location,
        occurrence.created_at ? formatAge(occurrence.created_at, now) : null,
    ]
        .filter(Boolean)
        .join(' · ');
}

function reservationTitle(reservation: SearchReservation) {
    const slot = reservation.start_time && reservation.end_time ? formatReservationSlot(reservation.start_time, reservation.end_time) : null;
    return [reservation.protocol, reservation.common_area?.name ?? 'Área removida', slot].filter(Boolean).join(' · ');
}

interface GlobalSearchDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

/**
 * Paleta da busca global (FRONT #62; protótipo "Busca global ⌘K"; docs/design-system.md §9.12):
 * campo grande, escopos (Tudo, Moradores, Unidades, Ocorrências, Reservas), resultados agrupados da
 * API (`GET /v1/search`, só o condomínio ativo) e o grupo Ações (nova reserva para o morador em
 * destaque, páginas). Busca 300 ms depois da última tecla; skeleton enquanto carrega, vazio com
 * dica e erro com "Tentar de novo".
 */
export function GlobalSearchDialog({ open, onOpenChange }: GlobalSearchDialogProps) {
    const { activeCondoId } = useCondo();
    const navigate = useNavigate();
    const [query, setQuery] = useState('');
    const [scope, setScope] = useState<SearchScope>('all');
    const [retryToken, setRetryToken] = useState(0);
    const trimmed = query.trim();
    const debounced = useDebouncedValue(trimmed);
    const requestKey = `${activeCondoId}|${scope}|${debounced}|${retryToken}`;
    const [results, setResults] = useState<{ key: string; query: string; data: SearchResults } | null>(null);
    const [error, setError] = useState<{ key: string; message: string } | null>(null);
    // The option under the keyboard or the mouse (cmdk), and the resident the actions are about.
    const [active, setActive] = useState('');
    const [pinnedResidentId, setPinnedResidentId] = useState<string | null>(null);
    const now = useNow();

    // Each opening starts clean.
    const [wasOpen, setWasOpen] = useState(open);
    if (open !== wasOpen) {
        setWasOpen(open);
        if (open) {
            setQuery('');
            setScope('all');
            setResults(null);
            setError(null);
            setActive('');
            setPinnedResidentId(null);
        }
    }

    useEffect(() => {
        if (!open || !activeCondoId || !debounced) return;
        let cancelled = false;
        const key = `${activeCondoId}|${scope}|${debounced}|${retryToken}`;
        searchService
            .search(activeCondoId, debounced, scope)
            .then((data) => {
                if (cancelled) return;
                setResults({ key, query: debounced, data });
                setError(null);
            })
            .catch((err) => {
                if (!cancelled) setError({ key, message: describeApiError(err, 'Não foi possível buscar agora.') });
            });
        return () => {
            cancelled = true;
        };
    }, [open, activeCondoId, debounced, scope, retryToken]);

    const failed = !!trimmed && error?.key === requestKey && debounced === trimmed;
    const settled = !!trimmed && results?.key === requestKey && debounced === trimmed;
    const loading = !!trimmed && !settled && !failed;
    // While the next answer comes, the last one stays (only when it was for some text).
    const data = trimmed && results ? results.data : null;

    function go(to: string) {
        onOpenChange(false);
        navigate(to, { state: nextGlobalSearchState() });
    }

    const residents = data?.residents.items ?? [];
    const units = data?.units.items ?? [];
    const occurrences = data?.occurrences.items ?? [];
    const reservations = data?.reservations.items ?? [];
    const show = (group: Exclude<SearchScope, 'all'>) => scope === 'all' || scope === group;

    // Actions are about the resident in focus (keyboard or mouse), else the first one found.
    const focusResident = residents.find((r) => r.id === pinnedResidentId) ?? residents[0] ?? null;
    const canBook = !!focusResident && focusResident.role === 'resident' && focusResident.status === 'active' && !!focusResident.unit;
    const pages = scope === 'all' ? PAGES.filter((page) => !trimmed || normalize(page.label).includes(normalize(trimmed))) : [];

    // Every option, in the order on screen: the active one falls back to the first.
    const values: string[] = [];
    const groups: ReactNode[] = [];

    function more(group: string, label: string, to: string) {
        values.push(`more:${group}`);
        return (
            <CommandItem
                key={`more:${group}`}
                value={`more:${group}`}
                onSelect={() => go(to)}
                icon={
                    <CommandItemIcon className={softToneClasses.neutral}>
                        <Search />
                    </CommandItemIcon>
                }
                title={label}
            />
        );
    }

    if (data && show('residents') && residents.length > 0) {
        groups.push(
            <CommandGroup key="residents" heading="Moradores">
                {residents.map((resident) => {
                    const value = `resident:${resident.id}`;
                    values.push(value);
                    const name = resident.name ?? 'Sem nome';
                    return (
                        <CommandItem
                            key={value}
                            value={value}
                            onSelect={() => go(`/syndic/residents?busca=${encodeURIComponent(name)}&id=${encodeURIComponent(resident.id)}`)}
                            icon={<InitialsAvatar initials={initialsFor(name)} color={colorFor(resident.user_id)} />}
                            title={name}
                            description={residentDescription(resident)}
                            meta={
                                resident.status === 'inactive' ? (
                                    <Badge tone="neutral" size="sm">
                                        Inativo
                                    </Badge>
                                ) : undefined
                            }
                        />
                    );
                })}
                {data.residents.has_more && more('residents', `Ver todos os moradores com “${results?.query}”`, `/syndic/residents?busca=${encodeURIComponent(results?.query ?? '')}`)}
            </CommandGroup>,
        );
    }

    if (data && show('units') && units.length > 0) {
        groups.push(
            <CommandGroup key="units" heading="Unidades">
                {units.map((unit) => {
                    const value = `unit:${unit.id}`;
                    values.push(value);
                    const params = new URLSearchParams({ tab: 'units', numero: unit.number });
                    if (unit.block) params.set('bloco', unit.block.id);
                    return (
                        <CommandItem
                            key={value}
                            value={value}
                            onSelect={() => go(`/syndic/units-blocks?${params}`)}
                            icon={
                                <CommandItemIcon className={softToneClasses.neutral}>
                                    <Building />
                                </CommandItemIcon>
                            }
                            title={unit.location}
                            description={unitDescription(unit)}
                        />
                    );
                })}
            </CommandGroup>,
        );
    }

    if (data && show('occurrences') && occurrences.length > 0) {
        groups.push(
            <CommandGroup key="occurrences" heading="Ocorrências">
                {occurrences.map((occurrence) => {
                    const value = `occurrence:${occurrence.id}`;
                    values.push(value);
                    const status = OCCURRENCE_STATUS[occurrence.status];
                    const category = occurrence.category ? CATEGORY_LABELS[occurrence.category] : 'Ocorrência';
                    return (
                        <CommandItem
                            key={value}
                            value={value}
                            onSelect={() =>
                                go(
                                    `/syndic/tickets?busca=${encodeURIComponent(occurrence.protocol)}&id=${encodeURIComponent(occurrence.id)}&aba=${OCCURRENCE_TAB[occurrence.status] ?? 'all'}`,
                                )
                            }
                            icon={
                                <CommandItemIcon className={softToneClasses[status?.tone ?? 'neutral']}>
                                    <Wrench />
                                </CommandItemIcon>
                            }
                            title={`${occurrence.protocol} · ${occurrenceTitle(occurrence.title, category)}`}
                            description={occurrenceDescription(occurrence, now)}
                            meta={
                                status && (
                                    <Badge tone={status.tone} size="sm" dot>
                                        {status.label}
                                    </Badge>
                                )
                            }
                        />
                    );
                })}
                {data.occurrences.has_more &&
                    more('occurrences', `Ver todas as ocorrências com “${results?.query}”`, `/syndic/tickets?busca=${encodeURIComponent(results?.query ?? '')}&aba=all`)}
            </CommandGroup>,
        );
    }

    if (data && show('reservations') && reservations.length > 0) {
        groups.push(
            <CommandGroup key="reservations" heading="Reservas">
                {reservations.map((reservation) => {
                    const value = `reservation:${reservation.id}`;
                    values.push(value);
                    const status = RESERVATION_STATUS[reservation.status];
                    return (
                        <CommandItem
                            key={value}
                            value={value}
                            onSelect={() =>
                                go(
                                    `/syndic/reservations?busca=${encodeURIComponent(reservation.protocol)}&id=${encodeURIComponent(reservation.id)}&aba=${reservation.status === 'pending' ? 'pending' : 'all'}`,
                                )
                            }
                            icon={
                                <CommandItemIcon className={softToneClasses[status?.tone ?? 'neutral']}>
                                    <Calendar />
                                </CommandItemIcon>
                            }
                            title={reservationTitle(reservation)}
                            description={[reservation.resident?.name, reservation.location].filter(Boolean).join(' · ') || undefined}
                            meta={
                                status && (
                                    <Badge tone={status.tone} size="sm" dot>
                                        {status.label}
                                    </Badge>
                                )
                            }
                        />
                    );
                })}
                {data.reservations.has_more &&
                    more('reservations', `Ver todas as reservas com “${results?.query}”`, `/syndic/reservations?busca=${encodeURIComponent(results?.query ?? '')}&aba=all`)}
            </CommandGroup>,
        );
    }

    const found = groups.length;
    const actions: ReactNode[] = [];
    if (data && scope === 'all' && canBook && focusResident) {
        const name = focusResident.name ?? 'o morador';
        values.push('action:new-reservation');
        actions.push(
            <CommandItem
                key="action:new-reservation"
                value="action:new-reservation"
                onSelect={() => go(`/syndic/reservations?nova=1&morador=${encodeURIComponent(focusResident.id)}`)}
                icon={
                    <CommandItemIcon className={softToneClasses.brand}>
                        <CalendarPlus />
                    </CommandItemIcon>
                }
                title={`Nova reserva para ${name}`}
                description={`Abre o formulário com ${name} e a unidade preenchidos`}
            />,
        );
    }
    // Pages: every one with the field empty; matching the text after the results come.
    if (!trimmed || data) {
        for (const page of pages) {
            const value = `page:${page.id}`;
            values.push(value);
            actions.push(
                <CommandItem
                    key={value}
                    value={value}
                    onSelect={() => go(page.to)}
                    icon={
                        <CommandItemIcon className={softToneClasses.neutral}>
                            <ArrowRight />
                        </CommandItemIcon>
                    }
                    title={`Ir para ${page.label}`}
                />,
            );
        }
    }
    if (actions.length > 0) {
        groups.push(
            <CommandGroup key="actions" heading={trimmed ? 'Ações' : 'Ir para'}>
                {actions}
            </CommandGroup>,
        );
    }

    const activeValue = values.includes(active) ? active : (values[0] ?? '');
    const showSkeleton = loading && !data;
    const showError = failed;
    const showEmpty = settled && found === 0;

    function changeActive(value: string) {
        setActive(value);
        if (value.startsWith('resident:')) setPinnedResidentId(value.slice('resident:'.length));
    }

    // Announced to the screen reader when an answer arrives (the focus stays in the field).
    const shown =
        (show('residents') ? residents.length : 0) +
        (show('units') ? units.length : 0) +
        (show('occurrences') ? occurrences.length : 0) +
        (show('reservations') ? reservations.length : 0);
    const status = settled ? (shown === 0 ? 'Nenhum resultado.' : plural(shown, 'resultado', 'resultados')) : '';

    return (
        <CommandDialog
            open={open}
            onOpenChange={onOpenChange}
            title="Busca global"
            description="Busca em moradores, unidades, ocorrências e reservas do condomínio. Setas para navegar, Enter para abrir, Esc para fechar."
            shouldFilter={false}
            loop
            value={activeValue}
            onValueChange={changeActive}
        >
            <CommandInput
                value={query}
                onValueChange={setQuery}
                placeholder={PLACEHOLDER}
                aria-label={PLACEHOLDER}
                trailing={
                    <>
                        {loading && data && <Spinner size="sm" label="Buscando" />}
                        <Kbd aria-hidden="true" className="hidden sm:inline-flex">
                            Esc
                        </Kbd>
                        <IconButton aria-label="Fechar busca" icon={<X />} onClick={() => onOpenChange(false)} className="-mr-2 sm:hidden" />
                    </>
                }
            />
            <div role="group" aria-label="Buscar em" className="flex shrink-0 flex-wrap gap-2 border-b border-border px-4 py-2">
                {SCOPES.map((option) => (
                    <FilterChip key={option.value} pressed={scope === option.value} onClick={() => setScope(option.value)}>
                        {option.label}
                    </FilterChip>
                ))}
            </div>
            <CommandList aria-label="Resultados da busca">
                {showSkeleton && <SkeletonList rows={4} avatar label="Buscando..." divided={false} className="px-2 py-2" />}
                {showError && (
                    <div className="p-2">
                        <ErrorState message={error?.message ?? 'Não foi possível buscar agora.'} onRetry={() => setRetryToken((t) => t + 1)} />
                    </div>
                )}
                {showEmpty && (
                    <EmptyState
                        size="sm"
                        variant="no-results"
                        title={`Nada encontrado para “${trimmed}”`}
                        description={`Busque pelo nome, pelo telefone, pela unidade (ex.: B\u00a0402) ou pelo protocolo (ex.: OC-12, RS-4).`}
                        onClearFilters={scope === 'all' ? undefined : () => setScope('all')}
                        clearLabel="Buscar em tudo"
                    />
                )}
                {!showSkeleton && !showError && groups}
            </CommandList>
            <span role="status" className="sr-only">
                {status}
            </span>
            <CommandFooter>
                <span className="flex items-center gap-1">
                    <Kbd aria-hidden="true">↑↓</Kbd> navegar
                </span>
                <span className="flex items-center gap-1">
                    <Kbd aria-hidden="true">↵</Kbd> abrir
                </span>
                <span className="flex items-center gap-1">
                    <Kbd aria-hidden="true">Esc</Kbd> fechar
                </span>
                <span className="ml-auto hidden truncate md:inline">Busca em moradores, unidades, ocorrências e reservas</span>
            </CommandFooter>
        </CommandDialog>
    );
}
