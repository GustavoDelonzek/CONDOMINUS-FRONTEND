import {
    BarChart3,
    Building2,
    Calendar,
    DoorOpen,
    Home,
    Layers,
    MapPin,
    Megaphone,
    MessageCircle,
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
}

/** Contador de pendências de um item do menu; `query` abre a lista já filtrada (FRONT #30). */
export interface NavPending {
    count: number;
    /** Lido pelo leitor de tela no nome do item ("2 reservas pendentes"). */
    description: string;
    /** Busca da página, sem "?". */
    query?: string;
}

export const SYNDIC_NAV: NavItem[] = [
    { id: 'dashboard', icon: Home, label: 'Início' },
    { id: 'residents', icon: Users, label: 'Moradores' },
    { id: 'blocks', icon: Layers, label: 'Blocos' },
    { id: 'units', icon: DoorOpen, label: 'Unidades' },
    { id: 'common-areas', icon: MapPin, label: 'Áreas comuns' },
    { id: 'tickets', icon: Wrench, label: 'Ocorrências' },
    { id: 'reservations', icon: Calendar, label: 'Reservas' },
    { id: 'announcements', icon: Megaphone, label: 'Comunicados' },
    { id: 'reports', icon: BarChart3, label: 'Relatório' },
    { id: 'whatsapp', icon: MessageCircle, label: 'WhatsApp' },
];

/** A barra do celular fica com as tarefas do dia; o resto vai para "Mais" (FRONT #10). */
export const SYNDIC_MOBILE_BAR = ['dashboard', 'tickets', 'reservations'];

/** Nome de cada página do síndico no caminho "Início / Página" do header. */
export const SYNDIC_PAGE_TITLES: Record<string, string> = {
    dashboard: 'Visão geral',
    residents: 'Moradores',
    blocks: 'Blocos',
    units: 'Unidades',
    'common-areas': 'Áreas comuns',
    tickets: 'Ocorrências',
    reservations: 'Reservas',
    announcements: 'Comunicados',
    reports: 'Relatório',
    whatsapp: 'WhatsApp',
};

/** Painel administrativo: poucos itens, todos cabem na barra do celular (FRONT #44). */
export const ADMIN_NAV: NavItem[] = [
    { id: 'dashboard', icon: Home, label: 'Início' },
    { id: 'condos', icon: Building2, label: 'Condomínios' },
];

export const ADMIN_PAGE_TITLES: Record<string, string> = {
    dashboard: 'Visão geral',
    condos: 'Condomínios',
};

/**
 * Itens do síndico que mostram quantos itens esperam por ele (FRONT #24). Com contador, o item
 * abre a lista exatamente desses itens (query, FRONT #30); as reservas já abrem em "Pendentes".
 */
const SYNDIC_PENDING: Record<string, { key: keyof PendingCounts; noun: [string, string]; query?: string }> = {
    tickets: {
        key: 'occurrences',
        noun: ['ocorrência aberta sem resposta', 'ocorrências abertas sem resposta'],
        query: UNANSWERED_INBOX_QUERY,
    },
    reservations: { key: 'reservations', noun: ['reserva pendente', 'reservas pendentes'] },
};

export function syndicPending(id: string, counts: PendingCounts | null): NavPending | null {
    const entry = SYNDIC_PENDING[id];
    if (!entry || !counts) return null;
    const count = counts[entry.key];
    if (count <= 0) return null;
    return { count, description: `${count} ${entry.noun[count === 1 ? 0 : 1]}`, query: entry.query };
}
