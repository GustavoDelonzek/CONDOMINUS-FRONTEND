/**
 * Lint de design (docs/design-system.md, §11, Fase 4; issue #49).
 *
 * Plugin local, sem dependência: lê as strings do código (literais e template literals) como listas
 * de classes do Tailwind e acusa o que o §1 proíbe. Cada regra cita a seção do documento.
 *
 * - O que é Tailwind (valor arbitrário, família crua, escala) é procurado em toda string, quebrada
 *   em classes por espaço: `text-[11px]` ou `bg-red-50` não aparecem por acaso em texto da UI.
 * - Hex (`#aabbcc`) é procurado em `className`, `style`, `fill`, `stroke`, `color`, nas chamadas de
 *   `cn`/`clsx`/`cva` e em string que é só um hex: fora disso, `#abc` pode ser âncora de link.
 *
 * Exceções: as do §3.6 ficam no `eslint.config.js`, por arquivo. Largura estrutural que não tem
 * token (ex.: coluna de 380 px do mestre-detalhe) usa um `eslint-disable-next-line` com o motivo.
 */

const DOC = 'docs/design-system.md';

/* Atributos JSX e funções cujas strings são classes ou estilo. */
const CLASS_ATTRIBUTE = /^(className|class|style|fill|stroke|color|[a-z]+ClassName)$/;
const CLASS_FUNCTION = new Set(['cn', 'clsx', 'cva', 'cx', 'twMerge']);

const HEX = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-zA-Z_-])/;
const ONLY_HEX = /^#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})$/;

/* §3.3: famílias da paleta padrão do Tailwind. Estado usa os tons semânticos (success, danger...). */
const RAW_COLOR = new RegExp(
    '^(?:bg|text|border(?:-[trblxy])?|ring|ring-offset|outline|divide|fill|stroke|from|via|to|decoration|accent|caret|placeholder|shadow)-' +
        '(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-' +
        '(?:50|100|200|300|400|500|600|700|800|900|950)(?:/\\d+)?$',
);

/* §5: pesos 400, 500 e 600. */
const FONT_WEIGHT = /^font-(?:thin|extralight|light|bold|extrabold|black)$/;

/* §5: escala tipográfica própria. Equivalência exata em tamanho e altura de linha. */
const TYPE_SCALE = {
    'text-xs': 'text-caption',
    'text-sm': 'text-body-sm',
    'text-base': 'text-body',
    'text-lg': 'text-h3 ou text-body',
    'text-xl': 'text-h2',
    'text-2xl': 'text-h1',
    'text-3xl': 'text-display',
};
const TYPE_SCALE_EXTRA = /^text-(?:[4-9]xl)$/;

/* §7.3: z-index só pelos tokens de camada. */
const Z_NUMERIC = /^z-\d+$/;

/* §7.1 e §7.2: raio e sombra só nos passos do documento. */
const RADIUS_OFF_SCALE = /^rounded(?:-(?:[trblse]|tl|tr|bl|br|ss|se|es|ee))?(?:-(?:xs|2xl|3xl|4xl))?$/;
const RADIUS_ALLOWED = /^rounded(?:-(?:[trblse]|tl|tr|bl|br|ss|se|es|ee))?-(?:none|sm|md|lg|xl|full)$/;
const SHADOW_OFF_SCALE = /^shadow(?:-(?:2xs|sm|lg|2xl|inner))?$/;

/* §4: passos de espaçamento fora da grade. */
const SPACING_OFF_GRID = /^-?(?:p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y)-(?:1\.5|2\.5|3\.5|7|9|11|14|20|24|28|32|36|40|44|48|52|56|60|64|72|80|96)$/;

/* Valor arbitrário: `algo-[...]`. Seletores (`data-[state=open]:`) já saíram com as variantes. */
const ARBITRARY = /^-?[a-z][a-z0-9-]*-\[[^\]]+\]$/;
const ARBITRARY_PROPERTY = /^\[[a-z-]+:[^\]]+\]$/;

/** Separa variantes (`md:hover:`), importante (`!`) e devolve só o utilitário. */
function utilityOf(token) {
    let depth = 0;
    let start = 0;
    for (let i = 0; i < token.length; i += 1) {
        const char = token[i];
        if (char === '[' || char === '(') depth += 1;
        else if (char === ']' || char === ')') depth -= 1;
        else if (char === ':' && depth === 0) start = i + 1;
    }
    return token.slice(start).replace(/^!/, '').replace(/!$/, '');
}

function classTokens(value) {
    return value
        .split(/\s+/)
        .filter(Boolean)
        .map((token) => ({ token, utility: utilityOf(token) }));
}

/** Atributo JSX que contém a string, se houver (`href="#topo"` não é cor). */
function enclosingAttribute(node) {
    for (let current = node.parent; current; current = current.parent) {
        if (current.type === 'JSXAttribute') return current.name.type === 'JSXIdentifier' ? current.name.name : '';
        if (current.type === 'Program') return null;
    }
    return null;
}

function isInClassContext(node) {
    for (let current = node.parent; current; current = current.parent) {
        if (current.type === 'JSXAttribute') {
            const name = current.name.type === 'JSXIdentifier' ? current.name.name : '';
            return CLASS_ATTRIBUTE.test(name);
        }
        if (current.type === 'CallExpression') {
            const callee = current.callee;
            if (callee.type === 'Identifier' && CLASS_FUNCTION.has(callee.name)) return true;
        }
        if (current.type === 'Program') return false;
    }
    return false;
}

