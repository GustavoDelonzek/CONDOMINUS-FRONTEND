import { lazy, Suspense, useEffect, useMemo, useState, type ComponentType } from 'react';
import { Pencil, Plus, QrCode, Search, Upload, UserCheck, UserX, Users, X } from 'lucide-react';
import { useCondo } from '../../contexts/CondoContext';
import * as residentService from '../../services/residentService';
import type { BackendResident, ResidentListMeta, ResidentStatus } from '../../services/residentService';
import * as unitService from '../../services/unitService';
import * as blockService from '../../services/blockService';
import { describeApiError, fieldErrors } from '../../lib/apiErrors';
import { colorFor, initialsFor } from '../../lib/avatar';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { SegmentedTabs } from '../../components/ui/SegmentedTabs';
import { Pagination } from '../../components/ui/Pagination';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { InitialsAvatar } from '../../components/ui/InitialsAvatar';
import type { UnitOption } from '../../components/ui/ResidentFormDrawer';
import { ResidentImportModal } from '../../components/ui/ResidentImportModal';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';

/** Shown when a lazy chunk fails to load (network, or a deploy removed it). */
function ChunkLoadFailed({ onClose }: { onClose: () => void }) {
    return (
        <ConfirmDialog
            open
            title="Não foi possível abrir"
            message="Verifique a conexão e atualize a página para tentar de novo."
            confirmLabel="Atualizar página"
            onConfirm={() => window.location.reload()}
            onCancel={onClose}
        />
    );
}

/** React.lazy that shows ChunkLoadFailed instead of crashing the page. */
function lazyModal<P extends { onClose: () => void }>(load: () => Promise<ComponentType<P>>) {
    return lazy(() =>
        load()
            .then((component) => ({ default: component }))
            .catch(() => ({ default: ChunkLoadFailed as ComponentType<P> })),
    );
}

// Loaded on open: they bring libphonenumber-js and qrcode, kept out of the main bundle.
const ResidentFormDrawer = lazyModal(() =>
    import('../../components/ui/ResidentFormDrawer').then((m) => m.ResidentFormDrawer),
);
const BotPosterModal = lazyModal(() => import('../../components/ui/BotPosterModal').then((m) => m.BotPosterModal));

const PER_PAGE = 15;

type Tab = ResidentStatus | 'all';

type BadgeVariant = 'owner' | 'tenant' | 'dependent' | 'porter' | 'active' | 'inactive' | 'disputed';

const BADGE_STYLES: Record<BadgeVariant, string> = {
    owner: 'bg-blue-50 text-blue-600',
    tenant: 'bg-purple-50 text-purple-600',
    dependent: 'bg-sky-50 text-sky-700',
    porter: 'bg-amber-50 text-amber-700',
    active: 'bg-emerald-50 text-emerald-600',
    inactive: 'bg-red-50 text-red-600',
    disputed: 'bg-amber-50 text-amber-700',
};

