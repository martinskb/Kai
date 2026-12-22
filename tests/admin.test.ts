import { eq, sql } from 'drizzle-orm'
import { beforeAll, expect, test } from 'vitest'
import { criarApp } from '../src/server/app'
import { criarAuth, type Auth } from '../src/server/auth'
import { criarConta } from '../src/server/contas'
import { abrirBanco } from '../src/server/db/local'
import { account, estudo, material, pagina, session, type Db } from '../src/server/db/schema'
import { chaveDaConexao } from '../src/server/limite'
import { tornarAdmin } from '../src/server/regras/pessoas'

const baseURL = 'http://localhost:5173'
const senha = 'senha-de-teste-1'
let db: Db
let auth: Auth
let app: ReturnType<typeof criarApp>
let chefe: string

const pedir = (metodo: string, rota: string, cookie = '', corpo?: unknown, extra: Record<string, string> = {}) =>
  app.request(rota, {
    method: metodo,
    headers: { cookie, origin: baseURL, ...(corpo === undefined ? {} : { 'content-type': 'application/json' }), ...extra },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  })
const tentar = (username: string, password: string, ip = '10.0.0.1') =>
  pedir('POST', '/api/auth/sign-in/username', '', { username, password }, { 'cf-connecting-ip': ip })
const cookies = (r: Response) => r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
async function entrar(usuario: string, com = senha) {
  const r = await tentar(usuario, com)
  expect(r.status).toBe(200)
  return cookies(r)
}
const pessoas = async () => (await pedir('GET', '/api/pessoas', chefe)).json()
const achar = async (usuario: string) => (await pessoas()).find((p: { usuario: string }) => p.usuario === usuario)

beforeAll(async () => {
  db = await abrirBanco()
  auth = criarAuth(db, { segredo: 'segredo-ficticio-so-de-teste-0123456789-abcdefghij', baseURL })
  app = criarApp(db, auth)
  await criarConta(auth, 'antigo', senha)
  await criarConta(auth, 'chefe', senha)
  await criarConta(auth, 'comum', senha)
  await tornarAdmin(db, 'antigo')
  await tornarAdmin(db, 'chefe')
  chefe = await entrar('chefe')
})

test('quem não administra recebe 404 em tudo, inclusive quem já administrou', async () => {
  const id = (await achar('chefe')).id
  for (const cookie of [await entrar('comum'), await entrar('antigo')]) {
    for (const r of [
      await pedir('GET', '/api/pessoas', cookie),
      await pedir('POST', '/api/pessoas', cookie, { usuario: 'intruso' }),
      await pedir('PUT', `/api/pessoas/${id}/senha`, cookie, {}),
      await pedir('PUT', `/api/pessoas/${id}/bloqueio`, cookie, { bloqueado: true }),
      await pedir('DELETE', `/api/pessoas/${id}`, cookie),
    ]) expect(r.status).toBe(404)
  }
  expect((await pedir('GET', '/api/pessoas')).status).toBe(401)
  expect(await achar('intruso')).toBeUndefined()
})

test('primeiro acesso: a senha provisória só serve para criar a definitiva', async () => {
  const criada = await pedir('POST', '/api/pessoas', chefe, { usuario: 'Novata' })
  expect(criada.status).toBe(201)
  const { usuario, senha: provisoria } = await criada.json()
  expect([usuario, provisoria]).toEqual(['novata', expect.stringMatching(/^([a-z2-9]{4}-){2}[a-z2-9]{4}$/)])
  expect((await pedir('POST', '/api/pessoas', chefe, { usuario: 'novata' })).status).toBe(400)

  const outra = await entrar('novata', provisoria)
  const cookie = await entrar('novata', provisoria)
  expect((await pedir('GET', '/api/materias', cookie)).status).toBe(403)
  const trocar = (corpo: unknown) => pedir('PUT', '/api/senha', cookie, corpo)
  for (const ruim of [
    { atual: 'errada-errada', nova: senha }, { atual: provisoria, nova: provisoria }, { atual: provisoria, nova: provisoria.replace('-', '\uff0d') }, { atual: provisoria, nova: 'curta' }, {},
  ]) expect((await trocar(ruim)).status).toBe(400)
  expect((await pedir('GET', '/api/materias', cookie)).status).toBe(403)

  expect((await trocar({ atual: provisoria, nova: senha })).status).toBe(200)
  expect((await pedir('GET', '/api/materias', cookie)).status).toBe(200)
  expect((await pedir('GET', '/api/materias', outra)).status).toBe(401)
  expect((await tentar('novata', provisoria)).status).toBe(401)
})

