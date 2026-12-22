import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import { criarApp } from '../src/server/app'
import { criarAuth, type Auth } from '../src/server/auth'
import { criarConta } from '../src/server/contas'
import { abrirBanco } from '../src/server/db/local'

const baseURL = 'http://localhost:5173'
const uuid = '00000000-0000-4000-8000-000000000000'
const ce = { tipo: 'certo_errado', enunciado: 'A água ferve a 100 °C ao nível do mar.', gabarito: 'C' }

let auth: Auth
let app: ReturnType<typeof criarApp>
let kaio: string
let maria: string
let m: { id: string }
let q: { id: string }

const enviar = (metodo: string, rota: string, corpo: string, cookie: string, tipo = 'application/json') =>
  app.request(rota, { method: metodo, headers: { cookie, 'content-type': tipo }, body: corpo })
const post = (rota: string, corpo: unknown, cookie: string) => enviar('POST', rota, JSON.stringify(corpo), cookie)
const novaMateria = async (nome: string, cookie: string) => {
  const { id } = await (await post('/api/estudos', { nome }, cookie)).json()
  return post(`/api/estudos/${id}/materias`, { nome }, cookie)
}
const get = (rota: string, cookie: string) => app.request(rota, { headers: { cookie } })

async function entrar(usuario: string) {
  await criarConta(auth, usuario, 'senha-de-teste-1')
  const r = await app.request('/api/auth/sign-in/username', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: baseURL },
    body: JSON.stringify({ username: usuario, password: 'senha-de-teste-1' }),
  })
  expect(r.status).toBe(200)
  return r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
}

beforeAll(async () => {
  const db = await abrirBanco()
  auth = criarAuth(db, { segredo: 'segredo-ficticio-so-de-teste-0123456789-abcdefghij', baseURL })
  app = criarApp(db, auth)
  kaio = await entrar('kaio')
  maria = await entrar('maria')
  m = await (await novaMateria('Física', kaio)).json()
  q = await (await post(`/api/materias/${m.id}/questoes`, ce, kaio)).json()
})
afterAll(() => { vi.restoreAllMocks() })

test.each(['/api/perfil', '/api/perfil/foto', '/api/materias', `/api/materias/${uuid}/resumo`])('sem login: 401 em %s', async (rota) => {
  const r = await app.request(rota)
  expect([r.status, await r.json()]).toEqual([401, { erro: expect.any(String) }])
})

test('fluxo completo', async () => {
  const criada = await novaMateria('Química', kaio)
  expect(criada.status).toBe(201)
  const nova = await criada.json()
  const questao = await post(`/api/materias/${nova.id}/questoes`, ce, kaio)
  expect(questao.status).toBe(201)
  const { id } = await questao.json()
  const tentativa = await post(`/api/questoes/${id}/tentativas`, { resposta: 'C' }, kaio)
  expect([tentativa.status, await tentativa.json()]).toEqual([201, { resposta: 'C', acertou: true, gabarito: 'C', explicacao: null, rever: null }])
  expect(await (await get(`/api/materias/${nova.id}/resumo`, kaio)).json()).toEqual({ acertos: 1, erros: 0, emBranco: 0 })

  const lista = await get('/api/materias', kaio)
  expect(lista.status).toBe(200)
  expect(await lista.json()).toContainEqual({ id: nova.id, estudoId: nova.estudoId, respondidaEm: expect.any(String), conteudos: 0, nome: 'Química', desenho: null, cor: null, topicos: null, totalQuestoes: 1, respondidas: 1, certas: 1 })

  const editada = await enviar('PUT', `/api/questoes/${id}`, JSON.stringify({ ...ce, enunciado: 'Novo' }), kaio)
  expect(editada.status).toBe(200)
  expect(await (await get(`/api/materias/${nova.id}/questoes`, kaio)).json()).toMatchObject([{ id, enunciado: 'Novo' }])
})

test('id malformado e item de outra pessoa dão o mesmo 404', async () => {
  const a = await get('/api/materias/abc/questoes', kaio), b = await get(`/api/materias/${m.id}/questoes`, maria)
  expect([a.status, await a.json()]).toEqual([404, await b.json()])
  expect(b.status).toBe(404)
})

