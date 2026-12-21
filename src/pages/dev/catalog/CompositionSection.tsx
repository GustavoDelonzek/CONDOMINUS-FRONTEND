import { useState } from 'react';
import { AlertTriangle, Bell, CalendarDays, Clock, Layers, MessageSquare, Pencil, Plus, Star, Tag, Ticket, Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { CountBadge } from '@/components/ui/CountBadge';
import { DataList, type DataListColumn } from '@/components/ui/DataList';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { FilterChip } from '@/components/ui/FilterChip';
import { IconButton } from '@/components/ui/IconButton';
import { InfoDisclosure } from '@/components/ui/InfoDisclosure';
import { InitialsAvatar } from '@/components/ui/InitialsAvatar';
import { Pagination } from '@/components/ui/Pagination';
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from '@/components/ui/Popover';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton, SkeletonList } from '@/components/ui/Skeleton';
import { Spinner } from '@/components/ui/Spinner';
import { StatCard } from '@/components/ui/StatCard';
import { StepIndicator } from '@/components/ui/StepIndicator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { Tooltip } from '@/components/ui/Tooltip';
import { colorFor, initialsFor } from '@/lib/avatar';
import { kpiDelta } from '@/lib/kpiDelta';
import { OCCURRENCE_STATUS } from '@/lib/status';
import { toast } from '@/lib/toast';
import type { OccurrenceStatus } from '@/services/occurrenceService';
import { CatalogItem, Example } from './CatalogParts';

/* Composição e padrões (docs/design-system.md §8.4, §9.5 e §9.7). Dados fictícios, sem API. */

const PAGE_DOC = {
    anchor: '84-composição-de-página-pagecontainer-pageheader-card-statcard-datalist-skeleton-e-spinner',
    section: '§8.4',
};

export function PageCatalog() {
    return (
        <CatalogItem
            id="page"
            title="PageContainer e PageHeader"
            description="Esta página é o exemplo: PageContainer width full e o PageHeader do topo, com o único h1."
            doc={PAGE_DOC}
        >
            <dl className="grid grid-cols-1 gap-4 text-body-sm md:grid-cols-3">
                <div className="flex flex-col gap-1">
                    <dt className="font-medium text-foreground">width="full" (padrão)</dt>
                    <dd className="text-muted-foreground">Listas e dashboards, até 1536 px.</dd>
                </div>
                <div className="flex flex-col gap-1">
                    <dt className="font-medium text-foreground">width="reading"</dt>
                    <dd className="text-muted-foreground">Formulário e leitura, até 768 px (Relatório).</dd>
                </div>
                <div className="flex flex-col gap-1">
                    <dt className="font-medium text-foreground">fill</dt>
                    <dd className="text-muted-foreground">Mestre-detalhe: altura toda, sem padding (Ocorrências, Reservas).</dd>
                </div>
            </dl>
        </CatalogItem>
    );
}

export function CardCatalog() {
    return (
        <CatalogItem id="card" title="Card e CardHeader" description="Uma receita só: card branco, rounded-lg, elevação 1." doc={PAGE_DOC}>
            <Example title="padding: sm, md (padrão) e lg; flat" className="grid grid-cols-1 items-start gap-4 bg-background p-4 md:grid-cols-2 xl:grid-cols-4">
                <Card padding="sm">
                    <p className="text-body-sm">padding sm · 16 px</p>
                </Card>
                <Card>
                    <p className="text-body-sm">padding md · 24 px (16 no celular)</p>
                </Card>
                <Card padding="lg">
                    <p className="text-body-sm">padding lg · 32 px (24 no celular)</p>
                </Card>
                <Card flat>
                    <p className="text-body-sm">flat · sem sombra</p>
                </Card>
            </Example>
            <Example title="CardHeader com descrição e ações" className="block">
                <Card flat>
                    <CardHeader
                        as="h4"
                        title="Últimas ocorrências"
                        description="Atualizado há 2 minutos"
                        actions={
                            <Button variant="ghost" size="sm">
                                Ver todas
                            </Button>
                        }
                    />
                </Card>
            </Example>
        </CatalogItem>
    );
}

