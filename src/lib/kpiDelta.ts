import type { StatDelta } from '@/components/ui/StatCard';
import { formatDuration } from './format';

/**
 * Qual sentido é bom: `up` (avaliação), `down` (tempo de resposta: cair é bom) ou `none` (volume,
 * sem julgamento). A cor segue o significado, não o sinal (FRONT #51).
 */
export type KpiBetter = 'up' | 'down' | 'none';

/** Como mostrar a diferença quando não há porcentagem (anterior zero) e na avaliação. */
export type KpiKind = 'count' | 'duration' | 'score';

export interface KpiDeltaInput {
    current: number | null;
    /** `undefined` ou `null`: sem dado do período anterior para comparar. */
    previous: number | null | undefined;
    /** Tamanho do período, em dias: "vs. 30 dias anteriores". */
    days: number;
    better: KpiBetter;
    kind?: KpiKind;
}

/** "30 dias anteriores" / "dia anterior", com os artigos para as frases ("aos", "dos"). */
function previousPeriod(days: number) {
    return days === 1
        ? { name: 'dia anterior', to: 'ao dia anterior', of: 'do dia anterior' }
        : { name: `${days} dias anteriores`, to: `aos ${days} dias anteriores`, of: `dos ${days} dias anteriores` };
}

function formatScore(value: number) {
    const points = value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    return `${points} ${value === 1 ? 'ponto' : 'pontos'}`;
}

/** Diferença em porcentagem quando o anterior não é zero; senão, no próprio valor. */
function magnitude(diff: number, previous: number, kind: KpiKind) {
    if (kind === 'score') return formatScore(Math.abs(diff));
    if (previous !== 0) {
        const percent = Math.round((Math.abs(diff) / previous) * 100);
        return percent === 0 ? 'menos de 1%' : `${percent.toLocaleString('pt-BR')}%`;
    }
    return kind === 'duration' ? formatDuration(Math.abs(diff)) : Math.abs(diff).toLocaleString('pt-BR');
}

/**
 * A variação de um KPI contra o período de mesmo tamanho logo antes, pronta para o `delta` do
 * `StatCard`. Sem dado anterior (ou sem valor agora), mostra "—", nunca "0%".
 */
export function kpiDelta({ current, previous, days, better, kind = 'count' }: KpiDeltaInput): StatDelta {
    const period = previousPeriod(days);

    if (current === null || previous === null || previous === undefined) {
        return {
            label: `— vs. ${period.name}`,
            tone: 'neutral',
            srLabel: `Sem dado ${period.of} para comparar`,
        };
    }

    const diff = kind === 'score' ? Math.round((current - previous) * 10) / 10 : current - previous;
    // Tempos de diferença menor que 1 min mostram o mesmo número: são iguais para quem lê.
    const same = diff === 0 || (kind === 'duration' && Math.abs(diff) < 60);
    if (same) {
        return {
            label: `Igual ${period.to}`,
            tone: 'neutral',
            direction: 'flat',
            srLabel: `Igual ${period.to}`,
        };
    }

    const up = diff > 0;
    const amount = magnitude(diff, previous, kind);
    const good = better === 'none' ? null : (better === 'up') === up;
    const judgement = good === null ? '' : good ? ': melhora' : ': piora';

    return {
        label: `${amount} vs. ${period.name}`,
        tone: good === null ? 'neutral' : good ? 'success' : 'danger',
        direction: up ? 'up' : 'down',
        srLabel: `${up ? 'Aumento' : 'Queda'} de ${amount} em relação ${period.to}${judgement}`,
    };
}