function Badge({ variant, children }: { variant: BadgeVariant; children: React.ReactNode }) {
    return (
        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${BADGE_STYLES[variant]}`}>{children}</span>
    );
}

function unitLabel(resident: BackendResident) {
    if (!resident.unit) return null;
    return {
        unit: `Unidade ${resident.unit.number}`,
        block: resident.unit.block?.name ?? null,
    };
}

/** Every unit of the condominium for the form's select (the API pages by 100). */
async function loadAllUnits(condominiumId: string): Promise<UnitOption[]> {
    const [blocks, first] = await Promise.all([
        blockService.listBlocks(condominiumId, 100),
        unitService.listUnits(condominiumId, { perPage: 100, page: 1 }),
    ]);
    const units = [...first.items];
    for (let page = 2; page <= first.meta.last_page; page++) {
        units.push(...(await unitService.listUnits(condominiumId, { perPage: 100, page })).items);
    }
    const blockName = new Map(blocks.items.map((b) => [b.id, b.name]));
    return units
        .map((u) => ({
            id: u.id,
            label: [u.block_id ? blockName.get(u.block_id) : null, u.number].filter(Boolean).join(' · '),
        }))
        .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR', { numeric: true }));
}

export function Residents() {
    const { activeCondoId, activeMembership } = useCondo();

    const [activeTab, setActiveTab] = useState<Tab>('active');
    const [searchText, setSearchText] = useState('');
    const search = useDebouncedValue(searchText.trim());
    const [page, setPage] = useState(1);
    const [refreshToken, setRefreshToken] = useState(0);

    const [list, setList] = useState<{ key: string; items: BackendResident[]; meta: ResidentListMeta } | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [units, setUnits] = useState<UnitOption[]>([]);
    const [unitsError, setUnitsError] = useState(false);

    // undefined: closed; null: new resident.
    const [formTarget, setFormTarget] = useState<BackendResident | null | undefined>(undefined);
    const [importOpen, setImportOpen] = useState(false);
    const [posterOpen, setPosterOpen] = useState(false);
    const [notices, setNotices] = useState<string[]>([]);

    const [deactivateTarget, setDeactivateTarget] = useState<BackendResident | null>(null);
    const [actioningId, setActioningId] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);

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
        setNotices([]);
        setActionError(null);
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
                setList({ key, ...result });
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
        setActionError(null);
        try {
            await residentService.deactivateResident(activeCondoId, deactivateTarget.id);
            setDeactivateTarget(null);
            refresh();
        } catch (err) {
            setDeactivateTarget(null);
            setActionError(describeApiError(err, 'Não foi possível desativar o cadastro.'));
        } finally {
            setActioningId(null);
        }
    }

    async function handleReactivate(resident: BackendResident) {
        if (!activeCondoId) return;
        setActioningId(resident.id);
        setActionError(null);
        try {
            await residentService.reactivateResident(activeCondoId, resident.id);
            refresh();
        } catch (err) {
            // E.g. the person already has another active link with this unit.
            const fields = Object.values(fieldErrors(err));
            setActionError(fields[0] ?? describeApiError(err, 'Não foi possível reativar o cadastro.'));
        } finally {
            setActioningId(null);
        }
    }

    const headerButton =
        'flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium border border-border rounded-lg bg-card hover:bg-accent transition-colors text-foreground shadow-sm cursor-pointer';

    return (
        <div className="flex flex-col gap-4 md:gap-6 h-full p-4 md:p-6 bg-background overflow-y-auto custom-scrollbar">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-foreground">Moradores</h1>
                    <p className="text-muted-foreground mt-0.5 text-xs md:text-sm">
                        Cadastre moradores e porteiros. É pelo telefone cadastrado que eles são atendidos no WhatsApp.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button onClick={() => setPosterOpen(true)} className={headerButton}>
                        <QrCode size={16} /> Cartaz do bot
                    </button>
                    <button onClick={() => setImportOpen(true)} className={headerButton}>
                        <Upload size={16} /> Importar CSV
                    </button>
                    <button
                        onClick={() => setFormTarget(null)}
                        className="bg-brand text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-brand/90 transition-colors shadow-sm cursor-pointer"
                    >
                        <Plus size={18} /> Novo morador
                    </button>
                </div>
            </div>

            {notices.length > 0 && (
                <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded-lg px-4 py-3">
                    <div className="flex-1 flex flex-col gap-1">
                        {notices.map((notice, i) => (
                            <p key={i}>{notice}</p>
                        ))}
                    </div>
                    <button onClick={() => setNotices([])} title="Fechar aviso" aria-label="Fechar aviso" className="inline-flex items-center justify-center min-w-11 min-h-11 shrink-0 cursor-pointer">
                        <X size={16} />
                    </button>
                </div>
            )}

            {actionError && (
                <div className="flex items-start gap-3 bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-lg px-4 py-3">
                    <p className="flex-1">{actionError}</p>
                    <button onClick={() => setActionError(null)} title="Fechar aviso" aria-label="Fechar aviso" className="inline-flex items-center justify-center min-w-11 min-h-11 shrink-0 cursor-pointer">
                        <X size={16} />
                    </button>
                </div>
            )}

            <div className="flex flex-col md:flex-row md:items-center gap-3">
                <div className="md:w-96">
                    <SegmentedTabs
                        value={activeTab}
                        onChange={handleTabChange}
                        options={[
                            { value: 'active', label: 'Ativos', count: counts?.active ?? 0 },
                            { value: 'inactive', label: 'Inativos', count: counts?.inactive ?? 0 },
                            { value: 'all', label: 'Todos', count: (counts?.active ?? 0) + (counts?.inactive ?? 0) },
                        ]}
                    />
                </div>
                <div className="relative flex-1">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input
                        type="text"
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                        maxLength={100}
                        placeholder="Buscar por nome, unidade ou bloco..."
                        className="w-full pl-9 pr-4 py-2 bg-card border border-border rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-brand placeholder:text-muted-foreground"
                    />
                </div>
            </div>

            {loadError && <ErrorState message={loadError} onRetry={refresh} />}

            <div
                className={`bg-card border border-border rounded-2xl shadow-sm overflow-hidden flex flex-col transition-opacity ${isFetching ? 'opacity-60' : ''} ${!list && loadError ? 'hidden' : ''}`}
            >
                {!list ? (
                    !loadError && <p className="px-6 py-16 text-center text-sm text-muted-foreground">Carregando...</p>
                ) : items.length === 0 ? (
                    <EmptyState
                        icon={<Users size={24} />}
                        message={search ? 'Nenhum morador encontrado para essa busca.' : 'Nenhum morador nesta lista.'}
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm whitespace-nowrap">
                            <thead className="bg-accent/50 text-xs text-muted-foreground uppercase tracking-wider font-semibold border-b border-border">
                                <tr>
                                    <th className="px-6 py-4">Nome</th>
                                    <th className="px-6 py-4">Unidade/Bloco</th>
                                    <th className="px-6 py-4">Telefone</th>
                                    <th className="px-6 py-4">Perfil</th>
                                    <th className="px-6 py-4">Status</th>
                                    <th className="px-6 py-4 text-right">Ações</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {items.map((resident) => {
                                    const unit = unitLabel(resident);
                                    const busy = actioningId === resident.id;
                                    return (
                                        <tr key={resident.id} className="hover:bg-accent/30 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <InitialsAvatar
                                                        initials={initialsFor(resident.full_name)}
                                                        color={colorFor(resident.user_id)}
                                                    />
                                                    <p className="font-semibold text-foreground">{resident.full_name}</p>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                {unit ? (
                                                    <>
                                                        <p className="font-semibold text-foreground">{unit.unit}</p>
                                                        {unit.block && (
                                                            <p className="text-xs text-muted-foreground mt-0.5">{unit.block}</p>
                                                        )}
                                                    </>
                                                ) : (
                                                    <span className="text-muted-foreground">—</span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-muted-foreground font-medium">
                                                {resident.phone_masked ?? '—'}
                                            </td>
                                            <td className="px-6 py-4">
                                                {resident.role === 'porter' ? (
                                                    <Badge variant="porter">Porteiro</Badge>
                                                ) : resident.relationship ? (
                                                    <Badge variant={resident.relationship}>
                                                        {resident.relationship_label ?? resident.relationship}
                                                    </Badge>
                                                ) : (
                                                    <span className="text-xs text-muted-foreground">Morador</span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <Badge variant={resident.status}>
                                                        {resident.status === 'active' ? 'Ativo' : 'Inativo'}
                                                    </Badge>
                                                    {/* Said in the bot the unit is not theirs (CONDOMINUS#44); saving the record clears it. */}
                                                    {resident.onboarding?.status === 'disputed' && (
                                                        <span title="No WhatsApp, a pessoa disse que a unidade não é dela. Confira o cadastro e salve para o bot perguntar de novo.">
                                                            <Badge variant="disputed">Contestou a unidade</Badge>
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center justify-end gap-1">
                                                    <button
                                                        onClick={() => setFormTarget(resident)}
                                                        title="Editar"
                                                        aria-label="Editar"
                                                        className="inline-flex items-center justify-center min-w-11 min-h-11 p-2 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-colors cursor-pointer"
                                                    >
                                                        <Pencil size={16} />
                                                    </button>
                                                    {resident.status === 'active' ? (
                                                        <button
                                                            onClick={() => setDeactivateTarget(resident)}
                                                            disabled={busy}
                                                            title="Desativar"
                                                            aria-label="Desativar"
                                                            className="inline-flex items-center justify-center min-w-11 min-h-11 p-2 text-muted-foreground hover:text-destructive hover:bg-accent rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                                                        >
                                                            <UserX size={16} />
                                                        </button>
                                                    ) : (
                                                        <button
                                                            onClick={() => void handleReactivate(resident)}
                                                            disabled={busy}
                                                            title="Reativar"
                                                            aria-label="Reativar"
                                                            className="inline-flex items-center justify-center min-w-11 min-h-11 p-2 text-muted-foreground hover:text-success hover:bg-accent rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                                                        >
                                                            <UserCheck size={16} />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                {meta && <Pagination page={page} lastPage={meta.last_page} total={meta.total} onChange={setPage} />}
            </div>

            <Suspense fallback={null}>
                {activeCondoId && formTarget !== undefined && (
                    <ResidentFormDrawer
                        key={formTarget?.id ?? 'new'}
                        condominiumId={activeCondoId}
                        resident={formTarget}
                        units={units}
                        unitsError={unitsError}
                        onClose={() => setFormTarget(undefined)}
                        onSaved={(messages) => {
                            setFormTarget(undefined);
                            setNotices(messages);
                            refresh();
                        }}
                    />
                )}
            </Suspense>

            {activeCondoId && importOpen && (
                <ResidentImportModal
                    condominiumId={activeCondoId}
                    onClose={() => setImportOpen(false)}
                    onImported={refresh}
                />
            )}

            <Suspense fallback={null}>
                {activeCondoId && posterOpen && (
                    <BotPosterModal
                        condominiumId={activeCondoId}
                        condominiumName={activeMembership?.condominiumName ?? 'Condomínio'}
                        onClose={() => setPosterOpen(false)}
                    />
                )}
            </Suspense>

            <ConfirmDialog
                open={!!deactivateTarget}
                title="Desativar cadastro"
                message={`Desativar o cadastro de "${deactivateTarget?.full_name}"? O histórico é mantido e o cadastro pode ser reativado depois.`}
                confirmLabel="Desativar"
                danger
                loading={!!deactivateTarget && actioningId === deactivateTarget.id}
                onConfirm={() => void handleDeactivate()}
                onCancel={() => setDeactivateTarget(null)}
            />
        </div>
    );
}
