import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import { criarAuth, type Auth } from '../src/server/auth'
import { criarConta, trocarSenha } from '../src/server/contas'
import { abrirBanco } from '../src/server/db/local'
import { account, session, user, type Db } from '../src/server/db/schema'

const baseURL = 'http://localhost:8787'
let db: Db
let auth: Auth

beforeAll(async () => {
  // o Better Auth avisa a cada senha errada; aqui isso é o esperado
  for (const nivel of ['log', 'warn', 'error'] as const) vi.spyOn(console, nivel).mockImplementation(() => {})
  db = await abrirBanco()
  auth = criarAuth(db, { segredo: 'segredo-ficticio-so-de-teste-0123456789-abcdefghij', baseURL })
})
afterAll(() => { vi.restoreAllMocks() })

const chamar = (caminho: string, corpo: object) =>
  auth.handler(new Request(`${baseURL}/api/auth${caminho}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: baseURL },
    body: JSON.stringify(corpo),
  }))
const entrar = (_: Auth, username: string, password: string) => chamar('/sign-in/username', { username, password })

test('entra pelo usuário, sem diferenciar maiúsculas', async () => {
  await criarConta(auth, 'Kaio', 'senha-de-teste-1')
  expect((await entrar(auth, 'KAIO', 'senha-de-teste-1')).status).toBe(200)
})

test('senha errada e usuário inexistente dão a mesma resposta', async () => {
  const a = await entrar(auth, 'kaio', 'senha-errada-1'), b = await entrar(auth, 'ninguem', 'senha-errada-1')
  expect([a.status, await a.text()]).toEqual([b.status, await b.text()])
  expect(a.status).toBe(401)
})

test('cadastro aberto é recusado sem revelar quem existe', async () => {
  const cadastrar = async (nome: string) => {
    const r = await chamar('/sign-up/email', {
      name: nome, email: `${nome}@estudos.invalid`, password: 'senha-de-teste-1', username: nome,
    })
    return [r.status, await r.text()]
  }
  const novo = await cadastrar('intruso')
  expect(await cadastrar('kaio')).toEqual(novo)
  expect(novo[0]).toBe(404)
  expect(await db.select().from(user).where(eq(user.username, 'intruso'))).toEqual([])
})

test('não dá para sondar usuários nem trocar o próprio nome', async () => {
  expect((await chamar('/is-username-available', { username: 'kaio' })).status).toBe(404)
  expect((await chamar('/update-user', { username: 'outro' })).status).toBe(404)
})

test('banco guarda hash e e-mail .invalid', async () => {
  const [linha] = await db.select().from(user).innerJoin(account, eq(account.userId, user.id)).where(eq(user.username, 'kaio'))
  expect(linha.account.password).toBeTruthy()
  expect(linha.account.password).not.toContain('senha-de-teste-1')
  expect(linha.user.email).toBe('kaio@estudos.invalid')
  expect(linha.user.displayUsername).toBe('Kaio')
})

test('trocar a senha derruba as sessões abertas e a senha antiga', async () => {
  expect(await db.select().from(session)).not.toEqual([])
  await trocarSenha(auth, 'KAIO', 'senha-nova-222')
  expect(await db.select().from(session)).toEqual([])
  expect((await entrar(auth, 'kaio', 'senha-de-teste-1')).status).toBe(401)
  expect((await entrar(auth, 'kaio', 'senha-nova-222')).status).toBe(200)
})

test('trocar a senha conserta conta que ficou sem senha', async () => {
  const id = await criarConta(auth, 'orfa', 'senha-de-teste-1')
  await db.delete(account).where(eq(account.userId, id))
  await trocarSenha(auth, 'orfa', 'senha-nova-222')
  expect((await entrar(auth, 'orfa', 'senha-nova-222')).status).toBe(200)
})

test('trocar a senha recusa usuário inexistente e senha curta', async () => {
  await expect(trocarSenha(auth, 'ninguem', 'senha-nova-222')).rejects.toThrow('não existe')
  await expect(trocarSenha(auth, 'kaio', 'curta')).rejects.toThrow('8 a 128')
})

test.each([
  ['kaio', 'senha-de-teste-1', 'npm run conta -- senha kaio'],
  ['ab', 'senha-de-teste-1', 'Usuário inválido'],
  ['com espaço', 'senha-de-teste-1', 'Usuário inválido'],
  ['maria', '1234567', '8 a 128'],
])('recusa conta repetida, usuário inválido ou senha curta: %s', async (u, s, erro) => {
  const antes = await db.select().from(user)
  await expect(criarConta(auth, u, s)).rejects.toThrow(erro)
  expect(await db.select().from(user)).toEqual(antes)
})

test('aceita senha de 8 caracteres', async () => {
  await criarConta(auth, 'joana', '12345678')
  expect((await entrar(auth, 'joana', '12345678')).status).toBe(200)
})