export function StatCardCatalog() {
    return (
        <CatalogItem id="stat-card" title="StatCard" description="KPI (md) e dado de detalhe (sm), com loading, delta (kpiDelta), sparkline e link." doc={PAGE_DOC}>
            <Example title="size md" className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Ocorrências abertas" value={12} icon={<Ticket strokeWidth={1.75} />} tone="warning" detail="3 em andamento" />
                <StatCard
                    label="Reservas no mês"
                    value={28}
                    icon={<CalendarDays strokeWidth={1.75} />}
                    delta={kpiDelta({ current: 28, previous: 24, days: 30, better: 'none' })}
                    sparkline={[0, 1, 1, 0, 2, 1, 3, 2, 1, 2, 4, 3, 2, 3, 3]}
                    detail="delta neutro (volume) e sparkline"
                />
                <StatCard
                    label="Mediana até a 1ª resposta"
                    value="2 h 10 min"
                    icon={<Clock strokeWidth={1.75} />}
                    delta={kpiDelta({ current: 7800, previous: 9600, days: 30, better: 'down', kind: 'duration' })}
                    sparkline={[9000, null, 8400, 10200, null, 7200, 7800, 6600, null, 7800]}
                    detail="tempo caiu: melhora (success)"
                />
                <StatCard
                    label="Avaliação do atendimento"
                    value="4,1 de 5"
                    icon={<Star strokeWidth={1.75} />}
                    delta={kpiDelta({ current: 4.1, previous: 4.4, days: 30, better: 'up', kind: 'score' })}
                    detail="nota caiu: piora (danger)"
                />
                <StatCard
                    label="Sem período anterior"
                    value={3}
                    icon={<Ticket strokeWidth={1.75} />}
                    delta={kpiDelta({ current: 3, previous: null, days: 30, better: 'none' })}
                    detail='mostra "—", nunca "0%"'
                />
                <StatCard label="Carregando" value={0} icon={<Layers strokeWidth={1.75} />} loading />
                <StatCard label="Com link (to)" value={5} icon={<AlertTriangle strokeWidth={1.75} />} tone="danger" to="/dev/design-system#stat-card" />
            </Example>
            <Example title="size sm" className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <StatCard size="sm" label="Categoria" value="Manutenção" icon={<Tag strokeWidth={1.75} />} tone="neutral" flat />
                <StatCard size="sm" label="Horário" value="14:00 – 18:00" icon={<Clock strokeWidth={1.75} />} detail="sábado, 20/12/2026" flat />
                <StatCard size="sm" label="Carregando" value="" icon={<Clock strokeWidth={1.75} />} loading flat />
            </Example>
        </CatalogItem>
    );
}

interface Row {
    id: string;
    protocol: string;
    title: string;
    status: OccurrenceStatus;
    date: string;
}

const ROWS: Row[] = [
    { id: '1', protocol: 'OC-2026-0142', title: 'Vazamento na garagem', status: 'open', date: '18/12/2026' },
    { id: '2', protocol: 'OC-2026-0141', title: 'Lâmpada queimada no hall', status: 'in_progress', date: '17/12/2026' },
    { id: '3', protocol: 'OC-2026-0139', title: 'Portão travando', status: 'resolved', date: '15/12/2026' },
];

const COLUMNS: DataListColumn<Row>[] = [
    {
        id: 'title',
        header: 'Ocorrência',
        mobile: 'primary',
        cell: (r) => (
            <div className="flex flex-col">
                <span className="font-medium text-foreground">{r.title}</span>
                <span className="text-caption text-muted-foreground tabular-nums">{r.protocol}</span>
            </div>
        ),
    },
    {
        id: 'status',
        header: 'Status',
        cell: (r) => (
            <Badge tone={OCCURRENCE_STATUS[r.status].tone} dot>
                {OCCURRENCE_STATUS[r.status].label}
            </Badge>
        ),
    },
    { id: 'date', header: 'Abertura', cell: (r) => r.date, className: 'whitespace-nowrap' },
    {
        id: 'actions',
        header: 'Ações',
        mobile: 'actions',
        align: 'right',
        cell: (r) => (
            <div className="flex justify-end gap-2">
                <IconButton aria-label={`Editar ${r.title}`} icon={<Pencil />} onClick={() => toast.success(`Editar ${r.title} (exemplo)`)} />
                <IconButton variant="danger" aria-label={`Excluir ${r.title}`} icon={<Trash2 />} onClick={() => toast.success(`Excluir ${r.title} (exemplo)`)} />
            </div>
        ),
    },
];

