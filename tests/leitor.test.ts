import { afterEach, beforeAll, expect, test, vi } from 'vitest'
import { criarApp } from '../src/server/app'
import { criarAuth } from '../src/server/auth'
import { criarConta } from '../src/server/contas'
import { limite, type Db } from '../src/server/db/schema'
import { abrirBanco } from '../src/server/db/local'

const baseURL = 'http://localhost:5173'
let db: Db
let app: ReturnType<typeof criarApp>
let kaio: string
let maria: string

const pedir = (metodo: string, rota: string, cookie: string, corpo?: unknown) => app.request(rota, {
  method: metodo, headers: { cookie, ...(corpo !== undefined && { 'content-type': 'application/json' }) }, body: corpo === undefined ? undefined : JSON.stringify(corpo),
})
const enviar = (rota = '/api/leitor?paginas=12', headers: Record<string, string> = {}) =>
  app.request(rota, { method: 'POST', headers: { cookie: kaio, 'content-type': 'application/pdf', 'content-length': '5', ...headers }, body: '%PDF-' })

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
})
afterEach(async () => { vi.restoreAllMocks(); await db.delete(limite) })

/** Gemini de mentira: aceita o arquivo e devolve uma resposta por pedido. */
function gemini(...respostas: unknown[]) {
  const pedidos: string[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, opcoes) => {
    pedidos.push(`${opcoes?.method} ${String(url).replace(/^https:\/\/[^/]+/, '')}`)
    if (String(url).endsWith('/upload/v1beta/files')) return new Response('{}', { headers: { 'x-goog-upload-url': 'https://envio.exemplo/destino' } })
    if (String(url).includes('envio.exemplo')) return Response.json({ file: { name: 'files/abc', uri: 'https://exemplo/files/abc' } })
    if (opcoes?.method === 'DELETE') return new Response('{}')
    const r = respostas.shift()
    return r instanceof Response ? r : Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(r) }] } }] })
  })
  return pedidos
}
const lida = (numero: number, resto = {}) => ({ numero, pagina: 1, materia: ' Direito ', tipo: 'certo_errado', apoio: null, enunciado: `Frase ${numero}.`, alternativas: [], figura: false, gabarito: 'C', ...resto })
const prova = (questoes: object[], resto = {}) => ({ tipo: 'questoes', titulo: 'Prova', primeira: 0, ultima: 0, apoios: [], questoes, ...resto })

test('lê em partes, junta o apoio, tira repetida e anulada, e apaga o arquivo do Gemini', async () => {
  const pedidos = gemini(
    prova([lida(1), lida(2, { apoio: 7, gabarito: 'SEM' }), lida(3, { gabarito: 'ANULADA' })], { apoios: [{ id: 7, texto: 'Um texto.' }] }),
    prova([lida(1, { enunciado: 'Fraze 1.' }), lida(4, { tipo: 'multipla', alternativas: ['(A) um', 'b) dois', 'A casa'], gabarito: 'B' }), lida(4, { enunciado: 'Other question here, in English.' })]),
    { provas: [{ nome: '', respostas: [{ numero: 1, resposta: 'C' }] }] },
  )
  const r = await (await enviar('/api/leitor?paginas=8')).json()
  expect(r).toMatchObject({ tipo: 'questoes', titulo: 'Prova', anuladas: 1, faltando: [] })
  expect(r.questoes.map((q: { numero: number }) => q.numero)).toEqual([1, 2, 4, 4])
  expect(r.questoes[1]).toMatchObject({ enunciado: 'Um texto.\n\nFrase 2.', gabarito: null, materia: 'Direito' })
  expect(r.questoes[2].alternativas).toEqual(['um', 'dois', 'A casa'])
  expect(pedidos.at(-1)).toBe('DELETE /v1beta/files/abc')
})

test('cobra as questões que o Gemini pulou e avisa as que não vieram', async () => {
  const pedidos = gemini(prova([lida(1), lida(2)], { primeira: 1, ultima: 5 }), prova([lida(4), lida(3)], { ultima: 2026 }), prova([]), { provas: [] })
  const r = await (await enviar('/api/leitor?paginas=3')).json()
  expect([r.questoes.map((q: { numero: number }) => q.numero), r.faltando]).toEqual([[1, 2, 3, 4], [5]])
  expect(pedidos.filter((p) => p.includes('generateContent'))).toHaveLength(4)
})

