import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    // Alias do shadcn/ui (components.json): @/ aponta para src/.
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    watch: {
      usePolling: true,
    },
    host: true, // Necessário para o Docker mapear as portas corretamente
    strictPort: true,
    port: 5173, 
  }
})