export function DataListCatalog() {
    const [page, setPage] = useState(1);
    return (
        <CatalogItem
            id="data-list"
            title="DataList e Pagination"
            description="Tabela a partir do breakpoint, cards abaixo dele. Nunca scroll horizontal. Diminua a largura para ver os cards."
            doc={{ anchor: '97-listas-e-tabelas', section: '§9.7' }}
        >
            <Example title="Com dados e paginação" className="block">
                <Card padding="none" flat>
                    <DataList items={ROWS} columns={COLUMNS} getKey={(r) => r.id} label="Ocorrências de exemplo" />
                    <Pagination page={page} lastPage={3} total={27} onChange={setPage} />
                </Card>
            </Example>
            <Example title="Carregando (items null)" className="block">
                <Card padding="none" flat>
                    <DataList items={null} columns={COLUMNS} getKey={(r) => r.id} label="Ocorrências carregando" loadingRows={3} />
                </Card>
            </Example>
            <Example title="Vazio (EmptyState com ação)" className="block">
                <Card padding="none" flat>
                    <DataList
                        items={[]}
                        columns={COLUMNS}
                        getKey={(r) => r.id}
                        label="Ocorrências vazias"
                        empty={
                            <EmptyState
                                icon={Ticket}
                                title="Nenhuma ocorrência registrada"
                                description="As ocorrências que os moradores abrirem aparecem aqui."
                                action={
                                    <Button leftIcon={<Plus />} onClick={() => toast.success('Ação do estado vazio (exemplo)')}>
                                        Registrar ocorrência
                                    </Button>
                                }
                            />
                        }
                    />
                </Card>
            </Example>
        </CatalogItem>
    );
}

export function LoadingCatalog() {
    return (
        <CatalogItem
            id="skeleton"
            title="Skeleton, SkeletonList e Spinner"
            description="Lista e card usam skeleton, nunca texto Carregando. Spinner só para espera sem formato."
            doc={PAGE_DOC}
        >
            <Example title="Skeleton (formato pelo className)">
                <Skeleton className="size-10 rounded-full" />
                <div className="flex w-48 flex-col gap-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-3 w-2/3" />
                </div>
                <Skeleton className="h-10 w-32" />
            </Example>
            <Example title="SkeletonList com avatar" className="block">
                <Card padding="none" flat>
                    <SkeletonList rows={3} avatar label="Carregando moradores..." />
                </Card>
            </Example>
            <Example title="Spinner: sm, md e lg">
                <Spinner size="sm" />
                <Spinner size="md" />
                <Spinner size="lg" label="Carregando exemplo..." />
            </Example>
        </CatalogItem>
    );
}

