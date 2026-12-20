import { useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { Sheet, SheetBody, SheetContent, SheetHeader } from '@/components/ui/Sheet';
import type { NavItem, NavPending } from './navigation';

export interface AppSidebarProps {
    items: NavItem[];
    activeItem: string;
    /** query: busca da página (sem "?"), ex.: o filtro da caixa de ocorrências de um contador. */
    onNavigate: (id: string, query?: string) => void;
    /**
     * Itens da barra inferior do celular. Sem a lista, todos os itens vão para a barra; com ela, os
     * outros ficam na folha "Mais" (FRONT #10).
     */
    mobileBarIds?: string[];
    /** Contador de pendências de cada item (só o síndico tem). */
    getPending?: (id: string) => NavPending | null;
}

function badgeText(count: number) {
    return count > 99 ? '99+' : String(count);
}

/**
 * Contador no canto do ícone; quem lê o número é o nome do botão. Vem depois do nome do item no DOM
 * e é posto sobre o ícone pelo `className` (absoluto ao botão): o texto visível fica "Reservas 2", na
 * mesma ordem do nome "Reservas, 2 reservas pendentes" (WCAG 2.5.3, FRONT #42).
 */
function PendingBadge({ count, title, className = '' }: { count: number; title: string; className?: string }) {
    return (
        <span
            aria-hidden="true"
            title={title}
            className={`absolute min-w-4 h-4 px-1 rounded-full bg-destructive text-white text-caption font-semibold leading-4 text-center tabular-nums ${className}`}
        >
            {badgeText(count)}
        </span>
    );
}

interface MoreSheetProps {
    open: boolean;
    items: NavItem[];
    activeItem: string;
    onNavigate: (id: string) => void;
    onClose: () => void;
}

/** Folha inferior com os itens que não cabem na barra do celular. */
function MoreSheet({ open, items, activeItem, onNavigate, onClose }: MoreSheetProps) {
    return (
        <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
            <SheetContent side="bottom" aria-describedby={undefined} className="md:hidden" overlayClassName="md:hidden">
                <SheetHeader title="Mais opções" className="border-b-0 pb-2 sm:pb-2" />
                <SheetBody className="px-2 pb-4 pt-0 sm:px-2 sm:pb-4 sm:pt-0">
                    <ul>
                        {items.map((item) => {
                            const isActive = item.id === activeItem;
                            const Icon = item.icon;
                            return (
                                <li key={item.id}>
                                    <button
                                        type="button"
                                        onClick={() => onNavigate(item.id)}
                                        aria-current={isActive ? 'page' : undefined}
                                        className={`w-full min-h-12 px-3 rounded-lg flex items-center gap-3 text-left text-body-sm font-semibold cursor-pointer transition-colors ${
                                            isActive ? 'bg-sidebar-active-bg text-sidebar-active-fg' : 'text-foreground hover:bg-accent'
                                        }`}
                                    >
                                        <Icon size={20} strokeWidth={isActive ? 2.5 : 1.75} aria-hidden="true" />
                                        {item.label}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </SheetBody>
            </SheetContent>
        </Sheet>
    );
}

/**
 * Menu principal do `AppShell` (FRONT #44): lateral a partir de `md` (só ícones com dica até `lg`,
 * ícone e nome em `lg+`) e barra inferior abaixo de `md`, com "Mais" quando os itens não cabem.
 */
export function AppSidebar({ items, activeItem, onNavigate, mobileBarIds, getPending }: AppSidebarProps) {
    const [moreOpen, setMoreOpen] = useState(false);
    const barItems = mobileBarIds ? items.filter((item) => mobileBarIds.includes(item.id)) : items;
    const moreItems = mobileBarIds ? items.filter((item) => !mobileBarIds.includes(item.id)) : [];
    const moreIsActive = moreItems.some((item) => item.id === activeItem);

    function navigateFromMore(id: string) {
        setMoreOpen(false);
        onNavigate(id);
    }

    return (
        <>
            {/* Tablet: ícones com dica no hover/foco. Desktop (lg): ícones com o nome. */}
            <aside className="print:hidden hidden md:flex w-16 lg:w-56 h-screen flex-col items-center lg:items-stretch py-6 lg:px-3 bg-sidebar border-r border-sidebar-border shrink-0 sticky top-0 z-header">
                <div className="mb-8 flex items-center justify-center lg:justify-start gap-2 w-full px-2">
                    <img src="/logo.png" alt="" className="w-10 h-10 object-contain shrink-0" />
                    <span className="hidden lg:inline text-h3 text-foreground">Condominus</span>
                </div>

                <nav aria-label="Menu principal" className="flex-1 flex flex-col items-center lg:items-stretch gap-1 w-full">
                    {items.map((item) => {
                        const isActive = item.id === activeItem;
                        const Icon = item.icon;
                        const pending = getPending?.(item.id) ?? null;

                        return (
                            <button
                                key={item.id}
                                type="button"
                                aria-label={pending ? `${item.label}, ${pending.description}` : item.label}
                                aria-current={isActive ? 'page' : undefined}
                                onClick={() => onNavigate(item.id, pending?.query)}
                                className={`
                relative w-11 lg:w-full h-11 rounded-lg flex items-center justify-center lg:justify-start lg:gap-3 lg:px-3 cursor-pointer
                transition-colors duration-150 group
                ${isActive
                    ? 'bg-sidebar-active-bg text-sidebar-active-fg'
                    : 'text-sidebar-icon hover:bg-sidebar-accent hover:text-foreground'
                  }
              `}
                            >
                                <Icon size={20} strokeWidth={isActive ? 2.5 : 1.75} aria-hidden="true" className="shrink-0" />

                                <span className={`hidden lg:inline flex-1 text-left text-body-sm truncate ${isActive ? 'font-semibold' : 'font-medium'}`}>
                                    {item.label}
                                </span>

                                {/* O espaço mantém "Reservas 2" como duas palavras para a checagem de nome. */}
                                {pending && ' '}
                                {pending && <PendingBadge count={pending.count} title={pending.description} className="top-1 right-1 lg:hidden" />}

                                {pending && (
                                    <span
                                        aria-hidden="true"
                                        title={pending.description}
                                        className="hidden lg:inline-block min-w-5 h-5 px-1 rounded-full bg-destructive text-white text-caption font-semibold leading-5 text-center tabular-nums"
                                    >
                                        {badgeText(pending.count)}
                                    </span>
                                )}

                                <span
                                    aria-hidden="true"
                                    className="
                lg:hidden pointer-events-none absolute left-full ml-3 px-2 py-1
                bg-foreground text-background text-caption rounded-md font-medium
                whitespace-nowrap opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100
                transition-opacity duration-150 shadow-md z-dropdown
              "
                                >
                                    {pending ? `${item.label} (${pending.description})` : item.label}
                                </span>
                            </button>
                        );
                    })}
                </nav>
            </aside>

            <nav
                aria-label="Menu principal"
                /* data-bottom-nav: o toast sobe acima desta barra no celular (index.css, --toast-offset-bottom). */
                data-bottom-nav
                className="print:hidden flex md:hidden fixed bottom-0 left-0 right-0 h-16 bg-sidebar border-t border-sidebar-border items-stretch justify-around px-1 z-header"
            >
                {barItems.map((item) => {
                    const isActive = item.id === activeItem;
                    const Icon = item.icon;
                    const pending = getPending?.(item.id) ?? null;

                    return (
                        <button
                            key={item.id}
                            type="button"
                            aria-label={pending ? `${item.label}, ${pending.description}` : undefined}
                            aria-current={isActive ? 'page' : undefined}
                            onClick={() => onNavigate(item.id, pending?.query)}
                            className={`relative flex flex-col items-center justify-center gap-1 flex-1 min-w-0 cursor-pointer rounded-lg transition-colors duration-150 ${
                                isActive ? 'text-sidebar-active-fg' : 'text-sidebar-icon'
                            }`}
                        >
                            <Icon size={20} strokeWidth={isActive ? 2.5 : 1.75} aria-hidden="true" />
                            <span className={`text-caption leading-none truncate max-w-full ${isActive ? 'font-semibold' : 'font-medium'}`}>
                                {item.label}
                            </span>
                            {pending && ' '}
                            {pending && <PendingBadge count={pending.count} title={pending.description} className="top-1 left-1/2 ml-1" />}
                            {isActive && <span aria-hidden="true" className="absolute bottom-0 w-8 h-1 bg-brand rounded-t-full" />}
                        </button>
                    );
                })}

                {moreItems.length > 0 && (
                    <button
                        type="button"
                        aria-haspopup="dialog"
                        aria-expanded={moreOpen}
                        onClick={() => setMoreOpen(true)}
                        className={`relative flex flex-col items-center justify-center gap-1 flex-1 min-w-0 cursor-pointer rounded-lg transition-colors duration-150 ${
                            moreIsActive ? 'text-sidebar-active-fg' : 'text-sidebar-icon'
                        }`}
                    >
                        <MoreHorizontal size={20} strokeWidth={moreIsActive ? 2.5 : 1.75} aria-hidden="true" />
                        <span className={`text-caption leading-none ${moreIsActive ? 'font-semibold' : 'font-medium'}`}>Mais</span>
                        {moreIsActive && <span aria-hidden="true" className="absolute bottom-0 w-8 h-1 bg-brand rounded-t-full" />}
                    </button>
                )}
            </nav>

            {moreItems.length > 0 && (
                <MoreSheet
                    open={moreOpen}
                    items={moreItems}
                    activeItem={activeItem}
                    onNavigate={navigateFromMore}
                    onClose={() => setMoreOpen(false)}
                />
            )}
        </>
    );
}
