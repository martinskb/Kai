import { format } from 'node:util'
import { sql } from 'drizzle-orm'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { criarApp } from '../src/server/app'
import { criarAuth } from '../src/server/auth'
import { criarConta } from '../src/server/contas'
import { abrirBanco } from '../src/server/db/local'
import type { Db } from '../src/server/db/schema'

const baseURL = 'http://localhost:5173'
const senha = 'senha-de-teste-1'
const generico = { erro: 'Algo deu errado. Tente de novo.' }
let db: Db
let app: ReturnType<typeof criarApp>
let userId: string
let cookie: string
let saida: string[]

const post = (rota: string, corpo: object, cabecalhos: Record<string, string> = {}) =>
  app.request(rota, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: baseURL, ...cabecalhos },
    body: JSON.stringify(corpo),
  })
const entrar = () => post('/api/auth/sign-in/username', { username: 'kaio', password: senha })

// format imprime o que o terminal mostraria, inclusive as propriedades do erro
function esperarLogLimpo(causa: RegExp) {
  const log = saida.join('\n')
  expect(log).toMatch(/erro/i)
  expect(log).toMatch(causa)
  expect(log).not.toContain('params')
  expect(log).not.toMatch(/[0-9a-f]{32}:[0-9a-f]{64}/) // hash de senha
  expect(log).not.toContain(userId)
  expect(log).not.toContain(decodeURIComponent(cookie.split('=')[1]).split('.')[0]) // token
}

beforeAll(async () => {
  db = await abrirBanco()
  const auth = criarAuth(db, { segredo: 'segredo-ficticio-so-de-teste-0123456789-abcdefghij', baseURL })
  app = criarApp(db, auth)
  userId = await criarConta(auth, 'kaio', senha)
  cookie = (await entrar()).headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
})
beforeEach(() => {
  saida = []
  for (const nivel of ['debug', 'info', 'log', 'warn', 'error'] as const) {
    vi.spyOn(console, nivel).mockImplementation((...args) => { saida.push(format(...args)) })
  }
})
afterEach(() => { vi.restoreAllMocks() })

// os testes rodam em ordem: o banco fica somente leitura e depois é fechado
test('troca de senha sem poder gravar: 500 genérico e log sem o hash', async () => {
  await db.execute(sql`set default_transaction_read_only = on`)
  const r = await app.request('/api/senha', {
    method: 'PUT', headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify({ atual: senha, nova: 'outra-senha-de-teste' }),
  })
  expect([r.status, await r.json()]).toEqual([500, generico])
  esperarLogLimpo(/read-only/)
})

test('login falhando ao gravar a sessão: log sem token, IP nem pessoa', async () => {
  const r = await entrar()
  expect([r.status, await r.json()]).toEqual([500, generico])
  esperarLogLimpo(/read-only/)
})

test.each(['/api/materias', '/api/auth/get-session'])('banco fora em %s: log sem o token', async (rota) => {
  await (db as unknown as { $client: { close(): Promise<void> } }).$client.close().catch(() => {})
  const r = await app.request(rota, { headers: { cookie } })
  expect([r.status, await r.json()]).toEqual([500, generico])
  esperarLogLimpo(/closed/i)
})
