import { useState } from 'react';
import { Bell, CalendarDays, Info } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { DataList, type DataListColumn } from '@/components/ui/DataList';
import { Card } from '@/components/ui/Card';
import { TONES, type Tone } from '@/components/ui/badgeVariants';
import { cn } from '@/lib/utils';
import { CatalogItem, CatalogPart, Example } from './CatalogParts';
import { contrastRatio, formatRatio, resolveTokens, toHex, type Rgb } from './contrast';

/* Fundamentos (docs/design-system.md §3–§7): cor com contraste medido, tipografia, espaçamento, raio,
   elevação, camadas, ícones e movimento. */

const SURFACE_TOKENS = [
    { token: '--background', use: 'Fundo da aplicação' },
    { token: '--card', use: 'Cards, painéis, drawers' },
    { token: '--muted', use: 'Cabeçalho de tabela, trilho, desabilitado' },
    { token: '--accent', use: 'Hover e seleção de item' },
    { token: '--foreground', use: 'Texto principal' },
    { token: '--muted-foreground', use: 'Texto secundário' },
    { token: '--border', use: 'Bordas decorativas' },
    { token: '--input', use: 'Borda de controle' },
    { token: '--primary', use: 'Ação principal, foco' },
    { token: '--primary-foreground', use: 'Texto sobre a marca' },
    { token: '--primary-soft', use: 'Fundo de destaque da marca' },
] as const;

/** Pares de texto e de controle medidos contra o mínimo da WCAG (4,5:1 texto; 3:1 borda e foco). */
const PAIRS = [
    { fg: '--foreground', bg: '--card', min: 4.5, use: 'Texto principal sobre o card' },
    { fg: '--foreground', bg: '--background', min: 4.5, use: 'Texto principal sobre o fundo' },
    { fg: '--muted-foreground', bg: '--card', min: 4.5, use: 'Texto secundário sobre o card' },
    { fg: '--muted-foreground', bg: '--background', min: 4.5, use: 'Texto secundário sobre o fundo' },
    { fg: '--muted-foreground', bg: '--muted', min: 4.5, use: 'Texto secundário sobre muted' },
    { fg: '--primary', bg: '--card', min: 4.5, use: 'Link sobre o card' },
    { fg: '--primary-foreground', bg: '--primary', min: 4.5, use: 'Botão primário' },
    { fg: '--brand-soft-foreground', bg: '--primary-soft', min: 4.5, use: 'Badge da marca' },
    { fg: '--input', bg: '--card', min: 3, use: 'Borda de input (1.4.11)' },
    { fg: '--ring', bg: '--card', min: 3, use: 'Anel de foco (1.4.11)' },
] as const;

const CHART_TOKENS = ['--chart-1', '--chart-2', '--chart-3', '--chart-4', '--chart-5'] as const;

const toneTokens = (tone: Tone) => ({
    solid: `--${tone}`,
    soft: `--${tone}-soft`,
    softFg: `--${tone}-soft-foreground`,
    accent: `--${tone}-accent`,
});

const ALL_TOKENS = [
    ...SURFACE_TOKENS.map((s) => s.token),
    ...PAIRS.flatMap((p) => [p.fg, p.bg]),
    ...CHART_TOKENS,
    ...TONES.flatMap((t) => Object.values(toneTokens(t))),
];

function Swatch({ token, className }: { token: string; className?: string }) {
    return (
        <span
            aria-hidden="true"
            className={cn('block size-10 shrink-0 rounded-md border border-border', className)}
            // Amostra do próprio token: a cor vem de `var(--…)`, não de um valor fixo.
            style={{ backgroundColor: `var(${token})` }}
        />
    );
}

function RatioBadge({ ratio, min }: { ratio: number; min?: number }) {
    if (min === undefined) {
        return (
            <Badge tone="neutral" variant="outline">
                {formatRatio(ratio)}
            </Badge>
        );
    }
    const pass = ratio >= min;
    return (
        <Badge tone={pass ? 'success' : 'danger'} dot>
            {formatRatio(ratio)} · {pass ? 'passa' : 'não passa'} ({formatRatio(min)})
        </Badge>
    );
}

interface PairRow {
    fg: string;
    bg: string;
    min: number;
    use: string;
}

