/*
 * Contraste WCAG 2.2 (docs/design-system.md §12.1): `(L1 + 0,05) / (L2 + 0,05)`, com a luminância
 * relativa sRGB. As cores são lidas dos tokens em tempo de execução (`var(--…)`), então o catálogo
 * mostra o contraste do `index.css` atual: mudou um token, o número muda junto.
 */

export type Rgb = [number, number, number];

/** Resolve um token (`--primary`) para RGB, pelo valor computado de um elemento temporário. */
export function resolveTokens(names: readonly string[]): Record<string, Rgb> {
    const probe = document.createElement('span');
    probe.style.display = 'none';
    document.body.appendChild(probe);
    const result: Record<string, Rgb> = {};
    for (const name of names) {
        probe.style.color = '';
        probe.style.color = `var(${name})`;
        const match = getComputedStyle(probe).color.match(/\d+(\.\d+)?/g);
        result[name] = match ? [Number(match[0]), Number(match[1]), Number(match[2])] : [0, 0, 0];
    }
    probe.remove();
    return result;
}

function channel(value: number) {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance([r, g, b]: Rgb) {
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: Rgb, b: Rgb) {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}

/** "5,6:1", com vírgula decimal como no documento. */
export function formatRatio(ratio: number) {
    return `${ratio.toFixed(1).replace('.', ',')}:1`;
}

export function toHex([r, g, b]: Rgb) {
    return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}
