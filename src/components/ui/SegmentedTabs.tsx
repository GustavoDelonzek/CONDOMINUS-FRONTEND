interface SegmentedTabsOption<T extends string> {
    value: T;
    label: string;
    /**
     * Contador ao lado do rótulo. `null` enquanto carrega: mostra "–", nunca um "(0)" provisório
     * (§9.5). Sem ele (ex.: "Lista | Calendário" das Reservas), só o rótulo.
     */
    count?: number | null;
    /** Opção que não vale agora (ex.: "Responder" numa ocorrência encerrada). */
    disabled?: boolean;
    /** Dica nativa: diz por que a opção está desabilitada. */
    title?: string;
}

interface SegmentedTabsProps<T extends string> {
    /** Accessible name of the group, read by screen readers (e.g. "Status"). */
    label: string;
    value: T;
    onChange: (value: T) => void;
    /** De 2 a 4 opções. Mais que isso não cabe na coluna da lista: o resto vai para o filtro (§9.5). */
    options: SegmentedTabsOption<T>[];
    /**
     * `inline` (padrão): "Abertas (2)" numa linha, colunas iguais.
     * `stacked`: rótulo em cima e contador embaixo, cada opção com a largura de que precisa. Para 4
     * opções com contador numa coluna estreita (lista de Ocorrências, 272 px em 1024), sem rolagem
     * lateral nem rótulo cortado (FRONT #63).
     */
    layout?: 'inline' | 'stacked';
}

const GRID_COLS_CLASS: Record<number, string> = {
    2: 'grid-cols-2',
    3: 'grid-cols-3',
    4: 'grid-cols-4',
};

/**
 * Single-choice filter over the list below it. ARIA pattern of the panel (FRONT #42):
 * a `role="group"` with a name and `aria-pressed` buttons, the same as the Reports period
 * toggle; Tab moves between options and Enter/Space picks one (see docs/design-system.md).
 */
export function SegmentedTabs<T extends string>({ label, value, onChange, options, layout = 'inline' }: SegmentedTabsProps<T>) {
    const stacked = layout === 'stacked';
    return (
        <div
            role="group"
            aria-label={label}
            className={`${stacked ? 'flex' : `grid ${GRID_COLS_CLASS[options.length] ?? 'grid-cols-2'}`} gap-1 bg-muted rounded-lg p-1`}
        >
            {options.map((opt) => (
                <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChange(opt.value)}
                    aria-pressed={value === opt.value}
                    disabled={opt.disabled}
                    title={opt.title}
                    className={`${
                        stacked
                            ? 'flex flex-1 min-w-fit flex-col items-center justify-center px-2 py-1 lg:max-xl:px-1 whitespace-nowrap'
                            : 'px-2 py-2 lg:max-xl:px-1 truncate'
                    } min-h-11 cursor-pointer rounded-md text-caption font-semibold leading-tight text-center transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                        value === opt.value ? 'bg-card text-brand shadow-xs' : 'text-muted-foreground hover:text-foreground'
                    }`}
                >
                    {stacked ? <span>{opt.label}</span> : opt.label}
                    <Count count={opt.count} stacked={stacked} />
                </button>
            ))}
        </div>
    );
}

function Count({ count, stacked }: { count: number | null | undefined; stacked: boolean }) {
    if (count === undefined) return null;
    if (stacked) {
        // Na linha de baixo, sem parênteses; o leitor de tela ouve "Abertas (2)" como no inline.
        return count === null ? (
            <span className="font-medium tabular-nums">
                <span aria-hidden="true">–</span>
                <span className="sr-only">(carregando)</span>
            </span>
        ) : (
            <span className="font-medium tabular-nums">
                <span className="sr-only">(</span>
                {count}
                <span className="sr-only">)</span>
            </span>
        );
    }
    return count === null ? (
        <>
            {' '}
            <span aria-hidden="true">(–)</span>
            <span className="sr-only">(carregando)</span>
        </>
    ) : (
        <>{` (${count})`}</>
    );
}
