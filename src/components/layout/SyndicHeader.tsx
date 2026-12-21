import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppHeader } from './AppHeader';
import { SYNDIC_PAGE_TITLES } from './navigation';
import { useAuth } from '../../contexts/AuthContext';
import { hasAdminAccess } from '../../lib/roles';
import { Button } from '@/components/ui/Button';
import { HeaderSearchButton } from '../search/GlobalSearchButton';
import { NotificationBell } from '../notifications/NotificationBell';

interface SyndicHeaderProps {
    activeItem?: string;
}

/** Header do painel do síndico: o do `AppShell` com a volta ao painel administrativo para quem é admin. */
export function SyndicHeader({ activeItem = 'dashboard' }: SyndicHeaderProps) {
    const { user } = useAuth();
    const navigate = useNavigate();

    return (
        <AppHeader
            title={SYNDIC_PAGE_TITLES[activeItem] ?? 'Página não encontrada'}
            actions={
                <>
                    {/* No celular não há menu lateral nem atalho de teclado: a busca global fica aqui (FRONT #62). */}
                    <HeaderSearchButton className="md:hidden" />
                    <NotificationBell />
                    {hasAdminAccess(user) && (
                        <Button
                            variant="secondary"
                            onClick={() => navigate('/admin/dashboard')}
                            leftIcon={<ArrowLeft aria-hidden="true" />}
                        >
                            {/* No celular, só "Voltar"; o nome completo continua para o leitor de tela. */}
                            <span className="sm:hidden" aria-hidden="true">Voltar</span>
                            <span className="sr-only sm:not-sr-only">Voltar ao painel administrativo</span>
                        </Button>
                    )}
                </>
            }
        />
    );
}