export function FeedbackCatalog() {
    return (
        <CatalogItem
            id="empty-error"
            title="EmptyState, ErrorState e Alert"
            description="Vazio com ilustração, orientação e ação, em três variantes; erro de carregamento com Tentar de novo no lugar do conteúdo; aviso no conteúdo, no formulário ou em faixa no topo do layout."
            doc={{ anchor: '910-estados-vazios', section: '§9.10' }}
        >
            <Example title="EmptyState: primeiro uso, sem resultado e tudo resolvido" className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-3">
                <Card flat padding="none">
                    <EmptyState
                        icon={Layers}
                        title="Nenhum bloco cadastrado"
                        description="Blocos agrupam as unidades. Comece por eles e depois cadastre as unidades."
                        action={
                            <Button leftIcon={<Plus />} onClick={() => toast.success('Ação do estado vazio (exemplo)')}>
                                Adicionar bloco
                            </Button>
                        }
                    />
                </Card>
                <Card flat padding="none">
                    <EmptyState
                        variant="no-results"
                        title="Nenhum morador encontrado"
                        description="Nenhum morador ativo tem nome, unidade ou bloco com “Zé”."
                        onClearFilters={() => toast.success('Filtros limpos (exemplo)')}
                        clearLabel="Limpar busca"
                    />
                </Card>
                <Card flat padding="none">
                    <EmptyState
                        variant="all-clear"
                        title="Nenhuma ocorrência aberta"
                        description="Tudo em dia. As novas ocorrências aparecem aqui."
                    />
                </Card>
            </Example>
            <Example title="EmptyState size=&quot;sm&quot; (coluna de lista, painel)" className="block">
                <Card flat padding="none" className="max-w-sm">
                    <EmptyState
                        size="sm"
                        variant="no-results"
                        title="Nenhuma reserva encontrada"
                        description="Nenhuma reserva desta aba combina com a busca e os filtros escolhidos."
                        onClearFilters={() => toast.success('Filtros limpos (exemplo)')}
                    />
                </Card>
            </Example>
            <Example title="ErrorState" className="flex flex-col items-stretch gap-3">
                <ErrorState message="Não foi possível carregar os moradores." onRetry={() => toast.success('Nova tentativa feita (exemplo)')} />
                <ErrorState message="Sem o botão: erro que repetir não resolve." />
            </Example>
            <Example title="Alert: tons, com título e ação, e banner" className="flex flex-col items-stretch gap-3">
                <Alert tone="info" live="none">
                    <p>O envio é gradual: os moradores recebem ao longo de alguns minutos.</p>
                </Alert>
                <Alert tone="success" live="none" title="Importação concluída">
                    <p>12 novos cadastros e 3 atualizações.</p>
                </Alert>
                <Alert tone="warning" live="none">
                    <p>Não foi possível carregar o nº de unidades de cada bloco.</p>
                </Alert>
                <Alert
                    tone="danger"
                    live="none"
                    title="WhatsApp desconectado"
                    action={
                        <Button variant="danger" size="sm" onClick={() => toast.success('Ação do aviso (exemplo)')}>
                            Reconectar
                        </Button>
                    }
                >
                    <p>O bot não está respondendo os moradores.</p>
                </Alert>
                <Alert variant="banner" tone="danger" live="none" icon={AlertTriangle}>
                    <p>
                        <span className="font-semibold text-danger-soft-foreground">WhatsApp desconectado</span> (variant=&quot;banner&quot;,
                        faixa no topo do layout).
                    </p>
                </Alert>
            </Example>
        </CatalogItem>
    );
}

type Filter = 'open' | 'in_progress' | 'resolved';
type WideFilter = 'open' | 'in_progress' | 'resolved' | 'all';

