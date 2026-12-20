# Condominus — Painel web

Painel do síndico do Condominus, o sistema de gestão de condomínio em que o morador
abre ocorrências e faz reservas pelo WhatsApp. Este repositório é só o frontend; a API,
o bot e a integração com o WhatsApp ficam no repositório `CONDOMINUS` (Laravel).

## O que tem aqui

- **Login e seleção de condomínio** (`/login`, `/select-condominium`).
- **Área do síndico** (`/syndic/*`): início com resumo e pendências, moradores (cadastro,
  importação por CSV e cartaz com QR), blocos, unidades, áreas comuns, ocorrências,
  reservas, comunicados pelo WhatsApp e conexão do WhatsApp.
- **Área do administrador da plataforma** (`/admin/*`): painel e condomínios.

## Stack

React 19, TypeScript, Vite, Tailwind CSS 4, React Router 7 e `lucide-react` para ícones.

## Como rodar

Pré-requisito: a API do repositório `CONDOMINUS` rodando (por padrão em
`http://localhost:8000`).

```bash
npm install
npm run dev          # http://localhost:5173
```

Ou com Docker (modo desenvolvimento):

```bash
docker compose up
```

A URL da API vem de `VITE_API_URL` (padrão `http://localhost:8000/api`).

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento com recarga automática |
| `npm run build` | Checagem de tipos (`tsc -b`) e build de produção em `dist/` |
| `npm run lint` | ESLint |
| `npm run preview` | Serve o build de `dist/` localmente |

## Estrutura

```
src/
  pages/        telas (auth/, syndic/, admin/)
  components/   layout (menus, cabeçalhos, avisos) e componentes de UI
  contexts/     sessão, condomínio ativo, status do WhatsApp, resumo do painel
  services/     chamadas à API (um arquivo por recurso)
  hooks/        hooks reutilizáveis
  routes/       guardas de rota por papel
  lib/          utilitários (telefone, formatação, papéis, erros da API)
```

## Contexto

Projeto desenvolvido como Trabalho de Conclusão de Curso. O escopo do painel acompanha o
do bot: o que não faz parte da avaliação (financeiro, documentos, cobrança, gestão de
usuários) foi retirado do menu.
