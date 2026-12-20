import { useEffect, useRef } from 'react';

interface SegmentedTabsOption<T extends string> {
    value: T;
    label: string;
    /**
     * Contador ao lado do rótulo. `null` enquanto carrega: mostra "–", nunca um "(0)" provisório
     * (§9.5). Sem ele (ex.: "Lista | Calendário" das Reservas), só o rótulo.
     */
    count?: number | null;
}

interface SegmentedTabsProps<T extends string> {
    /** Accessible name of the group, read by screen readers (e.g. "Status"). */
    label: string;
    value: T;
    onChange: (value: T) => void;
    options: SegmentedTabsOption<T>[];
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
export function SegmentedTabs<T extends string>({ label, value, onChange, options }: SegmentedTabsProps<T>) {
    // Five or more do not fit side by side in the inbox column: one row that
    // scrolls sideways instead of wrapping into two (FRONT #43).
    const scrolls = options.length > 4;
    const rowRef = useRef<HTMLDivElement>(null);

    // The chosen tab stays in sight, also when it changes from outside (e.g. a reset).
    useEffect(() => {
        const row = rowRef.current;
        const active = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
        if (!scrolls || !row || !active) return;
        if (active.offsetLeft < row.scrollLeft) {
            row.scrollTo({ left: active.offsetLeft - 4 });
        } else if (active.offsetLeft + active.offsetWidth > row.scrollLeft + row.clientWidth) {
            row.scrollTo({ left: active.offsetLeft + active.offsetWidth - row.clientWidth + 4 });
        }
    }, [scrolls, value]);

    return (
        <div
            ref={rowRef}
            role="group"
            aria-label={label}
            className={`${
                scrolls ? 'relative flex overflow-x-auto custom-scrollbar' : `grid ${GRID_COLS_CLASS[options.length] ?? 'grid-cols-2'}`
            } gap-1 bg-muted rounded-lg p-1`}
        >
            {options.map((opt) => (
                <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChange(opt.value)}
                    aria-pressed={value === opt.value}
                    className={`${
                        scrolls ? 'grow shrink-0 whitespace-nowrap px-3' : 'px-2 lg:max-xl:px-1 truncate'
                    } min-h-11 py-2 cursor-pointer rounded-md text-caption font-semibold leading-tight text-center transition-colors ${
                        value === opt.value ? 'bg-card text-brand shadow-xs' : 'text-muted-foreground hover:text-foreground'
                    }`}
                >
                    {opt.label}
                    {opt.count === undefined ? null : opt.count === null ? (
                        <>
                            {' '}
                            <span aria-hidden="true">(–)</span>
                            <span className="sr-only">(carregando)</span>
                        </>
                    ) : (
                        ` (${opt.count})`
                    )}
                </button>
            ))}
        </div>
    );
}