test('resposta que muda de uma leitura para a outra fica em branco para a pessoa', async () => {
  gemini(prova([lida(1), lida(2, { gabarito: 'E' }), lida(3)]), { provas: [{ nome: '', respostas: [{ numero: 1, resposta: 'C' }, { numero: 2, resposta: 'C' }] }] })
  const r = await (await enviar('/api/leitor?paginas=1')).json()
  expect(r.questoes.map((q: { gabarito: string | null }) => q.gabarito)).toEqual(['C', null, 'C'])
})

test('arquivo de outro tipo só é reconhecido; gabarito vem por prova', async () => {
  gemini(prova([], { tipo: 'edital', titulo: 'Edital' }), prova([], { tipo: 'edital' }))
  expect(await (await enviar('/api/leitor?paginas=8')).json()).toEqual({ tipo: 'edital', titulo: 'Edital', anuladas: 0, faltando: [], questoes: [] })
  gemini({ provas: [{ nome: 'Cargo 1', respostas: [{ numero: 1, resposta: 'E' }] }, { nome: 'vazia', respostas: [] }] })
  expect(await (await enviar('/api/leitor?paginas=1&como=gabarito')).json()).toEqual([{ nome: 'Cargo 1', respostas: [{ numero: 1, resposta: 'E' }] }])
})

test('falha do Gemini vira aviso claro, sem vazar o motivo, e o arquivo é apagado', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  // sem esperar de verdade entre as tentativas
  vi.spyOn(globalThis, 'setTimeout').mockImplementation(((f: () => void) => { queueMicrotask(f) }) as unknown as typeof setTimeout)
  const pedidos = gemini(...Array.from({ length: 4 }, () => new Response('segredo', { status: 429 })))
  const cota = await enviar('/api/leitor?paginas=1')
  expect([cota.status, (await cota.json()).erro]).toEqual([400, 'O limite grátis de hoje acabou. Tente mais tarde.'])
  expect(pedidos.at(-1)).toContain('DELETE')
  gemini({ qualquer: 'coisa' })
  expect((await (await enviar('/api/leitor?paginas=1')).json()).erro).toContain('Não consegui ler')
  expect(JSON.stringify(log.mock.calls)).not.toContain('segredo')
})

test('recusa outro formato, páginas demais, arquivo grande e quem não entrou', async () => {
  const pedidos = gemini()
  expect((await enviar(undefined, { 'content-type': 'text/plain' })).status).toBe(400)
  expect((await enviar('/api/leitor?paginas=61')).status).toBe(400)
  expect((await enviar(undefined, { 'content-length': String(21 * 1024 * 1024) })).status).toBe(413)
  expect((await enviar(undefined, { cookie: '' })).status).toBe(401)
  expect(pedidos).toEqual([])
})

const rascunho = { numero: 1, pagina: 1, materia: 'Direito Civil', tipo: 'certo_errado', enunciado: 'Uma frase.', alternativas: [], gabarito: 'C', duvida: null }

const novoEstudo = async (nome: string, cookie = kaio) => (await (await pedir('POST', '/api/estudos', cookie, { nome })).json()).id as string
const estudos = async (cookie = kaio) => (await pedir('GET', '/api/estudos', cookie)).json()

test('aprovar cria matéria e questão uma vez só; o que falta continua guardado', async () => {
  const estudo = await novoEstudo('Concurso')
  const { id } = await (await pedir('POST', '/api/materiais', kaio, { estudo, titulo: 'Prova X', rascunhos: [rascunho, { ...rascunho, numero: 2, materia: 'direito civil' }, { ...rascunho, numero: 3, gabarito: null }] })).json()
  const { rascunhos } = await (await pedir('GET', `/api/materiais/${id}`, kaio)).json()
  const ids = rascunhos.map((r: { id: string }) => r.id)

  const semResposta = await pedir('POST', `/api/materiais/${id}/aprovar`, kaio, { ids })
  expect([semResposta.status, (await semResposta.json()).erro]).toEqual([400, 'Questão 3: O gabarito precisa ser C (certo) ou E (errado).'])

  const dois = { ids: ids.slice(0, 2) }
  const respostas = await Promise.all([pedir('POST', `/api/materiais/${id}/aprovar`, kaio, dois), pedir('POST', `/api/materiais/${id}/aprovar`, kaio, dois)])
  expect(respostas.map((r) => r.status)).toEqual([200, 200])
  const materias = (await (await pedir('GET', '/api/materias', kaio)).json()).filter((m: { nome: string }) => /direito civil/i.test(m.nome))
  const questoes = (await Promise.all(materias.map(async (m: { id: string }) => (await pedir('GET', `/api/materias/${m.id}/questoes`, kaio)).json()))).flat()
  expect(questoes.map((q) => q.fonte).sort()).toEqual(['Prova X, questão 1', 'Prova X, questão 2'])
  expect((await estudos())[0]).toMatchObject({ id: estudo, materias: materias.map((m: { id: string }) => ({ id: m.id })), materiais: [{ id, titulo: 'Prova X', faltam: 1, aprovadas: 2 }] })

  // conferido até o fim, o PDF continua no estudo; descartado inteiro, some
  await pedir('PUT', `/api/materiais/${id}`, kaio, { rascunhos: [] })
  expect((await estudos())[0].materiais).toMatchObject([{ faltam: 0, aprovadas: 2 }])
  const outro = await (await pedir('POST', '/api/materiais', kaio, { estudo, titulo: 'Y', rascunhos: [rascunho] })).json()
  await pedir('PUT', `/api/materiais/${outro.id}`, kaio, { rascunhos: [] })
  expect((await pedir('GET', `/api/materiais/${outro.id}`, kaio)).status).toBe(404)
})

