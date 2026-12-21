import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { IconButton } from '@/components/ui/IconButton';
import { Kbd } from '@/components/ui/Kbd';
import { Tooltip } from '@/components/ui/Tooltip';
import { sidebarItemClasses } from '../layout/sidebarItem';
import { useGlobalSearch } from './GlobalSearchContext';

const KEYSHORTCUTS = 'Control+K Meta+K';

/**
 * "Buscar… ⌘K" no topo do menu lateral (FRONT #62, protótipo "Menu lateral"): com a cara de campo,
 * mas é um botão que abre a busca global. Recolhido, vira o ícone de lupa com a dica "Buscar (⌘K)",
 * como os itens do menu.
 */
export function SidebarSearchButton({ collapsed }: { collapsed: boolean }) {
    const search = useGlobalSearch();
    if (!search) return null;
    const hint = `Buscar (${search.shortcutLabel})`;

    if (collapsed) {
        return (
            <Tooltip side="right" content={hint}>
                <button
                    type="button"
                    aria-label="Buscar"
                    aria-haspopup="dialog"
                    aria-keyshortcuts={KEYSHORTCUTS}
                    onClick={search.open}
                    className={sidebarItemClasses({ collapsed: true })}
                >
                    <Search size={20} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
                </button>
            </Tooltip>
        );
    }

    return (
        <button
            type="button"
            aria-haspopup="dialog"
            aria-keyshortcuts={KEYSHORTCUTS}
            onClick={search.open}
            className={cn(
                'flex h-11 w-full shrink-0 cursor-pointer items-center gap-2 rounded-md border border-border bg-muted px-3 text-body-sm text-muted-foreground transition-colors duration-150 hover:bg-sidebar-accent lg:h-9',
            )}
        >
            <Search size={16} aria-hidden="true" className="shrink-0" />
            <span className="flex-1 text-left">Buscar…</span>
            <Kbd aria-hidden="true">{search.shortcutLabel}</Kbd>
        </button>
    );
}

/** Lupa no header do celular, onde não há menu lateral nem teclado para o atalho. */
export function HeaderSearchButton({ className }: { className?: string }) {
    const search = useGlobalSearch();
    if (!search) return null;
    return (
        <IconButton
            aria-label="Buscar"
            aria-haspopup="dialog"
            icon={<Search />}
            onClick={search.open}
            className={className}
        />
    );
}
