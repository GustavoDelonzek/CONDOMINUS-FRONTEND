import { useRef, type MouseEvent, type ReactNode } from 'react';
import { AppSidebar, type AppSidebarProps } from './AppSidebar';

export interface AppShellProps extends AppSidebarProps {
    /** O `AppHeader` do painel. */
    header: ReactNode;
    /** Conteúdo flutuante fora da área de scroll (ex.: `PendingAlerts`). */
    overlay?: ReactNode;
    children: ReactNode;
}

const CONTENT_ID = 'conteudo';

/**
 * Moldura única dos painéis do síndico e do admin (docs/design-system.md §9.1, FRONT #44): menu
 * lateral a partir de `md` (expandido ou recolhido, FRONT #60), barra inferior no celular, header
 * fixo e uma só área de scroll para a página. Os painéis só mudam os itens, o topo e o rodapé do menu
 * e o header. Alerta persistente do sistema (WhatsApp desconectado) fica no rodapé do menu, não num
 * banner sobre a página.
 *
 * O primeiro foco da página é "Pular para o conteúdo" (WCAG 2.4.1): escondido até receber o foco,
 * leva o teclado direto à área da página, sem passar pelo menu e pelo header.
 */
export function AppShell({ header, overlay, children, ...sidebar }: AppShellProps) {
    const contentRef = useRef<HTMLDivElement>(null);

    // Foca a área em vez de navegar para `#conteudo`: o hash entraria na URL do React Router.
    function skipToContent(event: MouseEvent<HTMLAnchorElement>) {
        event.preventDefault();
        contentRef.current?.focus();
    }

    return (
        <div className="flex flex-col md:flex-row h-screen overflow-hidden bg-background print:block print:h-auto print:overflow-visible print:bg-white">
            <a
                href={`#${CONTENT_ID}`}
                onClick={skipToContent}
                className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-toast focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-md focus:border focus:border-border focus:bg-card focus:px-4 focus:text-body-sm focus:font-medium focus:text-primary focus:shadow-md"
            >
                Pular para o conteúdo
            </a>
            <AppSidebar {...sidebar} />
            <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden pb-16 md:pb-0 print:block print:overflow-visible print:pb-0">
                {header}
                <div
                    ref={contentRef}
                    id={CONTENT_ID}
                    tabIndex={-1}
                    className="flex-1 min-h-0 overflow-y-auto print:overflow-visible"
                >
                    {children}
                </div>
            </main>
            {overlay}
        </div>
    );
}
