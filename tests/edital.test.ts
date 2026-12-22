import { afterEach, beforeAll, expect, test, vi } from 'vitest'
import { criarApp } from '../src/server/app'
import { criarAuth } from '../src/server/auth'
import { criarConta } from '../src/server/contas'
import { perguntarComAcento } from '../src/server/gemini'
import { abrirBanco } from '../src/server/db/local'

const baseURL = 'http://localhost:5173'
let app: ReturnType<typeof criarApp>
let kaio: string
let maria: string

const pedir = async (rota: string, corpo?: unknown, cookie = kaio, metodo = corpo === undefined ? 'GET' : 'POST') => {
  const r = await app.request(rota, { method: metodo, headers: { cookie, 'content-type': 'application/json' }, body: corpo === undefined ? undefined : JSON.stringify(corpo) })
  return { status: r.status, corpo: await r.json().catch(() => null) }
}
const gemini = (...respostas: object[]) => {
  const f = vi.spyOn(globalThis, 'fetch')
  for (const dados of respostas) f.mockResolvedValueOnce(Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(dados) }] } }] }))
  return f
}
const enviado = (f: ReturnType<typeof gemini>): string => JSON.stringify(JSON.parse(f.mock.calls.at(-1)![1]!.body as string).contents)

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
afterEach(() => { vi.restoreAllMocks() })

test('do edital às questões: cargo, matérias, resumos e rascunhos', async () => {
  const { id: estudo } = (await pedir('/api/estudos', { nome: 'ANPD' })).corpo
  const { id: material } = (await pedir('/api/materiais', { estudo, titulo: 'Edital 1', rascunhos: [], paginas: Array.from({ length: 72 }, (_, i) => `Página ${i + 1} do edital sobre tutela`) })).corpo
  await pedir('/api/materiais', { estudo, titulo: 'LGPD', rascunhos: [], paginas: ['Art. 5º A tutela dos dados pessoais segue esta lei.'] })

  gemini({ cargos: ['Analista', 'Técnico'] })
  expect((await pedir(`/api/materiais/${material}/edital`, {})).corpo).toEqual({ cargos: ['Analista', 'Técnico'] })
  let f = gemini({ tipo: 'certo_errado', materias: [{ nome: ' Proteção de Dados ', topicos: ['1 Tutela', ' '] }, { nome: 'Economia', topicos: [] }] })
  const lido = (await pedir(`/api/materiais/${material}/edital`, { cargo: 'Analista' })).corpo
  expect(lido).toEqual({ tipo: 'certo_errado', materias: [{ nome: 'Proteção de Dados', topicos: ['1 Tutela'] }, { nome: 'Economia', topicos: [] }] })
  expect(enviado(f)).toContain('Página 72')

  const criadas = (await pedir(`/api/estudos/${estudo}/programa`, { materias: lido.materias })).corpo
  expect(criadas).toHaveLength(2)
  // de novo: não duplica
  expect((await pedir(`/api/estudos/${estudo}/programa`, { materias: lido.materias })).corpo).toEqual(criadas)
  const materia = criadas.find((m: { nome: string }) => m.nome === 'Proteção de Dados').id
  expect((await pedir('/api/materias')).corpo.find((m: { id: string }) => m.id === materia).topicos).toEqual(['1 Tutela'])

  expect((await pedir(`/api/materias/${materia}/questoes-do-texto`, { quantas: 10, tipo: 'misto' })).corpo.erro).toMatch('ainda não tem texto')
  f = gemini({ textos: [{ titulo: 'Tutela', partes: [{ subtitulo: '', paragrafos: ['Os dados têm proteção.'], itens: [] }, { subtitulo: 'Casos', paragrafos: [], itens: ['a', '- b'] }] }] })
  expect((await pedir(`/api/materias/${materia}/resumos`, {})).corpo).toEqual({ feitos: 1 })
  expect(enviado(f)).toContain('Art. 5º')
  expect(enviado(f)).not.toContain('do edital sobre tutela')
  expect((await pedir(`/api/materias/${materia}/conteudos`)).corpo).toMatchObject([{ titulo: 'Tutela', origem: null, comeco: 'Os dados têm proteção.\n\n## Casos\n\n- a\n- b' }])

  f = gemini({ materia: 'x', questoes: [{ trecho: 'Os dados têm proteção.', pagina: 0, tipo: 'certo_errado', enunciado: 'Dados têm proteção.', alternativas: [], gabarito: 'C', explicacao: 'Sim.' }] }, { respostas: [{ numero: 1, resposta: 'C' }] })
  const { id: conjunto } = (await pedir(`/api/materias/${materia}/questoes-do-texto`, { quantas: 10, tipo: 'certo_errado' })).corpo
  expect((await pedir(`/api/materiais/${conjunto}`)).corpo.rascunhos).toMatchObject([{ materia: 'Proteção de Dados', duvida: null }])
  // só entra na matéria depois de conferida
  expect((await pedir(`/api/materias/${materia}/questoes`)).corpo).toEqual([])

  const chamadas = vi.spyOn(globalThis, 'fetch').mockClear()
  for (const [rota, corpo] of [[`/api/materiais/${material}/edital`, {}], [`/api/estudos/${estudo}/programa`, { materias: lido.materias }], [`/api/materias/${materia}/resumos`, {}], [`/api/materias/${materia}/questoes-do-texto`, { quantas: 10, tipo: 'misto' }]] as const) {
    expect((await pedir(rota, corpo, maria)).status, rota).toBe(404)
  }
  expect((await pedir(`/api/materiais/${material}/materia`, { materia }, maria, 'PUT')).status).toBe(404)
  expect(chamadas).not.toHaveBeenCalled()
})

test('veio sem acento: pede mais uma vez', async () => {
  const cru = { texto: 'a protecao de dados e uma garantia. '.repeat(30) }
  const bom = { texto: 'a proteção de dados é uma garantia. '.repeat(30) }
  const f = gemini(cru, bom).mockClear()
  const pedido = { partes: [], schema: {}, limiteMs: 1000, esperas: [] }
  expect(await perguntarComAcento('x', pedido)).toEqual(bom)
  gemini(bom)
  expect(await perguntarComAcento('x', pedido)).toEqual(bom)
  expect(f).toHaveBeenCalledTimes(3)
})
