import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { criarApp } from '../src/server/app'
import { criarAuth } from '../src/server/auth'
import { criarConta } from '../src/server/contas'
import { abrirBanco } from '../src/server/db/local'

const baseURL = 'http://localhost:5173'
const jpeg = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5]).toString('base64')}`
const base = { nome: 'Lógica', autor: null, editora: null, resumo: null, situacao: 'lendo', unidade: 'paginas', atual: 10, total: 100 }
let app: ReturnType<typeof criarApp>
let kaio: string
let maria: string
let id: string

const pedir = (metodo: string, rota: string, cookie: string, corpo?: unknown) => app.request(rota, {
  method: metodo, headers: { cookie, ...(corpo !== undefined && { 'content-type': 'application/json' }) }, body: corpo === undefined ? undefined : JSON.stringify(corpo),
})
const lista = async (cookie = kaio) => (await pedir('GET', '/api/livros', cookie)).json()
const ler = (dados: object) => pedir('POST', `/api/livros/${id}/leituras`, kaio, { id: crypto.randomUUID(), minutos: 20, ate: 30, ...dados })

beforeAll(async () => {
  const db = await abrirBanco()
  const auth = criarAuth(db, { segredo: 'segredo-ficticio-so-de-teste-0123456789-abcdefghij', baseURL })
  app = criarApp(db, auth, 'chave-ficticia')
  const entrar = async (username: string) => {
    await criarConta(auth, username, 'senha-de-teste-1')
    const r = await app.request('/api/auth/sign-in/username', {
      method: 'POST', headers: { 'content-type': 'application/json', origin: baseURL }, body: JSON.stringify({ username, password: 'senha-de-teste-1' }),
    })
    return r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
  }
  kaio = await entrar('kaio')
  maria = await entrar('maria')
})
beforeEach(async () => {
  for (const l of await lista()) await pedir('DELETE', `/api/livros/${l.id}`, kaio)
  id = (await (await pedir('POST', '/api/livros', kaio, { nome: '  Lógica ' })).json()).id
})
afterEach(() => { vi.restoreAllMocks() })

test('livro novo entra só com o nome', async () => {
  expect(await lista()).toEqual([{ ...base, id, situacao: 'quero', atual: 0, total: null, capa: null, origem: null, minutos: 0, avancou: 0, minutosAvancando: 0 }])
  expect((await pedir('POST', '/api/livros', kaio, { nome: '  ' })).status).toBe(400)
})

test('edita, limpa campos vazios e recusa parar depois do fim', async () => {
  expect((await pedir('PUT', `/api/livros/${id}`, kaio, { ...base, autor: '  ', editora: ' Pearson ' })).status).toBe(200)
  expect((await lista())[0]).toMatchObject({ autor: null, editora: 'Pearson', atual: 10, total: 100 })
  expect((await pedir('PUT', `/api/livros/${id}`, kaio, { ...base, atual: 101 })).status).toBe(400)
  await pedir('PUT', `/api/livros/${id}`, kaio, { ...base, situacao: 'terminado' })
  expect((await lista())[0].atual).toBe(100)
})

test('leitura soma tempo e ritmo; reenviar não soma de novo; chegar ao fim termina', async () => {
  await pedir('PUT', `/api/livros/${id}`, kaio, base)
  const leitura = { id: crypto.randomUUID(), minutos: 20, ate: 30 }
  await ler(leitura)
  await ler(leitura)
  await ler({ minutos: 5, ate: 30 })
  expect((await lista())[0]).toMatchObject({ atual: 30, situacao: 'lendo', minutos: 25, avancou: 20, minutosAvancando: 20 })
  expect((await ler({ ate: 500 })).status).toBe(201)
  expect((await lista())[0]).toMatchObject({ atual: 100, situacao: 'terminado' })
  expect((await ler({ minutos: 0 })).status).toBe(400)
})

test('capa: grava, muda de versão, serve como imagem e apaga', async () => {
  const { capa } = await (await pedir('PUT', `/api/livros/${id}/capa`, kaio, { imagem: jpeg })).json()
  expect((await lista())[0].capa).toBe(capa)
  const r = await pedir('GET', `/api/livros/${id}/capa`, kaio)
  expect([r.headers.get('content-type'), (await r.arrayBuffer()).byteLength]).toEqual(['image/jpeg', 9])
  expect((await (await pedir('PUT', `/api/livros/${id}/capa`, kaio, { imagem: jpeg })).json()).capa).not.toBe(capa)
  expect((await pedir('PUT', `/api/livros/${id}/capa`, kaio, { imagem: 'data:image/svg+xml;base64,AAAA' })).status).toBe(400)
  await pedir('DELETE', `/api/livros/${id}/capa`, kaio)
  expect((await pedir('GET', `/api/livros/${id}/capa`, kaio)).status).toBe(404)
})

test('outra pessoa não vê nem mexe no livro', async () => {
  await pedir('PUT', `/api/livros/${id}/capa`, kaio, { imagem: jpeg })
  expect(await lista(maria)).toEqual([])
  const tentativas = [
    ['PUT', '', base], ['DELETE', ''], ['GET', '/capa'], ['PUT', '/capa', { imagem: jpeg }], ['DELETE', '/capa'],
    ['POST', '/leituras', { id: crypto.randomUUID(), minutos: 5, ate: 9 }],
  ] as const
  for (const [metodo, fim, corpo] of tentativas) expect((await pedir(metodo, `/api/livros/${id}${fim}`, maria, corpo)).status, metodo + fim).toBe(404)
  expect((await lista())[0]).toMatchObject({ atual: 0, minutos: 0 })
  expect((await pedir('GET', '/api/livros', '')).status).toBe(401)
})

const gemini = (dados: object) => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(dados) }] } }] })
const buscar = async () => (await pedir('POST', '/api/sugestoes/livro', kaio, { nome: 'Lógica' })).json()

// sem resposta combinada, nada sai para a rede de verdade
const semRede = () => vi.spyOn(globalThis, 'fetch').mockImplementation(async () => { throw new Error('sem rede no teste') })

test('sugestão: o resumo vem do artigo do livro, nunca do artigo do filme', async () => {
  const f = semRede()
  const conhecido = gemini({ conhece: true, original: 'Jurassic Park', autor: 'Michael Crichton', editora: null, resumo: 'O do filme.' })
  const wiki = (...titulos: string[]) => Response.json({ query: { search: titulos.map((title) => ({ title })) } })
  const artigo = Response.json({ query: { pages: [{ extract: 'É um romance.\n== Plot ==\nAtaques na Costa Rica.' }] } })
  f.mockResolvedValueOnce(conhecido.clone()).mockResolvedValueOnce(wiki('Jurassic Park (film)', 'Jurassic Park', 'Jurassic Park (novel)')).mockResolvedValueOnce(artigo)
    .mockResolvedValueOnce(gemini({ doLivro: true, resumo: 'Ataques na Costa Rica.' }))
  expect((await buscar()).sugestao).toEqual({ autor: 'Michael Crichton', editora: null, resumo: 'Ataques na Costa Rica.' })
  expect(String(f.mock.calls[2][0])).toContain('titles=Jurassic+Park+%28novel%29')
  expect(JSON.stringify(f.mock.calls[3])).toContain('Ataques na Costa Rica')

  // só há o filme, ou o artigo é de outra coisa: fica o que já se sabia
  f.mockResolvedValueOnce(conhecido.clone()).mockResolvedValueOnce(wiki('Jurassic Park (film)'))
  expect((await buscar()).sugestao.resumo).toBe('O do filme.')
  f.mockResolvedValueOnce(conhecido.clone()).mockResolvedValueOnce(wiki('Jurassic Park')).mockResolvedValueOnce(Response.json({ query: { pages: [{ extract: 'Um parque.' }] } }))
    .mockResolvedValueOnce(gemini({ doLivro: false, resumo: 'Outra coisa.' }))
  expect((await buscar()).sugestao.resumo).toBe('O do filme.')

  // com o artigo na mão e o Gemini fora do ar, não devolve o resumo do filme
  vi.spyOn(console, 'error').mockImplementation(() => {})
  f.mockResolvedValueOnce(conhecido.clone()).mockResolvedValueOnce(wiki('Jurassic Park')).mockResolvedValueOnce(Response.json({ query: { pages: [{ extract: 'Um romance.' }] } }))
  expect((await buscar()).erro).toMatch('Tente de novo')
})

test('sugestão: devolve o que ele conhece e descarta o que inventou', async () => {
  const f = semRede()
  f.mockResolvedValueOnce(gemini({ conhece: true, autor: 'Ana', editora: null, resumo: 'Fala de lógica.' }))
  expect(await buscar()).toEqual({ sugestao: { autor: 'Ana', editora: null, resumo: 'Fala de lógica.' } })
  f.mockResolvedValueOnce(gemini({ conhece: false, autor: null, editora: null, resumo: 'Inventado.' }))
  expect(await buscar()).toEqual({ sugestao: null })
})

test('sugestão: repete quando está lotado e explica quando falha, sem vazar a chave', async () => {
  const f = semRede()
  const erros = vi.spyOn(console, 'error').mockImplementation(() => {})
  f.mockResolvedValueOnce(new Response('', { status: 503 })).mockResolvedValueOnce(gemini({ conhece: true, autor: 'Ana', editora: null, resumo: null }))
  expect((await buscar()).sugestao.autor).toBe('Ana')
  f.mockResolvedValueOnce(new Response('', { status: 429 }))
  expect((await buscar()).erro).toMatch(/limite grátis/)
  f.mockRejectedValueOnce(new Error('falhou com chave-ficticia'))
  expect((await buscar()).erro).toMatch(/não respondeu/)
  expect(JSON.stringify(erros.mock.calls)).not.toContain('chave-ficticia')
})

test('capa sugerida: só aceita JPEG, e falha vira "não achei"', async () => {
  const f = vi.spyOn(globalThis, 'fetch')
  const capa = async () => (await (await pedir('POST', '/api/sugestoes/capa', kaio, { nome: 'Lógica' })).json()).imagem
  f.mockResolvedValueOnce(Response.json({ docs: [{}, { cover_i: 7 }] })).mockResolvedValueOnce(new Response(Buffer.from(jpeg.split(',')[1], 'base64')))
  expect(await capa()).toBe(jpeg)
  f.mockResolvedValueOnce(Response.json({ docs: [{ cover_i: 7 }] })).mockResolvedValueOnce(new Response('<html>'))
  expect(await capa()).toBeNull()
  f.mockRejectedValueOnce(new Error('fora do ar'))
  expect(await capa()).toBeNull()
})
