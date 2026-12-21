import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FilterChipBaseProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-pressed'> {
    children: ReactNode;
    /** Ícone lucide antes do texto (decorativo). */
    icon?: ReactNode;
    ref?: Ref<HTMLButtonElement>;
}

/**
 * Liga e desliga um recorte da lista (ex.: "Sem resposta"): `aria-pressed`, como as abas do
 * `SegmentedTabs`.
 */
interface FilterChipToggleProps extends FilterChipBaseProps {
    pressed: boolean;
    onRemove?: never;
    removeLabel?: never;
}

/**
 * Filtro já aplicado (ex.: "Categoria: Limpeza"): o chip inteiro é o botão que o remove, com o X no
 * fim e o nome acessível de `removeLabel` ("Remover filtro Categoria: Limpeza").
 */
interface FilterChipRemovableProps extends FilterChipBaseProps {
    pressed?: never;
    onRemove: () => void;
    removeLabel: string;
}

export type FilterChipProps = FilterChipToggleProps | FilterChipRemovableProps;

/**
 * Chip de filtro (docs/design-system.md §8 e §9.5, FRONT #63). Pílula com texto `caption` 500:
 * 32 px de altura no desktop e 44 px abaixo de `md` (alvo de toque, §6.4), como o `Button sm`.
 * Ligado ou aplicado: fundo `primary-soft`, borda e texto da marca ("selecionado é sempre marca",
 * §3.4). Desligado: borda `--input` (controle, 3:1) sobre o card.
 */
export function FilterChip({ pressed, onRemove, removeLabel, icon, className, children, onClick, type, ...props }: FilterChipProps) {
    const removable = !!onRemove;
    const active = removable || pressed;
    return (
        <button
            type={type ?? 'button'}
            aria-pressed={removable ? undefined : pressed}
            aria-label={removable ? removeLabel : undefined}
            onClick={removable ? () => onRemove() : onClick}
            className={cn(
                'inline-flex h-11 shrink-0 cursor-pointer items-center gap-1 rounded-full border px-3 text-caption font-medium whitespace-nowrap md:h-8',
                'transition-colors duration-150 motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-50',
                "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
                active
                    ? 'border-brand-accent bg-primary-soft text-brand-soft-foreground hover:border-primary'
                    : 'border-input bg-card text-muted-foreground hover:bg-accent hover:text-foreground',
                className,
            )}
            {...props}
        >
            {icon && <span aria-hidden="true" className="flex">{icon}</span>}
            {children}
            {removable && <X aria-hidden="true" />}
        </button>
    );
}
