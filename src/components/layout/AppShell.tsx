import type { ReactNode } from 'react';
import { AppSidebar, type AppSidebarProps } from './AppSidebar';

export interface AppShellProps extends AppSidebarProps {
    /** O `AppHeader` do painel. */
    header: ReactNode;
    /** Aviso persistente logo abaixo do header (ex.: WhatsApp desconectado). */
    banner?: ReactNode;
    /** Conteúdo flutuante fora da área de scroll (ex.: `PendingAlerts`). */
    overlay?: ReactNode;
    children: ReactNode;
}

/**
 * Moldura única dos painéis do síndico e do admin (docs/design-system.md §9.1, FRONT #44): menu
 * lateral a partir de `md`, barra inferior no celular, header fixo e uma só área de scroll para a
 * página. Os painéis só mudam os itens do menu e o header.
 */
export function AppShell({ header, banner, overlay, children, ...sidebar }: AppShellProps) {
    return (
        <div className="flex flex-col md:flex-row h-screen overflow-hidden bg-background print:block print:h-auto print:overflow-visible print:bg-white">
            <AppSidebar {...sidebar} />
            <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden pb-16 md:pb-0 print:block print:overflow-visible print:pb-0">
                {header}
                {banner}
                <div className="flex-1 min-h-0 overflow-y-auto print:overflow-visible">{children}</div>
            </main>
            {overlay}
        </div>
    );
}
