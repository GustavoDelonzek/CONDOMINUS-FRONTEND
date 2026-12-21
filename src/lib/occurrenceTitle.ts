/**
 * Título de uma ocorrência sem repetir a categoria (FRONT #63, docs/design-system.md §9.8).
 *
 * Até a correção da API, o título gerado ao criar (bot ou painel, sem título informado) vinha como
 * "Limpeza: Lixo acumulado…", e a categoria já aparece ao lado, na badge. As ocorrências antigas
 * continuam com o prefixo no banco: aqui ele sai na exibição. Sem título, a categoria é o título.
 */
export function occurrenceTitle(title: string | null | undefined, categoryLabel: string): string {
    if (!title) return categoryLabel;
    const prefix = `${categoryLabel}: `;
    if (title.startsWith(prefix) && title.length > prefix.length) return title.slice(prefix.length);
    return title;
}
