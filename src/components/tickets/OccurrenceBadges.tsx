import { SignalHigh, SignalLow, SignalMedium } from 'lucide-react';
import type { OccurrencePriority, OccurrenceStatus } from '../../services/occurrenceService';
import { OCCURRENCE_PRIORITY, OCCURRENCE_STATUS } from '../../lib/status';
import { Badge } from '@/components/ui/Badge';

const PRIORITY_ICONS = {
    low: SignalLow,
    medium: SignalMedium,
    high: SignalHigh,
} as const;

/*
 * Status e prioridade da ocorrência no mesmo padrão de `Badge` (FRONT #63, docs/design-system.md
 * §3.4): `soft`, tamanho `sm`, com uma marca à esquerda. O status leva o ponto; a prioridade, o ícone
 * de barras (uma, duas ou três). A marca diferente separa os dois quando têm o mesmo tom (aberta e
 * média são `warning`), e o texto diz o que é cada um (a cor nunca é o único sinal).
 */

export function OccurrenceStatusBadge({ status }: { status: OccurrenceStatus }) {
    const info = OCCURRENCE_STATUS[status];
    return (
        <Badge tone={info.tone} dot>
            {info.label}
        </Badge>
    );
}

/** `withLabel`: "Prioridade alta" por extenso, para quando aparece sozinha (ex.: pendências do Início). */
export function OccurrencePriorityBadge({ priority, withLabel = false }: { priority: OccurrencePriority; withLabel?: boolean }) {
    const info = OCCURRENCE_PRIORITY[priority];
    const Icon = PRIORITY_ICONS[priority];
    return (
        <Badge tone={info.tone}>
            <Icon aria-hidden="true" />
            {withLabel ? (
                `Prioridade ${info.label.toLowerCase()}`
            ) : (
                <>
                    <span className="sr-only">Prioridade </span>
                    {info.label}
                </>
            )}
        </Badge>
    );
}