function ColorSection() {
    // Lido uma vez ao abrir: os valores computados do `index.css` atual.
    const [colors] = useState<Record<string, Rgb>>(() => resolveTokens(ALL_TOKENS));
    const ratio = (fg: string, bg: string) => contrastRatio(colors[fg], colors[bg]);

    const pairColumns: DataListColumn<PairRow>[] = [
        {
            id: 'sample',
            header: 'Amostra',
            mobile: 'primary',
            cell: (p) => (
                <span
                    className="inline-flex h-10 items-center rounded-md border border-border px-3 text-body-sm font-medium"
                    style={{ backgroundColor: `var(${p.bg})`, color: `var(${p.fg})` }}
                >
                    Aa Texto de exemplo
                </span>
            ),
        },
        { id: 'pair', header: 'Par', cell: (p) => <code className="text-caption">{`${p.fg} / ${p.bg}`}</code> },
        { id: 'use', header: 'Uso', cell: (p) => p.use },
        { id: 'ratio', header: 'Contraste', cell: (p) => <RatioBadge ratio={ratio(p.fg, p.bg)} min={p.min} /> },
    ];

    return (
        <CatalogItem
            id="cor"
            title="Cor"
            description="Valores lidos do index.css em tempo de execução; o contraste é calculado com a fórmula da WCAG 2.2."
            doc={{ anchor: '3-cor', section: '§3' }}
        >
            <Example title="Superfícies, texto e marca" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {SURFACE_TOKENS.map(({ token, use }) => (
                    <div key={token} className="flex items-center gap-3">
                        <Swatch token={token} />
                        <div className="flex min-w-0 flex-col">
                            <code className="text-caption font-medium text-foreground">{token}</code>
                            <span className="text-caption text-muted-foreground">
                                {toHex(colors[token])} · {use}
                            </span>
                        </div>
                    </div>
                ))}
            </Example>

            <Example title="Pares de texto e controle" className="block">
                <Card padding="none" flat>
                    <DataList items={PAIRS} columns={pairColumns} getKey={(p) => `${p.fg}${p.bg}`} label="Contraste dos pares de cor" />
                </Card>
            </Example>

            <Example title="Semânticas: solid, soft, soft-foreground e accent" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {TONES.map((tone) => {
                    const t = toneTokens(tone);
                    return (
                        <Card key={tone} flat padding="sm" className="flex flex-col gap-3">
                            <span className="text-body-sm font-medium text-foreground">{tone}</span>
                            <div className="flex gap-2">
                                {Object.values(t).map((token) => (
                                    <Swatch key={token} token={token} />
                                ))}
                            </div>
                            <dl className="flex flex-col gap-2 text-caption">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <dt className="text-muted-foreground">Branco sobre solid</dt>
                                    <dd>
                                        <RatioBadge ratio={ratio('--primary-foreground', t.solid)} min={4.5} />
                                    </dd>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <dt className="text-muted-foreground">Texto sobre soft</dt>
                                    <dd>
                                        <RatioBadge ratio={ratio(t.softFg, t.soft)} min={4.5} />
                                    </dd>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <dt className="text-muted-foreground">Outline sobre muted</dt>
                                    <dd>
                                        <RatioBadge ratio={ratio(t.softFg, '--muted')} min={4.5} />
                                    </dd>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <dt className="text-muted-foreground">Accent sobre o card (decorativo)</dt>
                                    <dd>
                                        <RatioBadge ratio={ratio(t.accent, '--card')} />
                                    </dd>
                                </div>
                            </dl>
                        </Card>
                    );
                })}
            </Example>

            <Example title="Gráficos (contraste contra o card, referência)">
                {CHART_TOKENS.map((token) => (
                    <div key={token} className="flex items-center gap-3">
                        <Swatch token={token} />
                        <div className="flex flex-col gap-1">
                            <code className="text-caption font-medium text-foreground">{token}</code>
                            <RatioBadge ratio={ratio(token, '--card')} />
                        </div>
                    </div>
                ))}
            </Example>
        </CatalogItem>
    );
}

const TYPE_SCALE = [
    { name: 'display', spec: '30 / 36 px · 600', className: 'text-display', use: 'Número de KPI' },
    { name: 'h1', spec: '24 / 32 px · 600', className: 'text-h1', use: 'Título da página' },
    { name: 'h2', spec: '20 / 28 px · 600', className: 'text-h2', use: 'Título de seção e modal' },
    { name: 'h3', spec: '16 / 24 px · 600', className: 'text-h3', use: 'Título de card e grupo' },
    { name: 'body', spec: '16 / 24 px · 400', className: 'text-body', use: 'Texto corrido, input no celular' },
    { name: 'body-sm', spec: '14 / 20 px · 400 ou 500', className: 'text-body-sm', use: 'Padrão da UI' },
    { name: 'caption', spec: '12 / 16 px · 400 ou 500', className: 'text-caption', use: 'Metadados (mínimo)' },
    { name: 'overline', spec: '12 / 16 px · 500 · caixa alta', className: 'text-overline', use: 'Rótulo de seção' },
] as const;