export function NavigationCatalog() {
    const [filter, setFilter] = useState<Filter>('open');
    const [loadingFilter, setLoadingFilter] = useState<Filter>('open');
    const [wide, setWide] = useState<WideFilter>('open');
    const [view, setView] = useState<'list' | 'calendar'>('list');
    const [mode, setMode] = useState<'reply' | 'note'>('note');
    const [unanswered, setUnanswered] = useState(false);
    const [chips, setChips] = useState(['Categoria: Limpeza', 'Prioridade: Alta', 'Status: Encerrada']);
    return (
        <CatalogItem
            id="segmented-tabs"
            title="SegmentedTabs, FilterChip, InfoDisclosure, StepIndicator e InitialsAvatar"
            description="Filtro de escolha única com aria-pressed; chip de filtro (liga/desliga ou aplicado, removível); explicação que abre por clique ou teclado; passos do login; avatar decorativo."
            doc={{ anchor: '95-filtros-e-busca', section: '§9.5' }}
        >
            <Example title="SegmentedTabs: com contadores, carregando (–) e 4 opções empilhadas (layout stacked, coluna da lista de Ocorrências)" className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                <SegmentedTabs
                    label="Status (exemplo)"
                    value={filter}
                    onChange={setFilter}
                    options={[
                        { value: 'open', label: 'Abertas', count: 12 },
                        { value: 'in_progress', label: 'Em andamento', count: 3 },
                        { value: 'resolved', label: 'Resolvidas', count: 40 },
                    ]}
                />
                <SegmentedTabs
                    label="Status carregando (exemplo)"
                    value={loadingFilter}
                    onChange={setLoadingFilter}
                    options={[
                        { value: 'open', label: 'Abertas', count: null },
                        { value: 'in_progress', label: 'Em andamento', count: null },
                        { value: 'resolved', label: 'Resolvidas', count: null },
                    ]}
                />
                <div className="w-full max-w-72">
                    <SegmentedTabs
                        label="Status com quatro opções (exemplo)"
                        layout="stacked"
                        value={wide}
                        onChange={setWide}
                        options={[
                            { value: 'open', label: 'Abertas', count: 12 },
                            { value: 'in_progress', label: 'Andamento', count: 3 },
                            { value: 'resolved', label: 'Resolvidas', count: 140 },
                            { value: 'all', label: 'Todas', count: 158 },
                        ]}
                    />
                </div>
            </Example>
            <Example title="SegmentedTabs sem contador: alternância de visualização (Lista | Calendário das Reservas) e tipo de mensagem da ocorrência (Responder desabilitado quando encerrada)">
                <div className="w-full sm:w-72">
                    <SegmentedTabs
                        label="Visualização (exemplo)"
                        value={view}
                        onChange={setView}
                        options={[
                            { value: 'list', label: 'Lista' },
                            { value: 'calendar', label: 'Calendário' },
                        ]}
                    />
                </div>
                <div className="w-full sm:w-72">
                    <SegmentedTabs
                        label="Tipo de mensagem (exemplo)"
                        value={mode}
                        onChange={setMode}
                        options={[
                            { value: 'reply', label: 'Responder', disabled: true, title: 'Ocorrência encerrada: não aceita novas respostas' },
                            { value: 'note', label: 'Nota interna' },
                        ]}
                    />
                </div>
            </Example>
            <Example title="FilterChip: recorte que liga e desliga (aria-pressed) e filtros aplicados, removíveis no X, com Limpar filtros">
                <FilterChip pressed={unanswered} onClick={() => setUnanswered((v) => !v)} icon={<MessageSquare />}>
                    Sem resposta (2)
                </FilterChip>
                {chips.map((chip) => (
                    <FilterChip key={chip} onRemove={() => setChips((list) => list.filter((c) => c !== chip))} removeLabel={`Remover filtro ${chip}`}>
                        {chip}
                    </FilterChip>
                ))}
                {chips.length > 0 ? (
                    <Button variant="ghost" size="sm" onClick={() => setChips([])}>
                        Limpar filtros
                    </Button>
                ) : (
                    <Button variant="ghost" size="sm" onClick={() => setChips(['Categoria: Limpeza', 'Prioridade: Alta', 'Status: Encerrada'])}>
                        Restaurar exemplo
                    </Button>
                )}
            </Example>
            <Example title="InfoDisclosure">
                <InfoDisclosure info="O morador ainda não respondeu à mensagem de boas-vindas do bot.">
                    <Badge tone="warning" dot>
                        Não confirmado
                    </Badge>
                </InfoDisclosure>
            </Example>
            <Example title="StepIndicator" className="gap-8">
                <StepIndicator currentStep={1} />
                <StepIndicator currentStep={2} />
            </Example>
            <Example title="InitialsAvatar: sm e md">
                {['Ana Ribeiro', 'Bruno Souza', 'Carla Mendes'].map((name) => (
                    <span key={name} className="flex items-center gap-2 text-body-sm">
                        <InitialsAvatar initials={initialsFor(name)} color={colorFor(name)} />
                        {name}
                    </span>
                ))}
                <InitialsAvatar initials={initialsFor('Marina Costa')} color={colorFor('Marina Costa')} size="md" />
            </Example>
        </CatalogItem>
    );
}

