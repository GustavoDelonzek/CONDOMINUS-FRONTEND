import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Bar, BarChart, CartesianGrid, LabelList, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3, CheckCircle2, Clock, Printer, Star, Wrench } from 'lucide-react';
import { useCondo } from '../../contexts/CondoContext';
import { describeApiError, fieldErrors } from '../../lib/apiErrors';
import { formatDateTime, formatDuration } from '../../lib/format';
import { getOccurrenceReport, REPORT_MAX_DAYS, type OccurrenceReport, type ReportTime } from '../../services/reportService';
import { CATEGORY_LABELS, type OccurrenceCategory, type OccurrenceStatus } from '../../services/occurrenceService';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';

const STATUS_LABELS: Record<OccurrenceStatus, string> = {
    open: 'Aberta',
    in_progress: 'Em andamento',
    resolved: 'Resolvida',
    closed: 'Encerrada',
};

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

function StatTile({ icon, label, value, detail }: { icon: ReactNode; label: string; value: string; detail: ReactNode }) {
    return (
        <div className="bg-card border border-border rounded-xl p-5 flex flex-col gap-3 shadow-sm break-inside-avoid print:shadow-none print:p-3">
            <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-brand/10 text-brand flex items-center justify-center shrink-0 print:hidden">
                    {icon}
                </div>
                <span className="text-sm font-semibold text-muted-foreground">{label}</span>
            </div>
            <span className="text-3xl font-bold text-foreground leading-none tabular-nums">{value}</span>
            <span className="text-xs text-muted-foreground">{detail}</span>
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
                cursor={{ fill: 'rgba(49, 87, 242, 0.06)' }}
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
        <section className="relative bg-card border border-border rounded-xl p-5 shadow-sm flex flex-col gap-3 min-w-0 break-inside-avoid print:shadow-none">
            <div>
                <h2 className="text-h3 text-foreground">{title}</h2>
                <p className="text-xs text-muted-foreground">{caption}</p>
            </div>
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
        </section>
    );
}

function ReportBody({ report, printing }: { report: OccurrenceReport; printing: boolean }) {
    const { opened, first_response, resolution, rating } = report;

    const byCategory: BarDatum[] = (Object.entries(opened.by_category) as [OccurrenceCategory, number][])
        .map(([category, value]) => ({ label: CATEGORY_LABELS[category] ?? category, value }))
        .sort((a, b) => b.value - a.value);
    const byStatus: BarDatum[] = STATUS_ORDER.map((status) => ({
        label: STATUS_LABELS[status],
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
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 print:grid-cols-2">
                <StatTile
                    icon={<Wrench size={18} />}
                    label="Ocorrências registradas"
                    value={String(opened.total)}
                    detail={`Criadas entre ${formatDay(report.period.from)} e ${formatDay(report.period.to)}`}
                />
                <StatTile icon={<Clock size={18} />} label="Até a 1ª resposta" value={firstResponse.value} detail={firstResponse.detail} />
                <StatTile icon={<CheckCircle2 size={18} />} label="Até a resolução" value={resolved.value} detail={resolved.detail} />
                <StatTile icon={<Star size={18} />} label="Avaliação do atendimento" value={ratingValue} detail={ratingDetail} />
            </div>

            {opened.total === 0 ? (
                <div className="bg-card border border-border rounded-xl shadow-sm">
                    <EmptyState icon={<BarChart3 size={24} />} message="Nenhuma ocorrência registrada no período." />
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 print:grid-cols-1">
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

            <section className="text-xs text-muted-foreground flex flex-col gap-1 break-inside-avoid">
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

    const inputClass =
        'min-h-11 px-3 rounded-lg bg-input-background border border-border text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/30';

    return (
        <div className="report-page p-4 md:p-8 flex flex-col gap-6 max-w-6xl print:p-0 print:max-w-none print:gap-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                    <h1 className="text-h1 text-foreground">Relatório de ocorrências</h1>
                    {/* On paper, which condominium and when: it goes to the assembly. */}
                    <p className="hidden print:block text-sm text-foreground">{activeMembership?.condominiumName}</p>
                    {report && (
                        <p className="text-sm text-muted-foreground">
                            {formatDay(report.period.from)} a {formatDay(report.period.to)} ({plural(report.period.days, 'dia', 'dias')})
                            <span className="hidden print:inline"> · gerado em {formatDateTime(report.generated_at)}</span>
                        </p>
                    )}
                </div>
                <button
                    type="button"
                    onClick={() => window.print()}
                    disabled={!report || isLoading || loadError !== null}
                    className="print:hidden self-start min-h-11 px-4 rounded-lg border border-border bg-card text-sm font-semibold text-foreground flex items-center gap-2 hover:bg-accent cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <Printer size={16} aria-hidden="true" />
                    Imprimir
                </button>
            </div>

            <div className="print:hidden flex flex-col gap-3">
                <div role="group" aria-label="Período" className="flex flex-wrap gap-1 bg-accent/50 rounded-xl p-1 self-start">
                    {PRESETS.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            aria-pressed={preset === option.value}
                            onClick={() => choosePreset(option.value)}
                            className={`min-h-11 px-3 cursor-pointer rounded-lg text-sm font-bold transition-colors ${
                                preset === option.value ? 'bg-card text-brand shadow-sm' : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>

                {preset === 'custom' && (
                    <form onSubmit={applyCustom} noValidate className="flex flex-wrap items-end gap-3">
                        <label className="flex flex-col gap-1.5 text-xs font-medium text-foreground">
                            De
                            <input
                                type="date"
                                value={customFrom}
                                max={customTo || undefined}
                                onChange={(e) => setCustomFrom(e.target.value)}
                                className={inputClass}
                            />
                        </label>
                        <label className="flex flex-col gap-1.5 text-xs font-medium text-foreground">
                            Até
                            <input
                                type="date"
                                value={customTo}
                                min={customFrom || undefined}
                                onChange={(e) => setCustomTo(e.target.value)}
                                className={inputClass}
                            />
                        </label>
                        <button
                            type="submit"
                            className="min-h-11 px-4 rounded-lg bg-brand text-white text-sm font-semibold cursor-pointer hover:opacity-90"
                        >
                            Aplicar
                        </button>
                        {customError && (
                            <p role="alert" className="w-full text-sm text-destructive">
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
                <p role="status" className="text-sm text-muted-foreground py-8">
                    Carregando relatório…
                </p>
            ) : (
                report && (
                    <div className={`flex flex-col gap-6 print:gap-4 ${isLoading ? 'opacity-60' : ''}`} aria-busy={isLoading}>
                        <ReportBody report={report} printing={printing} />
                    </div>
                )
            )}
        </div>
    );
}
