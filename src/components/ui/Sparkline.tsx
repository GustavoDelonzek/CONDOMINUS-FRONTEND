import { Area, AreaChart, YAxis } from 'recharts';

export interface SparklineProps {
    /** Um valor por dia, do mais antigo ao mais recente; `null` é dia sem dado (a linha liga os vizinhos). */
    data: (number | null)[];
}

// Cores dos gráficos vêm dos tokens (design-system.md §3.5).
const LINE_COLOR = 'var(--chart-1)';

/**
 * Linha da série diária de um KPI, sem eixos nem tooltip (docs/design-system.md §8.4). É decorativa:
 * o número e a variação do `StatCard` são a informação; por isso fica `aria-hidden`. Carregada sob
 * demanda pelo `StatCard`, para o recharts não entrar no bundle inicial.
 */
export default function Sparkline({ data }: SparklineProps) {
    const points = data.map((value, index) => ({ index, value }));

    return (
        <div aria-hidden="true" className="h-8 w-full print:hidden">
            <AreaChart
                data={points}
                // Decorativa: sem foco nem teclado dentro do aria-hidden (axe, FRONT #42).
                accessibilityLayer={false}
                margin={{ top: 2, right: 2, bottom: 2, left: 2 }}
                responsive
                style={{ width: '100%', height: '100%' }}
            >
                {/* Começa no zero para uma variação pequena não parecer grande. */}
                <YAxis hide domain={[0, 'dataMax']} />
                <Area
                    type="monotone"
                    dataKey="value"
                    stroke={LINE_COLOR}
                    strokeWidth={1.5}
                    fill={LINE_COLOR}
                    fillOpacity={0.08}
                    dot={false}
                    activeDot={false}
                    connectNulls
                    isAnimationActive={false}
                />
            </AreaChart>
        </div>
    );
}