test('bloquear e gerar senha encerram as sessões; quem administra não é alvo', async () => {
  const { id } = await achar('comum')
  const cookie = await entrar('comum')
  expect((await pedir('PUT', `/api/pessoas/${id}/bloqueio`, chefe, { bloqueado: true })).status).toBe(200)
  expect((await pedir('GET', '/api/materias', cookie)).status).toBe(401)
  expect([(await tentar('comum', senha)).status, (await tentar('comum', 'errada-errada')).status]).toEqual([403, 401])
  await pedir('PUT', `/api/pessoas/${id}/bloqueio`, chefe, { bloqueado: false })

  const denovo = await entrar('comum')
  const nova = await (await pedir('PUT', `/api/pessoas/${id}/senha`, chefe, {})).json()
  expect((await pedir('GET', '/api/materias', denovo)).status).toBe(401)
  expect((await tentar('comum', senha)).status).toBe(401)
  expect((await pedir('GET', '/api/materias', await entrar('comum', nova.senha))).status).toBe(403)

  const eu = (await achar('chefe')).id
  expect((await pedir('PUT', `/api/pessoas/${eu}/bloqueio`, chefe, { bloqueado: true })).status).toBe(404)
  expect((await pedir('PUT', `/api/pessoas/${eu}/senha`, chefe, {})).status).toBe(404)
})

test('a lista traz só o combinado, com os totais certos', async () => {
  const { id: estudo } = await (await pedir('POST', '/api/estudos', chefe, { nome: 'Vestibular' })).json()
  const materia = await (await pedir('POST', `/api/estudos/${estudo}/materias`, chefe, { nome: 'Física' })).json()
  await pedir('POST', `/api/estudos/${estudo}/materias`, chefe, { nome: 'Química' })
  const ids = []
  for (const enunciado of ['a', 'b']) {
    const q = await (await pedir('POST', `/api/materias/${materia.id}/questoes`, chefe, { tipo: 'certo_errado', enunciado, gabarito: 'C' })).json()
    ids.push(q.id)
  }
  const id = crypto.randomUUID()
  const responder = (questao: string, corpo: unknown) => pedir('POST', `/api/questoes/${questao}/tentativas`, chefe, corpo)
  expect(await (await responder(ids[0], { resposta: 'C', id })).json()).toMatchObject({ resposta: 'C', acertou: true })
  // reenvio com o mesmo id: vale a primeira resposta e nada é gravado de novo
  expect(await (await responder(ids[0], { resposta: 'E', id })).json()).toMatchObject({ resposta: 'C', acertou: true })
  expect((await responder(ids[1], { resposta: 'E', id })).status).toBe(404)
  await responder(ids[1], { resposta: 'E' })
  await responder(ids[1], { resposta: null })
  expect(await achar('chefe')).toEqual({
    id: expect.any(String), usuario: 'chefe', admin: true, bloqueado: false, trocarSenha: false, temFoto: false,
    criadaEm: expect.any(String), ultimoAcesso: expect.any(String), materias: 2, questoes: 2, respostas: 2, acertos: 1,
  })
})

test('gerar senha durante a troca da pessoa: a provisória vence e continua obrigando a troca', async () => {
  const { senha: primeira } = await (await pedir('POST', '/api/pessoas', chefe, { usuario: 'corrida' })).json()
  const { id } = await achar('corrida')
  const cookie = await entrar('corrida', primeira)
  const { password } = await auth.$context
  const hash = password.hash
  let gerada = ''
  // a senha nova do administrador entra depois da conferência e antes da gravação da pessoa
  password.hash = async (s) => {
    password.hash = hash
    gerada = (await (await pedir('PUT', `/api/pessoas/${id}/senha`, chefe, {})).json()).senha
    return hash(s)
  }
  expect((await pedir('PUT', '/api/senha', cookie, { atual: primeira, nova: senha })).status).toBe(400)
  expect((await tentar('corrida', senha)).status).toBe(401)
  expect((await pedir('GET', '/api/materias', await entrar('corrida', gerada))).status).toBe(403)
})

test('conexões IPv6 da mesma casa contam juntas', () => {
  expect(chaveDaConexao('2001:db8:1:2:aaaa::1')).toBe(chaveDaConexao('2001:db8:1:2:b:c:d:e'))
  expect(chaveDaConexao('2001:db8:1:2::1')).not.toBe(chaveDaConexao('2001:db8:1:3::1'))
  expect(chaveDaConexao('2001:db8::1')).toBe(chaveDaConexao('2001:db8::2'))
  expect(chaveDaConexao('10.0.0.1')).not.toBe(chaveDaConexao('10.0.0.2'))
})

