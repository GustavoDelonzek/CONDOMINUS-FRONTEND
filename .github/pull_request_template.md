## O que muda

<!-- Resumo e issue relacionada (Closes #…) -->

## Como testar

<!-- Passos e telas afetadas -->

## Checklist do design system

Só para PRs que mexem em UI. Ver [`docs/design-system.md`](../docs/design-system.md) §1.

- [ ] Só tokens: nenhum hex, valor arbitrário (`text-[…]`, `w-[…px]`, `z-[…]`) ou família crua
      do Tailwind para estado (o `npm run lint` acusa: lint de design, §11)
- [ ] Só componentes de `src/components/ui` (ou o componente novo foi adicionado ao catálogo, §8)
- [ ] Espaçamento e tipografia nas escalas (§4, §5); texto com 12 px ou mais
- [ ] Um `h1` por página; headings em ordem
- [ ] Funciona só com teclado; foco visível; modal e drawer prendem e devolvem o foco
- [ ] Campos com label e erro acessível (`FormField`)
- [ ] Testado em 390, 1024, 1366 e 1920 px, sem scroll horizontal
- [ ] Estados de carregando, vazio e erro; toda ação tem retorno
- [ ] Texto em pt-BR e em sentence case
- [ ] Prints antes e depois anexados
