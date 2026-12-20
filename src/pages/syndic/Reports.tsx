import { useEffect, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { Bar, BarChart, CartesianGrid, LabelList, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertCircle, BarChart3, CheckCircle2, Clock, Printer, Star, Wrench } from 'lucide-react';
import { useCondo } from '../../contexts/CondoContext';
import { describeApiError, fieldErrors } from '../../lib/apiErrors';
import { formatDateTime, formatDuration } from '../../lib/format';
import { getOccurrenceReport, REPORT_MAX_DAYS, type OccurrenceReport, type ReportTime } from '../../services/reportService';
import { CATEGORY_LABELS, type OccurrenceCategory, type OccurrenceStatus } from '../../services/occurrenceService';
import { OCCURRENCE_STATUS } from '../../lib/status';
import { kpiDelta } from '@/lib/kpiDelta';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/PageHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatCard } from '@/components/ui/StatCard';

/** Status in the order of the occurrence's life, not by count. */
const STATUS_ORDER: OccurrenceStatus[] = ['open', 'in_progress', 'resolved', 'closed'];

type Preset = '7' | '30' | '90' | 'custom';

const PRESETS: { value: Preset; label: string }[] = [
    { value: '7', label: '7 dias' },
    { value: '30', label: '30 dias' },
    { value: '90', label: '90 dias' },
    { value: 'custom', label: 'Personalizado' },
];

interface Period {
    from?: string;
    to?: string;
}

/** One series, so one color: the brand blue (identity comes from the axis labels). */
// Cores dos gráficos vêm dos tokens (design-system.md §3.5).
const BAR_COLOR = 'var(--chart-1)';
const AXIS_COLOR = 'var(--muted-foreground)';
const GRID_COLOR = 'var(--border)';
/** Hover band behind the bar: the brand tint of list hover (--accent). */
const CURSOR_COLOR = 'var(--accent)';
/** Width of the charts on paper: the screen width would overflow an A4 page. */
const PRINT_CHART_WIDTH = 640;