const SPACING = [
    { step: '0.5', px: 2, className: 'w-0.5' },
    { step: '1', px: 4, className: 'w-1' },
    { step: '2', px: 8, className: 'w-2' },
    { step: '3', px: 12, className: 'w-3' },
    { step: '4', px: 16, className: 'w-4' },
    { step: '5', px: 20, className: 'w-5' },
    { step: '6', px: 24, className: 'w-6' },
    { step: '8', px: 32, className: 'w-8' },
    { step: '10', px: 40, className: 'w-10' },
    { step: '12', px: 48, className: 'w-12' },
    { step: '16', px: 64, className: 'w-16' },
] as const;

const RADII = [
    { name: 'rounded-sm', px: '6 px', use: 'Badge, checkbox', className: 'rounded-sm' },
    { name: 'rounded-md', px: '8 px', use: 'Botão, input', className: 'rounded-md' },
    { name: 'rounded-lg', px: '12 px', use: 'Card, tabela', className: 'rounded-lg' },
    { name: 'rounded-xl', px: '16 px', use: 'Modal, drawer', className: 'rounded-xl' },
    { name: 'rounded-full', px: '—', use: 'Avatar, ponto', className: 'rounded-full' },
] as const;

const ELEVATION = [
    { level: '0', spec: 'Só borda', use: 'Item dentro de card', className: 'border border-border' },
    { level: '1', spec: 'shadow-xs + borda', use: 'Card na página', className: 'border border-border shadow-xs' },
    { level: '2', spec: 'shadow-md', use: 'Dropdown, toast', className: 'shadow-md' },
    { level: '3', spec: 'shadow-xl', use: 'Modal, drawer', className: 'shadow-xl' },
] as const;

interface LayerRow {
    token: string;
    value: number;
    use: string;
}

const LAYERS: LayerRow[] = [
    { token: 'z-sticky', value: 10, use: 'Cabeçalho fixo, coluna da lista do mestre-detalhe' },
    { token: 'z-header', value: 20, use: 'Header e bottom nav' },
    { token: 'z-dropdown', value: 30, use: 'Menu fora de modal, dica do menu lateral' },
    { token: 'z-overlay', value: 40, use: 'Fundo escurecido' },
    { token: 'z-modal', value: 50, use: 'Modal e drawer' },
    { token: 'z-popover', value: 60, use: 'Popover e select dentro de modal' },
    { token: 'z-toast', value: 70, use: 'Toasts e aviso de pendências' },
];

const LAYER_COLUMNS: DataListColumn<LayerRow>[] = [
    { id: 'token', header: 'Token', mobile: 'primary', cell: (l) => <code className="text-body-sm font-medium">{l.token}</code> },
    { id: 'value', header: 'Valor', cell: (l) => l.value, align: 'right' },
    { id: 'use', header: 'Uso', cell: (l) => l.use },
];

const ICON_SIZES = [
    { size: 12, stroke: 2, use: 'Caption, badge' },
    { size: 14, stroke: 2, use: 'Caption, badge' },
    { size: 16, stroke: 2, use: 'Botão, input, lista' },
    { size: 20, stroke: 1.75, use: 'Navegação, card, KPI' },
    { size: 32, stroke: 1.5, use: 'Empty state' },
    { size: 40, stroke: 1.5, use: 'Empty state' },
] as const;

