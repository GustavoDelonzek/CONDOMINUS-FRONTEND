import { cn } from '@/lib/utils';

/**
 * Classes da pílula de filtro (docs/design-system.md §8 e §9.5): `FilterChip` e o gatilho `chip` do
 * `DateRangePicker` ("Período: últimos 30 dias"). Texto `caption` 500, 32 px no desktop e 44 px abaixo
 * de `md` (§6.4). Ligado ou aplicado: `primary-soft` com borda e texto da marca (§3.4); desligado:
 * borda `--input` (controle, 3:1) sobre o card.
 */
export function filterChipClasses(active: boolean) {
    return cn(
        'inline-flex h-11 shrink-0 cursor-pointer items-center gap-1 rounded-full border px-3 text-caption font-medium whitespace-nowrap md:h-8',
        'transition-colors duration-150 motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-50',
        "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
        active
            ? 'border-brand-accent bg-primary-soft text-brand-soft-foreground hover:border-primary'
            : 'border-input bg-card text-muted-foreground hover:bg-accent hover:text-foreground',
    );
}
