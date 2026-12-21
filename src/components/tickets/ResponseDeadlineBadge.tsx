import { AlarmClock, AlertTriangle, Clock } from 'lucide-react';
import type { ResponseDeadline } from '../../lib/responseDeadline';
import { formatDateTime } from '../../lib/format';
import { Badge } from '@/components/ui/Badge';

const ICONS = {
    on_time: Clock,
    due_soon: AlarmClock,
    overdue: AlertTriangle,
} as const;

/**
 * Prazo da primeira resposta (FRONT #52): ícone e texto ("Responder em 5 h", "Atrasada há 2 h")
 * além do tom, então a cor nunca é o único sinal (§1, regra 6). O leitor de tela ouve a frase
 * completa, com o estado e o prazo.
 */
export function ResponseDeadlineBadge({ deadline, size = 'sm' }: { deadline: ResponseDeadline; size?: 'sm' | 'md' }) {
    const Icon = ICONS[deadline.state];
    return (
        <Badge tone={deadline.tone} size={size} title={`Prazo: ${formatDateTime(deadline.dueAt.toISOString())}`}>
            <Icon aria-hidden="true" />
            <span aria-hidden="true">{deadline.label}</span>
            <span className="sr-only">{deadline.description}.</span>
        </Badge>
    );
}
