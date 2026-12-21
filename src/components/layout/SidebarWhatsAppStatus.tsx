import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { accentToneClasses } from '@/components/ui/badgeVariants';
import { Tooltip } from '@/components/ui/Tooltip';
import { isWhatsAppDropped, useWhatsAppConnection } from '../../contexts/WhatsAppConnectionContext';
import { useNow } from '../../hooks/useDebouncedValue';
import { formatAge, formatDateTime } from '../../lib/format';
import { WHATSAPP_CONNECTION, type WhatsAppConnectionView } from '../../lib/status';
import { sidebarItemClasses } from './sidebarItem';

const WHATSAPP_PATH = '/syndic/whatsapp';

interface SidebarWhatsAppStatusProps {
    /** Menu recolhido: só a bolinha, com dica. */
    collapsed?: boolean;
    /** A página do WhatsApp está aberta: o item fica marcado e o "Reconectar" some. */
    active?: boolean;
    onNavigate?: () => void;
}

/** Rótulo do estado que não é "caiu" (conectado, não configurado, conectando). */
function viewOf(status: string, connected: boolean): WhatsAppConnectionView {
    if (connected) return 'open';
    return status in WHATSAPP_CONNECTION ? (status as WhatsAppConnectionView) : 'not_configured';
}

/**
 * Estado do WhatsApp no rodapé do menu (FRONT #60), no lugar do banner fixo do topo
 * (CONDOMINUS#47). Conectado é um item com a bolinha verde que leva à tela do WhatsApp. Caído é um
 * bloco `danger` com há quanto tempo e "Reconectar". O ponto é decorativo: o texto (ou o nome, no
 * menu recolhido) diz o estado (§1, regra 6).
 */
export function SidebarWhatsAppStatus({ collapsed = false, active = false, onNavigate }: SidebarWhatsAppStatusProps) {
    const { whatsapp } = useWhatsAppConnection();
    const now = useNow();

    // Até o primeiro resumo chegar não há o que dizer; o rodapé não pisca um estado provisório.
    if (!whatsapp) return null;

    if (isWhatsAppDropped(whatsapp)) {
        const age = formatAge(whatsapp.disconnected_since, now);
        if (collapsed) {
            return (
                <Tooltip side="right" content={`WhatsApp desconectado ${age} · Reconectar`}>
                    <Link
                        to={WHATSAPP_PATH}
                        onClick={onNavigate}
                        aria-label={`WhatsApp desconectado ${age}, reconectar`}
                        aria-current={active ? 'page' : undefined}
                        className="flex h-11 w-full items-center justify-center rounded-md bg-danger-soft lg:h-10 transition-colors duration-150 hover:bg-danger-soft/70"
                    >
                        <span aria-hidden="true" className={cn('size-3 rounded-full', accentToneClasses.danger)} />
                    </Link>
                </Tooltip>
            );
        }
        // role="status": quando a conexão cai com o painel aberto, o leitor de tela anuncia o bloco.
        return (
            <div role="status" className="flex flex-col gap-1 rounded-md border border-danger-accent bg-danger-soft p-3 text-caption">
                <p className="flex items-center gap-2 font-semibold text-danger-soft-foreground">
                    <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', accentToneClasses.danger)} />
                    WhatsApp desconectado
                </p>
                <p className="text-foreground">
                    O bot não responde aos moradores{' '}
                    <time dateTime={whatsapp.disconnected_since} title={`Desde ${formatDateTime(whatsapp.disconnected_since)}`}>
                        {age}
                    </time>
                    .
                </p>
                {!active && (
                    <Link
                        to={WHATSAPP_PATH}
                        onClick={onNavigate}
                        className="inline-flex min-h-11 items-center self-start font-semibold md:min-h-8 text-danger-soft-foreground underline underline-offset-2 hover:no-underline"
                    >
                        Reconectar
                    </Link>
                )}
            </div>
        );
    }

    const view = viewOf(whatsapp.status, whatsapp.connected);
    const info = WHATSAPP_CONNECTION[view];
    const label = view === 'open' ? 'WhatsApp conectado' : `WhatsApp: ${info.label.toLowerCase()}`;

    return (
        <Tooltip side="right" content={label} disabled={!collapsed}>
            <Link
                to={WHATSAPP_PATH}
                onClick={onNavigate}
                aria-label={collapsed ? label : undefined}
                aria-current={active ? 'page' : undefined}
                className={sidebarItemClasses({ active, collapsed })}
            >
                {/* Mesma largura do ícone de 20 px, para o texto alinhar com os itens de cima. */}
                <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center">
                    <span className={cn('size-2 rounded-full', accentToneClasses[info.tone])} />
                </span>
                {!collapsed && <span className="flex-1 truncate">{label}</span>}
            </Link>
        </Tooltip>
    );
}