test('todas as rotas com id respondem 404 ao que é de outra pessoa ou malformado', async () => {
  for (const [materiaId, questaoId, cookie] of [['abc', 'abc', kaio], [m.id, q.id, maria]]) {
    const respostas = [
      await get(`/api/materias/${materiaId}/questoes`, cookie),
      await get(`/api/materias/${materiaId}/resumo`, cookie),
      await post(`/api/materias/${materiaId}/questoes`, ce, cookie),
      await enviar('PUT', `/api/questoes/${questaoId}`, JSON.stringify(ce), cookie),
      await post(`/api/questoes/${questaoId}/tentativas`, { resposta: 'C' }, cookie),
    ]
    expect(respostas.map((r) => r.status)).toEqual([404, 404, 404, 404, 404])
  }
})

test('rota inexistente é 404 no mesmo formato', async () => {
  const r = await get('/api/nada', kaio)
  expect([r.status, await r.json()]).toEqual([404, { erro: 'Não encontrado.' }])
})

test('campo resposta ausente é 400, não em branco', async () => {
  expect((await post(`/api/questoes/${q.id}/tentativas`, {}, kaio)).status).toBe(400)
  expect((await post(`/api/questoes/${q.id}/tentativas`, { resposta: null }, kaio)).status).toBe(201)
})

test('gabarito inválido é 400 com mensagem', async () => {
  const r = await post(`/api/materias/${m.id}/questoes`, { ...ce, gabarito: 'X' }, kaio)
  expect(r.status).toBe(400)
  expect(await r.json()).toEqual({ erro: 'O gabarito precisa ser C (certo) ou E (errado).' })
})

test('RegraInvalida é 400 com a mensagem da regra', async () => {
  const r = await post(`/api/questoes/${q.id}/tentativas`, { resposta: 'A' }, kaio)
  expect([r.status, await r.json()]).toEqual([400, { erro: 'Essa resposta não existe nesta questão.' }])
})

test.each([
  ['JSON malformado', '{"nome":', 'application/json'],
  ['corpo que não é JSON', 'nome=x', 'application/x-www-form-urlencoded'],
  ['JSON enviado como texto', '{"nome":"x"}', 'text/plain'],
  ['corpo null', 'null', 'application/json'],
  ['nome em branco', '{"nome":"  "}', 'application/json'],
])('%s é 400', async (_, corpo, tipo) => {
  const r = await enviar('POST', '/api/estudos', corpo, kaio, tipo)
  expect(r.status).toBe(400)
  const { erro } = await r.json()
  expect(erro).toMatch(/[çãáéíóú]|precisa|Envie|Informe/)
})

test('corpo acima de 1 MB é recusado', async () => {
  const r = await post('/api/estudos', { nome: 'a'.repeat(1024 * 1024) }, kaio)
  expect([r.status, await r.json()]).toEqual([413, { erro: expect.any(String) }])
})

test('erro inesperado: mensagem genérica, e o log não leva os valores da consulta', async () => {
  const quebrado = await abrirBanco()
  await (quebrado as unknown as { $client: { close(): Promise<void> } }).$client.close()
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const r = await criarApp(quebrado, auth).request('/api/estudos', {
    method: 'POST',
    headers: { cookie: kaio, 'content-type': 'application/json' },
    body: JSON.stringify({ nome: 'valor-sigiloso' }),
  })
  expect([r.status, await r.json()]).toEqual([500, { erro: 'Não deu certo. Tente de novo.' }])
  expect(log).toHaveBeenCalled()
  expect(log.mock.calls.flat().map(String).join(' ')).not.toContain('valor-sigiloso')
})

