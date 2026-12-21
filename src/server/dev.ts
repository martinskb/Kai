import { serve } from '@hono/node-server'
import { criarApp } from './app'
import { criarAuth } from './auth'
import { abrirBanco } from './db/local'

const segredo = process.env.BETTER_AUTH_SECRET
if (!segredo) {
  console.error('Falta BETTER_AUTH_SECRET no arquivo .env.')
  process.exit(1)
}
// o endereço que o navegador usa (Vite), não o desta porta
const baseURL = process.env.BASE_URL || 'http://localhost:5173'

async function abrir(segredo: string) {
  const db = await abrirBanco(process.env.PASTA_DADOS || '.dados')
  return { db, app: criarApp(db, criarAuth(db, { segredo, baseURL }), process.env.GEMINI_API_KEY) }
}

let pronto: ReturnType<typeof abrir> | undefined

// o banco só abre depois de ocupar a porta: um segundo servidor cai antes de tocar nos dados
const servidor = serve(
  { fetch: async (pedido) => (await pronto!).app.fetch(pedido), port: 8787, hostname: '127.0.0.1' },
  () => {
    pronto = abrir(segredo)
    void pronto.then(() => console.log('API em http://127.0.0.1:8787'))
  },
)
servidor.on('error', (erro) => {
  console.error(`Não foi possível abrir a porta 8787: ${erro.message}`)
  process.exit(1)
})

// com o terminal fechado, escrever nele falha e derrubaria o processo antes de o banco fechar
for (const saida of [process.stdout, process.stderr]) saida.on('error', () => {})

let encerrando = false
for (const sinal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  // "on", não "once": um segundo sinal não pode matar o processo no meio do fechamento
  process.on(sinal, async () => {
    if (encerrando) return
    encerrando = true
    // a porta continua ocupada até o processo sair: solta antes, outro abriria o banco ainda em uso
    if (pronto) await (((await pronto).db) as unknown as { $client: { close(): Promise<void> } }).$client.close()
    console.log('Banco fechado.')
    process.exit(0)
  })
}
