import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'
import designSystem from './eslint/design-system.js'

/*
 * Lint de design (docs/design-system.md §11, Fase 4; #49). Nível de todas as regras do plugin.
 * Entrou em 'warn' com 130 avisos (linha de base) e passou a 'error' quando a dívida zerou: o
 * `npm run lint` da CI falha em violação nova. Largura estrutural sem token vai com
 * `eslint-disable-next-line <regra> -- motivo` na linha.
 */
const DESIGN_LEVEL = 'error'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { design: designSystem },
    rules: {
      'design/no-arbitrary-value': DESIGN_LEVEL,
      'design/no-hex-color': DESIGN_LEVEL,
      'design/no-raw-color': DESIGN_LEVEL,
      'design/font-weight': DESIGN_LEVEL,
      'design/type-scale': DESIGN_LEVEL,
      'design/z-index': DESIGN_LEVEL,
      'design/radius-shadow': DESIGN_LEVEL,
      'design/spacing-scale': DESIGN_LEVEL,
    },
  },
  {
    /*
     * Exceções do docs/design-system.md §3.6: cor decorativa isolada, sem significado de estado.
     * - WhatsAppPreview imita a interface do WhatsApp (#e5ddd5, balões).
     * - BotPosterModal é o cartaz impresso: neutros fixos para impressão.
     * - lib/avatar.ts: cores de avatar, variedade decorativa.
     */
    files: [
      'src/components/whatsapp/WhatsAppPreview.tsx',
      'src/components/whatsapp/BotPosterModal.tsx',
      'src/lib/avatar.ts',
    ],
    rules: {
      'design/no-hex-color': 'off',
      'design/no-raw-color': 'off',
    },
  },
])
