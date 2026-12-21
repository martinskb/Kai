import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'

const { DATABASE_URL, GEMINI_API_KEY } = process.env
const enviar = (segredos: Record<string, string>) => {
  const { status } = spawnSync('npx', ['wrangler', 'secret', 'bulk'], { input: JSON.stringify(segredos), stdio: ['pipe', 'inherit', 'inherit'] })
  process.exit(status ?? 1)
}
// sozinha, a chave do Gemini entra sem desconectar ninguém
if (process.argv[2] === 'gemini') {
  if (GEMINI_API_KEY) enviar({ GEMINI_API_KEY })
  console.error('Coloque no .env a linha GEMINI_API_KEY= com a sua chave.')
  process.exit(1)
}
if (!DATABASE_URL?.startsWith('postgresql://')) {
  console.error('Coloque no .env a linha DATABASE_URL= com o endereço do Neon, que começa com postgresql://')
  process.exit(1)
}
// segredo só do app publicado; rodar de novo troca o segredo e desconecta todo mundo
enviar({ DATABASE_URL, BETTER_AUTH_SECRET: randomBytes(48).toString('base64'), ...(GEMINI_API_KEY && { GEMINI_API_KEY }) })
