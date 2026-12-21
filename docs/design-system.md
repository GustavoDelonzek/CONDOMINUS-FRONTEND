# Condominus: Design System

> Versão 2, 2026-12-20. Substitui a versão de 2026-07-24 (ver §13, Histórico).
>
> **Este documento é normativo.** Toda tela, componente ou ajuste visual novo segue as
> regras daqui. As regras obrigatórias estão resumidas no §1 e repetidas no `CLAUDE.md` da raiz.
> Quando o código atual diverge do documento, **vale o documento**: a divergência é dívida e
> está mapeada no plano de padronização (§11).
>
> Os valores seguem normas e convenções consolidadas: WCAG 2.2 nível AA, grade de 4/8 px
> (Material Design, Atlassian), Apple Human Interface Guidelines, breakpoints padrão do
> Tailwind CSS e componentes do shadcn/ui (Radix). O §12 diz de onde vem cada valor: norma,
> convenção de mercado, medição feita no projeto ou escolha de projeto.

---

## 1. Regras obrigatórias

Valem para todo código novo e todo código tocado. Em PR, o checklist do template confere estas
regras.

1. **Só tokens.** Cor, espaçamento, raio, sombra, tamanho de fonte e z-index vêm dos tokens
   (§3–§7). Não use hex em `className`, valores arbitrários (`text-[11px]`, `w-[372px]`,
   `shadow-[...]`, `z-[60]`) nem famílias cruas do Tailwind para estado (`bg-red-50`,
   `text-amber-600`). Exceções estão listadas no §3.6. O `npm run lint` acusa a violação como
   erro (lint de design, §11, Fase 4).
2. **Só componentes do catálogo.** Botão, campo, badge, card, modal, drawer, tabs, tabela e
   cabeçalho de página vêm de `src/components/ui` (§8). Se falta um, crie-o no catálogo; não
   resolva com `className` dentro da página.
3. **Espaçamento na grade de 4 px**, usando só os passos permitidos (§4).
4. **Texto: mínimo de 12 px.** Use só os estilos da escala tipográfica (§5) e os pesos 400, 500
   e 600.
5. **Uma página, um `h1`**, que vem do `PageHeader`. Headings sem pular nível.
6. **Contraste AA:** 4,5:1 para texto, 3:1 para texto grande, ícones e bordas de controle.
   Cor nunca é o único sinal: status sempre tem rótulo ou ícone.
7. **Alvo de toque de no mínimo 44 × 44 px** em controles usados no celular. No desktop, o
   mínimo é 32 px de altura com área clicável de 24 px ou mais (WCAG 2.5.8).
8. **Tudo funciona por teclado:** clicável é `<button>` ou `<a>`, nunca `<div onClick>`. O foco é
   sempre visível. Modal e drawer prendem o foco, fecham com Esc e devolvem o foco ao fechar.
9. **Campo tem label associado** (`FormField`). Erro mostra borda e mensagem, ligadas por
   `aria-describedby`.
10. **Responsivo de 360 px a 1920 px.** Teste em 390, 1024, 1366 e 1920 px antes do PR. Nenhum
    scroll horizontal na página e nenhum scroll aninhado no mesmo eixo.
11. **Estados completos:** toda lista ou tela com dados tem carregando (skeleton), vazio
    (`EmptyState` com ação) e erro (`ErrorState` com tentar de novo). Toda ação tem retorno
    (toast, estado do botão ou mudança visível).
12. **Texto em português do Brasil, em sentence case** ("Novo morador", não "Novo Morador").
    Botão começa com verbo. Datas `dd/mm/aaaa`, hora `HH:mm`, moeda `R$ 1.234,56`.
13. **Movimento curto e opcional:** de 150 a 250 ms, respeitando `prefers-reduced-motion`.

---

## 2. Princípios

1. **Clareza antes de decoração.** O síndico não é usuário técnico. Cada tela responde "o que
   precisa da minha atenção?" antes de qualquer outra coisa.
2. **Hierarquia visível.** Uma coisa principal por tela, com peso, tamanho e cor. Se tudo tem o
   mesmo peso, nada se destaca.
3. **Consistência é previsibilidade.** Criar, editar, filtrar e confirmar funcionam do mesmo
   jeito em todas as telas.
4. **Acessível por padrão.** Os componentes do catálogo já resolvem teclado, foco e ARIA, e as
   telas herdam isso.
5. **Coerência com o WhatsApp.** O morador fala pelo WhatsApp, e o painel mostra as conversas
   como conversa.

---

## 3. Cor

### 3.1 Superfícies e texto

| Token | Valor | Uso |
|---|---|---|
| `--background` | `#F5F7FA` | Fundo da aplicação |
| `--card` | `#FFFFFF` | Cards, painéis, listas, drawers. **Sempre diferente do fundo**, para dar profundidade |
| `--muted` | `#F1F4F8` | Preenchimento sutil: cabeçalho de tabela, trilho de abas, inputs desabilitados |
| `--accent` | `#EEF2FF` | Hover e seleção de item de lista e menu (tinta da marca) |
| `--foreground` | `#0F172A` | Texto principal (17,8:1 sobre o card) |
| `--muted-foreground` | `#5B677A` | Texto secundário e metadados (5,7:1 sobre o card, 5,3:1 sobre o fundo, 5,2:1 sobre `--muted`: passa AA em todas as superfícies) |
| `--border` | `#E2E8F0` | Bordas decorativas e divisórias (não identificam controle, então não precisam de 3:1) |
| `--input` | `#8792A2` | Borda de input, select e checkbox (3,1:1 contra o card, WCAG 1.4.11). Inputs ficam sobre card |
| `--ring` | `var(--primary)` | Anel de foco |

### 3.2 Marca

| Token | Valor | Uso |
|---|---|---|
| `--primary` | `#3157F2` | Ação principal, links, item ativo do menu, foco. Texto branco por cima: 5,6:1 ✅ |
| `--primary-foreground` | `#FFFFFF` | Texto sobre `--primary` |
| `--primary-soft` | `#EEF2FF` | Fundo de badge da marca, item ativo, destaque leve |

`--brand` passa a ser apelido de `--primary`. O antigo `--primary: #030213` (herança do
template shadcn) não tem uso e sai.

### 3.3 Semânticas (status)

Cada tom tem quatro papéis. **Preenchimento com texto branco usa o tom 600 ou mais escuro**: os
tons 500 da referência original (`#10B981`, `#EF4444`, `#F59E0B`) não passam AA com texto branco
(2,5:1, 3,8:1 e 2,1:1).

| Tom | `solid` (fundo com texto branco) | `soft` (fundo de badge) | `soft-foreground` (texto da badge) | `accent` (ponto, ícone, borda) |
|---|---|---|---|---|
| success | `#047857` | `#ECFDF5` | `#047857` | `#10B981` |
| warning | `#B45309` | `#FFFBEB` | `#B45309` | `#F59E0B` |
| danger | `#DC2626` | `#FEF2F2` | `#B91C1C` | `#EF4444` |
| info | `#2563EB` | `#EFF6FF` | `#1D4ED8` | `#3B82F6` |
| neutral | `#475569` | `#F1F5F9` | `#334155` | `#94A3B8` |
| brand | `#3157F2` | `#EEF2FF` | `#2742C7` | `#3157F2` |

Exemplos de uso: `bg-success-soft text-success-soft-foreground`, `bg-danger text-white`, ponto
`bg-warning-accent`. **Use o componente `Badge`** (§8) em vez de combinar à mão.

**Contraste da `Badge`** (texto, medido com a fórmula da WCAG). Todas as 18 combinações passam AA:

| Tom | `solid` (branco sobre `solid`) | `soft` (`soft-foreground` sobre `soft`) | `outline` (`soft-foreground` sobre card / fundo / muted) |
|---|---|---|---|
| success | 5,5:1 | 5,2:1 | 5,5 / 5,1 / 5,0:1 |
| warning | 5,0:1 | 4,8:1 | 5,0 / 4,7 / 4,6:1 |
| danger | 4,8:1 | 5,9:1 | 6,5 / 6,0 / 5,9:1 |
| info | 5,2:1 | 6,2:1 | 6,7 / 6,2 / 6,1:1 |
| neutral | 7,6:1 | 9,4:1 | 10,4 / 9,7 / 9,4:1 |
| brand | 5,6:1 | 7,0:1 | 7,8 / 7,3 / 7,1:1 |

A borda da `outline` e o ponto (`dot`) usam `accent` e são decorativos: o texto identifica o
status. O mapa tom → classes fica só em `src/components/ui/badgeVariants.ts` (`softToneClasses`,
`solidToneClasses`, `borderToneClasses`, `accentToneClasses`); superfícies que não são badge (círculo
de ícone, segmento da barra de disponibilidade, ponto da linha do tempo) reaproveitam esses mapas.

### 3.4 Significado fixo

- **Marca (azul):** ação, seleção, item ativo. "Selecionado" é sempre marca, nunca âmbar.
- **Danger:** erro, destrutivo, WhatsApp desconectado, prazo estourado.
- **Warning:** precisa de atenção, aguardando decisão, prioridade média.
- **Success:** concluído, aprovado, conectado.
- **Info:** informativo e neutro-positivo (em andamento).
- **Neutral:** encerrado, inativo, categoria.

O mapa enum → `{ label, tone }` fica **só** em `src/lib/status.ts`. As telas e o Relatório leem
os rótulos e os tons dali; nenhuma página guarda mapa próprio. Tabela tom → uso:

