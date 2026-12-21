import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useOverlayPresence } from '@/components/ui/useOverlayPresence';
import { Pencil, Plus, QrCode, Upload, UserCheck, UserX, Users } from 'lucide-react';
import { useCondo } from '../../contexts/CondoContext';
import * as residentService from '../../services/residentService';
import type { BackendResident, ResidentListMeta, ResidentStatus } from '../../services/residentService';
import * as unitService from '../../services/unitService';
import * as blockService from '../../services/blockService';
import { describeApiError, fieldErrors } from '../../lib/apiErrors';
import { colorFor, initialsFor } from '../../lib/avatar';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { toast } from '../../lib/toast';
import { lazyModal } from '../../lib/lazyModal';
import { RESIDENT_ONBOARDING, RESIDENT_RELATIONSHIP, RESIDENT_ROLE, RESIDENT_STATUS } from '../../lib/status';
import { SegmentedTabs } from '../../components/ui/SegmentedTabs';
import { Pagination } from '../../components/ui/Pagination';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { InitialsAvatar } from '../../components/ui/InitialsAvatar';
import type { UnitOption } from '../../components/residents/ResidentFormDrawer';
import { ResidentImportModal } from '../../components/residents/ResidentImportModal';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Badge } from '@/components/ui/Badge';
import { InfoDisclosure } from '@/components/ui/InfoDisclosure';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { SearchInput } from '@/components/ui/SearchInput';
import { Card } from '@/components/ui/Card';
import { DataList, type DataListColumn } from '@/components/ui/DataList';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/PageHeader';

// Loaded on open: they bring libphonenumber-js and qrcode, kept out of the main bundle.
const ResidentFormDrawer = lazyModal(() =>
    import('../../components/residents/ResidentFormDrawer').then((m) => m.ResidentFormDrawer),
);
const BotPosterModal = lazyModal(() => import('../../components/whatsapp/BotPosterModal').then((m) => m.BotPosterModal));

const PER_PAGE = 15;

type Tab = ResidentStatus | 'all';

/** Trecho da frase do vazio de busca, conforme a aba. */
const TAB_EMPTY_SCOPE: Record<Tab, string> = { active: 'ativo ', inactive: 'inativo ', all: '' };

function unitLabel(resident: BackendResident) {
    if (!resident.unit) return null;
    return {
        unit: `Unidade ${resident.unit.number}`,
        block: resident.unit.block?.name ?? null,
    };
}

/** Active residents' names by unit, for the unit combobox (search by name). The API pages by 100. */
async function loadResidentNamesByUnit(condominiumId: string) {
    const params = { status: 'active' as const, role: 'resident' as const, perPage: 100 };
    const first = await residentService.listResidents(condominiumId, { ...params, page: 1 });
    const residents = [...first.items];
    for (let page = 2; page <= first.meta.last_page; page++) {
        residents.push(...(await residentService.listResidents(condominiumId, { ...params, page })).items);
    }
    const byUnit = new Map<string, string[]>();
    for (const r of residents) {
        if (!r.unit_id) continue;
        byUnit.set(r.unit_id, [...(byUnit.get(r.unit_id) ?? []), r.full_name]);
    }
    return byUnit;
}

/** Every unit of the condominium for the form's combobox (the API pages by 100). */
async function loadAllUnits(condominiumId: string): Promise<UnitOption[]> {
    const [blocks, first, residentsByUnit] = await Promise.all([
        blockService.listBlocks(condominiumId, 100),
        unitService.listUnits(condominiumId, { perPage: 100, page: 1 }),
        // The names only help the search: without them the units still load.
        loadResidentNamesByUnit(condominiumId).catch(() => new Map<string, string[]>()),
    ]);
    const units = [...first.items];
    for (let page = 2; page <= first.meta.last_page; page++) {
        units.push(...(await unitService.listUnits(condominiumId, { perPage: 100, page })).items);
    }
    const blockName = new Map(blocks.items.map((b) => [b.id, b.name]));
    return units
        .map((u) => ({
            id: u.id,
            number: u.number,
            block: (u.block_id ? blockName.get(u.block_id) : null) ?? null,
            residents: residentsByUnit.get(u.id) ?? [],
        }))
        .sort(
            (a, b) =>
                (a.block ?? '').localeCompare(b.block ?? '', 'pt-BR', { numeric: true }) ||
                a.number.localeCompare(b.number, 'pt-BR', { numeric: true }),
        );
}

