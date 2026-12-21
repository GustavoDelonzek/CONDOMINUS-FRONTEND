import type { ReactNode } from 'react';
import { CondoSwitcher } from './CondoSwitcher';
import { UserMenu } from './UserMenu';

export interface AppHeaderProps {
    /** Nome da página no caminho "Início / Página" (no celular, ao lado do logo). Não é heading: o `h1` vem do `PageHeader`. */
    title: string;
    /** Ações do painel antes do menu do usuário (ex.: "Voltar ao painel administrativo"). */
    actions?: ReactNode;
}

/**
 * Header do `AppShell` (FRONT #44): caminho da página e ações do painel. No celular (sem menu lateral)
 * traz também a troca de condomínio e o menu do usuário; a partir de `md` os dois ficam no menu
 * lateral (FRONT #60). Nome, papel e iniciais vêm do usuário logado (`UserMenu`), nunca de valor fixo.
 */
export function AppHeader({ title, actions }: AppHeaderProps) {
    return (
        <header className="print:hidden min-h-14 px-4 md:px-8 py-2 flex items-center justify-between gap-3 border-b border-border bg-card shrink-0 sticky top-0 z-header">
            <nav aria-label="Navegação estrutural" className="hidden sm:block text-body-sm font-medium text-muted-foreground">
                Início <span aria-hidden="true" className="mx-2">/</span>{' '}
                <span className="text-brand" aria-current="page">{title}</span>
            </nav>

            <div className="sm:hidden flex items-center gap-2 min-w-0">
                <img src="/logo.png" alt="" className="w-8 h-8 object-contain shrink-0" />
                <p className="text-h3 text-foreground truncate">{title}</p>
            </div>

            {/* Condomínio e usuário ficam no menu lateral a partir de md (FRONT #60); aqui, só no celular. */}
            <div className="flex items-center gap-2 md:gap-4 shrink-0">
                <div className="hidden sm:block md:hidden">
                    <CondoSwitcher />
                </div>
                {actions}
                <div className="md:hidden">
                    <UserMenu />
                </div>
            </div>
        </header>
    );
}
