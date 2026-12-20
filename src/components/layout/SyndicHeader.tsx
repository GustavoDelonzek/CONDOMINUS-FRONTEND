import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { CondoSwitcher } from './CondoSwitcher';
import { UserMenu } from './UserMenu';
import { useAuth } from '../../contexts/AuthContext';
import { hasAdminAccess } from '../../lib/roles';
import { Button } from '@/components/ui/Button';

const PAGE_TITLES: Record<string, string> = {
    dashboard: 'Visão Geral',
    residents: 'Moradores',
    blocks: 'Blocos',
    units: 'Unidades',
    'common-areas': 'Áreas Comuns',
    tickets: 'Ocorrências',
    reservations: 'Reservas',
    announcements: 'Comunicados',
    reports: 'Relatório',
    whatsapp: 'WhatsApp',
};

interface SyndicHeaderProps {
    activeItem?: string;
}

export function SyndicHeader({
    activeItem = 'dashboard',
}: SyndicHeaderProps) {
    const { user } = useAuth();
    const navigate = useNavigate();

    const canBackToMaster = hasAdminAccess(user);
    const title = PAGE_TITLES[activeItem] ?? 'Página não encontrada';

    function handleBackToMaster() {
        navigate('/admin/dashboard');
    }

    return (
        <header className="print:hidden px-4 md:px-8 py-2 flex items-center justify-between gap-3 border-b border-border bg-card shrink-0 sticky top-0 z-header">
            <nav aria-label="Navegação estrutural" className="hidden sm:block text-sm font-medium text-muted-foreground">
                Início <span aria-hidden="true" className="mx-2">/</span>{' '}
                <span className="text-brand" aria-current="page">{title}</span>
            </nav>

            <div className="sm:hidden flex items-center gap-2 min-w-0">
                <img
                    src="/logo.png"
                    alt=""
                    className="w-8 h-8 object-contain shrink-0"
                />
                <p className="text-h3 text-foreground truncate">{title}</p>
            </div>

            <div className="flex items-center gap-2 md:gap-4 shrink-0">
                <div className="hidden sm:block">
                    <CondoSwitcher />
                </div>

                {canBackToMaster && (
                    <Button
                        variant="secondary"
                        onClick={handleBackToMaster}
                        leftIcon={<ArrowLeft aria-hidden="true" />}
                    >
                        <span className="hidden xs:inline">Voltar ao painel administrativo</span>
                        <span className="xs:hidden">Voltar</span>
                    </Button>
                )}

                <UserMenu />
            </div>
        </header>
    );
}
