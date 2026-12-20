import type { ReactNode } from 'react';
import { Check, CheckCircle2, Inbox, Plus, Search, SearchX, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

/**
 * - `first-use`: ainda não existe nada; ensina e oferece a ação de criar (tom da marca).
 * - `no-results`: existe, mas a busca ou o filtro não achou nada; oferece "Limpar filtros" (neutro).
 * - `all-clear`: nada pendente, em tom positivo (ex.: nenhuma ocorrência aberta).
 */
export type EmptyStateVariant = 'first-use' | 'no-results' | 'all-clear';

export interface EmptyStateProps {
    /** Título curto, em sentence case ("Nenhum bloco cadastrado"). */
    title: string;
    /** Uma frase de orientação: o que aparece aqui e como começar. */
    description?: ReactNode;
    variant?: EmptyStateVariant;
    /** Ícone lucide no centro da ilustração. Sem ele, o padrão da variante. */
    icon?: LucideIcon;
    /** Ação principal (ex.: `Button` "Adicionar bloco"), §1.11. */
    action?: ReactNode;
    /** Em `no-results`, mostra o botão que limpa busca e filtros. */
    onClearFilters?: () => void;
    /** Texto do botão de limpar (padrão "Limpar filtros"; "Limpar busca" quando só há busca). */
    clearLabel?: string;
    /** `md` (padrão) para a área de uma lista; `sm` para painel, coluna estreita ou trecho de detalhe. */
    size?: 'sm' | 'md';
    className?: string;
}

const VARIANTS: Record<
    EmptyStateVariant,
    { icon: LucideIcon; badge: LucideIcon; disc: string; ring: string; dot: string; iconTone: string; badgeTone: string }
> = {
    'first-use': {
        icon: Inbox,
        badge: Plus,
        disc: 'fill-primary-soft',
        ring: 'stroke-brand-accent',
        dot: 'fill-brand-accent',
        iconTone: 'text-primary',
        badgeTone: 'bg-primary text-primary-foreground',
    },
    'no-results': {
        icon: SearchX,
        badge: Search,
        disc: 'fill-muted',
        ring: 'stroke-neutral-accent',
        dot: 'fill-neutral-accent',
        iconTone: 'text-muted-foreground',
        badgeTone: 'bg-neutral text-white',
    },
    'all-clear': {
        icon: CheckCircle2,
        badge: Check,
        disc: 'fill-success-soft',
        ring: 'stroke-success-accent',
        dot: 'fill-success-accent',
        iconTone: 'text-success',
        badgeTone: 'bg-success text-white',
    },
};

/**
 * Ilustração leve do estado vazio: disco no tom da variante, órbita tracejada, pontos decorativos,
 * um "prato" branco com o ícone (40 px, traço 1,5, §6.2) e um selo que diz a variante (mais,
 * lupa ou visto; o "mais" só quando há ação de criar). SVG em linha, só com tokens, decorativa (`aria-hidden`): quem informa é o texto.
 */
function EmptyStateIllustration({
    variant,
    icon,
    size,
    badge,
}: {
    variant: EmptyStateVariant;
    icon?: LucideIcon;
    size: 'sm' | 'md';
    badge: boolean;
}) {
    const tone = VARIANTS[variant];
    const Icon = icon ?? tone.icon;
    const BadgeIcon = tone.badge;
    return (
        <div aria-hidden="true" className={cn('relative shrink-0', size === 'md' ? 'size-24' : 'size-20')}>
            <svg viewBox="0 0 96 96" className="absolute inset-0 size-full" focusable="false">
                <circle cx="48" cy="48" r="44" className={tone.disc} />
                <circle
                    cx="48"
                    cy="48"
                    r="38"
                    fill="none"
                    strokeWidth="1.5"
                    strokeDasharray="2 6"
                    strokeLinecap="round"
                    className={tone.ring}
                />
                <circle cx="48" cy="48" r="28" strokeWidth="1" className="fill-card stroke-border" />
                <circle cx="13" cy="26" r="3" className={tone.dot} />
                <circle cx="84" cy="20" r="2" className={tone.dot} />
                <circle cx="20" cy="78" r="2" className={tone.dot} />
            </svg>
            <span className={cn('absolute inset-0 flex items-center justify-center', tone.iconTone)}>
                <Icon className={size === 'md' ? 'size-10' : 'size-8'} strokeWidth={1.5} />
            </span>
            {badge && (
                <span
                    className={cn(
                        'absolute flex size-6 items-center justify-center rounded-full ring-2 ring-card',
                        size === 'md' ? 'bottom-3 right-3' : 'bottom-2 right-2',
                        tone.badgeTone,
                    )}
                >
                    <BadgeIcon size={14} strokeWidth={2.5} />
                </span>
            )}
        </div>
    );
}

/**
 * Estado vazio de lista ou painel (docs/design-system.md §8.4 e §9.10): ilustração, título, uma frase
 * de orientação e a ação principal. Título e orientação ficam num `role="status"`, para o leitor de
 * tela ouvir que a lista ficou vazia depois de uma busca ou de um filtro.
 */
export function EmptyState({
    title,
    description,
    variant = 'first-use',
    icon,
    action,
    onClearFilters,
    clearLabel = 'Limpar filtros',
    size = 'md',
    className,
}: EmptyStateProps) {
    const clear = variant === 'no-results' && onClearFilters && (
        <Button variant="secondary" onClick={onClearFilters}>
            {clearLabel}
        </Button>
    );
    return (
        <div
            className={cn(
                'flex flex-col items-center justify-center px-4 text-center',
                size === 'md' ? 'gap-4 py-12' : 'gap-3 py-8',
                className,
            )}
        >
            {/* O "+" de first-use promete uma ação: sem `action`, a ilustração fica sem selo. */}
            <EmptyStateIllustration variant={variant} icon={icon} size={size} badge={variant !== 'first-use' || !!action} />
            <div role="status" className="flex max-w-sm flex-col items-center gap-1">
                <p className={cn('text-foreground', size === 'md' ? 'text-h3' : 'text-body-sm font-semibold')}>{title}</p>
                {description && <p className="text-body-sm text-muted-foreground">{description}</p>}
            </div>
            {(action || clear) && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                    {action}
                    {clear}
                </div>
            )}
        </div>
    );
}