test('perfil: foto e resumo são só da própria pessoa', async () => {
  const ana = await entrar('ana'), bia = await entrar('bia')
  const imagem = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
  const mandar = (corpo: unknown) => enviar('PUT', '/api/perfil/foto', JSON.stringify(corpo), ana)
  const foto = async (cookie: string) => (await (await get('/api/perfil/foto', cookie)).json()).imagem
  expect(await foto(ana)).toBeNull()
  for (const ruim of [{}, { imagem: 'data:image/svg+xml;base64,/9j/AAAA' }, { imagem: 'data:text/html,<script>' }, { imagem: `${imagem}"` }, { imagem: `data:image/jpeg;base64,/9j/${'A'.repeat(140_000)}` }]) {
    expect((await mandar(ruim)).status).toBe(400)
  }
  expect((await mandar({ imagem })).status).toBe(200)
  expect((await mandar({ imagem: imagem.replace('4AAQ', '5AAQ') })).status).toBe(200)
  expect([await foto(ana), await foto(bia)]).toEqual([imagem.replace('4AAQ', '5AAQ'), null])

  const materia = await (await novaMateria('História', ana)).json()
  const questao = await (await post(`/api/materias/${materia.id}/questoes`, ce, ana)).json()
  const placar = async () => {
    const [x] = await (await get('/api/materias', ana)).json()
    return [x.respondidas, x.certas]
  }
  for (const [resposta, esperado] of [[null, [0, 0]], ['C', [1, 1]], ['E', [1, 0]], [null, [1, 0]]] as const) {
    await post(`/api/questoes/${questao.id}/tentativas`, { resposta }, ana)
    expect(await placar()).toEqual(esperado)
  }
  expect(await (await get('/api/perfil', ana)).json()).toEqual({ respostas: 2, acertos: 1, dias: 1 })
  expect(await (await get('/api/perfil', bia)).json()).toEqual({ respostas: 0, acertos: 0, dias: 0 })

  expect((await app.request('/api/perfil/foto', { method: 'DELETE', headers: { cookie: ana } })).status).toBe(200)
  expect(await foto(ana)).toBeNull()
})

test('capa da matéria: a dona troca, a lista devolve, e o resto é recusado', async () => {
  const nova = await (await novaMateria('Capas', kaio)).json()
  const rota = `/api/materias/${nova.id}/capa`
  const capa = { desenho: 'globo', cor: 'rosa' }
  expect((await enviar('PUT', rota, JSON.stringify(capa), maria)).status).toBe(404)
  expect((await enviar('PUT', rota, JSON.stringify({ desenho: 'nada', cor: 'rosa' }), kaio)).status).toBe(400)
  expect((await enviar('PUT', rota, JSON.stringify(capa), kaio)).status).toBe(200)
  expect((await (await get('/api/materias', kaio)).json()).find((x: { id: string }) => x.id === nova.id)).toMatchObject(capa)
})

test('questão: só a dona apaga', async () => {
  const materia = await (await novaMateria('Apagar', kaio)).json()
  const questao = await (await post(`/api/materias/${materia.id}/questoes`, ce, kaio)).json()
  const apagar = (cookie: string) => app.request(`/api/questoes/${questao.id}`, { method: 'DELETE', headers: { cookie } })
  expect((await apagar(maria)).status).toBe(404)
  expect((await apagar(kaio)).status).toBe(200)
  expect((await apagar(kaio)).status).toBe(404)
})

test('a cor escolhida vale só para a pessoa e chega ao ícone do app', async () => {
  const ana = await entrar('cora'), bia = await entrar('dina')
  const mandar = (corpo: unknown) => enviar('PUT', '/api/perfil/tom', JSON.stringify(corpo), ana)
  const tom = async (cookie: string) => (await (await get('/api/auth/get-session', cookie)).json()).user.tom
  expect(await tom(ana)).toBe('vinho')
  expect((await mandar({ tom: 'rosa-choque' })).status).toBe(400)
  expect((await mandar({ tom: 'azul' })).status).toBe(200)
  expect([await tom(ana), await tom(bia)]).toEqual(['azul', 'vinho'])

  const icone = async (cookie: string) => (await (await get('/kai.webmanifest', cookie)).json()).icons[0].src
  expect(await icone('tom=azul')).toBe('/tons/azul/icone-192.png')
  expect(await icone('tom=../../x')).toBe('/tons/vinho/icone-192.png')
})
