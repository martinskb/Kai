import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'

const { DATABASE_URL } = process.env
if (!DATABASE_URL?.startsWith('postgresql://')) {
  console.error('Coloque no .env a linha DATABASE_URL= com o endereço do Neon, que começa com postgresql://')
  process.exit(1)
}
// segredo só do app publicado; rodar de novo troca o segredo e desconecta todo mundo
const segredos = { DATABASE_URL, BETTER_AUTH_SECRET: randomBytes(48).toString('base64') }
const { status } = spawnSync('npx', ['wrangler', 'secret', 'bulk'], { input: JSON.stringify(segredos), stdio: ['pipe', 'inherit', 'inherit'] })
process.exitCode = status ?? 1
