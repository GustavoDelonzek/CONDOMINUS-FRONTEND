# CONDOMINUS-FRONTEND

Painel web do Condominus (React 19 + Vite + Tailwind v4 + TypeScript), em português do Brasil.

## Design system: obrigatório

Toda mudança visual (tela nova, componente novo ou ajuste de estilo) segue
[`docs/design-system.md`](docs/design-system.md). O documento é normativo: quando o código atual
diverge dele, vale o documento. Leia o §1 (regras obrigatórias) antes de escrever UI.

Resumo das regras. O detalhe e os valores estão no documento.

1. **Só tokens.** Nada de hex em `className`, valores arbitrários (`text-[11px]`, `w-[372px]`,
   `z-[60]`, `shadow-[…]`) nem famílias cruas do Tailwind para estado (`bg-red-50`,
   `text-amber-600`). As exceções estão no §3.6.
2. **Só componentes de `src/components/ui`** para botão, campo, badge, card, modal, drawer, abas,
   tabela e cabeçalho de página. Se falta um, crie-o no catálogo (§8), não na página.
3. **Espaçamento** na grade de 4 px, só com os passos permitidos (§4).
4. **Texto:** mínimo de 12 px; só os estilos da escala (§5); pesos 400, 500 e 600.
5. **Um `h1` por página**, vindo do `PageHeader`; headings sem pular nível.
6. **Contraste AA** (4,5:1 para texto). Status nunca só por cor.
7. **Alvo de toque** de 44 × 44 px no celular.
8. **Teclado:** clicável é `<button>` ou `<a>`; foco visível; modal e drawer prendem o foco,
   fecham com Esc e devolvem o foco.
9. **Campos** usam `FormField` (label associado; erro com `aria-describedby`).
10. **Responsivo:** testar em 390, 1024, 1366 e 1920 px; sem scroll horizontal na página nem
    scroll aninhado no mesmo eixo.
11. **Estados:** skeleton, vazio (`EmptyState`) e erro (`ErrorState`); toda ação tem retorno.
12. **Texto da UI** em pt-BR, em sentence case, com botões que começam com verbo.
13. **Movimento** de 150 a 250 ms, respeitando `prefers-reduced-motion`.

Código antigo fora dessas regras é dívida mapeada no plano (§11 do documento, issues #34–#45).
Ao tocar num arquivo, não aumente a dívida. Se a tela inteira está sendo mexida, migre-a.

## Comandos

- `npm run dev`: servidor de desenvolvimento em http://localhost:5173 (a API do backend
  `CONDOMINUS` sobe via docker compose).
- `npm run lint` e `npm run build` (inclui `tsc -b`): os dois precisam passar antes do PR.
  O `npm run lint` inclui o lint de design (`eslint/design-system.js`, §11 do documento), em
  `error`: valor arbitrário, hex, cor crua, peso e escalas fora dos tokens não passam.