test('só as rotas de login usadas pelo app ficam abertas', async () => {
  const email = 'chefe@estudos.invalid'
  for (const [rota, corpo] of [
    ['sign-in/email', { email, password: senha }], ['sign-up/email', { email, password: senha, name: 'x' }],
    ['is-username-available', { username: 'chefe' }], ['change-password', { currentPassword: senha, newPassword: 'x'.repeat(9) }],
    ['update-user', { name: 'x' }], ['list-sessions', {}], ['/sign-in/email', { email, password: senha }],
  ] as const) expect((await pedir('POST', `/api/auth/${rota}`, chefe, corpo)).status).toBe(404)
})

test('limite de tentativas por usuário e por conexão, que vence em 5 minutos', async () => {
  await criarConta(auth, 'visada', senha)
  // mudar de conexão ou as maiúsculas não escapa da conta do usuário
  const errar = (i: number) => tentar(i % 2 ? 'Visada' : 'visada', 'errada-errada', `10.1.0.${i}`)
  const seguidas = await Promise.all(Array.from({ length: 14 }, (_, i) => errar(i)))
  expect(seguidas.filter((r) => r.status === 429)).toHaveLength(4)
  expect((await tentar('visada', senha, '10.1.1.1')).status).toBe(429)
  // formulário comum não pode passar por fora da contagem
  const formulario = await app.request('/api/auth/sign-in/username', {
    method: 'POST', headers: { origin: baseURL, 'content-type': 'application/x-www-form-urlencoded' }, body: `username=visada&password=${senha}`,
  })
  expect(formulario.status).toBe(400)
  await db.execute(sql`update limite set inicio = now() - interval '6 minutes'`)
  expect((await tentar('visada', senha, '10.1.1.1')).status).toBe(200)

  for (let i = 0; i < 30; i++) await tentar(`ninguem${i}`, 'errada-errada', '10.2.0.1')
  expect((await tentar('visada', senha, '10.2.0.1')).status).toBe(429)
  expect((await tentar('visada', senha, '10.2.0.2')).status).toBe(200)
})

test('excluir leva a conta e tudo o que é dela, e só dela; quem administra não é alvo', async () => {
  await criarConta(auth, 'saindo', senha)
  await criarConta(auth, 'ficando', senha)
  const [sai, fica] = [await entrar('saindo'), await entrar('ficando')]
  for (const cookie of [sai, fica]) {
    const novo = await (await pedir('POST', '/api/estudos', cookie, { nome: 'Meu' })).json()
    await pedir('POST', '/api/materiais', cookie, { estudo: novo.id, titulo: 'PDF', rascunhos: [], paginas: ['texto'] })
  }
  const { id } = await achar('saindo')
  expect((await pedir('DELETE', `/api/pessoas/${id}`, chefe)).status).toBe(200)
  expect((await pedir('GET', '/api/estudos', sai)).status).toBe(401)
  expect((await tentar('saindo', senha)).status).toBe(401)
  expect(await achar('saindo')).toBeUndefined()
  for (const t of [estudo, material, session, account]) expect(await db.select().from(t).where(eq(t.userId, id))).toEqual([])
  expect(await db.select().from(pagina)).toHaveLength(1)

  expect((await pedir('DELETE', `/api/pessoas/${id}`, chefe)).status).toBe(404)
  expect((await pedir('DELETE', `/api/pessoas/${(await achar('chefe')).id}`, chefe)).status).toBe(404)
  expect((await pessoas()).some((p: { usuario: string }) => p.usuario === 'chefe')).toBe(true)
})

test('a foto de cada pessoa aparece só para quem administra', async () => {
  await criarConta(auth, 'retratada', senha)
  const { id } = await achar('retratada')
  const rota = `/api/pessoas/${id}/foto`
  expect((await pedir('GET', rota, chefe)).status).toBe(404)
  const comum = await entrar('retratada')
  expect((await pedir('PUT', '/api/perfil/foto', comum, { imagem: 'data:image/jpeg;base64,/9j/4AAQ' })).status).toBe(200)
  expect((await achar('retratada')).temFoto).toBe(true)
  expect((await achar('chefe')).temFoto).toBe(false)
  const r = await pedir('GET', rota, chefe)
  expect([r.status, r.headers.get('content-type')]).toEqual([200, 'image/jpeg'])
  expect(Buffer.from(await r.arrayBuffer()).toString('base64')).toBe('/9j/4AAQ')
  expect((await pedir('GET', rota, comum)).status).toBe(404)
  expect((await pedir('GET', rota)).status).toBe(401)
})