export function FoundationsSection() {
    return (
        <CatalogPart
            id="fundamentos"
            title="Fundamentos"
            description="Os tokens do index.css. Cor, espaçamento, raio, sombra, tamanho de fonte e z-index vêm só daqui (§1, regra 1)."
        >
            <ColorSection />

            <CatalogItem id="tipografia" title="Tipografia" description="Inter Variable, self-hosted. Pesos 400, 500 e 600." doc={{ anchor: '5-tipografia', section: '§5' }}>
                <ul className="flex flex-col divide-y divide-border">
                    {TYPE_SCALE.map((t) => (
                        <li key={t.name} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 md:flex-row md:items-baseline md:gap-6">
                            <div className="flex shrink-0 flex-col md:w-56">
                                <code className="text-body-sm font-medium text-foreground">{t.className}</code>
                                <span className="text-caption text-muted-foreground">
                                    {t.spec} · {t.use}
                                </span>
                            </div>
                            <span className={cn(t.className, 'min-w-0 break-words text-foreground')}>Reserva do salão de festas 1.234</span>
                        </li>
                    ))}
                </ul>
            </CatalogItem>

            <CatalogItem id="espacamento" title="Espaçamento" description="Grade de 4 px; só os passos abaixo (§4)." doc={{ anchor: '4-espaçamento', section: '§4' }}>
                <ul className="flex flex-col gap-2">
                    {SPACING.map((s) => (
                        <li key={s.step} className="flex items-center gap-4">
                            <code className="w-12 shrink-0 text-caption font-medium text-foreground">{s.step}</code>
                            <span className="w-12 shrink-0 text-caption text-muted-foreground tabular-nums">{s.px} px</span>
                            <span aria-hidden="true" className={cn('block h-4 rounded-sm bg-primary', s.className)} />
                        </li>
                    ))}
                </ul>
            </CatalogItem>

            <CatalogItem id="raio" title="Raio" doc={{ anchor: '71-raio-valores-fixos', section: '§7.1' }}>
                <div className="flex flex-wrap gap-6">
                    {RADII.map((r) => (
                        <div key={r.name} className="flex w-32 flex-col gap-2">
                            <span aria-hidden="true" className={cn('block size-16 border border-primary bg-primary-soft', r.className)} />
                            <code className="text-caption font-medium text-foreground">{r.name}</code>
                            <span className="text-caption text-muted-foreground">
                                {r.px} · {r.use}
                            </span>
                        </div>
                    ))}
                </div>
            </CatalogItem>

            <CatalogItem id="elevacao" title="Elevação" doc={{ anchor: '72-elevação', section: '§7.2' }}>
                <div className="grid grid-cols-1 gap-6 bg-background p-4 sm:grid-cols-2 xl:grid-cols-4">
                    {ELEVATION.map((e) => (
                        <div key={e.level} className={cn('flex flex-col gap-1 rounded-lg bg-card p-4', e.className)}>
                            <span className="text-h3 text-foreground">Nível {e.level}</span>
                            <span className="text-caption text-muted-foreground">
                                {e.spec} · {e.use}
                            </span>
                        </div>
                    ))}
                </div>
            </CatalogItem>

            <CatalogItem id="camadas" title="Camadas (z-index)" description="Não use z-10…z-50 numéricos." doc={{ anchor: '73-camadas-z-index', section: '§7.3' }}>
                <Card padding="none" flat>
                    <DataList items={LAYERS} columns={LAYER_COLUMNS} getKey={(l) => l.token} label="Camadas de z-index" />
                </Card>
            </CatalogItem>

            <CatalogItem id="icones" title="Ícones" description="lucide-react. Ícone sozinho é IconButton com aria-label; decorativo leva aria-hidden." doc={{ anchor: '62-ícones-lucide-react', section: '§6.2' }}>
                <div className="flex flex-wrap items-end gap-6">
                    {ICON_SIZES.map((i) => (
                        <div key={i.size} className="flex w-28 flex-col gap-2">
                            <span className="flex h-10 items-end text-foreground">
                                <Bell size={i.size} strokeWidth={i.stroke} aria-hidden="true" />
                            </span>
                            <span className="text-caption font-medium text-foreground tabular-nums">
                                {i.size} px · traço {String(i.stroke).replace('.', ',')}
                            </span>
                            <span className="text-caption text-muted-foreground">{i.use}</span>
                        </div>
                    ))}
                </div>
            </CatalogItem>

            <CatalogItem id="movimento" title="Movimento" doc={{ anchor: '74-movimento', section: '§7.4' }}>
                <ul className="flex flex-col gap-2 text-body-sm text-foreground">
                    <li className="flex items-start gap-2">
                        <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-muted-foreground" />
                        Hover e pressionado: 150 ms. Entrada de modal, drawer e toast: 200–250 ms com ease-out; saída: 150 ms.
                    </li>
                    <li className="flex items-start gap-2">
                        <CalendarDays size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-muted-foreground" />
                        Só opacity e transform. Com prefers-reduced-motion, sem deslocamento: só fade. Abra um Dialog ou Sheet abaixo para ver.
                    </li>
                </ul>
            </CatalogItem>
        </CatalogPart>
    );
}