export function Residents() {
    const { activeCondoId, activeMembership } = useCondo();

    // ?busca=Ana Ribeiro&id=<membership> (a resident picked in the global search, FRONT #62) opens
    // "Todos" searching for the name and, once the list has the resident, the resident's form. Read
    // once and then taken off the URL, as in Ocorrências and Reservas.
    const [searchParams, setSearchParams] = useSearchParams();
    const [linkedId, setLinkedId] = useState(() => searchParams.get('id'));
    const [activeTab, setActiveTab] = useState<Tab>(() => (searchParams.has('busca') ? 'all' : 'active'));
    const [searchText, setSearchText] = useState(() => searchParams.get('busca') ?? '');
    useEffect(() => {
        if (searchParams.has('busca') || searchParams.has('id')) setSearchParams({}, { replace: true });
    }, [searchParams, setSearchParams]);
    const search = useDebouncedValue(searchText.trim());
    const [page, setPage] = useState(1);
    const [refreshToken, setRefreshToken] = useState(0);

    /**
     * `view` holds the tab and search the list was fetched with: the empty state follows the
     * list on screen, not the inputs, so "Limpar busca" never flashes a false "nothing here"
     * while the new page loads (DS-19 review).
     */
    const [list, setList] = useState<{
        key: string;
        view: { tab: Tab; search: string };
        items: BackendResident[];
        meta: ResidentListMeta;
    } | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [units, setUnits] = useState<UnitOption[]>([]);
    const [unitsError, setUnitsError] = useState(false);

    // undefined: closed; null: new resident.
    const [formTarget, setFormTarget] = useState<BackendResident | null | undefined>(undefined);
    const form = useOverlayPresence(formTarget, formTarget !== undefined);
    const [importOpen, setImportOpen] = useState(false);
    const [posterOpen, setPosterOpen] = useState(false);
    const importPresence = useOverlayPresence(true, importOpen);
    const posterPresence = useOverlayPresence(true, posterOpen);

    const [deactivateTarget, setDeactivateTarget] = useState<BackendResident | null>(null);
    const [actioningId, setActioningId] = useState<string | null>(null);

    // Another condominium: nothing of the previous one stays on screen.
    const [listedCondoId, setListedCondoId] = useState(activeCondoId);
    if (activeCondoId !== listedCondoId) {
        setListedCondoId(activeCondoId);
        setList(null);
        setUnits([]);
        setFormTarget(undefined);
        setImportOpen(false);
        setPosterOpen(false);
        setDeactivateTarget(null);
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
        loadAllUnits(activeCondoId)
            .then((result) => {
                if (cancelled) return;
                setUnits(result);
                setUnitsError(false);
            })
            .catch(() => {
                if (!cancelled) setUnitsError(true);
            });
        return () => {
            cancelled = true;
        };
    }, [activeCondoId]);

    const params = useMemo<residentService.ListResidentsParams>(
        () => ({
            status: activeTab === 'all' ? undefined : activeTab,
            search: search || undefined,
            page,
            perPage: PER_PAGE,
        }),
        [activeTab, search, page],
    );
    const listKey = `${activeCondoId}|${refreshToken}|${JSON.stringify(params)}`;

    useEffect(() => {
        if (!activeCondoId) return;
        let cancelled = false;
        const key = `${activeCondoId}|${refreshToken}|${JSON.stringify(params)}`;
        residentService
            .listResidents(activeCondoId, params)
            .then((result) => {
                if (cancelled) return;
                // The list shrank under the current page (e.g. its last resident was deactivated).
                if (result.meta.current_page > result.meta.last_page && result.meta.last_page >= 1) {
                    setPage(result.meta.last_page);
                    return;
                }
                setList({ key, view: { tab: params.status ?? 'all', search: params.search ?? '' }, ...result });
                setLoadError(null);
            })
            .catch((err) => {
                if (!cancelled) setLoadError(describeApiError(err, 'Não foi possível carregar os moradores.'));
            });
        return () => {
            cancelled = true;
        };
    }, [activeCondoId, params, refreshToken]);

    const isFetching = !!list && list.key !== listKey && !loadError;
    // The resident of the link: open the form once the list that has them arrives.
    if (linkedId && list && list.key === listKey) {
        setLinkedId(null);
        const linked = list.items.find((item) => item.id === linkedId);
        if (linked) setFormTarget(linked);
    }
    const emptyView = list?.view ?? { tab: activeTab, search };
    const items = list?.items ?? [];
    const meta = list?.meta;
    const counts = meta?.counts;

    function handleTabChange(tab: Tab) {
        setActiveTab(tab);
        setPage(1);
    }

    function refresh() {
        setRefreshToken((t) => t + 1);
    }

    async function handleDeactivate() {
        if (!activeCondoId || !deactivateTarget) return;
        setActioningId(deactivateTarget.id);
        try {
            await residentService.deactivateResident(activeCondoId, deactivateTarget.id);
            toast.success(`Cadastro de ${deactivateTarget.full_name} desativado`);
            setDeactivateTarget(null);
            refresh();
        } catch (err) {
            setDeactivateTarget(null);
            toast.error(describeApiError(err, 'Não foi possível desativar o cadastro.'));
        } finally {
            setActioningId(null);
        }
    }

    async function handleReactivate(resident: BackendResident) {
        if (!activeCondoId) return;
        setActioningId(resident.id);
        try {
            await residentService.reactivateResident(activeCondoId, resident.id);
            toast.success(`Cadastro de ${resident.full_name} reativado`);
            refresh();
        } catch (err) {
            // E.g. the person already has another active link with this unit.
            const fields = Object.values(fieldErrors(err));
            toast.error(fields[0] ?? describeApiError(err, 'Não foi possível reativar o cadastro.'));
        } finally {
            setActioningId(null);
        }
    }

    const columns: DataListColumn<BackendResident>[] = [
        {
            id: 'name',
            header: 'Nome',
            mobile: 'primary',
            cell: (resident) => (
                <div className="flex items-center gap-3">
                    <InitialsAvatar initials={initialsFor(resident.full_name)} color={colorFor(resident.user_id)} />
                    <p className="font-medium text-foreground">{resident.full_name}</p>
                </div>
            ),
        },
        {
            id: 'unit',
            header: 'Unidade/Bloco',
            cell: (resident) => {
                const unit = unitLabel(resident);
                if (!unit) return <span className="text-muted-foreground">—</span>;
                return (
                    <>
                        <p className="font-medium text-foreground">{unit.unit}</p>
                        {unit.block && <p className="text-caption text-muted-foreground">{unit.block}</p>}
                    </>
                );
            },
        },
        {
            id: 'phone',
            header: 'Telefone',
            className: 'whitespace-nowrap',
            cell: (resident) => <span className="text-muted-foreground tabular-nums">{resident.phone_masked ?? '—'}</span>,
        },
        {
            id: 'role',
            header: 'Perfil',
            cell: (resident) =>
                resident.role === 'porter' ? (
                    <Badge tone={RESIDENT_ROLE.porter.tone}>{RESIDENT_ROLE.porter.label}</Badge>
                ) : resident.relationship ? (
                    <Badge tone={RESIDENT_RELATIONSHIP[resident.relationship]?.tone ?? 'neutral'}>
                        {RESIDENT_RELATIONSHIP[resident.relationship]?.label ??
                            resident.relationship_label ??
                            resident.relationship}
                    </Badge>
                ) : (
                    <span className="text-caption text-muted-foreground">{RESIDENT_ROLE.resident.label}</span>
                ),
        },
        {
            id: 'status',
            header: 'Status',
            cell: (resident) => (
                <div className="flex flex-wrap items-center gap-1">
                    <Badge tone={RESIDENT_STATUS[resident.status].tone} dot>
                        {RESIDENT_STATUS[resident.status].label}
                    </Badge>
                    {/* Said in the bot the unit is not theirs (CONDOMINUS#44); saving the record clears it. */}
                    {resident.onboarding?.status === 'disputed' && (
                        <InfoDisclosure info="No WhatsApp, a pessoa disse que a unidade não é dela. Confira o cadastro e salve para o bot perguntar de novo.">
                            <Badge tone={RESIDENT_ONBOARDING.disputed.tone}>{RESIDENT_ONBOARDING.disputed.label}</Badge>
                        </InfoDisclosure>
                    )}
                </div>
            ),
        },
        {
            id: 'actions',
            header: 'Ações',
            align: 'right',
            mobile: 'actions',
            cell: (resident) => {
                const busy = actioningId === resident.id;
                return (
                    <div className="flex items-center justify-end gap-1">
                        <IconButton
                            onClick={() => setFormTarget(resident)}
                            title="Editar"
                            aria-label={`Editar ${resident.full_name}`}
                            icon={<Pencil />}
                        />
                        {resident.status === 'active' ? (
                            <IconButton
                                variant="danger"
                                onClick={() => setDeactivateTarget(resident)}
                                disabled={busy}
                                title="Desativar"
                                aria-label={`Desativar ${resident.full_name}`}
                                icon={<UserX />}
                            />
                        ) : (
                            <IconButton
                                variant="success"
                                onClick={() => void handleReactivate(resident)}
                                disabled={busy}
                                title="Reativar"
                                aria-label={`Reativar ${resident.full_name}`}
                                icon={<UserCheck />}
                            />
                        )}
                    </div>
                );
            },
        },
    ];

    return (
        <PageContainer>
            <PageHeader
                title="Moradores"
                description="Cadastre moradores e porteiros. É pelo telefone cadastrado que eles são atendidos no WhatsApp."
                actions={
                    <>
                        <Button variant="secondary" onClick={() => setPosterOpen(true)} leftIcon={<QrCode aria-hidden="true" />}>
                            {/* No celular só o ícone, para a lista começar mais cedo (#43); o nome continua acessível. */}
                            <span className="sr-only md:not-sr-only">Gerar cartaz do bot</span>
                        </Button>
                        <Button variant="secondary" onClick={() => setImportOpen(true)} leftIcon={<Upload aria-hidden="true" />}>
                            {/* No celular só o ícone, para a lista começar mais cedo (#43); o nome continua acessível. */}
                            <span className="sr-only md:not-sr-only">Importar CSV</span>
                        </Button>
                        <Button onClick={() => setFormTarget(null)} leftIcon={<Plus aria-hidden="true" />}>
                            Novo morador
                        </Button>
                    </>
                }
            />

            <div className="flex flex-col md:flex-row md:items-center gap-3">
                <div className="md:w-96">
                    <SegmentedTabs
                        label="Situação"
                        value={activeTab}
                        onChange={handleTabChange}
                        options={[
                            { value: 'active', label: 'Ativos', count: counts ? counts.active : null },
                            { value: 'inactive', label: 'Inativos', count: counts ? counts.inactive : null },
                            { value: 'all', label: 'Todos', count: counts ? counts.active + counts.inactive : null },
                        ]}
                    />
                </div>
                <SearchInput
                    aria-label="Buscar morador por nome, unidade ou bloco"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    maxLength={100}
                    placeholder="Buscar por nome, unidade ou bloco..."
                    className="flex-1"
                />
            </div>

            {loadError && <ErrorState message={loadError} onRetry={refresh} />}

            {!(!list && loadError) && (
                <Card
                    padding="none"
                    className={`flex flex-col transition-opacity ${isFetching ? 'opacity-60' : ''}`}
                >
                    <DataList
                        label="Moradores"
                        items={list ? items : null}
                        columns={columns}
                        getKey={(resident) => resident.id}
                        breakpoint="xl"
                        empty={
                            emptyView.search ? (
                                <EmptyState
                                    variant="no-results"
                                    title="Nenhum morador encontrado"
                                    description={`Nenhum morador ${TAB_EMPTY_SCOPE[emptyView.tab]}tem nome, unidade ou bloco com “${emptyView.search}”.`}
                                    onClearFilters={() => setSearchText('')}
                                    clearLabel="Limpar busca"
                                />
                            ) : emptyView.tab === 'inactive' ? (
                                <EmptyState
                                    icon={UserX}
                                    title="Nenhum morador inativo"
                                    description="Quem você desativar aparece aqui e pode ser reativado quando voltar ao condomínio."
                                />
                            ) : (
                                <EmptyState
                                    icon={Users}
                                    title={emptyView.tab === 'active' && counts && counts.inactive > 0 ? 'Nenhum morador ativo' : 'Nenhum morador cadastrado'}
                                    description="Cadastre um por um ou importe uma planilha CSV. É pelo telefone cadastrado que o bot reconhece o morador no WhatsApp."
                                    action={
                                        <>
                                            <Button onClick={() => setFormTarget(null)} leftIcon={<Plus aria-hidden="true" />}>
                                                Cadastrar morador
                                            </Button>
                                            <Button
                                                variant="secondary"
                                                onClick={() => setImportOpen(true)}
                                                leftIcon={<Upload aria-hidden="true" />}
                                            >
                                                Importar CSV
                                            </Button>
                                        </>
                                    }
                                />
                            )
                        }
                    />

                    {meta && <Pagination page={page} lastPage={meta.last_page} total={meta.total} onChange={setPage} />}
                </Card>
            )}

            <Suspense fallback={null}>
                {activeCondoId && form.mounted && (
                    <ResidentFormDrawer
                        key={form.value?.id ?? 'new'}
                        open={form.open}
                        condominiumId={activeCondoId}
                        resident={form.value ?? null}
                        units={units}
                        unitsError={unitsError}
                        onClose={() => setFormTarget(undefined)}
                        onSaved={() => {
                            setFormTarget(undefined);
                            refresh();
                        }}
                    />
                )}
            </Suspense>

            {activeCondoId && importPresence.mounted && (
                <ResidentImportModal
                    open={importPresence.open}
                    condominiumId={activeCondoId}
                    onClose={() => setImportOpen(false)}
                    onImported={refresh}
                />
            )}

            <Suspense fallback={null}>
                {activeCondoId && posterPresence.mounted && (
                    <BotPosterModal
                        open={posterPresence.open}
                        condominiumId={activeCondoId}
                        condominiumName={activeMembership?.condominiumName ?? 'Condomínio'}
                        onClose={() => setPosterOpen(false)}
                    />
                )}
            </Suspense>

            <ConfirmDialog
                open={!!deactivateTarget}
                title={`Desativar ${deactivateTarget?.full_name ?? 'cadastro'}?`}
                message="O histórico é mantido e o cadastro pode ser reativado depois."
                confirmLabel="Desativar"
                danger
                loading={!!deactivateTarget && actioningId === deactivateTarget.id}
                onConfirm={() => void handleDeactivate()}
                onCancel={() => setDeactivateTarget(null)}
            />
        </PageContainer>
    );
}