test('ninguém vê, muda nem aprova o material de outra pessoa', async () => {
  const estudo = await novoEstudo('Só meu')
  const { id } = await (await pedir('POST', '/api/materiais', kaio, { estudo, titulo: '', rascunhos: [rascunho] })).json()
  const { rascunhos } = await (await pedir('GET', `/api/materiais/${id}`, kaio)).json()
  expect(await estudos(maria)).toEqual([])
  const capa = { desenho: 'livro', cor: 'azul' }
  const deFora = [
    await pedir('POST', '/api/materiais', maria, { estudo, titulo: 'x', rascunhos: [rascunho] }),
    await pedir('POST', `/api/estudos/${estudo}/materias`, maria, { nome: 'x' }),
    await pedir('PUT', `/api/estudos/${estudo}/capa`, maria, capa),
    await pedir('PUT', '/api/estudos/abc/capa', kaio, capa),
  ]
  expect(deFora.map((r) => r.status)).toEqual([404, 404, 404, 404])
  expect((await pedir('PUT', `/api/estudos/${estudo}/capa`, kaio, capa)).status).toBe(200)
  expect((await pedir('GET', `/api/materiais/${id}`, maria)).status).toBe(404)
  expect((await pedir('PUT', `/api/materiais/${id}`, maria, { rascunhos: [] })).status).toBe(404)
  expect((await pedir('POST', `/api/materiais/${id}/aprovar`, maria, { ids: [rascunhos[0].id] })).status).toBe(404)
  expect((await (await pedir('GET', `/api/materiais/${id}`, kaio)).json()).titulo).toBe('PDF sem nome')
})

test('a mesma matéria em dois estudos não se mistura, e o estudado por último vem na frente', async () => {
  const [antigo, novo] = [await novoEstudo('Antigo'), await novoEstudo('Novo')]
  for (const estudo of [antigo, novo]) {
    const { id } = await (await pedir('POST', '/api/materiais', kaio, { estudo, titulo: 'P', rascunhos: [rascunho] })).json()
    const { rascunhos } = await (await pedir('GET', `/api/materiais/${id}`, kaio)).json()
    await pedir('POST', `/api/materiais/${id}/aprovar`, kaio, { ids: [rascunhos[0].id] })
    if (estudo === antigo) await pedir('POST', `/api/questoes/${rascunhos[0].id}/tentativas`, kaio, { resposta: 'C' })
  }
  const lista = (await estudos()).filter((e: { nome: string }) => ['Antigo', 'Novo'].includes(e.nome))
  expect(lista.map((e: { materias: object[] }) => e.materias.length)).toEqual([1, 1])
  await pedir('POST', `/api/questoes/${(await (await pedir('GET', `/api/materias/${lista.find((e: { id: string }) => e.id === antigo).materias[0].id}/questoes`, kaio)).json())[0].id}/tentativas`, kaio, { resposta: 'C' })
  expect((await estudos())[0].nome).toBe('Antigo')
})

const nova = (enunciado: string, resto = {}) => ({ trecho: 'Frase do PDF.', pagina: 1, tipo: 'certo_errado', enunciado, alternativas: [], gabarito: 'C', explicacao: 'Porque sim.', ...resto })

