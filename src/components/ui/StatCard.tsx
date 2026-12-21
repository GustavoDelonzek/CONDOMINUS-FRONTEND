import { lazy, Suspense, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card } from './Card';
import { Skeleton } from './Skeleton';
import { softToneClasses, type Tone } from './badgeVariants';

// Sob demanda: o recharts só baixa quando um card tem sparkline.
const Sparkline = lazy(() => import('./Sparkline'));

/** Variação contra o período anterior (docs/design-system.md §8.4). Monte com `kpiDelta` (`@/lib/kpiDelta`). */
export interface StatDelta {
    /** Texto visível ("18% vs. 30 dias anteriores"; sem dado anterior: "— vs. 30 dias anteriores"). */
    label: string;
    /** O sentido, não o sinal: `success` melhorou, `danger` piorou, `neutral` sem julgamento. */
    tone?: Tone;
    /** Seta antes do texto: subiu, caiu ou ficou igual. Sem `direction`, sem seta. */
    direction?: 'up' | 'down' | 'flat';
    /** Frase completa para leitor de tela ("Queda de 18% em relação aos 30 dias anteriores: melhora"). */
    srLabel?: string;
}

const deltaIcons = { up: ArrowUp, down: ArrowDown, flat: Minus };

export interface StatCardProps {
    /** Rótulo do número ("Ocorrências abertas"). */
    label: ReactNode;
    /** O número ou valor. Em `size="md"` usa `text-display` com `tabular-nums`. */
    value: ReactNode;
    /** Ícone lucide (20 px, traço 1,75: passe `strokeWidth={1.75}`); fica `aria-hidden` num círculo do tom. */
    icon?: ReactNode;
    /** Tom do círculo do ícone (§3.3). Padrão: `brand`. */
    tone?: Tone;
    /** Linha de apoio abaixo do valor ("2 em andamento"). */
    detail?: ReactNode;
    /** Variação contra o período anterior, com o tom que dá o sentido (ex.: `success` para melhora). */
    delta?: StatDelta;
    /**
     * Série diária do período (do dia mais antigo ao de hoje), desenhada como sparkline sem eixos e
     * `aria-hidden` abaixo do valor. Só em `size="md"`; com menos de 2 dias com dado, não aparece.
     */
    sparkline?: (number | null)[];
    /** Enquanto carrega: skeleton no lugar do valor e do detalhe. */
    loading?: boolean;
    /**
     * `md` (padrão): KPI, com o valor em destaque. `sm`: dado de um detalhe (categoria, data, horário),
     * com o ícone à esquerda e o valor em `text-h3`.
     */
    size?: 'sm' | 'md';
    /** O card inteiro vira link (ex.: KPI que abre a lista filtrada). */
    to?: string;
    /** Card dentro de outra superfície branca (painel de detalhe): sem sombra. */
    flat?: boolean;
    className?: string;
}

const deltaToneClasses: Record<Tone, string> = {
    neutral: 'text-neutral-soft-foreground',
    brand: 'text-brand-soft-foreground',
    success: 'text-success-soft-foreground',
    warning: 'text-warning-soft-foreground',
    danger: 'text-danger-soft-foreground',
    info: 'text-info-soft-foreground',
};

function DeltaLine({ delta }: { delta: StatDelta }) {
    const Icon = delta.direction ? deltaIcons[delta.direction] : null;
    return (
        <span
            className={cn(
                'flex items-center gap-1 text-caption font-medium',
                deltaToneClasses[delta.tone ?? 'neutral'],
            )}
        >
            {Icon && <Icon aria-hidden="true" className="size-3 shrink-0" strokeWidth={2} />}
            <span aria-hidden={delta.srLabel ? true : undefined}>{delta.label}</span>
            {delta.srLabel && <span className="sr-only">{delta.srLabel}</span>}
        </span>
    );
}

/**
 * Número ou dado em destaque dentro de um `Card` (docs/design-system.md §8). Substitui o antigo
 * `MetricCard` e os cards de informação copiados em Ocorrências e Reservas.
 */
export function StatCard({
    label,
    value,
    icon,
    tone = 'brand',
    detail,
    delta,
    sparkline,
    loading = false,
    size = 'md',
    to,
    flat,
    className,
}: StatCardProps) {
    const showSparkline = !!sparkline && sparkline.filter((value) => value !== null).length >= 2;

    const iconCircle = icon && (
        <span
            aria-hidden="true"
            className={cn(
                'flex size-10 shrink-0 items-center justify-center rounded-full [&_svg]:size-5',
                softToneClasses[tone],
            )}
        >
            {icon}
        </span>
    );

    const body =
        size === 'sm' ? (
            <div className="flex items-center gap-4">
                {iconCircle}
                <div className="flex min-w-0 flex-col gap-1">
                    <span className="text-caption font-medium text-muted-foreground">{label}</span>
                    {loading ? (
                        <Skeleton className="h-6 w-32" />
                    ) : (
                        <span className="text-h3 break-words text-foreground">{value}</span>
                    )}
                    {detail && !loading && <span className="text-caption text-muted-foreground">{detail}</span>}
                </div>
            </div>
        ) : (
            <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                    {iconCircle}
                    <span className="text-body-sm font-medium text-muted-foreground">{label}</span>
                </div>
                {loading ? (
                    <Skeleton className="h-9 w-20" />
                ) : (
                    <span className="text-display text-foreground tabular-nums">{value}</span>
                )}
                {!loading && sparkline && showSparkline && (
                    <Suspense fallback={<div className="h-8 print:hidden" />}>
                        <Sparkline data={sparkline} />
                    </Suspense>
                )}
                {loading ? (
                    <Skeleton className="h-4 w-40" />
                ) : (
                    (detail || delta) && (
                        <div className="flex flex-col gap-1">
                            {delta && <DeltaLine delta={delta} />}
                            {detail && <span className="text-caption text-muted-foreground">{detail}</span>}
                        </div>
                    )
                )}
            </div>
        );

    const padding = size === 'sm' ? 'sm' : 'md';

    if (to) {
        return (
            <Card padding="none" flat={flat} className={className}>
                <Link
                    to={to}
                    className={cn(
                        'block h-full p-4 transition-colors duration-150 hover:bg-accent motion-reduce:transition-none',
                        size === 'md' && 'md:p-6',
                    )}
                >
                    {body}
                </Link>
            </Card>
        );
    }

    return (
        <Card padding={padding} flat={flat} className={className}>
            {body}
        </Card>
    );
}
