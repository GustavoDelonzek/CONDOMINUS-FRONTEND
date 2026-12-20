const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

/** "Bloco 2" before "Bloco 10", "101" before "1001"; ignores case and accents. */
export function naturalCompare(a: string, b: string) {
  return collator.compare(a, b);
}
