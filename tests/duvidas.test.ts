import { afterEach, beforeAll, expect, test, vi } from 'vitest'
import { criarApp } from '../src/server/app'
import { criarAuth } from '../src/server/auth'
import { criarConta } from '../src/server/contas'
import { abrirBanco } from '../src/server/db/local'
import { user, type Db } from '../src/server/db/schema'
import { criarConteudo } from '../src/server/regras/conteudos'
import { criarEstudo } from '../src/server/regras/estudos'
import { criarMaterial } from '../src/server/regras/materiais'
import { criarMateria } from '../src/server/regras/materias'
import { emTrechos, escolher } from '../src/server/trechos'

const baseURL = 'http://localhost:5173'
let app: ReturnType<typeof criarApp>
let db: Db
let estudo: string
let kaio: string
let maria: string

const perguntar = async (pergunta: string, cookie = kaio, qual = estudo) => {
  const r = await app.request(`/api/estudos/${qual}/duvidas`, { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ pergunta }) })
  return { status: r.status, corpo: await r.json().catch(() => null) }
}
const gemini = (dados: object, status = 200) => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(dados) }] } }] }, { status })
const enviado = (f: { mock: { calls: unknown[][] } }, n = 0): string => JSON.parse((f.mock.calls[n][1] as RequestInit).body as string).contents[0].parts[0].text
const enche = 'Outro assunto sem relação nenhuma com isso. '.repeat(100)

beforeAll(async () => {
  db = await abrirBanco()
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
  const pessoas = await db.select({ id: user.id, nome: user.username }).from(user)
  const id = (nome: string) => pessoas.find((p) => p.nome === nome)!.id
  estudo = (await criarEstudo(db, id('kaio'), 'ANPD')).id
  await criarMaterial(db, id('kaio'), { estudo, titulo: 'LGPD', rascunhos: [], paginas: [enche, `${enche}\nArt. 48. O controlador deverá comunicar o incidente de segurança ao titular.\n${enche}`] })
  const materia = await criarMateria(db, id('kaio'), estudo, 'Sanções')
  await criarConteudo(db, id('kaio'), materia!.id, { titulo: 'Multas', texto: '## Multa simples\nAté 2% do faturamento.', endereco: null })
  // o mesmo assunto em outro lugar: não pode vazar para esta dúvida
  const outro = (await criarEstudo(db, id('kaio'), 'Outro')).id
  await criarMaterial(db, id('kaio'), { estudo: outro, titulo: 'Outro estudo', rascunhos: [], paginas: ['SEGREDO incidente'] })
  const dela = (await criarEstudo(db, id('maria'), 'Dela')).id
  await criarMaterial(db, id('maria'), { estudo: dela, titulo: 'Da Maria', rascunhos: [], paginas: ['SEGREDO incidente'] })
})
afterEach(() => { vi.restoreAllMocks() })

test('manda só o trecho que importa, cita a página e não repete o pedido', async () => {
  const f = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => gemini({ achou: true, resposta: 'O controlador avisa o titular.', usados: [1, 99] }))
  const { corpo } = await perguntar('Quem comunica os incidentes de seguranca?')
  expect(corpo).toMatchObject({ resposta: 'O controlador avisa o titular.', fontes: [{ titulo: 'LGPD', pagina: 2, topico: expect.stringMatching(/^Art\. 48/) }] })
  const texto = enviado(f)
  expect(texto).toContain('comunicar o incidente')
  expect(texto).not.toContain('SEGREDO')
  expect(texto.length).toBeLessThan(7000)
  expect((await perguntar('quem comunica os incidentes de segurança')).corpo.id).toBe(corpo.id)
  expect(f).toHaveBeenCalledTimes(1)
  expect(await (await app.request(`/api/estudos/${estudo}/duvidas`, { headers: { cookie: kaio } })).json()).toHaveLength(1)
})

test('usa o que o assistente escreveu na matéria e aponta para lá', async () => {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => gemini({ achou: true, resposta: 'Até 2%.', usados: [1] }))
  expect((await perguntar('Qual o valor da multa?')).corpo.fontes).toMatchObject([{ titulo: 'Multas', topico: 'Multa simples', pagina: null, material: null }])
})

test('sem trecho não gasta pedido; sem fonte não vale; com o Gemini fora, avisa', async () => {
  const f = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => gemini({ achou: true, resposta: 'Do que eu sei de fora.', usados: [] }))
  expect((await perguntar('Como fazer pão caseiro?')).corpo.resposta).toBeNull()
  expect(f).not.toHaveBeenCalled()
  expect((await perguntar('E o titular?')).corpo.resposta).toBeNull()
  f.mockImplementation(async () => gemini({}, 429))
  expect((await perguntar('O faturamento conta?')).corpo.erro).toMatch('limite grátis')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  f.mockImplementation(async () => gemini({}, 500))
  expect((await perguntar('O faturamento conta mesmo?')).corpo.erro).toMatch('muito cheio')
})

test('dúvida de outra pessoa não se lê, não se faz e não se apaga', async () => {
  const f = vi.spyOn(globalThis, 'fetch')
  expect((await perguntar('Quem comunica o incidente?', maria)).status).toBe(404)
  expect(f).not.toHaveBeenCalled()
  const dele = await (await app.request(`/api/estudos/${estudo}/duvidas`, { headers: { cookie: kaio } })).json()
  expect(await (await app.request(`/api/estudos/${estudo}/duvidas`, { headers: { cookie: maria } })).json()).toEqual([])
  expect((await app.request(`/api/duvidas/${dele[0].id}`, { method: 'DELETE', headers: { cookie: maria } })).status).toBe(404)
  expect((await app.request(`/api/duvidas/${dele[0].id}`, { method: 'DELETE', headers: { cookie: kaio } })).status).toBe(200)
})

test('trechos: título abre pedaço, texto corrido é quebrado e nada se perde', () => {
  const partes = emTrechos('## Um\nabc\n## Dois\ndef', 0)
  expect(partes.map((p) => p.topico)).toEqual(['Um', 'Dois'])
  const corrido = 'palavra '.repeat(2000)
  const pedacos = emTrechos(corrido, 0)
  expect(pedacos.every((p) => p.texto.length <= 1000)).toBe(true)
  expect(pedacos.map((p) => p.texto).join('').replace(/\s/g, '')).toBe(corrido.replace(/\s/g, ''))
  // artigo 5 não é o 50 nem o 15
  const artigos = ['Art. 50. Regras', 'Art. 5º Conceitos', 'Art. 15. Fim'].flatMap((t) => emTrechos(t, 0))
  expect(escolher('O que diz o 5?', artigos, () => 1).map((t) => t.texto)).toEqual(['Art. 5º Conceitos'])
})
