import type { HTMLAttributes, ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, XCircle, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type AlertTone = 'info' | 'success' | 'warning' | 'danger';

/*
 * Cores do Alert (docs/design-system.md §3.3): fundo `soft`, borda `accent` e título/ícone em
 * `soft-foreground`. O corpo fica em `foreground` (17:1 sobre os fundos `soft`), o título no tom
 * (≥ 4,8:1, a mesma conta da Badge `soft`).
 */
const surfaceClasses: Record<AlertTone, string> = {
    info: 'bg-info-soft border-info-accent/40',
    success: 'bg-success-soft border-success-accent/40',
    warning: 'bg-warning-soft border-warning-accent/40',
    danger: 'bg-danger-soft border-danger-accent/40',
};

const toneTextClasses: Record<AlertTone, string> = {
    info: 'text-info-soft-foreground',
    success: 'text-success-soft-foreground',
    warning: 'text-warning-soft-foreground',
    danger: 'text-danger-soft-foreground',
};

const defaultIcons: Record<AlertTone, LucideIcon> = {
    info: Info,
    success: CheckCircle2,
    warning: AlertTriangle,
    danger: XCircle,
};

export interface AlertProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
    /** Significado (§3.4). Padrão: `info`. */
    tone?: AlertTone;
    /** Frase curta em 600, no tom. Sem título, o corpo vai sozinho. */
    title?: ReactNode;
    /** Ícone lucide; o padrão vem do tom. `false` tira o ícone. */
    icon?: LucideIcon | false;
    /** Ação à direita (ex.: `Button size="sm"`). Sem espaço (celular, Sheet estreito), quebra abaixo do texto. */
    action?: ReactNode;
    /**
     * `inline` (padrão): caixa com raio `rounded-lg`, dentro do conteúdo ou de um formulário.
     * `banner`: faixa de largura total no topo do layout, só com borda de baixo (§9.6).
     */
    variant?: 'inline' | 'banner';
    /**
     * Papel ARIA. `alert` (padrão para `danger`) anuncia na hora; `status` (padrão dos outros tons)
     * anuncia sem interromper; `none` para aviso que já está na tela desde a carga.
     */
    live?: 'alert' | 'status' | 'none';
}

/**
 * Aviso dentro da página, do formulário ou no topo do layout (docs/design-system.md §8 e §9.6).
 * Cor nunca é o único sinal: sempre há ícone e texto.
 */
export function Alert({
    tone = 'info',
    title,
    icon,
    action,
    variant = 'inline',
    live,
    className,
    children,
    ...props
}: AlertProps) {
    const Icon = icon === false ? null : (icon ?? defaultIcons[tone]);
    const role = live ?? (tone === 'danger' ? 'alert' : 'status');
    return (
        <div
            role={role === 'none' ? undefined : role}
            data-slot="alert"
            className={cn(
                'flex gap-3 text-body-sm text-foreground',
                surfaceClasses[tone],
                variant === 'inline'
                    ? cn('items-start rounded-lg border px-4 py-3', action && 'flex-wrap')
                    : 'items-center border-b px-4 py-2 sm:py-3 md:px-8',
                className,
            )}
            {...props}
        >
            {Icon && <Icon size={20} strokeWidth={1.75} aria-hidden="true" className={cn('shrink-0', toneTextClasses[tone])} />}
            {/* Com ação, o texto pede ao menos 192 px: em contêiner estreito (Sheet `sm`, celular) a ação quebra abaixo. */}
            <div className={cn('flex min-w-0 flex-1 flex-col gap-1', action && 'basis-48')}>
                {title && <p className={cn('font-semibold', toneTextClasses[tone])}>{title}</p>}
                {children}
            </div>
            {action && <div className="flex shrink-0 items-center gap-2 self-center">{action}</div>}
        </div>
    );
}