function localDate(date: Date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** The last `days` days, today included; `to` is left to the API (today in the condominium). */
function presetPeriod(days: number): Period {
    if (days === 30) return {}; // The API's default period.
    const first = new Date();
    first.setDate(first.getDate() - (days - 1));
    return { from: localDate(first) };
}

/** "19/12/2026" from "2026-12-19", without going through the browser's time zone. */
function formatDay(day: string) {
    const [year, month, date] = day.split('-');
    return `${date}/${month}/${year}`;
}

function daysBetween(from: string, to: string) {
    return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
}

function plural(count: number, one: string, many: string) {
    return `${count} ${count === 1 ? one : many}`;
}

function formatScore(value: number) {
    return value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** Recharts redraws on resize; the print snapshot needs a fixed width instead. */
function usePrinting() {
    const [printing, setPrinting] = useState(false);
    useEffect(() => {
        // flushSync: the browser takes the print snapshot right after "beforeprint".
        const before = () => flushSync(() => setPrinting(true));
        const after = () => setPrinting(false);
        window.addEventListener('beforeprint', before);
        window.addEventListener('afterprint', after);
        return () => {
            window.removeEventListener('beforeprint', before);
            window.removeEventListener('afterprint', after);
        };
    }, []);
    return printing;
}

/** On paper the tiles are lighter: no shadow and less padding. */
const STAT_PRINT = 'break-inside-avoid print:shadow-none print:p-3';

/** The report's shape while it loads: four tiles and a chart card. */
function ReportSkeleton() {
    return (
        <div role="status" className="flex flex-col gap-6">
            <span className="sr-only">Carregando relatório...</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[0, 1, 2, 3].map((i) => (
                    <StatCard key={i} label={<Skeleton className="h-4 w-32" />} value={null} loading />
                ))}
            </div>
            <Card className="flex flex-col gap-3">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-48 w-full" />
            </Card>
        </div>
    );
}

function timeTile(time: ReportTime, noun: [string, string], none: string) {
    if (time.median_seconds === null) {
        return { value: '—', detail: none };
    }
    const average = time.average_seconds === null ? '' : ` · média ${formatDuration(time.average_seconds)}`;
    return { value: formatDuration(time.median_seconds), detail: `Mediana de ${plural(time.count, ...noun)}${average}` };
}

interface BarDatum {
    label: string;
    value: number;
}

function BarsCard({
    title,
    caption,
    data,
    printing,
}: {
    title: string;
    caption: string;
    data: BarDatum[];
    printing: boolean;
}) {
    const height = data.length * 36 + 24;
    const chart = (
        <BarChart
            layout="vertical"
            data={data}
            // The chart sits in an aria-hidden wrapper (the sr-only table carries the numbers):
            // without this, Recharts makes the svg focusable inside aria-hidden (axe, FRONT #42).
            accessibilityLayer={false}
            margin={{ top: 4, right: 40, bottom: 4, left: 4 }}
            {...(printing
                ? { width: PRINT_CHART_WIDTH, height }
                : { responsive: true, style: { width: '100%', height } })}
        >
            <CartesianGrid horizontal={false} stroke={GRID_COLOR} />
            <XAxis type="number" allowDecimals={false} tick={{ fill: AXIS_COLOR, fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis
                type="category"
                dataKey="label"
                width={120}
                tick={{ fill: AXIS_COLOR, fontSize: 12 }}
                axisLine={false}
                tickLine={false}
            />
            <Tooltip
                cursor={{ fill: CURSOR_COLOR }}
                formatter={(value) => [String(value), 'Ocorrências']}
            />
            <Bar dataKey="value" fill={BAR_COLOR} radius={[0, 4, 4, 0]} barSize={16} isAnimationActive={!printing}>
                <LabelList dataKey="value" position="right" fill="var(--foreground)" fontSize={12} />
            </Bar>
        </BarChart>
    );

    // "relative" keeps the sr-only table inside the card: positioned against the
    // page, it stretched the document and the phone got a second scroll (FRONT #43).
    return (
        <Card as="section" className="relative flex flex-col gap-3 min-w-0 break-inside-avoid print:shadow-none">
            <CardHeader title={title} description={caption} />
            <div aria-hidden="true">{chart}</div>
            {/* Same numbers for screen readers (the chart is hidden from them). */}
            <table className="sr-only">
                <caption>{title}</caption>
                <thead>
                    <tr>
                        <th scope="col">Item</th>
                        <th scope="col">Ocorrências</th>
                    </tr>
                </thead>
                <tbody>
                    {data.map((row) => (
                        <tr key={row.label}>
                            <th scope="row">{row.label}</th>
                            <td>{row.value}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </Card>
    );
}

function ReportBody({ report, printing }: { report: OccurrenceReport; printing: boolean }) {
    const { opened, first_response, resolution, rating, previous, series } = report;
    const days = report.period.days;

    const byCategory: BarDatum[] = (Object.entries(opened.by_category) as [OccurrenceCategory, number][])
        .map(([category, value]) => ({ label: CATEGORY_LABELS[category] ?? category, value }))
        .sort((a, b) => b.value - a.value);
    const byStatus: BarDatum[] = STATUS_ORDER.map((status) => ({
        label: OCCURRENCE_STATUS[status].label,
        value: opened.by_status[status] ?? 0,
    }));

    const firstResponse = timeTile(first_response, ['ocorrência respondida', 'ocorrências respondidas'], 'Nenhuma ocorrência respondida no período');
    const resolved = timeTile(resolution, ['ocorrência resolvida', 'ocorrências resolvidas'], 'Nenhuma ocorrência resolvida no período');

    let ratingValue = '—';
    let ratingDetail = rating.requested > 0
        ? `Nenhuma nota entre ${plural(rating.requested, 'pedido enviado', 'pedidos enviados')}`
        : 'Nenhum pedido de avaliação no período';
    if (rating.average !== null && rating.count > 0) {
        ratingValue = `${formatScore(rating.average)} de 5`;
        const satisfied = Math.round((rating.satisfied / rating.count) * 100);
        ratingDetail = `${plural(rating.count, 'nota recebida', 'notas recebidas')} (${satisfied}% com 4 ou 5) · ${plural(rating.requested, 'pedido enviado', 'pedidos enviados')}`;
    }

    return (
        <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 print:grid-cols-2">
                <StatCard
                    className={STAT_PRINT}
                    icon={<Wrench strokeWidth={1.75} />}
                    label="Ocorrências registradas"
                    value={String(opened.total)}
                    delta={kpiDelta({ current: opened.total, previous: previous?.opened.total, days, better: 'none' })}
                    sparkline={series?.map((day) => day.opened)}
                    detail={`Criadas entre ${formatDay(report.period.from)} e ${formatDay(report.period.to)}`}
                />
                <StatCard
                    className={STAT_PRINT}
                    icon={<Clock strokeWidth={1.75} />}
                    label="Até a 1ª resposta"
                    value={firstResponse.value}
                    delta={kpiDelta({
                        current: first_response.median_seconds,
                        previous: previous?.first_response.median_seconds,
                        days,
                        better: 'down',
                        kind: 'duration',
                    })}
                    sparkline={series?.map((day) => day.first_response_median_seconds)}
                    detail={firstResponse.detail}
                />
                <StatCard
                    className={STAT_PRINT}
                    icon={<CheckCircle2 strokeWidth={1.75} />}
                    label="Até a resolução"
                    value={resolved.value}
                    delta={kpiDelta({
                        current: resolution.median_seconds,
                        previous: previous?.resolution.median_seconds,
                        days,
                        better: 'down',
                        kind: 'duration',
                    })}
                    sparkline={series?.map((day) => day.resolution_median_seconds)}
                    detail={resolved.detail}
                />
                <StatCard
                    className={STAT_PRINT}
                    icon={<Star strokeWidth={1.75} />}
                    label="Avaliação do atendimento"
                    value={ratingValue}
                    delta={kpiDelta({
                        current: rating.count > 0 ? rating.average : null,
                        previous: previous && previous.rating.count > 0 ? previous.rating.average : null,
                        days,
                        better: 'up',
                        kind: 'score',
                    })}
                    detail={ratingDetail}
                />
            </div>

            {opened.total === 0 ? (
                <Card padding="none">
                    <EmptyState
                        variant="no-results"
                        icon={BarChart3}
                        title="Nenhuma ocorrência no período"
                        description="Os gráficos por categoria, status e prioridade aparecem quando há ocorrências registradas. Escolha um período maior acima."
                    />
                </Card>
            ) : (
                <div className="grid grid-cols-1 gap-4">
                    <BarsCard
                        title="Por categoria"
                        caption="Ocorrências registradas no período"
                        data={byCategory}
                        printing={printing}
                    />
                    <BarsCard
                        title="Por status"
                        caption="Situação atual das ocorrências registradas no período"
                        data={byStatus}
                        printing={printing}
                    />
                </div>
            )}

            <section className="text-caption text-muted-foreground flex flex-col gap-1 break-inside-avoid">
                <h2 className="text-caption font-semibold text-foreground">Como os números são calculados</h2>
                <p>Ocorrências registradas: criadas no período, com o status de hoje.</p>
                <p>1ª resposta: tempo entre a abertura e a primeira resposta ao morador, das ocorrências respondidas pela primeira vez no período.</p>
                <p>Resolução: tempo entre a abertura e a resolução, das ocorrências resolvidas no período. Reabertas e encerradas sem resolver não contam.</p>
                <p>A mediana é o tempo do meio: uma ocorrência esquecida por semanas muda a média, não a mediana.</p>
                <p>Avaliação: notas de 1 a 5 dadas pelos moradores no WhatsApp ao resolver a ocorrência.</p>
            </section>
        </>
    );
}

export function Reports() {
    const { activeCondoId, activeMembership } = useCondo();
    const printing = usePrinting();

    const [preset, setPreset] = useState<Preset>('30');
    const [period, setPeriod] = useState<Period>({});
    const [customFrom, setCustomFrom] = useState('');
    const [customTo, setCustomTo] = useState('');
    const [customError, setCustomError] = useState<string | null>(null);

    // With the condominium it belongs to: another condominium's report is never shown.
    const [loaded, setLoaded] = useState<{ condoId: string; report: OccurrenceReport } | null>(null);
    const report = loaded && loaded.condoId === activeCondoId ? loaded.report : null;
    const [refreshToken, setRefreshToken] = useState(0);
    // The request on screen; loading until it settles, so no setState in the effect body.
    const requestKey = `${activeCondoId}|${period.from ?? ''}|${period.to ?? ''}|${refreshToken}`;
    const [settled, setSettled] = useState<{ key: string; error: string | null } | null>(null);
    const isLoading = settled?.key !== requestKey;
    const loadError = isLoading ? null : settled.error;

    useEffect(() => {
        if (!activeCondoId) return;
        let cancelled = false;
        getOccurrenceReport(activeCondoId, period)
            .then((data) => {
                if (cancelled) return;
                setLoaded({ condoId: activeCondoId, report: data });
                setSettled({ key: requestKey, error: null });
            })
            .catch((err) => {
                if (cancelled) return;
                const fields = fieldErrors(err);
                setSettled({
                    key: requestKey,
                    error: fields.from ?? fields.to ?? describeApiError(err, 'Não foi possível carregar o relatório.'),
                });
            });
        return () => {
            cancelled = true;
        };
    }, [activeCondoId, period, requestKey]);

    function choosePreset(value: Preset) {
        setPreset(value);
        setCustomError(null);
        if (value === 'custom') {
            // Start from the period on screen, so "Aplicar" alone changes nothing.
            if (report) {
                setCustomFrom(report.period.from);
                setCustomTo(report.period.to);
            }
            return;
        }
        setPeriod(presetPeriod(Number(value)));
    }

    function applyCustom(event: FormEvent) {
        event.preventDefault();
        if (!customFrom || !customTo) {
            setCustomError('Informe a data inicial e a final.');
            return;
        }
        if (customFrom > customTo) {
            setCustomError('A data inicial não pode ser depois da final.');
            return;
        }
        if (daysBetween(customFrom, customTo) > REPORT_MAX_DAYS) {
            setCustomError(`O período pode ter no máximo ${REPORT_MAX_DAYS} dias.`);
            return;
        }
        setCustomError(null);
        setPeriod({ from: customFrom, to: customTo });
    }

    return (
        <PageContainer width="reading" className="report-page print:p-0 print:max-w-none print:gap-4">
            <PageHeader
                title="Relatório de ocorrências"
                description={
                    <>
                        {/* On paper, which condominium and when: it goes to the assembly. */}
                        <span className="hidden print:block text-foreground">{activeMembership?.condominiumName}</span>
                        {report && (
                            <>
                                {formatDay(report.period.from)} a {formatDay(report.period.to)} (
                                {plural(report.period.days, 'dia', 'dias')})
                                <span className="hidden print:inline"> · gerado em {formatDateTime(report.generated_at)}</span>
                            </>
                        )}
                    </>
                }
                actions={
                    <Button
                        variant="secondary"
                        className="print:hidden"
                        onClick={() => window.print()}
                        disabled={!report || isLoading || loadError !== null}
                        leftIcon={<Printer aria-hidden="true" />}
                    >
                        Imprimir
                    </Button>
                }
            />

            <div className="print:hidden flex flex-col gap-3">
                <div role="group" aria-label="Período" className="flex flex-wrap gap-1 bg-accent/50 rounded-xl p-1 self-start">
                    {PRESETS.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            aria-pressed={preset === option.value}
                            onClick={() => choosePreset(option.value)}
                            className={`min-h-11 px-3 cursor-pointer rounded-lg text-body-sm font-semibold transition-colors ${
                                preset === option.value ? 'bg-card text-brand shadow-xs' : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>

                {preset === 'custom' && (
                    <form onSubmit={applyCustom} noValidate className="flex flex-wrap items-end gap-3">
                        {/* Um erro só para o período: os dois campos ficam inválidos e apontam para ele. */}
                        <FormField label="De" required>
                            <Input
                                type="date"
                                value={customFrom}
                                max={customTo || undefined}
                                onChange={(e) => setCustomFrom(e.target.value)}
                                invalid={!!customError}
                                aria-describedby={customError ? 'report-period-error' : undefined}
                            />
                        </FormField>
                        <FormField label="Até" required>
                            <Input
                                type="date"
                                value={customTo}
                                min={customFrom || undefined}
                                onChange={(e) => setCustomTo(e.target.value)}
                                invalid={!!customError}
                                aria-describedby={customError ? 'report-period-error' : undefined}
                            />
                        </FormField>
                        <Button type="submit">Aplicar</Button>
                        {customError && (
                            <p
                                id="report-period-error"
                                role="alert"
                                className="flex w-full items-start gap-1 text-caption text-danger"
                            >
                                <AlertCircle aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
                                {customError}
                            </p>
                        )}
                    </form>
                )}
            </div>

            {loadError && (
                <ErrorState
                    message={loadError}
                    onRetry={() => setRefreshToken((token) => token + 1)}
                    className="print:hidden"
                />
            )}

            {isLoading && !report ? (
                <ReportSkeleton />
            ) : (
                report && (
                    <div className={`flex flex-col gap-6 print:gap-4 ${isLoading ? 'opacity-60' : ''}`} aria-busy={isLoading}>
                        <ReportBody report={report} printing={printing} />
                    </div>
                )
            )}
        </PageContainer>
    );
}
