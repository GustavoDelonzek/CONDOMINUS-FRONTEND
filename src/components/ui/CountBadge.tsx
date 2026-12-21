import { cn } from '@/lib/utils';

/*
 * Contador numérico em pílula (docs/design-system.md §8; #58): o número de um item de menu e o do sino.
 *
 * - `tone="neutral"` (padrão): **fila de trabalho** (ocorrências sem resposta, reservas para decidir).
 *   Cinza (`border` com texto `neutral-soft-foreground`, 8,6:1); sobre o item ativo do menu (`active`),
 *   branco com texto da marca (`card` + `primary-soft-foreground`, 7,8:1). Não usa tom de perigo:
 *   esperar resposta não é erro.
 * - `tone="brand"`: **novidade não lida** (sino). Marca sólida com texto branco (5,6:1).
 *
 * O número é decorativo (`aria-hidden`): quem diz o que ele conta é o nome do controle
 * ("Reservas, 2 reservas aguardando sua decisão"). Acima de 99, "99+".
 */

export interface CountBadgeProps {
    count: number;
    tone?: 'neutral' | 'brand';
    /** Sobre o item ativo do menu (fundo `primary-soft`): pílula branca. Só no tom `neutral`. */
    active?: boolean;
    /**
     * `inline` (padrão): no fim da linha, 20 px. `corner`: sobre o canto de um ícone (menu recolhido,
     * barra do celular, sino), 16 px com anel da superfície de baixo: `ring-card` por padrão; sobre
     * outra superfície, troque a cor no `className` (ex. `ring-sidebar`). A posição vem do `className`.
     */
    placement?: 'inline' | 'corner';
    className?: string;
}

function countBadgeText(count: number) {
    return count > 99 ? '99+' : String(count);
}

export function CountBadge({ count, tone = 'neutral', active = false, placement = 'inline', className }: CountBadgeProps) {
    return (
        <span
            aria-hidden="true"
            data-slot="count-badge"
            className={cn(
                'shrink-0 rounded-full text-center text-caption font-semibold tabular-nums',
                placement === 'inline' ? 'h-5 min-w-5 px-1 leading-5' : 'absolute h-4 min-w-4 px-1 leading-4 ring-2 ring-card',
                tone === 'brand'
                    ? 'bg-primary text-primary-foreground'
                    : active
                      ? 'bg-card text-brand-soft-foreground'
                      : 'bg-border text-neutral-soft-foreground',
                className,
            )}
        >
            {countBadgeText(count)}
        </span>
    );
}
