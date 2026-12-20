import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DataList, type DataListColumn } from '@/components/ui/DataList';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { InitialsAvatar } from '@/components/ui/InitialsAvatar';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/PageHeader';
import { Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { AddCondominiumDrawer, type CondominiumFormData } from '@/components/admin/AddCondominiumDrawer';
import { useAuth } from '../../contexts/AuthContext';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { colorFor, initialsFor } from '../../lib/avatar';
import { describeApiError } from '../../lib/apiErrors';
import { formatDate } from '../../lib/format';
import { toast } from '../../lib/toast';
import * as condominiumService from '../../services/condominiumService';
import type { BackendCondominium } from '../../services/condominiumService';

interface CondominiumList {
    key: string;
    items: BackendCondominium[];
    meta: { current_page: number; last_page: number; total: number };
}

const columns: DataListColumn<BackendCondominium>[] = [
    {
        id: 'name',
        header: 'Condomínio',
        mobile: 'primary',
        cell: (condo) => (
            <Link
                to={`/admin/condos/${condo.id}`}
                className="flex min-h-11 items-center gap-3 rounded-md font-medium text-foreground hover:text-brand hover:underline md:min-h-0"
            >
                <InitialsAvatar initials={initialsFor(condo.name)} color={colorFor(condo.id)} />
                <span className="min-w-0 break-words">{condo.name}</span>
            </Link>
        ),
    },
    {
        id: 'address',
        header: 'Endereço',
        cell: (condo) => <span className="text-muted-foreground">{condo.address_full || '—'}</span>,
    },
    {
        id: 'created',
        header: 'Criado em',
        className: 'whitespace-nowrap',
        cell: (condo) => <span className="text-muted-foreground tabular-nums">{formatDate(condo.created_at)}</span>,
    },
];

export function Condominiums() {
    const { user } = useAuth();
    const canCreate = !!user?.isSuperAdmin;
    const [searchText, setSearchText] = useState('');
    const search = useDebouncedValue(searchText.trim());
    const [page, setPage] = useState(1);
    const [refreshToken, setRefreshToken] = useState(0);
    /** `search` is the one the list was fetched with: the empty state follows the list on screen (DS-19 review). */
    const [list, setList] = useState<(CondominiumList & { search: string }) | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [drawerOpen, setDrawerOpen] = useState(false);

    // A new search starts again from the first page.
    const [searchedFor, setSearchedFor] = useState(search);
    if (search !== searchedFor) {
        setSearchedFor(search);
        setPage(1);
    }

    const listKey = `${refreshToken}|${search}|${page}`;

    useEffect(() => {
        let cancelled = false;
        const key = `${refreshToken}|${search}|${page}`;
        condominiumService
            .listCondominiums({ name: search || undefined, page })
            .then((result) => {
                if (cancelled) return;
                setList({ key, search, ...result });
                setLoadError(null);
            })
            .catch((err) => {
                if (!cancelled) setLoadError(describeApiError(err, 'Não foi possível carregar os condomínios.'));
            });
        return () => {
            cancelled = true;
        };
    }, [search, page, refreshToken]);

    const isFetching = !!list && list.key !== listKey && !loadError;

    async function handleCreate(data: CondominiumFormData) {
        await condominiumService.createCondominium({
            name: data.name,
            address_full: [data.logradouro, data.numero, data.bairro, data.cidade, data.estado]
                .filter(Boolean)
                .join(', '),
        });
        toast.success(`Condomínio ${data.name} criado`);
        if (page === 1) {
            setRefreshToken((t) => t + 1);
        } else {
            setPage(1);
        }
    }

    const newButton = canCreate && (
        <Button onClick={() => setDrawerOpen(true)} leftIcon={<Plus aria-hidden="true" />}>
            Novo condomínio
        </Button>
    );

    return (
        <PageContainer>
            <PageHeader
                title="Condomínios"
                description="Condomínios cadastrados na plataforma."
                actions={newButton}
            />

            <SearchInput
                aria-label="Buscar condomínio por nome"
                placeholder="Buscar por nome..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                maxLength={100}
                className="md:max-w-sm"
            />

            {loadError && <ErrorState message={loadError} onRetry={() => setRefreshToken((t) => t + 1)} />}

            {!(!list && loadError) && (
                <Card
                    padding="none"
                    className={`flex flex-col transition-opacity motion-reduce:transition-none ${isFetching ? 'opacity-60' : ''}`}
                >
                    <DataList
                        label="Condomínios"
                        items={list ? list.items : null}
                        columns={columns}
                        getKey={(condo) => condo.id}
                        empty={
                            list?.search ? (
                                <EmptyState
                                    variant="no-results"
                                    title="Nenhum condomínio encontrado"
                                    description={`Nenhum condomínio tem “${list.search}” no nome.`}
                                    onClearFilters={() => setSearchText('')}
                                    clearLabel="Limpar busca"
                                />
                            ) : (
                                <EmptyState
                                    icon={Building2}
                                    title="Nenhum condomínio cadastrado"
                                    description={
                                        canCreate
                                            ? 'Cadastre o primeiro condomínio atendido pela empresa para começar a gerenciá-lo aqui.'
                                            : 'Os condomínios da empresa aparecem aqui quando forem cadastrados.'
                                    }
                                    action={
                                        canCreate && (
                                            <Button onClick={() => setDrawerOpen(true)} leftIcon={<Plus aria-hidden="true" />}>
                                                Cadastrar condomínio
                                            </Button>
                                        )
                                    }
                                />
                            )
                        }
                    />
                    {list && (
                        <Pagination
                            page={list.meta.current_page}
                            lastPage={list.meta.last_page}
                            total={list.meta.total}
                            onChange={setPage}
                        />
                    )}
                </Card>
            )}

            <AddCondominiumDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} onSubmit={handleCreate} />
        </PageContainer>
    );
}
