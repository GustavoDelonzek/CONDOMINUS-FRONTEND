import {
    BarChart3,
    Building,
    Building2,
    Calendar,
    Home,
    MapPin,
    Megaphone,
    Users,
    Wrench,
    type LucideIcon,
} from 'lucide-react';
import type { PendingCounts } from '../../contexts/DashboardSummaryContext';
import { UNANSWERED_INBOX_QUERY } from '../../lib/inboxLinks';

/** Item do menu principal do `AppShell`: o `id` é o segmento da rota (ex.: `tickets`). */
export interface NavItem {
    id: string;
    icon: LucideIcon;
    label: string;
    /** Endereço da página. */
    to: string;
}

/** Grupo do menu (FRONT #60). Sem `label`, o grupo vem sem rótulo (Início). */
export interface NavSection {
    label?: string;
    items: NavItem[];
}

/** Contador de pendências de um item do menu; `query` abre a lista já filtrada (FRONT #30). */
export interface NavPending {
    count: number;
    /** O que o contador conta, no nome do item e na dica ("2 reservas aguardando sua decisão"). */
    description: string;
    /** Busca da página, sem "?". */
    query?: string;
}

/**
 * Menu do síndico em seções (FRONT #60): o dia a dia (Operação) antes do cadastro (Condomínio) e da
 * análise. Blocos e unidades viram um item só, uma página com abas. O WhatsApp sai da lista e vira o
 * status no rodapé do menu.
 */
export const SYNDIC_NAV: NavSection[] = [
    { items: [{ id: 'dashboard', icon: Home, label: 'Início', to: '/syndic/dashboard' }] },
    {
        label: 'Operação',
        items: [
            { id: 'tickets', icon: Wrench, label: 'Ocorrências', to: '/syndic/tickets' },
            { id: 'reservations', icon: Calendar, label: 'Reservas', to: '/syndic/reservations' },
            { id: 'announcements', icon: Megaphone, label: 'Comunicados', to: '/syndic/announcements' },
        ],
    },
    {
        label: 'Condomínio',
        items: [
            { id: 'residents', icon: Users, label: 'Moradores', to: '/syndic/residents' },
            { id: 'units-blocks', icon: Building, label: 'Unidades e blocos', to: '/syndic/units-blocks' },
            { id: 'common-areas', icon: MapPin, label: 'Áreas comuns', to: '/syndic/common-areas' },
        ],
    },
    { label: 'Análise', items: [{ id: 'reports', icon: BarChart3, label: 'Relatório', to: '/syndic/reports' }] },
];

/** A barra do celular fica com as tarefas do dia; o resto vai para "Mais" (FRONT #10). */
export const SYNDIC_MOBILE_BAR = ['dashboard', 'tickets', 'reservations'];

/** Nome de cada página do síndico no caminho "Início / Página" do header. */
export const SYNDIC_PAGE_TITLES: Record<string, string> = {
    dashboard: 'Visão geral',
    residents: 'Moradores',
    'units-blocks': 'Unidades e blocos',
    'common-areas': 'Áreas comuns',
    tickets: 'Ocorrências',
    reservations: 'Reservas',
    announcements: 'Comunicados',
    reports: 'Relatório',
    whatsapp: 'WhatsApp',
};

/** Painel administrativo: poucos itens, todos cabem na barra do celular (FRONT #44). */
export const ADMIN_NAV: NavSection[] = [
    {
        items: [
            { id: 'dashboard', icon: Home, label: 'Início', to: '/admin/dashboard' },
            { id: 'condos', icon: Building2, label: 'Condomínios', to: '/admin/condos' },
        ],
    },
];

export const ADMIN_PAGE_TITLES: Record<string, string> = {
    dashboard: 'Visão geral',
    condos: 'Condomínios',
};

/**
 * Itens do síndico que mostram quantos itens esperam por ele (FRONT #24): contador neutro de fila de
 * trabalho (`CountBadge`, FRONT #58), que cai logo depois de responder, aprovar ou recusar. Com contador, o item
 * abre a lista exatamente desses itens (query, FRONT #30); as reservas já abrem em "Pendentes".
 */
const SYNDIC_PENDING: Record<string, { key: keyof PendingCounts; noun: [string, string]; query?: string }> = {
    tickets: {
        key: 'occurrences',
        noun: ['ocorrência aguardando resposta', 'ocorrências aguardando resposta'],
        query: UNANSWERED_INBOX_QUERY,
    },
    reservations: { key: 'reservations', noun: ['reserva aguardando sua decisão', 'reservas aguardando sua decisão'] },
};

export function syndicPending(id: string, counts: PendingCounts | null): NavPending | null {
    const entry = SYNDIC_PENDING[id];
    if (!entry || !counts) return null;
    const count = counts[entry.key];
    if (count <= 0) return null;
    return { count, description: `${count} ${entry.noun[count === 1 ? 0 : 1]}`, query: entry.query };
}
