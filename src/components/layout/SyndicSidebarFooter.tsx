import { Link } from 'react-router-dom';
import { Settings } from 'lucide-react';
import { Tooltip } from '@/components/ui/Tooltip';
import { SidebarWhatsAppStatus } from './SidebarWhatsAppStatus';
import { sidebarItemClasses } from './sidebarItem';

interface SyndicSidebarFooterProps {
    collapsed: boolean;
    onWhatsAppPage: boolean;
}

/**
 * Rodapé do menu do síndico (FRONT #60): status do WhatsApp e Configurações; o usuário vem depois,
 * pelo `AppSidebar`. O painel ainda não tem uma tela de configurações própria: as que existem (número
 * do WhatsApp e "Avisar-me de novas ocorrências") ficam na tela do WhatsApp, então o item leva para lá.
 */
export function SyndicSidebarFooter({ collapsed, onWhatsAppPage }: SyndicSidebarFooterProps) {
    return (
        <>
            <SidebarWhatsAppStatus collapsed={collapsed} active={onWhatsAppPage} />
            <Tooltip side="right" content="Configurações" disabled={!collapsed}>
                <Link to="/syndic/whatsapp" aria-label="Configurações" className={sidebarItemClasses({ collapsed })}>
                    <Settings size={20} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
                    {!collapsed && <span className="flex-1 truncate">Configurações</span>}
                </Link>
            </Tooltip>
        </>
    );
}
