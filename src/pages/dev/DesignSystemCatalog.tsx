import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { BadgeCatalog, ButtonCatalog, IconButtonCatalog } from './catalog/ActionsSection';
import { CatalogPart, DocLink } from './catalog/CatalogParts';
import {
    CardCatalog,
    DataListCatalog,
    FeedbackCatalog,
    LoadingCatalog,
    NavigationCatalog,
    PageCatalog,
    StatCardCatalog,
    TabsTooltipCatalog,
    CountPopoverCatalog,
} from './catalog/CompositionSection';
import { ChoiceCatalog, FormFieldCatalog, SelectCatalog } from './catalog/FormsSection';
import { FoundationsSection } from './catalog/FoundationsSection';
import { ComboboxCatalog, DateRangePickerCatalog } from './catalog/PickersSection';
import { CommandCatalog } from './catalog/CommandSection';
import { OverlayCatalog, ToastCatalog } from './catalog/OverlaysSection';

/*
 * Catálogo vivo do design system (docs/design-system.md §8.6; #50): tokens, componentes de
 * src/components/ui com variantes e estados, e os padrões. Rota /dev/design-system, só em
 * desenvolvimento: o App só a registra com `import.meta.env.DEV`, então nem a rota nem este chunk
 * entram no build de produção. Não chama a API e não precisa de login.
 */

/** Larguras de teste obrigatórias (§9.2). */
const TEST_WIDTHS = ['390', '1024', '1366', '1920'] as const;
type ViewWidth = 'auto' | (typeof TEST_WIDTHS)[number];

const TOC = [
    {
        part: 'Fundamentos',
        items: [
            ['cor', 'Cor'],
            ['tipografia', 'Tipografia'],
            ['espacamento', 'Espaçamento'],
            ['raio', 'Raio'],
            ['elevacao', 'Elevação'],
            ['camadas', 'Camadas'],
            ['icones', 'Ícones'],
            ['movimento', 'Movimento'],
        ],
    },
    {
        part: 'Componentes',
        items: [
            ['button', 'Button'],
            ['icon-button', 'IconButton'],
            ['badge', 'Badge'],
            ['form-field', 'Campos'],
            ['select', 'Select e busca'],
            ['date-pickers', 'Datas'],
            ['combobox', 'Combobox e horário'],
            ['command', 'Paleta e Kbd'],
            ['checkbox-switch', 'Checkbox e Switch'],
            ['card', 'Card'],
            ['stat-card', 'StatCard'],
            ['skeleton', 'Skeleton e Spinner'],
            ['segmented-tabs', 'Abas, filtros e avatar'],
            ['tabs-tooltip', 'Tabs e Tooltip'],
            ['count-popover', 'CountBadge e Popover'],
        ],
    },
    {
        part: 'Padrões',
        items: [
            ['page', 'Página'],
            ['data-list', 'DataList'],
            ['empty-error', 'Vazio e erro'],
            ['dialog-sheet', 'Dialog e Sheet'],
            ['toast', 'Toast'],
        ],
    },
] as const;

function Contents() {
    return (
        <nav aria-label="Seções do catálogo" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {TOC.map(({ part, items }) => (
                <div key={part} className="flex flex-col gap-1">
                    <span className="text-overline text-muted-foreground">{part}</span>
                    <ul className="flex flex-wrap gap-x-4">
                        {items.map(([id, label]) => (
                            <li key={id}>
                                <a
                                    href={`#${id}`}
                                    className="inline-flex min-h-11 items-center text-body-sm font-medium text-primary underline-offset-4 hover:underline md:min-h-8"
                                >
                                    {label}
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
        </nav>
    );
}

function Catalog({ actions }: { actions?: ReactNode }) {
    return (
        <PageContainer>
            <PageHeader
                title="Design system"
                description="Tokens, componentes e padrões do painel, renderizados com o código atual. Só em desenvolvimento."
                actions={actions}
            />
            <Contents />

            <FoundationsSection />

            <CatalogPart
                id="componentes"
                title="Componentes"
                description="Primitivos de src/components/ui com todas as variantes, tamanhos e estados (normal, desabilitado, carregando, erro)."
            >
                <ButtonCatalog />
                <IconButtonCatalog />
                <BadgeCatalog />
                <FormFieldCatalog />
                <SelectCatalog />
                <DateRangePickerCatalog />
                <ComboboxCatalog />
                <CommandCatalog />
                <ChoiceCatalog />
                <CardCatalog />
                <StatCardCatalog />
                <LoadingCatalog />
                <NavigationCatalog />
                <TabsTooltipCatalog />
                <CountPopoverCatalog />
            </CatalogPart>

            <CatalogPart
                id="padroes"
                title="Padrões"
                description="Composição de página, listas, estados vazio e de erro, overlays e retorno das ações (§9)."
            >
                <PageCatalog />
                <DataListCatalog />
                <FeedbackCatalog />
                <OverlayCatalog />
                <ToastCatalog />
            </CatalogPart>

            <p className="text-caption text-muted-foreground">
                Fonte normativa: <DocLink anchor="8-catálogo-de-componentes" section="§8" />
            </p>
        </PageContainer>
    );
}

export function DesignSystemCatalog() {
    const [params] = useSearchParams();
    const [width, setWidth] = useState<ViewWidth>('auto');

    // Dentro do iframe do seletor de largura: só o catálogo, sem o seletor.
    if (params.get('frame') === '1') return <Catalog />;

    const selector = (
        <Select
            aria-label="Largura da visualização"
            value={width}
            onChange={(e) => setWidth(e.target.value as ViewWidth)}
            className="w-56"
        >
            <option value="auto">Largura da janela</option>
            {TEST_WIDTHS.map((w) => (
                <option key={w} value={w}>
                    {w} px
                </option>
            ))}
        </Select>
    );

    if (width === 'auto') return <Catalog actions={selector} />;

    // Largura fixa: o catálogo num iframe de mesma origem com a largura escolhida, que ocupa a altura da
    // janela. O iframe rola por dentro e a página não rola (sem scroll aninhado no mesmo eixo).
    return (
        <div className="flex h-dvh flex-col">
            <div className="border-b border-border bg-card px-4 py-4 md:px-6">
                <PageHeader title={`Design system em ${width} px`} actions={selector} />
            </div>
            <div className="min-h-0 flex-1 overflow-x-auto bg-muted p-4">
                <iframe
                    src="/dev/design-system?frame=1"
                    title={`Catálogo do design system em ${width} px`}
                    width={Number(width)}
                    className="mx-auto block h-full max-w-none rounded-lg border border-border bg-background shadow-xs"
                />
            </div>
        </div>
    );
}
