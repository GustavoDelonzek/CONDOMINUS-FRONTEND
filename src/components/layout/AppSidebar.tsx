import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { MoreHorizontal, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { cn } from '@/lib/utils';
import { IconButton } from '@/components/ui/IconButton';
import { Sheet, SheetBody, SheetContent, SheetHeader } from '@/components/ui/Sheet';
import { Tooltip } from '@/components/ui/Tooltip';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import type { NavItem, NavPending, NavSection } from './navigation';
import { sidebarItemClasses } from './sidebarItem';
import { UserMenu } from './UserMenu';
import { useSidebarCollapsed } from './useSidebarCollapsed';

export interface AppSidebarProps {
    /** Seções do menu (FRONT #60); seção sem `label` não tem rótulo (Início). */
    sections: NavSection[];
    activeItem: string;
    /**
     * Itens da barra inferior do celular. Sem a lista, todos os itens vão para a barra; com ela, os
     * outros ficam na folha "Mais" (FRONT #10).
     */
    mobileBarIds?: string[];
    /** Contador de pendências de cada item (só o síndico tem). */
    getPending?: (id: string) => NavPending | null;
    /** Topo do menu (ex.: o condomínio ativo). Sem ele, o logo do Condominus. */
    renderTop?: (collapsed: boolean) => ReactNode;
    /**
     * Espaço logo abaixo do topo para a busca global (⌘K, FRONT #62). Vazio até a busca existir: o
     * menu não mostra um campo que não faz nada.
     */
    search?: ReactNode;
    /** Rodapé antes do usuário (ex.: status do WhatsApp e Configurações). */
    renderFooter?: (collapsed: boolean) => ReactNode;
    /** Fim da folha "Mais" do celular (ex.: status do WhatsApp); recebe quem fecha a folha. */
    renderMoreExtra?: (close: () => void) => ReactNode;
    /** Algo pede atenção dentro do "Mais" (ex.: WhatsApp desconectado): ponto no botão e o motivo no nome. */
    moreAlert?: string | null;
}

function badgeText(count: number) {
    return count > 99 ? '99+' : String(count);
}

function itemHref(item: NavItem, pending: NavPending | null) {
    return pending?.query ? `${item.to}?${pending.query}` : item.to;
}

/**
 * Contador no canto do ícone; quem lê o número é o nome do link. Vem depois do nome do item no DOM
 * e é posto sobre o ícone pelo `className` (absoluto ao link): o texto visível fica "Reservas 2", na
 * mesma ordem do nome "Reservas, 2 reservas pendentes" (WCAG 2.5.3, FRONT #42).
 */
function PendingBadge({ count, className }: { count: number; className?: string }) {
    return (
        <span
            aria-hidden="true"
            className={cn(
                'absolute h-4 min-w-4 rounded-full bg-destructive px-1 text-center text-caption leading-4 font-semibold text-white tabular-nums',
                className,
            )}
        >
            {badgeText(count)}
        </span>
    );
}

function BrandLogo({ collapsed }: { collapsed: boolean }) {
    return (
        <div className={cn('flex min-h-10 min-w-0 flex-1 items-center gap-2', collapsed ? 'justify-center' : 'px-1')}>
            <img src="/logo.png" alt={collapsed ? 'Condominus' : ''} className="size-8 shrink-0 object-contain" />
            {!collapsed && <span className="truncate text-h3 text-foreground">Condominus</span>}
        </div>
    );
}

interface SidebarLinkProps {
    item: NavItem;
    active: boolean;
    collapsed: boolean;
    pending: NavPending | null;
}

/** Item do menu lateral. Recolhido: só o ícone, contador sobre ele e o nome na dica. */
function SidebarLink({ item, active, collapsed, pending }: SidebarLinkProps) {
    const Icon = item.icon;
    return (
        <Tooltip side="right" content={pending ? `${item.label} · ${pending.description}` : item.label} disabled={!collapsed}>
            <Link
                to={itemHref(item, pending)}
                aria-label={pending ? `${item.label}, ${pending.description}` : item.label}
                aria-current={active ? 'page' : undefined}
                className={sidebarItemClasses({ active, collapsed })}
            >
                <Icon size={20} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
                {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                {/* O espaço mantém "Reservas 2" como duas palavras para a checagem de nome. */}
                {pending && ' '}
                {pending &&
                    (collapsed ? (
                        <PendingBadge count={pending.count} className="top-0 right-0 border-2 border-sidebar" />
                    ) : (
                        <span
                            aria-hidden="true"
                            className="h-5 min-w-5 rounded-full bg-destructive px-1 text-center text-caption leading-5 font-semibold text-white tabular-nums"
                        >
                            {badgeText(pending.count)}
                        </span>
                    ))}
            </Link>
        </Tooltip>
    );
}

interface MoreSheetProps {
    open: boolean;
    sections: NavSection[];
    activeItem: string;
    getPending?: (id: string) => NavPending | null;
    onClose: () => void;
    extra?: ReactNode;
}

/** Folha inferior com os itens que não cabem na barra do celular, nas mesmas seções do menu. */
function MoreSheet({ open, sections, activeItem, getPending, onClose, extra }: MoreSheetProps) {
    return (
        <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
            <SheetContent side="bottom" aria-describedby={undefined} className="md:hidden" overlayClassName="md:hidden">
                <SheetHeader title="Mais opções" className="border-b-0 pb-2 sm:pb-2" />
                <SheetBody className="flex flex-col gap-4 px-4 pt-0 pb-4 sm:px-4 sm:pt-0 sm:pb-4">
                    {sections.map((section, index) => (
                        <div key={section.label ?? index} className="flex flex-col gap-1">
                            {section.label && (
                                <p aria-hidden="true" className="px-3 text-overline text-muted-foreground">
                                    {section.label}
                                </p>
                            )}
                            <ul aria-label={section.label} className="flex flex-col">
                                {section.items.map((item) => {
                                    const isActive = item.id === activeItem;
                                    const Icon = item.icon;
                                    const pending = getPending?.(item.id) ?? null;
                                    return (
                                        <li key={item.id}>
                                            <Link
                                                to={itemHref(item, pending)}
                                                onClick={onClose}
                                                aria-label={pending ? `${item.label}, ${pending.description}` : undefined}
                                                aria-current={isActive ? 'page' : undefined}
                                                className={cn(sidebarItemClasses({ active: isActive }), 'h-12')}
                                            >
                                                <Icon size={20} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
                                                <span className="flex-1 truncate">{item.label}</span>
                                                {pending && ' '}
                                                {pending && (
                                                    <span
                                                        aria-hidden="true"
                                                        className="h-5 min-w-5 rounded-full bg-destructive px-1 text-center text-caption leading-5 font-semibold text-white tabular-nums"
                                                    >
                                                        {badgeText(pending.count)}
                                                    </span>
                                                )}
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    ))}
                    {extra && <div className="border-t border-border pt-4">{extra}</div>}
                </SheetBody>
            </SheetContent>
        </Sheet>
    );
}

/**
 * Menu principal do `AppShell` (FRONT #44, #60). A partir de `md`, lateral: topo (condomínio ou logo)
 * com o botão de recolher, seções com rótulo e rodapé (status do WhatsApp, Configurações, usuário).
 * Em `lg+` a pessoa escolhe entre expandido (248 px) e recolhido (64 px, só ícones com dica), pelo
 * botão ou pela tecla "["; a escolha fica salva. Entre `md` e `lg`, sempre recolhido. Abaixo de `md`,
 * barra inferior com "Mais" (folha inferior) quando os itens não cabem.
 */
export function AppSidebar({
    sections,
    activeItem,
    mobileBarIds,
    getPending,
    renderTop,
    search,
    renderFooter,
    renderMoreExtra,
    moreAlert,
}: AppSidebarProps) {
    const isDesktop = useMediaQuery('(min-width: 1024px)');
    const [preferCollapsed, toggleCollapsed] = useSidebarCollapsed(isDesktop);
    const collapsed = !isDesktop || preferCollapsed;
    const [moreOpen, setMoreOpen] = useState(false);

    const items = sections.flatMap((section) => section.items);
    const barItems = mobileBarIds ? items.filter((item) => mobileBarIds.includes(item.id)) : items;
    const moreSections = mobileBarIds
        ? sections
              .map((section) => ({ ...section, items: section.items.filter((item) => !mobileBarIds.includes(item.id)) }))
              .filter((section) => section.items.length > 0)
        : [];
    const moreIsActive = moreSections.some((section) => section.items.some((item) => item.id === activeItem));
    const toggleLabel = collapsed ? 'Expandir menu' : 'Recolher menu';

    return (
        <>
            <aside
                className={cn(
                    'sticky top-0 z-header hidden h-screen shrink-0 flex-col gap-2 border-r border-sidebar-border bg-sidebar p-3 md:flex print:hidden',
                    // Recolhido abaixo de `lg` (tablet), 8 px de respiro: os itens ficam com 48 px de largura, acima dos 44 px (§1 regra 7).
                    collapsed ? 'w-16 px-2 lg:px-3' : 'w-62',
                )}
            >
                <div className={cn('flex items-center gap-1', collapsed && 'flex-col gap-2')}>
                    {renderTop ? renderTop(collapsed) : <BrandLogo collapsed={collapsed} />}
                    {isDesktop && (
                        <Tooltip side="right" content={`${toggleLabel} ( [ )`}>
                            <IconButton
                                size="sm"
                                aria-label={toggleLabel}
                                aria-keyshortcuts="["
                                aria-expanded={!collapsed}
                                onClick={toggleCollapsed}
                                icon={collapsed ? <PanelLeftOpen size={20} strokeWidth={1.75} /> : <PanelLeftClose size={20} strokeWidth={1.75} />}
                                className="shrink-0"
                            />
                        </Tooltip>
                    )}
                </div>

                {search}

                {/* A margem negativa com o mesmo padding deixa o anel de foco aparecer inteiro dentro da rolagem. */}
                <nav aria-label="Menu principal" className="-m-1 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-1">
                    {sections.map((section, index) => (
                        <div key={section.label ?? index} className="flex flex-col gap-1">
                            {section.label &&
                                (collapsed ? (
                                    <hr aria-hidden="true" className="mx-auto my-1 w-6 border-sidebar-border" />
                                ) : (
                                    <p aria-hidden="true" className="px-3 pt-2 text-overline text-muted-foreground">
                                        {section.label}
                                    </p>
                                ))}
                            <ul aria-label={section.label} className="flex flex-col gap-1">
                                {section.items.map((item) => (
                                    <li key={item.id}>
                                        <SidebarLink
                                            item={item}
                                            active={item.id === activeItem}
                                            collapsed={collapsed}
                                            pending={getPending?.(item.id) ?? null}
                                        />
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </nav>

                <div className="flex flex-col gap-1 border-t border-sidebar-border pt-3">
                    {renderFooter?.(collapsed)}
                    <UserMenu variant="sidebar" collapsed={collapsed} />
                </div>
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
                        <Link
                            key={item.id}
                            to={itemHref(item, pending)}
                            aria-label={pending ? `${item.label}, ${pending.description}` : undefined}
                            aria-current={isActive ? 'page' : undefined}
                            className={`relative flex flex-col items-center justify-center gap-1 flex-1 min-w-0 cursor-pointer rounded-lg transition-colors duration-150 ${
                                isActive ? 'text-sidebar-active-fg' : 'text-sidebar-icon'
                            }`}
                        >
                            <Icon size={20} strokeWidth={isActive ? 2.5 : 1.75} aria-hidden="true" />
                            <span className={`text-caption leading-none truncate max-w-full ${isActive ? 'font-semibold' : 'font-medium'}`}>
                                {item.label}
                            </span>
                            {pending && ' '}
                            {pending && <PendingBadge count={pending.count} className="top-1 left-1/2 ml-1" />}
                            {isActive && <span aria-hidden="true" className="absolute bottom-0 w-8 h-1 bg-brand rounded-t-full" />}
                        </Link>
                    );
                })}

                {moreSections.length > 0 && (
                    <button
                        type="button"
                        aria-haspopup="dialog"
                        aria-expanded={moreOpen}
                        aria-label={moreAlert ? `Mais, ${moreAlert}` : undefined}
                        onClick={() => setMoreOpen(true)}
                        className={`relative flex flex-col items-center justify-center gap-1 flex-1 min-w-0 cursor-pointer rounded-lg transition-colors duration-150 ${
                            moreIsActive ? 'text-sidebar-active-fg' : 'text-sidebar-icon'
                        }`}
                    >
                        <MoreHorizontal size={20} strokeWidth={moreIsActive ? 2.5 : 1.75} aria-hidden="true" />
                        <span className={`text-caption leading-none ${moreIsActive ? 'font-semibold' : 'font-medium'}`}>Mais</span>
                        {moreAlert && (
                            <span aria-hidden="true" className="absolute top-2 left-1/2 ml-2 size-2 rounded-full bg-danger-accent ring-2 ring-sidebar" />
                        )}
                        {moreIsActive && <span aria-hidden="true" className="absolute bottom-0 w-8 h-1 bg-brand rounded-t-full" />}
                    </button>
                )}
            </nav>

            {moreSections.length > 0 && (
                <MoreSheet
                    open={moreOpen}
                    sections={moreSections}
                    activeItem={activeItem}
                    getPending={getPending}
                    onClose={() => setMoreOpen(false)}
                    extra={renderMoreExtra?.(() => setMoreOpen(false))}
                />
            )}
        </>
    );
}