export function TabsTooltipCatalog() {
    const [tab, setTab] = useState('units');
    return (
        <CatalogItem
            id="tabs-tooltip"
            title="Tabs e Tooltip"
            description="Tabs: abas WAI-ARIA (tablist, setas) quando trocam o conteúdo da página, como Unidades | Blocos; filtro de lista é SegmentedTabs. Tooltip: dica no hover e no foco, em z-popover; não substitui o aria-label."
            doc={{ anchor: '8-catálogo-de-componentes', section: '§8' }}
        >
            <Example title="Tabs (sublinhado; 44 px no celular, 40 px no desktop)">
                <Tabs value={tab} onValueChange={setTab} className="flex w-full flex-col gap-4">
                    <TabsList aria-label="Unidades e blocos (exemplo)">
                        <TabsTrigger value="units">Unidades</TabsTrigger>
                        <TabsTrigger value="blocks">Blocos</TabsTrigger>
                        <TabsTrigger value="off" disabled>
                            Desabilitada
                        </TabsTrigger>
                    </TabsList>
                    <TabsContent value="units" className="text-body-sm text-muted-foreground">
                        Conteúdo da aba Unidades.
                    </TabsContent>
                    <TabsContent value="blocks" className="text-body-sm text-muted-foreground">
                        Conteúdo da aba Blocos.
                    </TabsContent>
                </Tabs>
            </Example>
            <Example title="Tooltip: passe o mouse ou foque com Tab (lados top e right)">
                <Tooltip content="Editar Bloco A">
                    <IconButton aria-label="Editar Bloco A" icon={<Pencil />} />
                </Tooltip>
                <Tooltip side="right" content="Reservas · 2 reservas aguardando sua decisão">
                    <IconButton variant="secondary" aria-label="Reservas, 2 reservas aguardando sua decisão" icon={<CalendarDays />} />
                </Tooltip>
            </Example>
        </CatalogItem>
    );
}

export function CountPopoverCatalog() {
    return (
        <CatalogItem
            id="count-popover"
            title="CountBadge e Popover"
            description="CountBadge: número de um item (aria-hidden; o nome do controle diz o que conta). Neutro para fila de trabalho do menu (branco no item ativo), marca para novidade não lida (sino). Popover: painel ancorado no gatilho, fecha com Esc e devolve o foco a ele."
            doc={{ anchor: '8-catálogo-de-componentes', section: '§8' }}
        >
            <Example title="CountBadge: neutro, neutro ativo, marca, 99+ e no canto de um ícone">
                <CountBadge count={2} />
                <span className="inline-flex rounded-md bg-sidebar-active-bg p-2">
                    <CountBadge count={2} active />
                </span>
                <CountBadge count={3} tone="brand" />
                <CountBadge count={120} />
                <span className="relative inline-flex">
                    <IconButton variant="secondary" aria-label="Notificações, 3 não lidas" icon={<Bell size={20} strokeWidth={1.75} />} />
                    <CountBadge count={3} tone="brand" placement="corner" className="pointer-events-none -top-1 -right-1" />
                </span>
            </Example>
            <Example title="Popover com PopoverClose (como o sino): abra com clique ou Enter, feche com Esc">
                <Popover>
                    <PopoverTrigger asChild>
                        <Button variant="secondary">Abrir popover</Button>
                    </PopoverTrigger>
                    <PopoverContent align="end" className="flex w-72 flex-col gap-3 p-4" aria-label="Exemplo de popover">
                        <p className="text-h3 text-foreground">Painel ancorado</p>
                        <p className="text-body-sm text-muted-foreground">Como a central de notificações do sino. No celular, a central usa um Sheet.</p>
                        <PopoverClose asChild>
                            <Button variant="ghost" size="sm">
                                Fechar
                            </Button>
                        </PopoverClose>
                    </PopoverContent>
                </Popover>
            </Example>
        </CatalogItem>
    );
}