| Tom | Onde aparece hoje |
|---|---|
| brand | Reserva selecionada na barra de disponibilidade (`solid`); reserva confirmada no calendário semanal (`RESERVATION_CALENDAR_TONE`, §9.9); unidade do solicitante; contador de não lidas do sino (`CountBadge tone="brand"`, §9.13); resposta do morador na central de notificações; resposta ao morador na conversa da ocorrência (`primary-soft`); ponto de ocorrência sem resposta na lista |
| danger | Ocorrência de prioridade alta; reserva recusada; horário ocupado na barra (confirmada ou bloqueada); WhatsApp desconectado; comunicado que falhou; falha ao notificar o morador; prazo de resposta estourado |
| warning | Nova ocorrência e reserva pedida na central de notificações (`NOTIFICATION_KIND`); prazo de resposta nas últimas 12 h; ocorrência aberta; prioridade média; reserva aguardando aprovação (também no calendário); horário que pode entrar em conflito na barra; WhatsApp conectando ou não confirmado; morador que contestou a unidade; nota interna |
| success | Comunicado entregue (central de notificações); ocorrência resolvida; reserva confirmada; WhatsApp conectado; morador ativo; comunicado enviado; morador notificado |
| info | Ocorrência em andamento; comunicado na fila |
| neutral | Contadores de fila de trabalho do menu (`CountBadge`, #58); reserva concluída ou cancelada na central de notificações; prazo de resposta em dia; ocorrência encerrada; prioridade baixa; reserva cancelada, concluída, expirada ou bloqueada (no calendário, concluída e bloqueio); morador inativo; vínculo (proprietário, inquilino, dependente, porteiro); categoria; área comum inativa; comunicado com pedido de saída |

**Status e prioridade usam o mesmo padrão de `Badge`** (decisão D9, #63): `soft`, tamanho `sm`, com
uma marca à esquerda. O status leva o ponto (`dot`); a prioridade, o ícone de barras do lucide
(`SignalLow`, `SignalMedium`, `SignalHigh`: uma, duas ou três barras). A marca diferente separa os
dois quando têm o mesmo tom (aberta e média são `warning`), e o texto diz o que é cada um. Os dois
ficam em `OccurrenceStatusBadge` e `OccurrencePriorityBadge` (`src/components/tickets/OccurrenceBadges.tsx`),
usados na lista e no detalhe de Ocorrências e nas pendências do Início ("Prioridade alta", com
`withLabel`). Nenhuma tela monta a badge de status ou de prioridade de ocorrência à mão.

### 3.5 Gráficos

Série principal em `--primary`. Categorias em `--chart-1` a `--chart-5`: `--chart-1` é a própria
`--primary` e as demais vêm da paleta Okabe-Ito, segura para daltonismo (`#E69F00`, `#009E73`,
`#CC79A7`, `#56B4E9`). Eixos usam `--muted-foreground` e a grade usa `--border`. Os gráficos leem os
tokens via `var(--…)`, nunca hex no JSX.

### 3.6 Exceções permitidas

- `WhatsAppPreview` imita a interface do WhatsApp (`#e5ddd5`, balões): cor decorativa isolada.
- `BotPosterModal` (cartaz impresso): neutros fixos para impressão.
- Cores de avatar (`lib/avatar.ts`): variedade decorativa, sem significado de estado.

Toda exceção nova é registrada aqui no mesmo PR. As três ficam no `eslint.config.js` como override
por arquivo, que desliga só `design/no-hex-color` e `design/no-raw-color` (§11, Fase 4).

---

## 4. Espaçamento

Grade de **4 px** com ritmo principal de **8 px**, como no Material Design e no Atlassian. No
Tailwind v4, `--spacing: 0.25rem`, então `p-4` vale 16 px.

**Passos permitidos:** `0`, `0.5` (2 px, só para ajuste óptico de ícone), `1` (4), `2` (8),
`3` (12), `4` (16), `5` (20), `6` (24), `8` (32), `10` (40), `12` (48), `16` (64).
Fora da escala: `1.5`, `2.5`, `3.5`, `7`, `9`, `11`. A altura de controles vem do componente
(§6), não de padding.

| Relação | Espaço | Exemplo |
|---|---|---|
| Dentro do componente (ícone ↔ texto, badge ↔ badge) | 4–8 px (`gap-1`/`gap-2`) | Ícone no botão |
| Elementos relacionados (label ↔ campo, título ↔ descrição) | 4–8 px | `FormField` |
| Itens de um grupo (campos de um formulário, cards de KPI) | 12–16 px (`gap-3`/`gap-4`) | Grade de KPIs |
| Seções da página | 24–32 px (`gap-6`/`gap-8`) | Cabeçalho → conteúdo |
| Padding de card | 16 px (`sm`) ou 24 px (`md`, padrão) | `Card padding="md"` |
| Padding de página | 16 px até `md`, 24 px em `md+`, 32 px em `xl+` | `PageContainer` |
| Padding de drawer e modal | 24 px (16 px no celular) | `Sheet`, `Dialog` |

---

## 5. Tipografia

**Fonte:** Inter Variable, self-hosted (`@fontsource-variable/inter`), com fallback
`ui-sans-serif, system-ui, sans-serif`. O pacote é importado em `src/main.tsx` e a família entra
em `--font-sans` no `@theme` de `src/index.css`. Os `.woff2` vão no bundle (sem Google Fonts), então
a fonte funciona offline e na impressão do Relatório e do Cartaz do bot. Não declare
`font-family` em componente. Números em KPIs, tabelas, horários e protocolos usam
`tabular-nums` (já aplicado a toda `<table>` no `index.css`).

**Escala.** O corpo da UI é 14 px (`text-sm`), o padrão dos componentes do shadcn/ui e do
Tailwind UI. Painéis densos ficam entre 13 e 14 px, e 14 px é o mais seguro para um público não
técnico. 16 px
é para texto corrido e inputs no celular: abaixo de 16 px, o iOS dá zoom ao focar o campo.

| Estilo | Tamanho / altura de linha | Peso | Utilitário | Uso |
|---|---|---|---|---|
| `display` | 30 / 36 px | 600 | `text-display` | Número de KPI |
| `h1` | 24 / 32 px | 600 | `text-h1` | Título da página (`PageHeader`) |
| `h2` | 20 / 28 px | 600 | `text-h2` | Título de painel de detalhe, de seção grande, de modal |
| `h3` | 16 / 24 px | 600 | `text-h3` | Título de card e de grupo |
| `body` | 16 / 24 px | 400 | `text-body` | Texto corrido, mensagens, inputs no celular |
| `body-sm` | 14 / 20 px | 400 ou 500 | `text-body-sm` | **Padrão da UI**: listas, tabelas, labels, botões |
| `caption` | 12 / 16 px | 400 ou 500 | `text-caption` | Metadados, ajuda, contadores. **Mínimo absoluto** |
| `overline` | 12 / 16 px, `uppercase`, `tracking-wide` | 500 | `text-overline` | Rótulo de seção ("SOLICITANTE"). Com moderação |

- **Pesos:** só 400 (regular), 500 (medium) e 600 (semibold). Sem 700 e 900.
- **Comprimento de linha:** texto corrido entre 45 e 75 caracteres, ideal por volta de 66
  (`max-w-prose`, que limita em 65ch).
- **Hierarquia:** a diferença entre níveis vem de tamanho **e** cor (`foreground` vs
  `muted-foreground`), não de caixa alta.
- **Breadcrumb** é `<nav aria-label="Navegação estrutural">`, nunca heading.

---

## 6. Tamanhos

### 6.1 Controles

| Tamanho | Altura | Uso |
|---|---|---|
| `sm` | 32 px | Ações secundárias densas (tabela, toolbar) no desktop |
| `md` | 40 px | **Padrão** no desktop |
| `lg` | 44 px | **Padrão** no celular (abaixo de `md`) e CTA principal |

Botão, input, select e search seguem a mesma tabela, para que alinhem lado a lado.

### 6.2 Ícones (lucide-react)

| Contexto | Tamanho | Traço |
|---|---|---|
| Dentro de texto `caption` ou badge | 12–14 px | 2 |
| Botão, input, item de lista | 16 px | 2 |
| Navegação, cabeçalho de card, ícone de KPI | 20 px | 1,75 |
| Empty state | 32–40 px | 1,5 |

Ícone sozinho é `IconButton` com `aria-label`. Ícone decorativo leva `aria-hidden`.

### 6.3 Avatar

24 px (inline), 32 px (lista), 40 px (cabeçalho de detalhe). O `InitialsAvatar` tem `sm` 32 px e `md`
40 px, e o `SkeletonList` com `avatar` finge o de lista (32 px).

### 6.4 Alvo de toque

44 × 44 px (Apple HIG; WCAG 2.5.5). Quando o visual é menor (ícone de 16 px), a área clicável
cresce com padding e o espaço entre alvos vizinhos é de pelo menos 8 px.

---

## 7. Forma, profundidade, camadas e movimento

### 7.1 Raio (valores fixos)

| Token | Valor | Uso |
|---|---|---|
| `rounded-sm` | 6 px | Badge, checkbox, kbd |
| `rounded-md` | 8 px | Botão, input, select, item de menu |
| `rounded-lg` | 12 px | Card, painel, tabela, alerta |
| `rounded-xl` | 16 px | Modal, drawer, popover grande |
| `rounded-full` | — | Avatar, pill, ponto de status |

Fora da escala: `rounded` (sem sufixo), `rounded-2xl` e `rounded-3xl`.

### 7.2 Elevação

| Nível | Sombra | Uso |
|---|---|---|
| 0 | nenhuma (só `border`) | Itens dentro de um card, tabela |
| 1 | `shadow-xs` + `border` | Card na página |
| 2 | `shadow-md` | Dropdown, popover, toast |
| 3 | `shadow-xl` | Modal, drawer |

### 7.3 Camadas (z-index)

| Token | Valor | Uso |
|---|---|---|
| `z-sticky` | 10 | Cabeçalho de tabela fixo; elemento erguido dentro do próprio bloco (coluna de lista do mestre-detalhe, para o menu de filtro passar por cima do detalhe; barra selecionada na linha do tempo da reserva) |
| `z-header` | 20 | Header e bottom nav |
| `z-dropdown` | 30 | Menu fora de modal (menu do usuário, troca de condomínio) |
| `z-overlay` | 40 | Fundo escurecido |
| `z-modal` | 50 | Modal e drawer |
| `z-popover` | 60 | `Popover` (calendário, lista de horários, `Combobox`, também dentro de um `Sheet`, e a central de notificações do sino, #58); `Tooltip` (vai num portal e tem de passar por cima do menu, do header e de um modal aberto) |
| `z-toast` | 70 | Toasts, o aviso flutuante de pendências (`PendingAlerts`) e o link "Pular para o conteúdo" quando focado |

Não use `z-10`…`z-50` numéricos. O header fica em `z-header` e cria o próprio contexto de
empilhamento, então os menus dele (`z-dropdown`) se comparam só entre si; a coluna de lista
(`z-sticky`) fica abaixo do header.

### 7.4 Movimento

- Hover e pressionado: 150 ms. Entrada de modal, drawer ou toast: 200–250 ms com `ease-out`.
  Saída: 150 ms.
- Animar só `opacity` e `transform`.
- Com `prefers-reduced-motion: reduce`, não há deslocamento, só fade.

### 7.5 Foco

Anel de 2 px em `--ring` com offset de 2 px, só com `:focus-visible` (já global em
`index.css`). Nunca remova `outline` sem substituto.

---

## 8. Catálogo de componentes

Ficam em `src/components/ui`. A base é **shadcn/ui** (Radix + Tailwind), copiada para dentro do
projeto e ajustada aos tokens daqui. Ela traz teclado, foco e ARIA prontos (decisão D1, §10).

`src/components/ui` guarda **só os primitivos do catálogo**. Drawers, modais e peças de uma tela
ficam em `src/components/<domínio>` (`blocks`, `units`, `common-areas`, `residents`,
`reservations`, `announcements`, `tickets`, `whatsapp`, `admin`, `search`), e as telas de estado do app
(carregando, página não encontrada, falha de sessão ou de chunk) em `src/components/app`. Todos são
montados com os primitivos daqui. Todo componente de `src/components/ui` aparece na página de
catálogo (§8.6).

| Componente | API principal | Substitui | Issue |
|---|---|---|---|
| `Button` | `variant: primary \| secondary \| ghost \| danger \| success \| link`, `size: sm \| md \| lg`, `loading` | 75 combinações de classe | #36 |
| `IconButton` | `aria-label` obrigatório no tipo, `size`, `variant` | ~12 variações | #36 |
| `Dialog` / `ConfirmDialog` | `title`, `description`, rodapé padrão | 13 overlays à mão | #37 |
| `Sheet` | `side: right \| bottom`, `size: sm (400) \| md (480) \| lg (640)`, largura total no celular | drawers à mão | #37 |
| `FormField` / `Form` / `FieldGroup` | `label`, `hint`, `error`, `required \| optional`, `counter`, `name` (react-hook-form); gera id e aria | 5 `Field` locais | #38 |
| `Input`, `Textarea`, `Select`, `Checkbox`, `Switch`, `SearchInput`, `Label` | `invalid`, `size` (`Input`, `Select`); `label` e `description` (`Checkbox`, `Switch`) | 11 `inputClass` | #38 |
| `Badge` | `tone: neutral \| brand \| success \| warning \| danger \| info`, `variant: soft \| solid \| outline`, `size: sm (12 px) \| md (14 px)`, `dot`, `asChild`; raio `rounded-sm`, sem caixa alta | 4 formatos | #39 |
| `PageContainer`, `PageHeader` | `width: full \| reading`, `fill`; `title`, `description`, `actions`, `breadcrumb`, `titleId` | 5 estilos de título | #40 |
| `Card`, `CardHeader`, `StatCard`, `Sparkline` | `padding: none \| sm \| md \| lg`, `flat`, `as`; `label`, `value`, `icon`, `tone`, `detail`, `delta` (`kpiDelta`), `sparkline`, `loading`, `size: sm \| md`, `to` | 3 receitas, `MetricCard` | #40, #51 |
| `DataList` | `columns` (`header`, `cell`, `mobile`, `align`), `items`, `getKey`, `label`, `loading`, `empty`, `breakpoint: md \| lg \| xl` | tabelas com scroll horizontal | #40 |
| `Skeleton`, `SkeletonList`, `Spinner` | `className`; `rows`, `avatar`, `label`; `size`, `label` | 20 "Carregando..." | #40 |
| `SegmentedTabs` | `label` (nome do grupo), `value`, `onChange`, `options` (de 2 a 4; `count` `null` enquanto carrega; sem `count`, só o rótulo; `disabled` e `title` por opção), `layout: inline \| stacked`. Filtro de escolha única sobre a lista: `role="group"` com nome e botões `aria-pressed`; Tab passa entre as opções e Enter/Espaço escolhe. **Nunca rola na horizontal** (#63): `inline` (padrão) dá "Abertas (2)" em colunas iguais; `stacked` põe o contador embaixo do rótulo e dá a cada opção a largura de que precisa, para 4 opções com contador numa coluna estreita (lista de Ocorrências: 272 px em 1024). Mais que 4 opções não entra: o resto vai para o filtro (§9.5). A alternância "Lista \| Calendário" das Reservas (#53) e "Responder \| Nota interna" da ocorrência (#63, "Responder" desabilitado quando encerrada) usam o mesmo componente, sem contador. Os toggles avulsos (dia e horário da reserva) usam o mesmo `aria-pressed`. Abas WAI-ARIA (`tablist`/`tab`, setas) só quando trocarem de **conteúdo** | `SegmentedTabs` misto | #42, #53, #63 |
| `FilterChip` | Liga/desliga: `pressed`, `onClick`, `icon`. Aplicado: `onRemove`, `removeLabel` ("Remover filtro Categoria: Limpeza"), com X no fim. Pílula `caption` 500, 32 px no desktop e 44 px abaixo de `md`; ligado ou aplicado em `primary-soft` com borda e texto da marca, desligado com borda `--input` (§9.5) | botão "Sem resposta" à mão e ponto no funil | #63 |
| `InfoDisclosure` | `children` (gatilho visível, ex.: `Badge`), `info` (explicação curta) | `title` como única explicação | #42 |
| `Toaster` / `toast` (sonner) | `toast.success(título, { description, long })`, `toast.warning`, `toast.error(título, { description, onRetry })` de `@/lib/toast`; `Toaster` montado uma vez no `App` | avisos de sucesso ad hoc (Comunicados, Moradores, admin) e ações sem retorno | #48 |
| `EmptyState` | `title`, `description`, `variant: first-use \| no-results \| all-clear`, `icon` (componente lucide), `action`, `onClearFilters`, `clearLabel`, `size: sm \| md`; ilustração em SVG com tokens, `aria-hidden` (§9.10) | ícone e frase soltos | #40, #54 |
| `Alert` | `tone: info \| success \| warning \| danger`, `title`, `icon` (lucide ou `false`), `action`, `variant: inline \| banner`, `live: alert \| status \| none` (§9.6) | caixas de aviso com `bg-destructive/10`, `bg-amber-50` e `-mt-4` | #49 |
| `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent` | Radix Tabs: `value`, `onValueChange`; `TabsList` com `aria-label`. Abas WAI-ARIA (`tablist`/`tab`/`tabpanel`, setas) para trocar o **conteúdo** da página; sublinhado na `--primary`, 44 px no celular e 40 px no desktop. Filtro de lista continua `SegmentedTabs`. Hoje: "Unidades \| Blocos" | Blocos e Unidades em duas páginas | #60 |
| `Tooltip`, `TooltipProvider` | Radix Tooltip: `content`, `side`, `disabled`; um gatilho focável com `ref`. Abre no hover e no foco, fecha com Esc; `z-popover`, fundo `foreground`, texto `caption` 500. **Não é o nome** do controle: o gatilho mantém `aria-label` ou texto. `TooltipProvider` uma vez no `App` | dica à mão com `group-hover` no menu lateral | #60 |
| `Popover` | Radix Popover: `Popover`, `PopoverTrigger`, `PopoverAnchor`, `PopoverContent` (`align`, `sideOffset`, `collisionPadding`), `PopoverClose`. Portal em `z-popover`, card `rounded-xl` com `shadow-md`, nunca passa da tela (rola por dentro); `data-slot="popover-content"` e `isInsidePopover` (`popoverTarget.ts`) para painéis que fecham com clique fora. Base dos seletores abaixo e da central de notificações do sino (no celular ela vira `Sheet`) | — | #59, #58 |
| `Calendar` | `react-day-picker` v9 em pt-BR (`mode: single \| range`, `numberOfMonths`, `disabled`, `startMonth`/`endMonth`). Dia de 44 px no celular e 40 px no desktop; escolhido e pontas do intervalo em `--primary`, meio em `primary-soft`; hoje em 600 sublinhado | `input type="date"` | #59 |
| `DateRangePicker` | `value` (`{ from, to }` em `YYYY-MM-DD` ou `null`), `onChange(valor, atalho)`, `variant: chip \| field`, `label`, `placeholder`, `min`, `max`, `maxDays`, `clearable`, `presets: past \| future`. Atalhos, dois meses a partir de `md`, De/Até digitáveis, duração, Cancelar/Aplicar em rodapé fixo (§8.3) | dois `type="date"` e o toggle de período do Relatório | #59 |
| `DatePicker` | `value` (`YYYY-MM-DD` ou `''`), `onChange`, `min`, `max`, `invalid`, `size`. Campo `dd/mm/aaaa` com máscara e botão que abre um mês | `input type="date"` | #59 |
| `TimePicker` | `value` (`HH:mm` ou `''`), `onChange`, `step` (padrão 30), `invalid`, `size`. Combobox do WAI-ARIA: digitável, lista de 30 em 30 min; duração com `formatTimeSpan` (`lib/dateInput.ts`) | `input type="time"` | #59 |
| `Combobox` | `options` (`value`, `label`, `description`, `group`, `keywords`, `disabled`), `value`, `onChange`, `placeholder`, `searchPlaceholder`, `emptyText`, `loading`, `onSearchChange` (busca na API), `selectedOption`, `footer`. `cmdk` + `Popover`; busca sem acento nem maiúscula; grupos; setas, Enter e Esc | `Select` de unidade e a lista de busca de morador da reserva | #59 |
| `CommandDialog`, `CommandInput`, `CommandList`, `CommandGroup`, `CommandItem`, `CommandItemIcon`, `CommandFooter` | `open`, `onOpenChange`, `title` (só leitor de tela), `description`, e as props do `cmdk` (`shouldFilter`, `value`, `onValueChange`, `loop`); `CommandInput` `trailing`; `CommandItem` `value`, `icon`, `title`, `description`, `meta`, `onSelect`. Paleta de comandos: Radix Dialog + `cmdk`, tela cheia no celular, no alto da tela a partir de `sm` (§8.7) | — | #62 |
| `Kbd` | `children` (tecla ou atalho: "⌘K", "↑↓", "Esc"); `caption` 500, borda `--border`, `rounded-sm` | `<kbd>` à mão | #62 |
| `CountBadge` | `count`, `tone: neutral \| brand`, `active`, `placement: inline \| corner`; acima de 99, "99+"; `aria-hidden` (o nome do controle diz o que conta). `neutral`: fila de trabalho do menu, cinza (`border` + `neutral-soft-foreground`, 8,6:1), branco sobre o item ativo (`card` + `primary-soft-foreground`, 7,8:1); na barra inferior do celular fica cinza também no item ativo, que ali não tem fundo próprio (é marcado pela cor do ícone e pelo indicador), e o branco sumiria sobre `sidebar`. `brand`: não lidas do sino (marca sólida, 5,6:1). No canto, o anel tem a cor da superfície de baixo (`ring-card` por padrão; `ring-sidebar` no menu, `ring-sidebar-active-bg` no item ativo). Nunca tom de perigo (§9.13) | contador vermelho do menu (`bg-destructive`) | #58 |
| `ErrorState`, `Pagination`, `InitialsAvatar` | já existem; `ErrorState` é um `Alert` `danger` com "Tentar de novo" | — | #40, #43, #49 |

**Regra de evolução:** um componente entra no catálogo quando o mesmo padrão aparece em duas
telas. Variante nova se adiciona no componente, não com `className` na tela.

**Setup do shadcn/ui.** `components.json` na raiz; alias `@/` → `src/` no `vite.config.ts` e nos
`tsconfig`; `cn()` (`clsx` + `tailwind-merge`) em `src/lib/utils.ts`, configurado para conhecer os
tokens próprios (`text-body-sm`, `z-modal` etc.). Ao rodar `npx shadcn@latest add`, confira o diff
do `src/index.css`: os tokens daqui prevalecem sobre os do template.

### 8.1 Button e IconButton

`src/components/ui/Button.tsx`, `IconButton.tsx` e `buttonVariants.ts` (variantes com
`class-variance-authority`). Raio `rounded-md`, texto `body-sm` 500, ícone de 16 px, `gap-2`.
Estados: hover de 150 ms, `focus-visible` global (§7.5), desabilitado com `opacity-50` e
`cursor-not-allowed`.

| Variante | Visual | Uso |
|---|---|---|
| `primary` (padrão) | Fundo `--primary`, texto branco | A ação principal da tela ou do rodapé. Uma por área |
| `secondary` | Borda `--border`, fundo card | Ações de apoio: Cancelar, Atualizar, Importar, paginação, recusar antes da confirmação |
| `ghost` | Sem fundo; `--accent` no hover | Ação terciária: Voltar, Limpar filtros, Trocar |
| `danger` | Fundo `--danger`, texto branco | Confirmação destrutiva (`ConfirmDialog`, §9.4) |
| `success` | Fundo `--success`, texto branco | Aprovar e concluir (reservas) |
| `link` | Texto `--primary`, sublinhado no hover, sem altura de controle | Só ação dentro de texto corrido ("Baixar modelo"); ação isolada usa `ghost` `sm` |

| Tamanho | Altura | Uso |
|---|---|---|
| `sm` | 32 px no desktop; 44 px abaixo de `md` | Toolbar e ações densas no desktop |
| `md` (padrão) | 40 px no desktop; 44 px abaixo de `md` (768 px) | Quase tudo |
| `lg` | 44 px | CTA principal, rodapé de drawer e login |

Props: `loading` (troca o ícone por spinner, marca `aria-busy` e desabilita, §9.6), `leftIcon`
(ícone antes do texto, recebe `aria-hidden`) e `asChild` (aplica o estilo a um `<Link>` filho).
O `type` padrão é `button`; formulário passa `type="submit"`.

**IconButton.** Botão só com ícone. `aria-label` é **obrigatório no tipo** (o TypeScript recusa
sem ele); o ícone vai em `icon` e fica `aria-hidden`. Tamanhos: `md` (padrão) 44 × 44 px, o alvo
de toque do §6.4; `sm` 32 px, só em toolbar densa no desktop. Variantes: `ghost` (padrão, ícone
`muted-foreground` que escurece no hover), `secondary`, `primary`, `danger` (ghost destrutivo:
excluir, desativar) e `success` (ghost de confirmação: salvar edição inline).

**Texto:** sentence case e verbo no início ("Adicionar bloco", "Salvar alterações", "Novo
morador"). Durante `loading`, o texto pode virar gerúndio ("Salvando...").

### 8.2 Dialog, Sheet e ConfirmDialog

`src/components/ui/Dialog.tsx`, `Sheet.tsx`, `ConfirmDialog.tsx` e `overlayVariants.ts`, sobre o
Radix Dialog e o Radix AlertDialog (`dialog`, `sheet` e `alert-dialog` do shadcn/ui). O Radix prende
o foco, fecha com Esc, trava o scroll do fundo, isola o fundo com `aria-hidden` (o Radix não marca
`aria-modal` no conteúdo: esconde do leitor de tela tudo o que está fora do overlay, o que tem o
mesmo efeito) e liga `aria-labelledby` e `aria-describedby` ao cabeçalho. Os overlays abrem por estado (sem `DialogTrigger`), então
`useOverlayFocus` guarda o elemento focado na abertura e devolve o foco a ele ao fechar.

| Peça | Uso |
|---|---|
| `Dialog` + `DialogContent size` | `sm` (`max-w-sm`), `md` (padrão, `max-w-lg`), `lg` (`max-w-2xl`), `xl` (`max-w-4xl`, tabela). Fica 16 px longe das bordas da tela e o corpo rola por dentro |
| `Sheet` + `SheetContent side size` | `side="right"` (padrão) com `size` `sm` 400, `md` 480 (padrão) e `lg` 640 px, largura total no celular; `side="bottom"` para menu no celular |
| `DialogHeader` / `SheetHeader` | `title` (`h2`, estilo `h2`), `description`, `actions` (ex.: "Atualizar") e o botão "Fechar"; `closeDisabled` enquanto salva |
| `DialogBody` / `SheetBody` | Área rolável, padding de 24 px (16 px no celular) |
| `DialogFooter` / `SheetFooter` | Secundário primeiro, primário por último (§9.3) |
| `ConfirmDialog` | `role="alertdialog"`; o foco começa em "Cancelar"; clique fora não fecha. O título é `h2` como nos outros overlays, mas com o **estilo `h3`**: é uma pergunta curta num diálogo `sm`, e o estilo `h2` competiria com a mensagem. Exceção registrada (#42) |

Raio `rounded-xl`, sombra `shadow-xl`, fundo em `z-overlay` e conteúdo em `z-modal` (§7.3). Entrada
de 200–250 ms e saída de 150 ms; com movimento reduzido, só fade (§7.4). Para o primeiro campo de
um formulário receber o foco ao abrir, marque-o com `data-autofocus` (não use `autoFocus`: ele
rouba o elemento para onde o foco volta). Para impedir o fechamento enquanto salva, ignore o
`onOpenChange(false)` durante o `loading`.

**Saída animada (#49).** O `open` é sempre controlado. Overlay que a página abre por estado
(`{alvo && <Drawer />}`) passa por `useOverlayPresence(valor, aberto)`
(`src/components/ui/useOverlayPresence.ts`): ele mantém o drawer montado com `open={false}` durante a
saída de 150 ms, com o último valor (o título não troca), e desmonta em seguida para o próximo abrir
limpo. Os drawers recebem `open` (padrão `true`). O `ConfirmDialog` congela título, mensagem e
botão enquanto fecha, então `Excluir ${alvo?.name ?? 'bloco'}?` não volta ao texto genérico na saída.

**O que não é Button:** item de lista ou de menu, opção de seleção (cards de condomínio, horários,
dias), abas e controles segmentados (`aria-pressed`) e item de navegação. Esses usam o componente
próprio (`SegmentedTabs`, #42; `DataList`, #40; `Dialog`, #37).

### 8.3 Campos de formulário

`src/components/ui/FormField.tsx`, `Input.tsx`, `Textarea.tsx`, `Select.tsx`, `SearchInput.tsx`,
`Checkbox.tsx`, `Switch.tsx`, `Label.tsx` e `fieldVariants.ts`. Base: `input`, `textarea`,
`checkbox`, `switch`, `label` e `form` do shadcn/ui, ajustados aos tokens.

**Aparência.** Borda `--input` (3,1:1, §3.1), fundo `--card`, raio `rounded-md`. Altura de 40 px no
desktop e 44 px abaixo de `md` (`size="md"`, padrão); `size="sm"` dá 32 px no desktop, só em toolbar
densa. Texto de 16 px no celular e 14 px a partir de `md` (`text-body md:text-body-sm`, o
`text-base md:text-sm` do shadcn), para o iOS não dar zoom. Foco: anel global (§7.5) e borda
`--primary`. Desabilitado: fundo `--muted`. Erro (`aria-invalid`): borda e anel `--danger`.

**FormField.** Envolve um único campo e liga sozinho `htmlFor`, `id` (`useId`), `aria-invalid`,
`aria-required` e `aria-describedby` (ajuda e erro). O erro aparece com ícone e texto `caption`
abaixo do campo, além da borda. Props: `label`, `hint`, `error`, `required` (só `aria-required`),
`optional` (mostra "(opcional)"), `counter` ("42/120" à direita do rótulo) e `name`.

- **Conteúdo:** a maioria dos campos é obrigatória, então **marca-se o opcional**, não o
  obrigatório. Sem asterisco.
- **Com react-hook-form:** envolva o `<form>` em `<Form {...form}>` (o `FormProvider`, como o `form`
  do shadcn) e passe `name` ao `FormField`; o erro sai do `formState` do campo. Os campos usam
  `{...register('campo')}` normalmente.
- **Sem react-hook-form:** passe `error` direto.
- **Um erro para vários campos** (login; o `DateRangePicker` faz o mesmo com De e Até): `invalid` em cada campo e
  `aria-describedby` apontando para a mensagem única.
- **Campo sem rótulo visível** (busca, edição inline em lista, filtros de toolbar): `aria-label`.
  `SearchInput` exige `aria-label` no tipo.
- **Escolha feita com botões ou lista** (dias, horários, morador): `FieldGroup` (`<fieldset>` +
  `<legend>`).

**Select nativo: só para lista curta e fixa** (decisão D11, #59). O `Select` é o `<select>` do
navegador estilizado, não o Radix Select: no celular abre o seletor do sistema, funciona com
`register` sem `Controller`, não precisa de portal nem z-index dentro de `Sheet`/`Dialog` e já vem
com teclado e leitor de tela. Vale para opções de texto curto que cabem de olho (papel, vínculo,
status, categoria, prioridade, ordem, área comum, bloco, UF). **Lista longa, que cresce com o
condomínio ou que pede busca** (unidade, morador) usa o `Combobox`. `className` do `Select` e do
`SearchInput` vai no contêiner (largura); o controle ocupa 100% dele.

**Datas, horários e Combobox** (#59; protótipos "Seletor de período" e "Combobox e seletor de
horário"; base shadcn/ui: `popover`, `calendar` sobre `react-day-picker` v9 com `date-fns` em pt-BR e
`command` sobre `cmdk`). Nenhuma tela usa `input type="date"` ou `type="time"`: a aparência mudava de
navegador para navegador e não havia atalhos.

- **O contrato com a API não muda.** Os seletores recebem e devolvem `YYYY-MM-DD` e `HH:mm`, como os
  campos nativos; só a exibição e a digitação usam `dd/mm/aaaa` (§1 regra 12). As contas são na data
  local (`src/lib/dateInput.ts`), sem passar por UTC.
- **`DateRangePicker`:** gatilho `chip` ("Período: últimos 30 dias", a pílula do `FilterChip`, ligada
  quando há período) acima do conteúdo, como no Relatório; ou `field` (altura de campo, "Qualquer
  data" sem período) dentro de formulário e do painel de filtros (Ocorrências, Reservas). O popover
  tem os atalhos à esquerda (Hoje, Ontem, Últimos 7 dias, Últimos 30 dias, Este mês, Mês passado,
  Últimos 3 meses, Personalizado; o atalho em uso tem o visto e `aria-pressed`), dois meses lado a
  lado a partir de `md` e um no celular (atalhos em duas colunas em cima), De e Até digitáveis com a
  duração ("30 dias") e Cancelar / Aplicar. **Só atalhos e calendário rolam**: De/Até, a mensagem e
  Cancelar / Aplicar ficam num rodapé fixo, sempre à vista mesmo em tela baixa (notebook de ~650 px,
  celular). Nada muda antes do "Aplicar"; Esc e clique fora cancelam. A data digitada vale quando o
  ano tem quatro dígitos; a barra digitada é respeitada ("1/12/2026" vale como 01/12/2026) e, ao sair
  do campo, "1/12/26" também vale. O erro (data inválida, ao sair do campo ou com o ano completo;
  início depois do fim; fora de `min`/`max`; mais que `maxDays`) aparece embaixo dos campos, que
  ficam inválidos, e desabilita o "Aplicar". O "Aplicar" nunca fica desabilitado sem motivo: sem
  erro e sem intervalo completo, a mesma linha diz o que falta ("Escolha a data final.", "Termine de
  digitar a data"). Clicar num dia com o intervalo completo começa outro. `presets="future"` troca
  os atalhos pelos que olham para a frente (Hoje, Amanhã, Próximos 7 e 30 dias, Este mês inteiro,
  Próximo mês, Mês passado), para o que tem data marcada: filtro de Reservas. `clearable` põe "Limpar período" nos filtros. No
  Relatório, "Últimos 30 dias" continua indo sem datas (o padrão da API, no fuso do condomínio).
- **`DatePicker`:** campo digitável com máscara (as barras entram sozinhas; a barra digitada é
  respeitada) e botão de calendário de um mês (Alt + seta para baixo também abre). Texto que não é data volta ao valor anterior ao sair.
- **`TimePicker`:** combobox do WAI-ARIA (foco no campo, `aria-activedescendant`): clique ou seta para
  baixo abrem a lista de 30 em 30 min na opção mais perto, já rolada até ela (no meio da lista);
  Enter escolhe, Esc fecha. Digitar "9",
  "930", "9h30" ou "18:15" vale e vira `HH:mm` ao sair. A duração vem da tela com `formatTimeSpan`
  ("Duração: 7 h 30 min (termina no dia seguinte)" nos períodos de reserva; "Aberta por 14 h").
- **`Combobox`:** gatilho com a cara do `Select` (`role="combobox"`), que mostra "Bloco A · 302" e o
  morador ao lado. Abre com a busca focada e a opção escolhida ativa; setas, Enter, Esc. Opções
  agrupadas (`group`, rótulo `overline`), com descrição em `muted-foreground` e a escolhida em
  `primary-soft` com o visto; a ativa pelo teclado em `--muted`. Filtra sozinho pelo rótulo,
  descrição, grupo e `keywords`, sem acento nem maiúscula; com `onSearchChange`, a busca vai para a
  API (morador da reserva) e a lista vem pronta (acento e maiúscula seguem a API: hoje "joao" não acha
  "João"), com `loading` e `footer` ("Refine a busca para ver
  mais."). Hoje: unidade do morador (por bloco, com os moradores ativos, busca por número, bloco e
  nome) e morador da nova reserva.
- **Com react-hook-form:** ligue por `useController` (não `<Controller>`), para o seletor ser o filho
  direto do `FormField` e receber o `id` e os `aria-*`. O `onBlur` do `Combobox` só dispara quando o foco sai
  com a lista fechada: abrir a busca não marca o campo como tocado (sem erro enquanto se escolhe).
- **Dentro de `Sheet` e do painel de filtros:** o popover vai num portal em `z-popover`; o painel de
  filtros feito à mão ignora o clique dentro dele (`isInsidePopover`). Esc fecha só o popover.

**Checkbox e Switch.** Radix, controlados por `checked` e `onCheckedChange`. Com `label`, o texto é
clicável e a linha tem 44 px no celular; `description` vira texto de apoio ligado por
`aria-describedby`. `Checkbox` para opção dentro de formulário com "Salvar"; `Switch` para
preferência que vale na hora (ex.: aviso de novas ocorrências no WhatsApp).

### 8.4 Composição de página: PageContainer, PageHeader, Card, StatCard, DataList, Skeleton e Spinner

`src/components/ui/PageContainer.tsx`, `PageHeader.tsx`, `Card.tsx` (com `cardVariants.ts`),
`StatCard.tsx`, `DataList.tsx`, `Skeleton.tsx` e `Spinner.tsx`.

**PageContainer.** Moldura de toda página: padding de 16 px, 24 px em `md+` e 32 px em `xl+`, e
`gap-6` entre as seções (§4). Não rola sozinho: o scroll é o da área de conteúdo do layout (nada de
`h-full overflow-y-auto` na página, que criava scroll aninhado).

| Prop | Uso |
|---|---|
| `width="full"` (padrão) | Listas e dashboards, até `max-w-screen-2xl` (1536 px), centralizado |
| `width="reading"` | Formulário e leitura, até `max-w-3xl` (768 px). Hoje: Relatório |
| `fill` | Mestre-detalhe (Ocorrências, Reservas): altura toda, sem padding nem largura máxima; as colunas têm scroll e padding próprios. A página passa `lg:flex-row` quando põe as colunas lado a lado |

**PageHeader.** `title` vira o único `h1` da página, em `text-h1`; `description` em `body-sm`
`muted-foreground`; `actions` à direita a partir de `md` e abaixo do título no celular;
`breadcrumb` é uma linha opcional acima do título (ex.: "Voltar" de detalhe). O caminho
"Início / Página" continua no header do layout, como `<nav>`. Na coluna da lista de um
mestre-detalhe, passe `className="flex-row items-center justify-between"` para manter o título e
os botões na mesma linha também no celular.

**Card.** Uma receita só: `bg-card`, `border-border`, `rounded-lg` (12 px, §7.1) e elevação 1
(`shadow-xs` + borda, §7.2).

| Prop | Valores |
|---|---|
| `padding` | `none` (lista, tabela ou `DataList` encostados na borda; corta o excesso), `sm` 16 px, `md` (padrão) 24 px (16 px no celular), `lg` 32 px (24 px no celular) |
| `flat` | Sem sombra (elevação 0): card dentro de outra superfície branca, como o painel de detalhe de Ocorrências ou um `Sheet` |
| `as` | `div` (padrão), `section`, `article`, `aside`, `li` |

Elemento que não pode ser `Card` (ex.: `<form>` que é o próprio card do login) usa
`cardVariants({ padding })` no `className`. `CardHeader` dá o título do card (`h2` por padrão, `h3` ou `h4`,
sempre no estilo `h3`), `description` em `caption` e `actions` à direita.

**StatCard.** Número ou dado em destaque dentro de um `Card`. `size="md"` (padrão) é o KPI: ícone
num círculo do `tone` (`softToneClasses`, §3.3), rótulo em `body-sm` 500, valor em `text-display`
com `tabular-nums`, `detail` e `delta` (`{ label, tone }`) em `caption`. `size="sm"` é o dado de um
detalhe (Categoria, Data, Horário): ícone à esquerda, rótulo em `caption`, valor em `text-h3`.
`loading` troca valor e detalhe por skeleton; `to` torna o card inteiro um link; `flat` como no
`Card`. Ícone: lucide de 20 px com `strokeWidth={1.75}` (§6.2).

**Variação e sparkline (#51).** O `delta` compara o KPI com o período de mesmo tamanho logo antes
e é montado por `kpiDelta` (`src/lib/kpiDelta.ts`), nunca à mão:

- **Texto explícito com seta:** "↓ 18% vs. 30 dias anteriores" (seta `ArrowUp`/`ArrowDown`/`Minus` de
  12 px, `aria-hidden`), e uma frase completa para o leitor de tela ("Queda de 18% em relação aos 30
  dias anteriores: melhora"). Porcentagem quando o anterior não é zero; com anterior zero, a
  diferença no próprio valor ("5", "2 h"); na avaliação, em pontos ("0,3 ponto").
- **Cor pelo significado, não pelo sinal:** `better: 'down'` em tempos (cair é bom → `success`),
  `'up'` na avaliação, `'none'` em volumes (registradas, conversas do bot → `neutral`).
- **Sem dado anterior** (a API manda `previous: null` quando o condomínio não tem histórico antes do
  período, ou a mediana anterior é nula): "— vs. 30 dias anteriores", nunca "0%". KPI que é o estado
  de agora (abertas, pendentes) não tem `delta`.
- **Sparkline** (`Sparkline.tsx`, recharts): a série diária do período, linha `--chart-1` com área
  leve, sem eixos nem tooltip, `aria-hidden`, 32 px de altura, abaixo do valor, que continua sendo a
  informação principal. Some na impressão e com menos de 2 dias com dado. O `StatCard` a carrega
  com `lazy`, então o recharts não entra no bundle inicial.

**DataList.** Lista de registros responsiva (§9.7): `<table>` a partir do `breakpoint` e `<ul>` de
cards abaixo dele, com as colunas declaradas uma vez. Nunca scroll horizontal. Vai dentro de
`Card padding="none"`, seguido do `Pagination`.

| Campo da coluna | Uso |
|---|---|
| `id`, `header` | Identificador e cabeçalho; no card do celular o `header` vira o rótulo (`<dt>`) |
| `cell(item)` | Conteúdo, o mesmo na tabela e no card |
| `mobile` | `primary` (topo do card, sem rótulo), `actions` (canto superior direito), `detail` (padrão: linha "rótulo: valor") ou `hidden` |
| `align` | `right` para números e ações |
| `className` | Classe extra da célula da tabela (ex.: `whitespace-nowrap` no telefone) |

Props da lista: `items` (`null` enquanto a primeira carga não chegou: mostra skeleton), `getKey`,
`label` (vira `<caption>` da tabela e `aria-label` da lista), `loading`, `loadingRows`, `empty`
(normalmente um `EmptyState`) e `breakpoint` (`md` padrão; `lg` com mais de 5 colunas, como
Comunicados, para a tabela não ficar espremida ao lado do menu recolhido; `xl` quando a tabela
não cabe em 1024 px, como Moradores). Ação de
linha é `IconButton` com o nome do item no `aria-label` ("Editar Ana Ribeiro").

**Alert** (`src/components/ui/Alert.tsx`, #49). Aviso que fica na tela: fundo `soft` do tom, borda
`accent`, ícone de 20 px e título 600 em `soft-foreground`, corpo em `foreground` (`body-sm`).
`variant="inline"` (padrão) é a caixa `rounded-lg` no conteúdo ou no formulário (erro geral acima do
rodapé, carga parcial, envio gradual); `variant="banner"` é a faixa de largura total do topo do layout,
para alerta do sistema que não tenha lugar no menu (hoje sem uso: o WhatsApp desconectado foi para o
rodapé do menu lateral, #60, §9.1). O papel ARIA vem do tom: `danger` é `alert`, os outros `status`;
`live="none"` para aviso que já chega com a página. A cor nunca é o único sinal: ícone e texto vêm
sempre. Página não monta caixa de aviso à mão.

**Skeleton e Spinner.** `Skeleton` é um bloco `bg-muted` com `animate-pulse` (parado com
`prefers-reduced-motion`), decorativo (`aria-hidden`); o formato vem do `className`. Quem anuncia
o carregamento é o contêiner: `SkeletonList` (`rows`, `avatar`, `label`, `divided`) já é um
`role="status"` com o `label` em `sr-only`. `Spinner` (`size: sm | md | lg`) é só para espera sem
formato conhecido (página carregando, convite do cartaz); com `label`, vira `role="status"`. Lista
e card usam skeleton, nunca texto "Carregando...". Contadores de abas (`SegmentedTabs`) recebem
`count: null` enquanto carregam e mostram "(–)", nunca um "(0)" provisório (§9.5).

### 8.5 Toast

`src/components/ui/Toaster.tsx` (o `<Toaster>` do `sonner`, wrapper `sonner` do shadcn/ui) e
`src/lib/toast.ts` (o `toast` que as telas chamam). As telas **não** importam o `sonner` direto: as
durações e o "Tentar de novo" ficam num lugar só.

- **Aparência:** o sonner roda sem estilo próprio (`unstyled`); o toast é um card (`bg-card`, borda,
  `rounded-lg`, elevação 2 `shadow-md`), texto `body-sm`, título 500 e descrição em
  `muted-foreground`. Ícone de 20 px no tom do §3.3 (`text-success`, `text-danger`, `text-warning`):
  o ícone e o texto dizem o tipo, não só a cor. "Tentar de novo" é `Button secondary sm`; o fechar é
  `IconButton` (44 px no celular, 32 px no desktop) com `aria-label="Fechar aviso"`.
- **Posição:** canto inferior direito, 24 px das bordas no desktop. No celular (até 600 px) ocupa a
  largura com 16 px de margem. Enquanto existe o bottom nav (abaixo de `md`), o toast fica 16 px
  **acima** dele: o nav tem `data-bottom-nav` e o `index.css` sobe `--toast-offset-bottom` para
  80 px. Sem bottom nav (login, seleção de condomínio), 16 px da borda.
- **Camada:** `z-toast` (§7.3), pela variável `--z-toast`, porque o CSS do sonner fica fora das
  camadas do Tailwind e teria de ser sobrescrito no `index.css`.
- **Movimento:** entrada de 250 ms `ease-out` e saída de 150 ms (§7.4). Com
  `prefers-reduced-motion`, só fade (o sonner, sozinho, cortaria toda a transição).
- **Acessibilidade:** a região é uma `<section aria-live="polite">` ("Notificações (Alt+T)"):
  o leitor de tela anuncia o toast sem tirar o foco de onde está. O tempo pausa com o mouse em cima
  e com a aba escondida; Alt+T leva o foco até os toasts.
- **Durações:** sucesso 4 s; erro, aviso e sucesso com `long` (descrição para ler, ex.: quantos vão
  receber o comunicado) 8 s.

### 8.6 Página de catálogo (`/dev/design-system`)

Documentação viva do design system (#50), em `src/pages/dev/DesignSystemCatalog.tsx` e
`src/pages/dev/catalog/`. Abra http://localhost:5173/dev/design-system com o `npm run dev`
rodando; não precisa de login nem chama a API (salvar, excluir e confirmar só simulam a espera e
mostram o toast).

- **Fundamentos:** cores lidas do `index.css` em tempo de execução, com o contraste de cada par
  calculado pela fórmula da WCAG (mudou um token, o número muda junto), escala tipográfica,
  espaçamento, raio, elevação, camadas, ícones e movimento.
- **Componentes e padrões:** todos os de `src/components/ui`, com variantes, tamanhos e estados
  (desabilitado, carregando, erro, vazio), `Dialog`, `Sheet` e `ConfirmDialog` abríveis e os toasts.
  Cada item tem link para a seção deste documento.
- **Larguras de teste:** o seletor no cabeçalho mostra o catálogo num iframe de 390, 1024, 1366 ou
  1920 px (§9.2).
- **Só em desenvolvimento:** o `App` registra a rota só com `import.meta.env.DEV`, com import
  `lazy`. No build de produção a condição vira `false` e o Rollup descarta o import: o chunk não
  aparece no `dist` e o endereço cai em "Página não encontrada".

Componente novo ou variante nova no catálogo entra também nesta página, no mesmo PR.

### 8.7 CommandDialog e Kbd

`src/components/ui/CommandDialog.tsx` e `Kbd.tsx` (#62; `command` + `dialog` do shadcn/ui, sobre o
`cmdk` e o Radix Dialog). Base da busca global (§9.12); o rótulo do atalho ("⌘K" no Mac, "Ctrl K" nos
outros) vem de `searchShortcutLabel` (`src/lib/platform.ts`).

- **Posição:** abaixo de `sm` ocupa a tela toda (celular, sem margem nem raio); a partir de `sm` fica
  64 px abaixo do topo, com até 672 px (`max-w-2xl`), `rounded-xl`, `shadow-xl`, e cresce com o
  conteúdo até 64 px do fim da tela, a lista rolando por dentro (uma rolagem só). Fundo em
  `z-overlay`, conteúdo em `z-modal`, entrada e saída do `Dialog` (§7.4).
- **Teclado e leitor de tela:** o Radix prende o foco, fecha com Esc e clique fora e esconde o fundo;
  `useOverlayFocus` devolve o foco ao que estava focado ao abrir. O `cmdk` liga o campo
  (`role="combobox"`, `aria-activedescendant`) à lista (`listbox`/`option`): o foco fica no campo e
  ↑↓ andam pelas opções (com `loop`, do fim volta ao começo), Enter escolhe. O diálogo tem nome
  (`title`, em `sr-only`) e a `description` diz o que a paleta alcança e as teclas.
- **Peças:** `CommandInput` com a lupa, 56 px de altura e texto `body` (16 px: sem zoom no iOS), e
  `trailing` para spinner, "Esc" ou o "Fechar" do celular; `CommandGroup` com rótulo `overline`;
  `CommandItem` de 44 px no mínimo, ativa em `--accent`, com `icon` (avatar de 32 px ou
  `CommandItemIcon`, quadrado `rounded-md` de 32 px com o `soft` do tom e ícone de 16 px), título
  `body-sm` 500, descrição `caption` `muted-foreground` (as duas cortadas numa linha) e `meta` à direita
  (ex.: `Badge` de status); `CommandFooter` em `--muted` com as teclas, escondido abaixo de `sm`.
- **`Kbd`:** só mostra a tecla. O atalho de verdade vai em `aria-keyshortcuts` do controle, e o `Kbd`
  leva `aria-hidden` quando o texto ao lado já diz tudo.

---

## 9. Padrões

### 9.1 Estrutura de página

```
PageContainer
  PageHeader (h1 + descrição + ações à direita; no celular as ações quebram abaixo)
  [Toolbar: busca + filtros + abas]
  Conteúdo (Card / DataList / grade)
```

- Páginas de lista e dashboard ocupam a largura toda até `max-w-screen-2xl`. Formulários e
  leitura usam `max-w-3xl`.
- **Moldura do painel (`AppShell`, #44):** síndico e admin usam o mesmo `AppShell`
  (`src/components/layout`), que muda só as seções do menu (`navigation.ts`), o topo e o rodapé do
  menu e o header. O `h1` é sempre o do `PageHeader`, nunca o do header.
- **Menu lateral (`AppSidebar`, #60)**, a partir de `md`:
  - **topo:** o condomínio ativo (`CondoSwitcher variant="sidebar"`: iniciais num quadrado da marca,
    nome em até duas linhas e "48 unidades · 2 blocos", do `condominium` do resumo do painel); troca de
    condomínio quando há mais de um. O admin mostra o logo. Logo abaixo, o botão "Buscar… ⌘K" da
    busca global (#62, §9.12): cara de campo (`--muted`, borda, 36 px em `lg+`, 44 px abaixo), mas é um
    botão que abre a paleta; recolhido, a lupa com a dica "Buscar (⌘K)", como os itens;
  - **seções com rótulo** (`overline`): sem rótulo, Início; **Operação** (Ocorrências, Reservas,
    Comunicados); **Condomínio** (Moradores, Unidades e blocos, Áreas comuns); **Análise**
    (Relatório). Item de 36 px em `lg+` e 44 px abaixo (tablet de toque, onde o menu está sempre
    recolhido; ali o recolhido tem 8 px de respiro e o item, 48 px de largura), `rounded-md`,
    ícone de 20 px; ativo em `primary-soft` com texto da
    marca e 600 (`sidebarItemClasses`). Os itens são links (`<a>`), com `aria-current="page"` no ativo;
  - **"Unidades e blocos"** é uma página com abas (`Tabs`) "Unidades | Blocos", com a aba na URL
    (`/syndic/units-blocks?tab=blocks`); `/syndic/units` e `/syndic/blocks` redirecionam para a aba.
    Trocar de aba substitui a entrada do histórico (`replace`): o Voltar do navegador sai da página.
    O `PageHeader` e o `TabsList` ficam uma vez só na página, fora do conteúdo das abas: trocar de
    aba com as setas não remonta a aba focada (§1 regra 8). A ação de cada aba ("Adicionar unidade",
    "Adicionar bloco") entra no slot de ações do cabeçalho por portal. Os dois `TabsContent` ficam no
    DOM (`forceMount` + `hidden`), para o `aria-controls` apontar para um painel que existe, mas só a
    aba ativa monta o conteúdo;
  - **rodapé:** status do WhatsApp (conectado: item com a bolinha `success` que leva à tela do
    WhatsApp; outro estado: a bolinha do tom de `WHATSAPP_CONNECTION`; caído: bloco `danger` compacto
    com "há 8 h" e "Reconectar" — 44 px de altura abaixo de `md`, na folha "Mais", e 32 px no menu
    lateral —, `role="status"`), **no lugar do banner fixo do topo**; Configurações
    (ainda sem tela própria: leva à tela do WhatsApp, onde ficam o número e o aviso de novas
    ocorrências); o usuário (`UserMenu variant="sidebar"`: nome, papel e o menu abrindo para cima);
  - **modo recolhido (64 px):** em `lg+`, a pessoa alterna entre expandido (248 px, `w-62`) e
    recolhido pela alça na borda do menu (círculo de 24 px com chevron, centrado na `border-r` na altura
    do topo, botão de 32 px; o menu fica em `z-dropdown` para a alça passar por cima do header) ou pela tecla `[` (ignorada em campo de texto e com modificador); a
    escolha fica no `localStorage` (`condominus.sidebarCollapsed`). Entre `md` e `lg`, sempre
    recolhido, sem a alça. Recolhido: só ícones; rótulos de seção viram divisórias; contadores viram
    badge sobre o ícone; todo item tem `Tooltip` à direita com o nome (e o que o contador conta:
    "Reservas · 2 reservas aguardando sua decisão") e `aria-label`; o WhatsApp vira só a bolinha.
  - **contadores** (#58): Ocorrências (abertas sem resposta) e Reservas (aguardando decisão) mostram a
    fila de trabalho num `CountBadge` neutro (cinza; branco no item ativo), nunca vermelho: esperar
    resposta não é erro. O que ele conta está no `aria-label` do item ("Reservas, 2 reservas aguardando
    sua decisão") e numa `Tooltip` nos dois modos (expandido: só a frase do contador; recolhido: nome ·
    frase). Cai logo depois de responder, aprovar ou recusar (§9.13), sem esperar o polling. Sem animação de
    largura (§7.4 anima só `opacity` e `transform`).
- **Celular (abaixo de `md`):** barra inferior de 64 px, com "Mais" (folha inferior) quando os itens
  não cabem: o síndico mostra Início, Ocorrências e Reservas na barra e o resto na folha, nas mesmas
  seções, com o status do WhatsApp no fim; com o WhatsApp caído, "Mais" ganha um ponto `danger` e o
  motivo no nome. O admin, com dois itens, mostra os dois. O header (`AppHeader`) traz o caminho
  "Início / Página" (no celular, logo e nome da página); a troca de condomínio e o menu do usuário
  ficam no header só abaixo de `md`.
- **"Pular para o conteúdo"** (#49, WCAG 2.4.1): o primeiro foco do `AppShell` é um link escondido
  (`sr-only`) que aparece no canto superior esquerdo ao receber o foco e leva o foco à área de
  conteúdo (`#conteudo`), sem passar pelo menu nem pelo header.
- **Mestre-detalhe** (Ocorrências, Reservas):
  - **uma área de rolagem por coluna, e a página não rola** (#63): o `PageContainer fill` não rola e
    cada coluna é `min-h-0` com a sua área `overflow-y-auto` (sem o `min-h-0`, a coluna cresce com o
    conteúdo e o fim fica cortado no celular);
  - abaixo de `lg`: uma coluna, com "voltar";
  - `lg`: lista de 320 px + detalhe;
  - `xl`: lista de 380 px;
  - painel lateral (solicitante e prazos) só em `2xl`; abaixo disso, entra no detalhe.
  - foco (`useMasterDetailFocus`): abaixo de `lg`, abrir um item leva o foco ao título do detalhe
    e "Voltar" devolve o foco ao mesmo item da lista; lado a lado, o foco fica na lista. Com a
    lista escondida, o detalhe traz um `h1` `sr-only` para a página não ficar sem `h1`.

### 9.2 Breakpoints (padrão do Tailwind)

`sm` 640 · `md` 768 · `lg` 1024 · `xl` 1280 · `2xl` 1536.
**Larguras de teste obrigatórias:** 390 (celular), 1024 (tablet ou notebook pequeno),
1366 (notebook comum) e 1920 (monitor).

### 9.3 Criar e editar

- Botão "Novo …" ou "Adicionar …" no `PageHeader` abre um `Sheet` (`md` por padrão). Nada de
  formulário inline no topo da lista.
  Hoje: Moradores, Reservas e Comunicados (`md`); Blocos, Unidades e Áreas comuns (`sm`, um ou três
  campos). O mesmo `Sheet` serve para editar; edição inline na linha não é usada. Área comum nova
  abre em seguida o `Sheet` de edição, onde ficam capacidade e regras de reserva.
- Rodapé de `Sheet` e `Dialog`: secundário à esquerda e primário à direita; no celular, primário
  em largura total, empilhado acima.
- Depois de salvar: o `Sheet` fecha, aparece um toast de sucesso e o item novo fica destacado na
  lista. O destaque do item novo ainda não existe (só o toast e a lista recarregada).

### 9.4 Ações destrutivas

Sempre `ConfirmDialog` com o nome do item ("Desativar Ana Ribeiro?") e botão `danger` com verbo
explícito ("Desativar"). Nunca use "OK" ou "Sim".

**Decidir uma reserva** (aprovar com `ConfirmDialog`; recusar com motivo obrigatório; cancelar ou
remover bloqueio com motivo opcional; concluir) é uma lógica só, `useReservationActions`
(`src/components/reservations/useReservationActions.tsx`, #61), usada na tela de Reservas e na fila
do Início. Ela devolve as ações (`approve`, `deny`, `cancel`, `complete`), a reserva em andamento
(`actioningId`) e os diálogos, que a página renderiza uma vez. Depois de mudar o status: toast com o
protocolo, o resumo do painel pedido de novo (fila e contador do menu; a API derruba o cache do resumo
na mudança, CONDOMINUS) e o `onDone` da página. Nenhuma tela monta esses diálogos à mão.

### 9.5 Filtros e busca

Toolbar única: `SearchInput` (debounce de 300 ms) + filtros + abas de status. Contadores nas
abas mostram skeleton enquanto carregam, nunca "(0)" provisório.

**Um padrão só para filtrar** (#63, lista de Ocorrências):

- **Abas** (`SegmentedTabs`, até 4, sem rolagem lateral): os recortes mais usados. Status que não
  cabe numa aba (ex.: "Encerrada") é escolhido no **funil** e aparece em "Todas". O status do funil e
  as abas são o mesmo filtro: escolher um status que tem aba leva à aba.
- **Funil** (`IconButton` "Filtrar"): abre os filtros raros (status, categoria, prioridade, período,
  ordem). Com filtro aplicado, mostra o número em uma `Badge` `solid` `brand` no canto do botão, e o
  nome acessível diz "Filtrar (2 filtros ativos)".
- **Chips acima da lista** (`FilterChip`, `role="group"` "Filtros aplicados"): o recorte rápido
  ("Sem resposta (2)", liga e desliga) e cada filtro do funil aplicado ("Categoria: Limpeza ×"),
  removível no próprio chip. Com algum filtro do funil aplicado, "Limpar filtros" (`Button` `ghost`
  `sm`) fecha a linha. A ordem não é filtro e não vira chip.
- **Foco ao remover** (§1 regra 8): o chip removido some, então o foco vai para o chip que ficou na
  mesma posição (o seguinte) ou, se era o último, para o anterior; sem nenhum chip do funil, vai para
  o botão "Filtrar". "Limpar filtros" (na linha de chips ou no painel) também leva o foco ao "Filtrar".
- **Fechar o funil** (§1 regra 8): Esc em qualquer ponto do painel (ou no "Filtrar") e o X fecham e
  devolvem o foco ao "Filtrar". Esc com o calendário do período aberto fecha só o calendário.
- **Painel do funil cabe na tela:** a altura máxima é medida ao abrir (e no `resize`) até 16 px acima
  do fim da coluna da lista (acima da barra inferior no celular); passando disso, o painel rola por
  dentro (`overflow-y-auto`, `overscroll-contain`). Sem texto de ajuda nos campos do painel, para ele
  ficar curto: "Encerradas aparecem em Todas" se vê ao escolher o status. O período é um
  `DateRangePicker variant="field"` (#59), que vira um chip só ("Abertura: últimos 7 dias").

### 9.6 Retorno ao usuário

| Situação | Padrão |
|---|---|
| Ação concluída | Toast de sucesso (4 s), com o nome ou o protocolo do item ("Bloco A excluído", "Reserva aprovada · RES-…") |
| Ação concluída com algo a saber | Toast de aviso (8 s), ex.: morador cadastrado com telefone que não é celular |
| Erro de ação fora de formulário (excluir, desativar, reativar, aprovar, concluir) | Toast de erro (8 s) com a mensagem da API; "Tentar de novo" só quando repetir pode dar certo (sem conexão, limite de requisições, erro 5xx: `isRetryable` em `lib/apiErrors.ts`) |
| Erro ao enviar formulário (`Sheet`, `Dialog`, compositor) | **No próprio formulário**, que continua aberto com o que foi digitado: campo com erro pelo `FormField`, erro geral acima do rodapé. Não vira toast |
| Erro de carregamento | `ErrorState` no lugar do conteúdo |
| Botão processando | `Button loading` (spinner + desabilitado) |
| Alerta persistente do sistema (WhatsApp caiu) | No rodapé do menu lateral (#60, §9.1): bloco `danger` com há quanto tempo e "Reconectar"; recolhido, só a bolinha com dica; no celular, ponto no "Mais" e o bloco na folha. Sem banner sobre a página; **não** repetir no conteúdo |
| Aviso dentro da página ou do formulário (carga parcial, erro geral do formulário, condição para agir) | `Alert` `inline` no tom do §3.4 |

### 9.7 Listas e tabelas

- Linha inteira clicável: o link fica na célula principal e a linha herda o hover.
- Ações por linha: até 2 `IconButton` visíveis; mais que isso vai para um menu "⋯".
- No celular: `DataList` em cards com título, metadados e ações. Nunca scroll horizontal.

### 9.8 Conversas

Histórico do WhatsApp e linha do tempo da ocorrência em **balões** (morador à esquerda,
síndico/bot à direita), com o markdown do WhatsApp renderizado (`*negrito*`, `_itálico_`).

**Conversa da ocorrência** (`src/components/tickets/OccurrenceConversation.tsx`, #52; referências:
Front, Intercom, Help Scout):

- **Morador** (descrição de abertura, informação nova, anexo): à esquerda, fundo `--muted`.
- **Resposta ao morador:** à direita, fundo `--primary-soft`.
- **Nota interna:** à direita, fundo `warning-soft` com borda tracejada `warning-accent` e o rótulo
  "Nota interna" com cadeado. Nota do sistema sai como "Sistema".
- **Mudança de status e registro:** divisória discreta no meio (linha `--border` e texto `caption`
  `muted-foreground`), com o motivo do encerramento quando houver.
- **Aviso pelo WhatsApp:** embaixo da mensagem ou da mudança que ele levou ao morador
  (`payload.events`), com ícone e texto ("Morador avisado pelo WhatsApp", "Não foi enviado pelo
  WhatsApp: motivo") em `success` ou `danger`.
- O lado não é o único sinal: cada balão traz nome e hora, e o leitor de tela ouve o papel
  ("Morador", "Resposta ao morador", "Nota interna"). A lista é um `<ol aria-label="Conversa">`, e o
  campo de resposta fica logo abaixo, no mesmo card.

**Cabeçalho e painel da ocorrência** (#63). O layout (lista + conversa + painel do solicitante) é o
de sempre; o que não se repete:

- **Título sem a categoria.** A API gerava o título como "Limpeza: Lixo acumulado…"
  (`Occurrence::titleFor`, CONDOMINUS); desde o #63 gera só o trecho da descrição. Para as antigas,
  `occurrenceTitle` (`src/lib/occurrenceTitle.ts`) tira o prefixo `category_label + ": "` na exibição
  (lista, detalhe e Início). A categoria fica na badge da lista e na badge `neutral` com etiqueta no
  cabeçalho do detalhe, ao lado do status e da prioridade.
- **Unidade em dois lugares:** na lista e no bloco do solicitante (painel em `2xl`, faixa sob o
  título de `lg` a `2xl`, card no celular). Os cards "Categoria" e "Unidade" do detalhe saíram.
- **"Atendimento"** (antes "Prazos") separa fato de prazo: "Respondida em …" quando houve resposta;
  "Responder até …" quando não houve e ainda conta o prazo; "Resolvida em" e "Encerrada em" quando
  houver.
- **Responder | Nota interna** é o `SegmentedTabs`, o mesmo das abas de status.

**Prazo de resposta na lista** (`src/lib/responseDeadline.ts`, `ResponseDeadlineBadge`, #52). A API
não tem prazo configurável: o padrão fixo é de **48 h** para a primeira resposta, contado do
registro, para ocorrência aberta ou em andamento sem resposta. Tom pela urgência, sempre com ícone
e texto: `neutral` "Responder em 30 h" (relógio), `warning` nas últimas 12 h (despertador) e
`danger` "Atrasada há 2 h" (alerta). O mapa estado → `{ label, tone }` fica em
`OCCURRENCE_RESPONSE_DEADLINE` (`lib/status.ts`). Ocorrência sem resposta tem o título em 600 e um
ponto da marca antes dele (padrão de não lido), com "Sem resposta" para o leitor de tela. Prazo por
condomínio é trabalho futuro.

**Quando conta como respondida** (CONDOMINUS#95, decisão D8). A API só grava `first_response_at`
(e `responded_at`) quando a resposta pública chega ao morador: no horário em que o WhatsApp aceita
a mensagem, não no horário em que o síndico escreveu. Resposta que falhou ("Não foi enviado pelo
WhatsApp") fica na conversa, mas a ocorrência continua "Sem resposta", com prazo e no contador;
mandar de novo e dar certo conta no horário do novo envio. Sem canal (morador sem telefone ou
removido) ou com o aviso ao morador desligado, conta na hora. Depois de salvar com aviso, a caixa
de entrada busca de novo em 5 s para mostrar o resultado do envio.

**Atalhos** (só com o foco na área deles, nunca dentro de campo de texto, WCAG 2.1.4): `j`/`k`
passam para a próxima ou a anterior na lista (lado a lado, abrindo-a no detalhe) e `r`, no detalhe,
leva ao campo de resposta. Os itens e o campo declaram `aria-keyshortcuts`.

### 9.9 Calendário semanal de reservas

`src/components/reservations/ReservationWeekCalendar.tsx` e `src/lib/reservationCalendar.ts` (#53;
referências: Cal.com e Google Calendar, semana por recurso). Na página de Reservas, o
`SegmentedTabs` "Visualização" alterna **Lista** (mestre-detalhe, §9.1) e **Calendário**; a escolha
fica na URL (`?visao=calendario`).

- **Uma área por vez** (`Select` "Área comum") e uma semana de segunda a domingo, com "Semana
  anterior", "Ir para esta semana" e "Próxima semana". Dias e horários no fuso do condomínio (o que a
  API devolve em `availability.meta.timezone`), não no do navegador.
- **Linhas = períodos da área** (`booking_rules.slots`, ou "Dia inteiro" de `opens_at` a `closes_at`,
  como a API monta), **colunas = dias**. Cada célula é:
  - **ocupada:** a reserva pendente (`warning`), confirmada (`brand`), concluída (`neutral`) ou o
    bloqueio (`neutral`, com cadeado), com o status e a unidade escritos. Recusada, cancelada e
    expirada liberam o horário e não aparecem. Reserva fora dos períodos (período antigo, bloqueio de
    horário livre) entra numa linha "Fora dos horários";
  - **livre:** botão "Livre" com borda tracejada (`--input`) e texto `--primary`, quando a API oferece
    o período para uma reserva feita agora (`GET /common-areas/{id}/availability`);
  - **indisponível:** texto `muted-foreground`: passou, está antes da antecedência mínima, depois da
    máxima, ou a área está inativa.
- **Clique:** na reserva, abre o detalhe na visualização de lista, com "Voltar ao calendário"
  (o foco vai ao título do detalhe e volta à mesma reserva no calendário); no horário livre, abre
  "Nova reserva" com área, dia e período já escolhidos. A reserva criada ali faz o calendário
  recarregar.
- **Responsivo:** a partir de `xl` (1280 px), tabela com colunas fixas (`table-fixed`), sem scroll
  horizontal. Abaixo de `xl`, agenda por dia (`h3` por dia e lista de períodos), em duas colunas a
  partir de `md`: em 1024 px, com o menu lateral, cada dia teria menos de 90 px e o status quebraria
  em três linhas.
- **Acessibilidade:** a tabela tem `<caption>` (área e semana), cabeçalhos de linha e de coluna e
  `aria-current="date"` no dia de hoje. Cada reserva lê o rótulo completo (status, unidade, área,
  dia, horário e protocolo; o que não aparece fica em `sr-only`, para o nome acessível começar pelo
  texto visível, WCAG 2.5.3) e cada horário livre diz o que reserva. Tab passa pelos itens e as
  setas andam pela grade (direita e esquerda entre os dias, cima e baixo entre os períodos; Home e
  End vão ao começo e ao fim da linha). A legenda repete os rótulos: a cor nunca é o único sinal.
- **Estados:** skeleton na primeira carga; ao trocar de semana, a anterior fica esmaecida até a nova
  chegar; erro com "Tentar de novo"; sem área cadastrada, `EmptyState` com "Cadastrar área comum".
- Sem biblioteca de calendário: a grade é uma `<table>` com os tokens daqui, e o custo de uma lib
  (bundle, tema, acessibilidade própria) não compensava para períodos fixos.

### 9.10 Estados vazios

`src/components/ui/EmptyState.tsx` (#54; referências: Atlassian e Material, "empty states"). Toda
lista ou painel vazio usa o `EmptyState`, nunca uma frase solta.

- **Peças:** ilustração leve, título curto (`h3`; `body-sm` 600 no `size="sm"`), **uma** frase de
  orientação (`body-sm` `muted-foreground`, até `max-w-sm`) e a ação principal quando houver.
- **Ilustração:** SVG em linha, sem imagem externa: disco no tom da variante, órbita tracejada,
  pontos decorativos, um "prato" `--card` com o ícone da lista (40 px no `md`, 32 px no `sm`, traço
  1,5, §6.2) e um selo da variante. Só tokens (`fill-primary-soft`, `stroke-success-accent`...),
  decorativa (`aria-hidden`); o texto informa. Título e orientação ficam num `role="status"`.
- **Variantes:**

| Variante | Quando | Tom e selo | Ação |
|---|---|---|---|
| `first-use` (padrão) | Ainda não existe nada (ou nada nesta aba). Ensina o que aparece ali | Marca, selo "+" (sem `action`, sem selo: o "+" promete uma ação) | A de criar ("Adicionar bloco", "Escrever comunicado", "Registrar reserva"), `primary`. Se falta um pré-requisito, leva a ele ("Cadastre um bloco primeiro" → "Adicionar bloco") |
| `no-results` | A busca ou o filtro não achou nada, mas existem itens | Neutro, selo lupa | "Limpar filtros" (`secondary`, `onClearFilters`), que limpa busca e filtros; "Limpar busca" quando só há busca |
| `all-clear` | Nada pendente: nenhuma ocorrência aberta, nenhuma reserva para decidir, "Tudo resolvido" no Início (#61) | Success, selo de visto | Nenhuma: o tom é positivo, não há o que fazer |

- **Tamanho:** `md` (padrão) na área de uma lista; `sm` na coluna do mestre-detalhe (Ocorrências,
  Reservas), em painel e em trecho de detalhe (destinatários de um comunicado).
- **A variante segue a lista exibida**, não os campos: ela é decidida pela busca, filtros e aba com
  que a lista na tela foi buscada. Logo depois de "Limpar filtros" a lista vazia antiga continua até
  a nova chegar, e o vazio não pode trocar para um falso "nenhum cadastrado" nesse intervalo.
- **"Limpar filtros" aqui é `secondary`, não `ghost`** (§8.1): no vazio é a única ação e precisa
  ser vista.
- **Texto** (§1.12): título sem ponto final ("Nenhum bloco cadastrado"); a orientação diz o que vai
  aparecer ali e como começar. Nas listas que se enchem pelo WhatsApp (Ocorrências, Reservas,
  histórico do bot) ela explica que os moradores usam o WhatsApp.
- **Onde está (inventário, #54):** Início (`all-clear`); Ocorrências por aba (aberta e sem
  resposta: `all-clear`; andamento, resolvidas e "Todas": `first-use`; com busca ou filtro, inclusive
  "Encerrada" no funil: `no-results`); Reservas (pendentes: `all-clear`; "Todos": `first-use` com "Registrar
  reserva"; sem área comum: leva ao cadastro; com busca ou filtro: `no-results`) e calendário sem
  área; Moradores (sem cadastro, com "Cadastrar morador" e "Importar CSV"; aba de inativos; busca);
  Unidades (sem bloco, sem unidade, filtros); Blocos; Áreas comuns; Comunicados e destinatários;
  WhatsApp (histórico); Relatório (período sem ocorrência: `no-results`); admin, Condomínios
  (sem cadastro e busca); seleção de condomínio sem vínculo; central de notificações ("Todas": `first-use`;
  "Não lidas": `all-clear`, #58).

### 9.11 Início (Dashboard)

`src/pages/SyndicDashboard.tsx` (#61; protótipo "Dashboard"; referências: Linear, Stripe). Responde
"o que precisa de mim agora?" (§2.1) e mostra os números logo acima:

- **Cabeçalho:** saudação pela hora ("Bom dia", "Boa tarde", "Boa noite" + primeiro nome) e, na
  descrição, o condomínio e quantos itens precisam da pessoa ("3 itens precisam de você"). Nas ações,
  o período dos KPIs (`DateRangePicker` `chip`, até hoje, no máximo 366 dias) e "Atualizar". Os
  últimos 30 dias são o resumo do painel (o mesmo do contador do menu); outro período pede o resumo
  com `from`/`to` (dias do condomínio, inclusivos) e pede de novo a cada resumo novo do painel
  (polling ou decisão na fila), para os cards seguirem a fila. A fila não depende do período: é o agora.
- **KPIs primeiro** (`StatCard`, uma coluna no celular, duas a partir de `sm`, quatro em `xl`):
  Ocorrências não resolvidas (status Aberta ou Em andamento; "2 sem resposta · 1 respondida · 1 em
  andamento", partes que somam o número e omitidas quando zero), Mediana até a 1ª resposta (variação e
  sparkline), Reservas pendentes ("a mais antiga espera há 18 h") e Conversas do bot (variação e
  sparkline). Não resolvidas e pendentes não têm variação (§8.4). O número de um KPI e a linha de
  contexto contam sempre o mesmo conjunto, e o rótulo diz qual é.
- **"Precisa da sua atenção"** (2/3 da largura a partir de `xl`; abaixo, a largura toda, com
  "Atividade recente" embaixo): uma fila só, ocorrências sem resposta (mais antigas primeiro) e
  reservas pendentes (evento mais próximo primeiro). Cada linha: ícone num quadrado `soft` do tom,
  protocolo e título (link para o item, cortado com reticências numa linha; alvo de 44 px de altura
  abaixo de `lg` e de 24 px a partir dele, §1 regra 7), "morador · unidade · há quanto tempo" em `caption`, a marca de urgência e a
  **ação na própria linha**:
  - ocorrência: prioridade alta e `ResponseDeadlineBadge`; "Responder" (`Button secondary sm`, link)
    abre a conversa;
  - reserva: o título é a área e a data e o horário ("sáb., 26/12 · 18:00 - 23:00") ficam numa
    linha própria em `body-sm`, que nunca é cortada: é o que a síndica precisa ver para decidir na
    linha, em qualquer largura; "Hoje", "Amanhã" (`warning`), "Em 5 dias" (`neutral`) ou "Data já passou" (`warning`);
    "Recusar" (`secondary`) e "Aprovar" (`success`) abrem os diálogos de `useReservationActions` (§9.4).
    A reserva decidida sai da fila na hora e o resumo novo atualiza a fila e o contador do menu.
  O nome acessível das ações leva o protocolo ("Aprovar RS-8"). Abaixo de `lg` a linha quebra:
  marcas e ações numa segunda linha, alinhada ao texto. Mais itens que os mostrados: "Ver as 7
  ocorrências sem resposta" (`ghost sm`). Fila vazia: `EmptyState` `all-clear` "Tudo resolvido".
  WhatsApp não configurado ou conectando: `Alert` no topo da fila; caído, só no rodapé do menu (§9.6).
- **"Atividade recente"** (1/3): `GET /v1/dashboard/activity` (CONDOMINUS), as 8 últimas coisas que
  aconteceram: ocorrência aberta (com o canal), respondida, com status alterado; reserva pedida,
  aprovada, recusada, cancelada, concluída; comunicado "entregue a x de y moradores". A frase é
  montada no painel ("Você aprovou RS-10", "Ana Ribeiro abriu OC-12: …", com o título sem o prefixo
  da categoria, por `occurrenceTitle` e o `subject.category`) com o protocolo como link;
  ponto do tom do evento (`accentToneClasses`, decorativo) e "há 2 h" em `<time>`. Recarrega junto
  com o resumo (a cada minuto). Estados: `SkeletonList`, `ErrorState`, `EmptyState` `sm`.

### 9.12 Busca global (⌘K)

`src/components/search` (#62; protótipo "Busca global ⌘K"; referências: Linear, Raycast) e `GET
/v1/search` (CONDOMINUS). Achar um morador, uma unidade, uma ocorrência ou uma reserva sem saber em
que tela ela está.

- **Abrir:** Ctrl+K (⌘K no Mac) de qualquer tela do síndico, também com o foco num campo, e de novo
  fecha; o botão "Buscar…" do menu lateral (§9.1); no celular, a lupa do header (sem menu lateral nem
  teclado). O atalho não abre por cima de outro modal aberto. A paleta é carregada (`lazy`) na
  primeira abertura e cada abertura começa limpa. Esc, clique fora ou o "Fechar" do celular fecham e
  devolvem o foco ao botão ou ao campo de onde se abriu.
- **Escopo:** `FilterChip` ligado/desligado (`role="group"` "Buscar em"): Tudo, Moradores, Unidades,
  Ocorrências, Reservas. Escolha única; quebram linha no celular (44 px), sem rolagem lateral.
- **Busca na API**, 300 ms depois da última tecla, só no condomínio ativo, 5 por grupo (10 com um
  escopo só) e `has_more`: moradores por nome (sem acento, palavras em qualquer ordem) ou pelos
  dígitos do telefone; unidades por bloco e número como se digita ("B 402", "Bloco B - 402", "b402"; "B"
  não acha "Bloco A"); ocorrências por protocolo ("OC-12", "12") ou palavras do título e da descrição;
  reservas por protocolo ("RS-4"), área, observação ou morador. O telefone volta sempre mascarado.
- **Resultados agrupados** na ordem Moradores, Unidades, Ocorrências, Reservas, Ações. Cada linha
  (`CommandItem`): morador com avatar, "Proprietário · Bloco A - 101 · +55 11 9****-0101" e "Inativo"
  quando for; unidade com os moradores ativos; ocorrência "OC-12 · título" (sem a categoria,
  `occurrenceTitle`), "Aberta por Ana Ribeiro · Bloco A - 101 · há 2 h" e o status (`Badge` com ponto,
  tom de `status.ts`, também no quadrado do ícone); reserva "RS-4 · Churrasqueira · qui., 24/12 ·
  17:00 - 22:00", morador e unidade, status. Com `has_more`, a última linha do grupo é "Ver todos …"
  na página com a busca.
- **Abrir um resultado** leva à página com o item: ocorrência e reserva em `?busca=<protocolo>&id=`
  na aba onde o status aparece (`aba`); morador em Moradores, aba Todos, buscando o nome e com o
  cadastro aberto; unidade em Unidades com bloco e número no filtro. O link leva um estado
  (`nextRemountState`, `lib/remountLink.ts`, o mesmo das notificações do sino) que remonta a página
  quando ela já está na tela, porque as páginas leem esses parâmetros uma vez e os tiram da URL.
- **Ações** (só em Tudo): "Nova reserva para Ana Ribeiro" para o morador em destaque (o que está sob
  as setas ou o mouse; sem nenhum, o primeiro achado; só morador ativo com unidade), que abre o
  formulário de reserva com o morador e a unidade (`?nova=1&morador=`), e "Ir para …" com as páginas
  cujo nome combina com o texto. Com o campo vazio, a paleta mostra só "Ir para" com todas as páginas.
  "Nova ocorrência para …" ficou de fora: o síndico não abre ocorrência pelo painel (só o morador,
  pelo WhatsApp), então não há formulário para abrir.
- **Estados:** `SkeletonList` enquanto a primeira resposta não chega (depois, a lista anterior fica e
  um spinner aparece no campo); `EmptyState` `no-results` `sm` com a dica do que buscar (e "Buscar em
  tudo" num escopo); `ErrorState` com "Tentar de novo". Um `role="status"` escondido diz quantos
  resultados chegaram, sem tirar o foco do campo.
- **Teclado:** ↑↓ andam (dando a volta), Enter abre, Esc fecha; Tab passa do campo para os escopos.
  Rodapé com as teclas a partir de `sm`.

---

### 9.13 Notificações e contadores (#58)

**Origem** (CONDOMINUS, decisão D14). Notificações por usuário, gravadas nos eventos que já existem:
nova ocorrência, informação nova do morador numa ocorrência, reserva pedida (aguardando aprovação),
reserva concluída ou cancelada e comunicado entregue ("chegou a 46 de 48 moradores. 2 não
receberam."). Vão para cada síndico e administradora ativos do condomínio, menos quem fez a ação, cada
um com o próprio estado de lida, e só aparecem no condomínio ativo. API: `GET /notifications`
(paginado, `?unread=1`, com o total de não lidas), `GET /notifications/unread-count`,
`PATCH /notifications/{id}/read` e `POST /notifications/read-all`. O resumo do painel traz
`notifications.unread`, então o sino não faz polling próprio. A lista vem da mais nova para a mais antiga; o id
é UUID v7 (ordenado no tempo), que desempata as do mesmo segundo na ordem em que aconteceram.

**Sino** (`NotificationBell`, `src/components/notifications`, no header do síndico):

- `IconButton` `secondary` com o `CountBadge` `brand` no canto; nome "Notificações, 3 não lidas".
- A partir de `md`, `Popover` de 400 × 640 px (a altura encolhe com a tela) alinhado à direita do sino;
  abaixo de `md`, `Sheet` da largura e da altura da tela, com "Fechar". Ao abrir, o foco vai para a
  aba ativa do filtro (não para "Marcar todas como lidas": um Enter a mais depois de abrir não pode
  marcar tudo como lido). Os dois fecham com Esc e devolvem o foco ao sino.
- **Central** (`NotificationCenter`): título "Notificações" e "Marcar todas como lidas" (`Button`
  `ghost` `sm`, desabilitado sem não lidas; quem o aciona pelo teclado recebe o foco na aba ativa,
  para não ficar num controle desabilitado); filtro "Todas | Não lidas (n)" (`SegmentedTabs`: é filtro
  da lista, não troca de conteúdo; sem não lidas, só "Não lidas", sem "(0)"; o número é o mesmo do
  sino); lista agrupada por dia ("Hoje", "Ontem", data, `h3` em `overline`)
  e "Carregar mais" de 20 em 20.
- **Item:** ícone por tipo num quadrado de 32 px no tom de `NOTIFICATION_KIND` (`lib/status.ts`),
  título (600 quando não lida, 500 lida), resumo em `muted-foreground`, tempo relativo nas últimas 24 h
  ("há 2 h") e a hora antes disso (a data está no grupo), e a ação com verbo ("Abrir ocorrência",
  "Responder", "Ver reserva", "Ver entregas"), que navega e fecha o painel. Não lida: fundo
  `primary-soft` leve e ponto da marca, com "Não lida" para o leitor de tela. **Abrir o item o marca
  como lido.**
- **Destino:** ocorrência e reserva abrem na aba "Todas" (`?busca=<protocolo>&id=<id>&aba=all`,
  `itemLink` em `lib/inboxLinks.ts`), porque o item pode estar em qualquer status; o comunicado abre as
  entregas (`/syndic/announcements?id=`). O link leva o estado `nextRemountState` (`lib/remountLink.ts`,
  o mesmo da busca global, §9.12): uma notificação da página em que a pessoa já está remonta a página
  (chave da rota no `App`), que lê o item de novo. **Limite conhecido:** o que estava digitado nessa
  página e não foi enviado (uma resposta de ocorrência em rascunho) se perde, como em qualquer outra
  navegação; as páginas leem o item só ao montar, e guardar rascunho fica para quando houver rascunho
  salvo no painel.
- **Estados:** skeleton ao abrir; `ErrorState` com "Tentar de novo"; vazio em "Todas" (`first-use`,
  sem ação: explica o que aparece ali) e em "Não lidas" (`all-clear`, "Tudo lido").

**Número do sino depois de abrir uma.** Abrir uma não lida baixa o número na hora (otimista), e o
sino só pede o resumo de novo **depois** que o `PATCH /notifications/{id}/read` termina (dá certo ou
não): um resumo pedido antes ainda conta a notificação e traria o número antigo de volta. O valor
otimista fica até chegar um resumo pedido depois da última gravação (`summaryRequestedAt` do
`DashboardSummaryProvider`); um poll que já estava em andamento não o desfaz. Abrir várias seguidas
soma as gravações em andamento e espera todas.

**Contadores depois da ação.** Responder ou mudar o status de uma ocorrência, aprovar ou recusar uma
reserva e ler notificações chamam `invalidate()` do `DashboardSummaryProvider`, que pede o resumo na
hora (e de novo depois de um pedido que já estava em andamento). A API descarta o cache do resumo do
condomínio quando o status de uma ocorrência ou reserva muda ou quando a ocorrência passa a contar como
respondida (D8), então o número já vem novo. A resposta enviada pelo WhatsApp só conta quando o envio
dá certo: o contador cai na nova busca de 5 s da caixa de entrada.

## 10. Decisões

| # | Decisão | Motivo |
|---|---|---|
| D1 | **shadcn/ui** (Radix) como base dos primitivos | Mesma stack (React + Tailwind v4); acessibilidade (foco, teclado, ARIA) pronta e testada; o código fica dentro do repositório, sem dependência de tema fechado |
| D2 | Corpo da UI em 14 px, mínimo de 12 px | Convenção de painéis densos; 12 px é o menor tamanho legível sem esforço |
| D3 | H1 de 24 px (não 32 px como na v1) | 32 px é escala de marketing; em painel o título não pode competir com o conteúdo |
| D4 | Tons 600/700 para fundo com texto branco | Os tons 500 da referência não passam AA |
| D5 | Dark mode fora do escopo do TCC (#45) | Sem uso nem teste; manter dobra o custo de cada token |
| D6 | Inter self-hosted | Funciona offline e na impressão; sem requisição a terceiros (LGPD) |
| D7 | Toast (`sonner`) para o retorno das ações; erro de formulário fica no formulário (#48) | O toast não rouba o foco e some sozinho, bom para "deu certo". O erro de um formulário aberto precisa ficar junto dos campos que a pessoa vai corrigir; num toast ele sumiria e ficaria longe do campo. Erro de ação sem formulário (excluir, aprovar) não tem lugar fixo na tela: vai para o toast |
| D8 | Ocorrência só conta como respondida quando a resposta chega ao morador (CONDOMINUS#95, §9.8) | O prazo, o "Sem resposta", os contadores e o tempo de resposta do Relatório medem o atendimento ao morador, e uma mensagem que falhou não o atendeu. Sem canal possível (sem telefone) ou com o aviso desligado não há o que esperar: conta na hora |
| D9 | Status e prioridade no mesmo padrão de `Badge` (`soft`, `sm`), status com ponto e prioridade com ícone de barras (#63, §3.4) | Dois formatos lado a lado (`soft` com ponto e `outline`) pareciam dois componentes. Um formato só, com a marca da esquerda diferente, mantém a leitura de "são duas coisas" sem trocar de estilo, e o ícone de barras é a convenção de intensidade (Linear, Jira) |
| D10 | Menu lateral em seções, recolhível, com o WhatsApp no rodapé (#60, §9.1) | Dez itens sem hierarquia misturavam o dia a dia com cadastro; seções (Operação, Condomínio, Análise) põem o que é usado toda hora em cima. O banner vermelho fixo tirava uma faixa de todas as telas e competia com o conteúdo; o rodapé do menu continua visível em toda tela sem empurrar a página. O modo recolhido (referência: Linear) dá largura às listas em notebook; fica salvo porque é preferência da pessoa, e a tecla `[` é a mesma do Linear |
| D11 | `Select` nativo só para lista curta e fixa; lista longa ou com busca no `Combobox`; datas e horários nos seletores próprios, nunca `type="date"`/`type="time"` (#59, §8.3) | O `<select>` nativo continua o melhor no celular e com `register`, mas não busca: escolher a unidade entre dezenas rolando era lento e não achava pelo nome do morador. Os campos nativos de data e hora mudavam de aparência e de formato por navegador e não tinham atalhos de período. Os seletores mantêm o formato que a API já recebia |
| D12 | Início com KPIs no topo e fila única com ação na linha; atividade a partir dos registros que já existem (#61, §9.11) | A pesquisa de referências mostrou o padrão "números em cima, pendências com ação embaixo" (Linear, Stripe): a pessoa decide uma reserva sem trocar de tela. As duas listas separadas exigiam abrir outra tela para cada ação. O feed não ganhou tabela própria: eventos de ocorrência, datas da reserva e comunicados já contam a história, e um log novo dobraria a escrita |
| D13 | Busca global numa paleta ⌘K (`CommandDialog`), com a API buscando no condomínio ativo, poucos por grupo, e o resultado abrindo a página do item (#62, §9.12) | Achar alguém exigia saber a tela e usar a busca dela. A paleta (Linear, Raycast, GitHub) é o padrão conhecido para isso e não ocupa espaço nas telas; o atalho e o botão do menu a deixam a um gesto. A busca é no servidor para não baixar o condomínio inteiro e para a regra de cada tipo (protocolo, "B 402", telefone) ficar num lugar só; poucos por grupo mantêm a lista curta, e a página do item continua sendo onde se trabalha com ele |
| D14 | Notificações do painel com as *database notifications* do Laravel, com `condominium_id` em coluna própria, e contadores do menu neutros (#58, §9.13) | A tabela padrão (`notifications`) já traz estado de lida por usuário, `markAsRead` e a API de `Notification`; a coluna de condomínio (gravada pelo `PanelDatabaseChannel`) deixa a consulta do sino indexada no condomínio ativo, sem filtrar JSON. Gravadas na mesma transação do evento: somem se ele for desfeito. O texto é escrito no momento do evento, como numa mensagem. Os contadores do menu contam trabalho a fazer, não erro: vermelho ali competia com o alerta real (WhatsApp caído) e não dizia o que contava |

---

## 11. Plano de padronização

Cada fase termina com o app funcionando. As telas são migradas uma por vez, e a tela migrada
passa a seguir 100% deste documento.

### Fase 0: Fundação (tokens e regras)
- Este documento, `CLAUDE.md` e template de PR com o checklist do §1.
- Tokens no `index.css` (§3–§7): superfícies (card branco sobre fundo cinza), `--primary` =
  marca, tons semânticos, escala tipográfica, raio, z-index; remoção de tokens órfãos e de
  `App.css`. **#41**
- Fonte Inter. **#34**

### Fase 1: Primitivos
- Adoção do shadcn/ui (`components.json`, alias `@/components/ui`).
- `Button` e `IconButton` **#36** → `Dialog`, `Sheet` e `ConfirmDialog` **#37** → `FormField` e
  inputs **#38** → `Badge` e `lib/status.ts` **#39** → `Toast` **#48**.

### Fase 2: Composição e layout
- `PageContainer`, `PageHeader`, `Card`, `StatCard`, `DataList` e `Skeleton`. **#40**
- Mestre-detalhe com os breakpoints do §9.1. **#35**
- `AppShell` único para síndico e admin, incluindo o admin no celular. **#44**

### Fase 3: Migração das telas
Uma PR por tela, nesta ordem (do mais usado para o menos usado): Dashboard → Ocorrências →
Reservas → Moradores → Unidades e Blocos → Áreas Comuns → Comunicados → WhatsApp → Relatório →
Login e seleção de condomínio → Admin.
Em cada uma: componentes do catálogo, padrões do §9, acessibilidade (**#42**) e ajustes da
**#43**.

### Fase 4: Garantia
- **Lint de design** (**#49**): plugin ESLint local em `eslint/design-system.js`, ligado no
  `eslint.config.js` para `src/**`. Cada mensagem cita a seção deste documento. Regras:

  | Regra | Acusa | Seção |
  |---|---|---|
  | `design/no-arbitrary-value` | `text-[11px]`, `w-[372px]`, `z-[60]`, `shadow-[…]`, `rounded-[…]`, `[prop:valor]` | §1.1 |
  | `design/no-hex-color` | hex em `className`, `style`, `fill`, `stroke`, `cn`/`cva` e string que é só um hex | §1.1, §3.6 |
  | `design/no-raw-color` | `bg-red-50`, `text-amber-600`... (famílias da paleta do Tailwind) | §1.1, §3.3 |
  | `design/font-weight` | `font-bold`, `font-black`, `font-light`... | §5 |
  | `design/type-scale` | `text-xs`…`text-3xl` (diz o token equivalente: `text-sm` → `text-body-sm`) | §5 |
  | `design/z-index` | `z-10`…`z-50` | §7.3 |
  | `design/radius-shadow` | `rounded`, `rounded-2xl`, `shadow-sm`, `shadow-lg`... | §7.1, §7.2 |
  | `design/spacing-scale` | `p-2.5`, `gap-1.5`, `mt-7`, `pr-24`... | §4 |

  As exceções do §3.6 são override por arquivo. Largura estrutural sem token leva
  `eslint-disable-next-line <regra> -- motivo` na própria linha (hoje três: largura do menu do
  usuário no celular, coluna de rótulo de um `dl`, folga dos botões absolutos em Áreas comuns).
  **Linha de base (2026-12-20, em `warn`): 130 avisos** em 26 arquivos: 95 de escala tipográfica,
  14 de espaçamento, 9 de peso, 7 de raio/sombra, 5 de valor arbitrário, 0 de hex e 0 de família
  crua fora das exceções. Depois da correção: **0**, e as regras passaram a `error` (a CI já roda
  `npm run lint -- --max-warnings=0`).
- **Página de catálogo** `/dev/design-system`, só em desenvolvimento (**#50**, §8.6): todos os
  componentes e estados lado a lado. Serve de documentação viva e de material para o TCC.
- **Checagem de acessibilidade com axe** nas páginas do síndico, com o resultado antes e depois
  registrado. Feita na #42 (2026-12-20): de 4 a 11 ocorrências sérias por página para 0 crítica,
  0 séria e 0 moderada, em 390 e 1366 px. O `axe-core` é só `devDependency`: com o `npm run dev`
  rodando, carregue `/node_modules/axe-core/axe.min.js` na página (tag `<script>`) e rode
  `axe.run()` no console. Ele não entra no bundle de produção.

### Fase 5: Polimento visual (com as referências pesquisadas)
- KPIs com variação contra o período anterior e sparkline (referência: Stripe). **#51**: Dashboard e
  Relatório (§8.4).
- Ocorrências como conversa, com indicador de prazo de resposta (referências: Front, Intercom).
  **#52** (§9.8).
- Visão de calendário semanal das reservas por área (referência: Cal.com). **#53** (§9.9).
- Empty states com ilustração leve, orientação e ação, em três variantes. **#54** (§9.10).

### Medida de sucesso
- Lint de design sem avisos.
- 0 erros sérios no axe.
- As 4 larguras de teste sem quebra em todas as telas.
- Contagem de variações (botões, badges, estilos de título) igual ao número de variantes do
  catálogo.

---

## 12. Fontes e origem de cada valor

Cada valor deste documento tem uma de quatro origens:

- **Norma:** requisito de padrão formal (WCAG 2.2). Não é negociável dentro do nível AA.
- **Convenção:** prática documentada em design systems e plataformas consolidadas. Pode ser
  ajustada com justificativa.
- **Medição:** número calculado ou observado no próprio projeto.
- **Escolha:** decisão de projeto dentro dos limites acima. Outra escolha coerente também
  serviria; o que importa é haver uma só.

Fontes consultadas em 2026-12-20.

### 12.1 Origem por regra

| Valor no documento | Origem | Base | Fonte |
|---|---|---|---|
| Contraste de texto de 4,5:1 (3:1 para texto grande: 18 pt, ou 14 pt em negrito) | Norma | WCAG 2.2, SC 1.4.3, nível AA | [1] |
| Borda de input, ícones e indicadores com 3:1 | Norma | WCAG 2.2, SC 1.4.11 (contraste não textual), nível AA | [2] |
| Fórmula de contraste usada nas medições | Norma | `(L1 + 0,05) / (L2 + 0,05)` com luminância relativa sRGB | [1] |
| Alvo mínimo de 24 × 24 px (desktop) | Norma | WCAG 2.2, SC 2.5.8, nível AA | [3] |
| Alvo de 44 × 44 px (celular) | Convenção | Apple HIG (44 × 44 pt); WCAG 2.5.5, nível AAA, recomendado para controles importantes | [4], [5] |
| Status nunca só por cor | Norma | WCAG 2.2, SC 1.4.1 (uso de cor) | [6] |
| Foco visível | Norma | WCAG 2.2, SC 2.4.7 | [6] |
| Modal prende o foco, Esc fecha, foco volta ao gatilho | Convenção | WAI-ARIA Authoring Practices, padrão Dialog (Modal) | [7] |
| Respeitar `prefers-reduced-motion` | Norma (AAA) | WCAG 2.2, SC 2.3.3, técnica C39 | [8], [9] |
| Grade de 4/8 px | Convenção | Material Design (grade de 8 dp; 4 dp para elementos pequenos) e Atlassian (base de 8 px, meio passo de 4) | [10], [11] |
| Breakpoints 640/768/1024/1280/1536 | Convenção | Padrão do Tailwind CSS v4 (`sm` 40rem … `2xl` 96rem) | [12] |
| Inputs com 16 px no celular | Convenção | O Safari do iOS dá zoom ao focar campo com texto abaixo de 16 px. Consenso prático (não há documento oficial da Apple); o `Input` do shadcn/ui usa `text-base md:text-sm` por isso | [13], [14] |
| Corpo da UI em 14 px | Convenção + escolha | Painéis densos ficam entre 13 px (Shopify Polaris, `bodyMd`) e 14 px (`text-sm`, padrão dos componentes do shadcn/ui). Escolhemos 14 px pelo público não técnico | [14], [15] |
| Comprimento de linha de 45–75 caracteres | Convenção | Bringhurst, *The Elements of Typographic Style* (45–75, ideal 66); Baymard (50–75) | [16], [17] |
| Duração de 150–250 ms | Convenção | Material Components (tokens curtos de 50–150 ms) e MUI (150/200/250 ms para transições curtas) | [18], [19] |
| Dialog, Sheet, Tabs etc. sobre Radix | Escolha (D1) | shadcn/ui: mesma stack do projeto; acessibilidade do Radix | [14] |
| Tons 600/700 para fundo com texto branco | Medição | Os tons 500 da referência v1 deram 2,5:1, 3,8:1 e 2,1:1 com branco (script, 2026-12-20) | §3.3 |
| `--muted-foreground #5B677A` e `--input #8792A2` | Medição | Ajustados por script até passar 4,5:1 e 3:1 nas superfícies do §3.1 | §3.1 |
| Problemas que motivam o plano (75 combinações de botão, 79 textos de 10–11 px, 13 overlays, quebra entre 1024 e 1440 px) | Medição | Varredura do código e testes no Chrome em 390–1920 px, 2026-12-20 | Issues #34–#45 |
| Mínimo de 12 px para texto | Escolha | A WCAG não define tamanho mínimo; 12 px é o menor passo da escala do Tailwind (`text-xs`) e o menor que usamos | — |
| Escala tipográfica 30/24/20/16/14/12 | Escolha | Passos da escala padrão do Tailwind; H1 em 24 px (D3) | [12] |
| Cores de superfície, raio (6/8/12/16), elevação e z-index (10–70) | Escolha | Valores da paleta e das escalas do Tailwind, organizados em papéis | — |
| Contraste das 18 combinações da `Badge` | Medição | Script com a fórmula da WCAG sobre os valores do §3.3 (2026-12-20, #39) | §3.3 |
| `--primary-soft-foreground #2742C7` | Escolha | Tom escurecido da marca para texto sobre `#EEF2FF` (7,0:1, medido) | — |

### 12.2 Referências

1. W3C. *Understanding SC 1.4.3: Contrast (Minimum)*, WCAG 2.2.
   <https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html>
2. W3C. *Understanding SC 1.4.11: Non-text Contrast*, WCAG 2.2.
   <https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast>
3. W3C. *Understanding SC 2.5.8: Target Size (Minimum)*, WCAG 2.2.
   <https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum>
4. Apple. *Human Interface Guidelines: Accessibility*.
   <https://developer.apple.com/design/human-interface-guidelines/accessibility>
5. W3C. *Understanding SC 2.5.5: Target Size (Enhanced)*, WCAG 2.2.
   <https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced>
6. W3C. *Web Content Accessibility Guidelines (WCAG) 2.2*, Recomendação de 5/10/2023.
   <https://www.w3.org/TR/WCAG22/>
7. W3C. *ARIA Authoring Practices Guide: Dialog (Modal) Pattern*.
   <https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/>
8. W3C. *Understanding SC 2.3.3: Animation from Interactions*.
   <https://www.w3.org/WAI/WCAG21/Understanding/animation-from-interactions>
9. W3C. *Technique C39: Using the CSS prefers-reduced-motion query*.
   <https://www.w3.org/WAI/WCAG22/Techniques/css/C39>
10. Google. *Material Design: Spacing methods*.
    <https://material.io/design/layout/spacing-methods.html>
11. Atlassian. *Atlassian Design System: Spacing*. <https://atlassian.design/foundations/spacing>
12. Tailwind Labs. *Tailwind CSS: Responsive design*.
    <https://tailwindcss.com/docs/responsive-design>
13. Strahl, R. *Preventing iOS Textbox Auto Zooming and ViewPort Sizing*, 2023.
    <https://weblog.west-wind.com/posts/2023/Apr/17/Preventing-iOS-Textbox-Auto-Zooming-and-ViewPort-Sizing>
14. shadcn. *shadcn/ui*. <https://ui.shadcn.com>
15. Shopify. *Polaris: Typography tokens*.
    <https://polaris.shopify.com/design/typography/typography-tokens>
16. Bringhurst, R. *The Elements of Typographic Style*. Hartley & Marks (via resumo em
    <https://en.wikipedia.org/wiki/Line_length>).
17. Baymard Institute. *Readability: The Optimal Line Length*.
    <https://baymard.com/blog/line-length-readability>
18. Material Components for Android. *Motion*.
    <https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md>
19. MUI. *Transitions* (`@material-ui/core` v4, `styles/transitions.js`).
    <https://app.unpkg.com/@material-ui/core@4.12.4/files/es/styles/transitions.js>

### 12.3 Pendências de verificação

- **[4] Apple HIG:** a página oficial confirma 44 × 44 pt. Um mínimo de 28 × 28 pt apareceu só
  em cópia de terceiros e não foi usado.
- **[10] Material:** a referência citada é a do Material 2. A página de layout do Material 3
  (m3.material.io) não foi consultada diretamente.
- **[14] shadcn/ui:** ~~conferir o `text-base md:text-sm` do `Input`~~. Conferido na instalação
  (#38): o `input` e o `textarea` do registro oficial (`new-york-v4`) usam `text-base` com
  `md:text-sm`. Aqui viram `text-body md:text-body-sm` (§8.3).

## 13. Histórico

- **2026-12-21 (acabamento da fase 4):** card do Início "Ocorrências não resolvidas" (Aberta + Em
  andamento), com a linha de contexto somando o mesmo número (#61, §9.11); título da fila com área
  clicável de 24 px no desktop (#61); Esc fecha o funil de Ocorrências e devolve o foco ao
  "Filtrar" (#63, §9.5); trocar de aba em Unidades e blocos não empilha histórico (#60, §9.1);
  `App.tsx` e `SyndicHeader.tsx` de volta ao estilo do repositório (#62).

- **2026-12-21 (#58):** contadores do menu neutros (`CountBadge`), com dica e nome que dizem o que
  contam, atualizados logo depois de responder, aprovar ou recusar; central de notificações no sino
  (`Popover` no desktop, `Sheet` no celular), com notificações por usuário na API (CONDOMINUS). D14.
  Retomada sobre #59/#61/#62: o `Popover` é o da #59 (`z-popover`, ganhou `PopoverClose`), o link
  "Todas" usa `?aba=all` como a busca global, e o estado que remonta a página virou
  `lib/remountLink.ts`, comum à busca e ao sino. O número do sino não volta ao antigo depois de abrir
  uma notificação: o resumo só é pedido depois do `PATCH` de lida (§9.13). "Não lidas" sem "(0)".

- **2026-12-21 (#62):** busca global (⌘K): `CommandDialog` e `Kbd` no catálogo (§8.7), botão
  "Buscar… ⌘K" no menu lateral (lupa recolhido, no header do celular), escopos, resultados agrupados,
  ações "Nova reserva para …" e "Ir para …", estados de carregando, vazio e erro (§9.12, D13).
  Moradores, Unidades, Ocorrências e Reservas abrem no item vindo da busca. Na API (CONDOMINUS):
  `GET /v1/search`.

- **2026-12-21 (#61):** Início com saudação e contexto, período dos KPIs no `DateRangePicker`, KPIs
  primeiro com linha de contexto, fila "Precisa da sua atenção" com Responder / Recusar / Aprovar na
  linha e "Atividade recente" (§9.11, D12). `useReservationActions` reúne a decisão de reserva da tela
  de Reservas e do Início (§9.4); `lib/reservationPeriod.ts` com o texto do período. Na API
  (CONDOMINUS): morador e unidade nos pendentes, `oldest_pending_at`, `from`/`to` no resumo, cache do
  resumo derrubado ao decidir uma reserva ou responder uma ocorrência e `GET /v1/dashboard/activity`.

- **2026-12-21 (#59):** `Popover`, `Calendar`, `DateRangePicker` (atalhos, dois meses, De/Até
  digitáveis, Cancelar/Aplicar), `DatePicker`, `TimePicker` (30 em 30 min, digitável, com duração) e
  `Combobox` (busca, grupos, teclado) no catálogo. Nenhum `type="date"`/`type="time"` nas telas do
  síndico: período do Relatório no chip, período nos filtros de Ocorrências e Reservas, horários de
  Áreas comuns. Unidade do morador e morador da reserva no `Combobox`. D11 (`Select` nativo só para
  lista curta e fixa). Revisão: rodapé do período (De/Até, Cancelar/Aplicar) fixo fora da área que
  rola; a máscara de data respeita a barra digitada e o "Aplicar" desabilitado sempre diz o motivo;
  a lista de horários abre rolada até a opção ativa também pelo teclado; o `Combobox` não marca o
  campo como tocado ao abrir; atalhos para a frente (`presets="future"`) no filtro de Reservas.

- **2026-12-21 (#60):** menu lateral em seções (Operação, Condomínio, Análise), com o condomínio no
  topo, o status do WhatsApp, Configurações e o usuário no rodapé (sai o banner fixo do topo) e modo
  recolhido de 64 px (botão, tecla `[`, salvo no `localStorage`, dica em todos os itens). Blocos e
  Unidades viram "Unidades e blocos", com abas. `Tabs` e `Tooltip` no catálogo; o resumo do painel
  ganha `condominium` (unidades e blocos, CONDOMINUS). D10.

- **2026-12-21 (#63):** Ocorrências sem inconsistências, com o layout mantido: 4 abas sem rolagem
  lateral (`SegmentedTabs layout="stacked"`; o modo que rolava saiu), "Encerrada" no funil, `FilterChip`
  no catálogo, contagem no funil e "Limpar filtros", status e prioridade no mesmo padrão (D9), título
  sem a categoria (API e exibição), unidade sem o card repetido, "Respondida em" / "Responder até",
  uma rolagem por coluna e "Responder | Nota interna" no `SegmentedTabs`.

- **2026-12-20 (#49):** lint de design em `error`; `Alert` no catálogo; `useOverlayPresence` para a
  saída animada dos overlays; "Pular para o conteúdo" no `AppShell`.
- **2026-12-20 (v2):** reescrita normativa a partir da análise de UI/UX (Chrome + varredura do
  código) e das issues #34 a #45. Mudanças em relação à v1:
  - H1 de 32 para 24 px;
  - pesos 600 no lugar de medium nos títulos;
  - tons 600/700 para fundo com texto branco;
  - `--primary` = marca;
  - card branco;
  - escalas de raio, z-index e movimento;
  - catálogo de componentes e plano de padronização.
- **2026-07-24 (v1):** tokens de cor alinhados à referência visual
  (`images_design/design_system.png`): `--brand` corrigido, `--destructive` ajustado e
  `--success`, `--warning` e `--info` criados; cerca de 10 arquivos migrados de cores soltas
  para tokens.