/** Visita cada string do arquivo e chama `check(texto, nó)`. */
function forEachString(context, check) {
    return {
        Literal(node) {
            if (typeof node.value !== 'string') return;
            const parent = node.parent;
            if (parent && (parent.type === 'ImportDeclaration' || parent.type === 'ExportNamedDeclaration' || parent.type === 'ExportAllDeclaration')) return;
            check(node.value, node);
        },
        TemplateElement(node) {
            const parent = node.parent?.parent;
            if (parent && parent.type === 'TaggedTemplateExpression') return;
            check(node.value.cooked ?? node.value.raw, node);
        },
    };
}

/** Fábrica das regras que olham classe por classe. */
function tokenRule({ description, section, message, test }) {
    return {
        meta: {
            type: 'suggestion',
            docs: { description: `${description} (${DOC} ${section})` },
            schema: [],
            messages: { violation: message },
        },
        create(context) {
            return forEachString(context, (value, node) => {
                if (!value || value.length > 2000) return;
                const seen = new Set();
                for (const { token, utility } of classTokens(value)) {
                    const result = test(utility, token);
                    if (!result || seen.has(token)) continue;
                    seen.add(token);
                    context.report({
                        node,
                        messageId: 'violation',
                        data: { token, ...(typeof result === 'object' ? result : {}) },
                    });
                }
            });
        },
    };
}

const rules = {
    'no-arbitrary-value': tokenRule({
        description: 'Valor arbitrário do Tailwind em vez de token',
        section: '§1.1',
        message: `"{{token}}": valor arbitrário. Use um token (${DOC} §1.1, §3–§7). Largura estrutural sem token: eslint-disable-next-line com o motivo.`,
        test(utility) {
            if (!ARBITRARY.test(utility) && !ARBITRARY_PROPERTY.test(utility)) return false;
            /* Cor em hex já é acusada por no-hex-color (com as exceções do §3.6). */
            if (HEX.test(utility)) return false;
            return true;
        },
    }),

    'no-raw-color': tokenRule({
        description: 'Família crua de cor do Tailwind',
        section: '§1.1, §3.3',
        message: `"{{token}}": família crua do Tailwind. Use os tokens de cor (success, warning, danger, info, neutral, brand, muted...) ou o componente do catálogo (${DOC} §1.1, §3.3).`,
        test: (utility) => RAW_COLOR.test(utility),
    }),

    'font-weight': tokenRule({
        description: 'Peso de fonte fora de 400, 500 e 600',
        section: '§5',
        message: `"{{token}}": peso fora da escala. Use font-normal, font-medium ou font-semibold (${DOC} §1.4, §5).`,
        test: (utility) => FONT_WEIGHT.test(utility),
    }),

    'type-scale': tokenRule({
        description: 'Tamanho de texto do Tailwind em vez da escala tipográfica',
        section: '§5',
        message: `"{{token}}": tamanho fora da escala tipográfica. Use {{replacement}} (${DOC} §1.4, §5).`,
        test(utility) {
            if (TYPE_SCALE[utility]) return { replacement: TYPE_SCALE[utility] };
            if (TYPE_SCALE_EXTRA.test(utility)) return { replacement: 'text-display' };
            return false;
        },
    }),

    'z-index': tokenRule({
        description: 'z-index numérico',
        section: '§7.3',
        message: `"{{token}}": z-index numérico. Use z-sticky, z-header, z-dropdown, z-overlay, z-modal, z-popover ou z-toast (${DOC} §7.3).`,
        test: (utility) => Z_NUMERIC.test(utility.replace(/^-/, '')),
    }),

    'radius-shadow': tokenRule({
        description: 'Raio ou sombra fora da escala',
        section: '§7.1, §7.2',
        message: `"{{token}}": fora da escala. Raio: rounded-sm, -md, -lg, -xl, -full; sombra: shadow-xs, -md, -xl (${DOC} §7.1, §7.2).`,
        test(utility) {
            if (SHADOW_OFF_SCALE.test(utility)) return true;
            return RADIUS_OFF_SCALE.test(utility) && !RADIUS_ALLOWED.test(utility);
        },
    }),

    'spacing-scale': tokenRule({
        description: 'Espaçamento fora dos passos da grade de 4 px',
        section: '§4',
        message: `"{{token}}": passo fora da grade. Use 0, 0.5, 1, 2, 3, 4, 5, 6, 8, 10, 12 ou 16 (${DOC} §1.3, §4).`,
        test: (utility) => SPACING_OFF_GRID.test(utility),
    }),

    'no-hex-color': {
        meta: {
            type: 'suggestion',
            docs: { description: `Cor em hex no código de UI (${DOC} §1.1, §3.6)` },
            schema: [],
            messages: {
                violation: `"{{value}}": cor em hex. Use os tokens (var(--…) ou classe). Exceções só as do ${DOC} §3.6.`,
            },
        },
        create(context) {
            return forEachString(context, (value, node) => {
                if (!value) return;
                const attribute = enclosingAttribute(node);
                if (ONLY_HEX.test(value.trim()) && (attribute === null || CLASS_ATTRIBUTE.test(attribute))) {
                    context.report({ node, messageId: 'violation', data: { value: value.trim() } });
                    return;
                }
                if (!isInClassContext(node)) return;
                const match = value.match(HEX);
                if (match) context.report({ node, messageId: 'violation', data: { value: match[0] } });
            });
        },
    },
};

export default {
    meta: { name: 'condominus-design-system' },
    rules,
};