test('cria do PDF: tira malformada e repetida, segue a alternativa certa e aponta a resposta que não se confirma', async () => {
  const pedidos = gemini(
    { materia: ' Direito ', questoes: [
      nova('Um.'), nova('Um.'), nova('Dois.'), nova('Sem letra.', { gabarito: 'A' }), nova('Iguais.', { tipo: 'multipla', alternativas: ['x', 'x'], gabarito: 'A' }),
      nova('Três.', { tipo: 'multipla', alternativas: ['A) certa', 'b', 'c', 'd'], gabarito: 'A' }),
    ] },
    { respostas: [{ numero: 1, resposta: 'C' }, { numero: 2, resposta: 'SEM' }] },
  )
  const r = await (await enviar(`/api/leitor?paginas=3&como=criar&quantas=5&tipo=misto&estudo=${crypto.randomUUID()}`)).json()
  expect(r.map((q: { enunciado: string; confere: boolean }) => [q.enunciado, q.confere])).toEqual([['Um.', true], ['Dois.', false], ['Três.', false]])
  expect(r[2].alternativas['ABCD'.indexOf(r[2].gabarito)]).toBe('certa')
  expect(r[0].materia).toBe('Direito')
  expect(pedidos.at(-1)).toBe('DELETE /v1beta/files/abc')
  expect((await enviar('/api/leitor?paginas=3&como=criar&quantas=500&tipo=misto')).status).toBe(400)
  expect((await enviar('/api/leitor?paginas=3&como=criar&quantas=5&tipo=outro')).status).toBe(400)
})

test('parecidas viram rascunho marcado como IA, e ninguém cria a partir da matéria de outra pessoa', async () => {
  const { id: estudo } = await (await pedir('POST', '/api/estudos', kaio, { nome: 'Parecidas' })).json()
  const { id } = await (await pedir('POST', `/api/estudos/${estudo}/materias`, kaio, { nome: 'Lógica' })).json()
  const rota = `/api/materias/${id}/parecidas`
  expect((await pedir('POST', rota, kaio, { quantas: 5 })).status).toBe(400)
  await pedir('POST', `/api/materias/${id}/questoes`, kaio, { tipo: 'certo_errado', enunciado: 'Já existe.', gabarito: 'C' })
  expect((await pedir('POST', rota, maria, { quantas: 5 })).status).toBe(404)
  gemini({ materia: 'Lógica', questoes: [nova('Já existe.'), nova('Nova.')] }, { respostas: [{ numero: 1, resposta: 'C' }] })
  const m = await (await pedir('POST', rota, kaio, { quantas: 5 })).json()
  const { rascunhos } = await (await pedir('GET', `/api/materiais/${m.id}`, kaio)).json()
  expect(rascunhos).toMatchObject([{ enunciado: 'Nova.', materia: 'Lógica', duvida: null, explicacao: 'Porque sim.' }])
  expect((await pedir('POST', `/api/materiais/${m.id}/aprovar`, kaio, { ids: [rascunhos[0].id] })).status).toBe(200)
  const questoes = await (await pedir('GET', `/api/materias/${id}/questoes`, kaio)).json()
  expect(questoes.find((q: { enunciado: string }) => q.enunciado === 'Nova.')).toMatchObject({ explicacao: 'Porque sim.', fonte: 'Criada por IA: Parecidas: Lógica' })
})

test('só o dono renomeia e apaga; apagar o estudo leva o que está dentro', async () => {
  const { id: estudo } = await (await pedir('POST', '/api/estudos', kaio, { nome: 'Velho' })).json()
  const { id } = await (await pedir('POST', `/api/estudos/${estudo}/materias`, kaio, { nome: 'Antiga' })).json()
  for (const rota of [`/api/estudos/${estudo}`, `/api/materias/${id}`]) {
    expect((await pedir('PUT', rota, maria, { nome: 'Meu' })).status).toBe(404)
    expect((await pedir('DELETE', rota, maria)).status).toBe(404)
    expect((await pedir('PUT', rota, kaio, { nome: '  ' })).status).toBe(400)
    expect((await pedir('PUT', rota, kaio, { nome: ' Novo ' })).status).toBe(200)
  }
  const achar = async () => (await (await pedir('GET', '/api/estudos', kaio)).json()).find((e: { id: string }) => e.id === estudo)
  expect(await achar()).toMatchObject({ nome: 'Novo', materias: [{ nome: 'Novo' }] })
  expect((await pedir('DELETE', `/api/estudos/${estudo}`, kaio)).status).toBe(200)
  expect(await achar()).toBeUndefined()
  expect((await pedir('GET', `/api/materias/${id}/questoes`, kaio)).status).toBe(404)
})
