import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  server: {
    // o login só aceita pedidos vindos de BASE_URL (porta 5173 por padrão)
    port: 5173,
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:8787', '/mcp': 'http://127.0.0.1:8787', '/.well-known': 'http://127.0.0.1:8787' },
    // substitui a lista padrão do Vite, por isso repete os itens dela; .dados tem os hashes de senha
    fs: { deny: ['.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**', '*.kate-swp', '.dados*', '**/.dados*/**'] },
  },
  // o app aberto percebe versão nova pelo nome deste arquivo, e o [hash] já saiu igual com código diferente
  build: { rolldownOptions: { output: { entryFileNames: `assets/[name]-[hash]-${Date.now().toString(36)}.js` } } },
  // o PGlite demora a subir com a máquina carregada
  test: { testTimeout: 60_000, hookTimeout: 60_000 },
})
