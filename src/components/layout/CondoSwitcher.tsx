import { useEffect, useId, useRef, useState, type FocusEvent as ReactFocusEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Check, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Tooltip } from '@/components/ui/Tooltip';
import { useAuth } from '../../contexts/AuthContext';
import { useCondo } from '../../contexts/CondoContext';
import { ROLE_LABELS, destinationForRole, panelMemberships } from '../../lib/roles';

/** Iniciais do nome do condomínio ("Residencial Jardim" → "RJ"), sem palavras curtas como "das". */
function condoInitials(name: string) {
    const words = name.split(/\s+/).filter((w) => w.length > 2 || /^[A-ZÀ-Ý0-9]/.test(w));
    const letters = (words.length > 0 ? words : [name]).map((w) => w[0]).join('');
    return letters.slice(0, 2).toUpperCase();
}

export interface CondoSwitcherProps {
    /**
     * `header` (padrão): botão compacto do header, só quando há outro condomínio para trocar.
     * `sidebar`: topo do menu lateral (FRONT #60), sempre visível, com iniciais, nome e `detail`.
     */
    variant?: 'header' | 'sidebar';
    /** Menu recolhido: só as iniciais, com o nome na dica. */
    collapsed?: boolean;
    /** Linha abaixo do nome no menu lateral (ex.: "48 unidades · 2 blocos"). */
    detail?: string;
}

/**
 * Condomínio ativo e troca entre os condomínios que abrem o painel (CONDOMINUS#90). Com um só, o
 * menu lateral mostra o nome sem botão (não há para onde trocar) e o header não mostra nada.
 */
export function CondoSwitcher({ variant = 'header', collapsed = false, detail }: CondoSwitcherProps) {
    const { memberships: allMemberships } = useAuth();
    const memberships = panelMemberships(allMemberships);
    const { activeCondoId, activeMembership, setActiveCondoId } = useCondo();
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const menuId = useId();

    useEffect(() => {
        if (!open) return;
        function handleClickOutside(event: MouseEvent) {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [open]);

    if (!activeMembership) return null;
    const canSwitch = memberships.length > 1;
    if (variant === 'header' && !canSwitch) return null;

    function handleSelect(condominiumId: string) {
        setOpen(false);
        if (condominiumId === activeCondoId) return;
        const membership = memberships.find((m) => m.condominiumId === condominiumId);
        if (!membership) return;
        setActiveCondoId(membership.condominiumId);
        navigate(destinationForRole(membership.role), { replace: true });
    }

    function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
        if (event.key === 'Escape' && open) {
            setOpen(false);
            buttonRef.current?.focus();
        }
    }

    function handleBlur(event: ReactFocusEvent<HTMLDivElement>) {
        const next = event.relatedTarget as Node | null;
        if (open && next && !containerRef.current?.contains(next)) setOpen(false);
    }

    const name = activeMembership.condominiumName;
    const sidebar = variant === 'sidebar';

    const identity = sidebar ? (
        <>
            <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-caption font-semibold text-primary-foreground"
            >
                {condoInitials(name)}
            </span>
            {!collapsed && (
                <span className="flex min-w-0 flex-1 flex-col text-left">
                    <span className="line-clamp-2 text-body-sm font-semibold break-words text-foreground" title={name}>
                        <span className="sr-only">Condomínio </span>
                        {name}
                    </span>
                    {detail && ' '}
                    {detail && <span className="truncate text-caption text-muted-foreground">{detail}</span>}
                </span>
            )}
        </>
    ) : (
        <>
            <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                <Building2 size={16} />
            </span>
            <span className="hidden min-w-0 text-left sm:block">
                <span className="block max-w-36 truncate text-caption font-semibold text-foreground">{name}</span>
                <span className="block text-caption text-muted-foreground">{ROLE_LABELS[activeMembership.role]}</span>
            </span>
        </>
    );

    if (!canSwitch) {
        // Só o nome, sem ação: nada a focar. Recolhido, as iniciais têm o nome (role="img") e a dica no hover.
        return collapsed ? (
            <Tooltip side="right" content={detail ? `${name} · ${detail}` : name}>
                <span role="img" aria-label={`Condomínio ${name}`} className="flex h-10 w-full items-center justify-center rounded-md">
                    {identity}
                </span>
            </Tooltip>
        ) : (
            <div className="flex min-h-10 min-w-0 flex-1 items-center gap-3 px-1">{identity}</div>
        );
    }

    const trigger = (
        <button
            ref={buttonRef}
            type="button"
            onClick={() => setOpen((v) => !v)}
            // Expandido no menu, o nome visível já é o nome do botão; "Trocar condomínio" vai como descrição.
            aria-label={sidebar && !collapsed ? undefined : `Condomínio ${name}. Trocar condomínio`}
            aria-description={sidebar && !collapsed ? 'Trocar condomínio' : undefined}
            aria-haspopup="true"
            aria-expanded={open}
            aria-controls={open ? menuId : undefined}
            className={cn(
                'flex cursor-pointer items-center gap-2 rounded-md transition-colors duration-150 hover:bg-accent',
                sidebar
                    ? cn('min-h-11 w-full gap-3 lg:min-h-10', collapsed ? 'justify-center' : 'px-1 py-1')
                    : 'min-h-11 border border-border px-2 py-1',
            )}
        >
            {identity}
            {!collapsed && <ChevronsUpDown size={16} aria-hidden="true" className="shrink-0 text-muted-foreground" />}
        </button>
    );

    return (
        <div className={cn('relative', sidebar && 'min-w-0 flex-1')} ref={containerRef} onKeyDown={handleKeyDown} onBlur={handleBlur}>
            {collapsed ? (
                <Tooltip side="right" content={`${name} · trocar condomínio`}>
                    {trigger}
                </Tooltip>
            ) : (
                trigger
            )}

            {open && (
                <div
                    id={menuId}
                    className={cn(
                        'absolute mt-2 w-64 rounded-xl border border-border bg-card py-2 shadow-md z-dropdown',
                        sidebar ? 'left-0' : 'right-0',
                    )}
                >
                    <p className="px-3 pb-1 text-overline text-muted-foreground">Trocar condomínio</p>
                    {memberships.map((m) => {
                        const selected = m.condominiumId === activeCondoId;
                        return (
                            <button
                                key={m.id}
                                type="button"
                                onClick={() => handleSelect(m.condominiumId)}
                                aria-current={selected ? 'true' : undefined}
                                className={cn(
                                    'flex min-h-11 w-full cursor-pointer items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-accent',
                                    selected && 'bg-primary-soft',
                                )}
                            >
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-caption font-semibold text-foreground">{m.condominiumName}</span>
                                    <span className="block text-caption text-muted-foreground">{ROLE_LABELS[m.role]}</span>
                                </span>
                                {selected && <Check size={16} aria-hidden="true" className="shrink-0 text-primary" />}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
