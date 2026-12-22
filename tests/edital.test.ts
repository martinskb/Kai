import { videoDe } from '../src/youtube'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'
import { criarApp } from '../src/server/app'
import { criarAuth } from '../src/server/auth'
import { criarConta } from '../src/server/contas'
import { readFileSync } from 'node:fs'
import { sql } from 'drizzle-orm'
import { somarDias } from '../src/cronograma'
import { dataDe, maisTempo, tempoPeloAcerto } from '../src/server/regras/cronograma'
import { ehEdital } from '../src/rascunho'
import { dividir, notaDe } from '../src/simulado'
import { pesos } from '../src/server/edital'
import { perguntarComAcento } from '../src/server/gemini'
import { abrirBanco } from '../src/server/db/local'
import { conteudo, revisao } from '../src/server/db/schema'

const baseURL = 'http://localhost:5173'
let app: ReturnType<typeof criarApp>
let db: Awaited<ReturnType<typeof abrirBanco>>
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

  expect((await pedir(`/api/materias/${materia}/questoes-do-texto`, { quantas: 10, tipo: 'misto' })).corpo.erro).toMatch('Falta um texto')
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

test('trilha: o Gemini monta com números, a pessoa conclui e refazer guarda o que já foi concluído', async () => {
  const { id: estudo } = (await pedir('/api/estudos', { nome: 'Trilha' })).corpo
  const rota = `/api/estudos/${estudo}/trilha`
  expect((await pedir(rota, {})).status).toBe(400)
  const { id: a } = (await pedir(`/api/estudos/${estudo}/materias`, { nome: 'Base' })).corpo
  const { id: b } = (await pedir(`/api/estudos/${estudo}/materias`, { nome: 'Avançado' })).corpo
  const { id: leitura } = (await pedir('/api/materiais', { estudo, titulo: 'Resumo', rascunhos: [], paginas: ['x'] })).corpo
  expect((await pedir(`/api/materiais/${leitura}/materia`, { materia: a }, kaio, 'PUT')).status).toBe(200)
  const nomes = (await pedir('/api/estudos')).corpo.find((e: { id: string }) => e.id === estudo).materias.map((m: { id: string }) => m.id)
  const [na, nb] = [nomes.indexOf(a) + 1, nomes.indexOf(b) + 1]
  const etapas = [
    { titulo: 'Conceitos', materia: na, leitura: 1, orientacao: 'Comece aqui.' },
    // leitura de outra matéria e matéria que não existe
    { titulo: 'Casos', materia: nb, leitura: 1, orientacao: '' }, { titulo: 'Inventada', materia: 9, leitura: 0, orientacao: '' },
  ]
  gemini({ etapas })
  expect(await pedir(rota, {})).toEqual({ status: 201, corpo: { etapas: 2, concluidas: 0 } })
  const { corpo: trilha } = await pedir(rota)
  expect(trilha).toMatchObject({ origem: null, etapas: [{ titulo: 'Conceitos', materia: { id: a }, leitura: { id: leitura, tipo: 'material' }, feitaEm: null }, { titulo: 'Casos', leitura: null }] })

  const etapa = `${rota}/${trilha.etapas[0].id}`
  expect((await pedir(etapa, { feita: true }, maria, 'PUT')).status).toBe(404)
  expect((await pedir(rota, undefined, maria)).status).toBe(404)
  expect((await pedir(rota, {}, maria)).status).toBe(404)
  expect((await pedir(etapa, { feita: true }, kaio, 'PUT')).status).toBe(200)
  const resumo = async () => (await pedir('/api/estudos')).corpo.find((e: { id: string }) => e.id === estudo).trilha
  expect(await resumo()).toEqual({ total: 2, feitas: 1, proxima: 'Casos' })
  gemini({ etapas: etapas.toReversed() })
  expect((await pedir(rota, {})).corpo).toEqual({ etapas: 2, concluidas: 1 })

  await pedir(`/api/materias/${b}`, undefined, kaio, 'DELETE')
  expect(await resumo()).toEqual({ total: 1, feitas: 1, proxima: null })
  expect((await pedir(rota, undefined, kaio, 'DELETE')).status).toBe(200)
  expect((await pedir(rota)).corpo).toEqual({ origem: null, rever: [], etapas: [] })
})

test('livro: capítulos, trilha na ordem deles, exercícios de cada um e o erro que volta como tópico', async () => {
  const { id: estudo } = (await pedir('/api/estudos', { nome: 'Lógica' })).corpo
  const longo = (de: string) => `${de} explica as variáveis com calma. `.repeat(20)
  // o texto chega em dois envios
  const { id: livro } = (await pedir('/api/materiais', { estudo, titulo: 'Lógica de programação', rascunhos: [], paginas: ['Capa', longo('Um')], total: 4, capitulos: [{ titulo: 'Capa', pagina: 1 }, { titulo: '1 Variáveis', pagina: 2 }, { titulo: '2 Laços', pagina: 3 }] })).corpo
  const rota = `/api/materiais/${livro}`
  expect((await pedir(`${rota}/paginas`, { paginas: ['x'] }, maria)).status).toBe(404)
  expect((await pedir(`${rota}/paginas`, { paginas: [longo('Laço'), longo('Repetir')] })).status).toBeLessThan(300)
  expect((await pedir(`${rota}/livro`)).corpo).toMatchObject({ faltam: 0, capitulos: [{ titulo: 'Capa', de: 1, ate: 1, naTrilha: false }, { titulo: '1 Variáveis', de: 2, ate: 2 }, { titulo: '2 Laços', de: 3, ate: 4 }] })
  for (const [r, c] of [['livro', undefined], ['livro', { capitulos: [1] }], ['capitulos/1/questoes', {}], ['capitulos', {}]] as const) expect((await pedir(`${rota}/${r}`, c, maria)).status, r).toBe(404)

  expect((await pedir(`${rota}/capitulos/1/questoes`, {})).status).toBe(400)
  expect((await pedir(`${rota}/livro`, { capitulos: [1, 2] })).corpo).toMatchObject({ etapas: 2 })
  // de novo: não duplica
  expect((await pedir(`${rota}/livro`, { capitulos: [1, 2] })).corpo).toMatchObject({ etapas: 0 })
  gemini({ materia: 'x', questoes: [{ trecho: 'Repetir explica as variáveis com calma.', pagina: 0, tipo: 'certo_errado', enunciado: 'O laço repete.', alternativas: [], gabarito: 'C', explicacao: 'Repete.' }] }, { respostas: [{ numero: 1, resposta: 'C' }] })
  expect((await pedir(`${rota}/capitulos/2/questoes`, {})).corpo).toEqual({ feitas: 1 })
  const { rascunhos } = (await pedir(rota)).corpo
  expect(rascunhos[0]).toMatchObject({ topico: { titulo: '2 Laços', leitura: { tipo: 'material', id: livro } } })
  expect((await pedir(`${rota}/aprovar`, { ids: [rascunhos[0].id] })).status).toBeLessThan(300)

  const trilha = `/api/estudos/${estudo}/trilha`
  let { corpo: vista } = await pedir(trilha)
  expect(vista).toMatchObject({ rever: [], etapas: [{ titulo: '1 Variáveis', pagina: 2, questoes: { total: 0 } }, { titulo: '2 Laços', pagina: 3, questoes: { total: 1 } }] })
  const { id: questao } = (await pedir(`/api/materias/${vista.etapas[0].materia.id}/questoes`)).corpo[0]
  const topico = { titulo: '2 Laços', leitura: { tipo: 'material', id: livro, pagina: expect.any(Number) } }
  const errada = (await pedir(`/api/questoes/${questao}/tentativas`, { resposta: 'E' })).corpo
  expect(errada).toMatchObject({ acertou: false, rever: topico })
  expect(errada).not.toHaveProperty('questao')
  expect((await pedir(trilha)).corpo.rever).toMatchObject([{ topico, erros: 1 }])
  // acertar tira da lista
  expect((await pedir(`/api/questoes/${questao}/tentativas`, { resposta: 'C' })).corpo.rever).toBeNull()
  expect((await pedir(trilha)).corpo.rever).toEqual([])

  // a pessoa reordena, muda o título e acrescenta: a concluída continua concluída
  await pedir(`${trilha}/${vista.etapas[1].id}`, { feita: true }, kaio, 'PUT')
  const linha = (e: { id: string; titulo: string; materia: { id: string } }, titulo = e.titulo) => ({ id: e.id, titulo, materia: e.materia.id })
  const nova = [linha(vista.etapas[1], 'Laços primeiro'), linha(vista.etapas[0]), { titulo: 'Minha', materia: vista.etapas[0].materia.id }]
  expect((await pedir(trilha, { etapas: nova }, maria, 'PUT')).status).toBe(404)
  expect((await pedir(trilha, { etapas: nova }, kaio, 'PUT')).corpo).toEqual({ etapas: 3, concluidas: 1 })
  vista = (await pedir(trilha)).corpo
  expect(vista.etapas.map((e: { titulo: string; feitaEm: string | null }) => [e.titulo, e.feitaEm !== null])).toEqual([['Laços primeiro', true], ['1 Variáveis', false], ['Minha', false]])
})

test('tipo do PDF: sugere o tipo e só matéria que existe; sem texto, nem pergunta', async () => {
  const { id: estudo } = (await pedir('/api/estudos', { nome: 'Tipos' })).corpo
  await pedir(`/api/estudos/${estudo}/materias`, { nome: 'Direito Digital' })
  const comeco = { nome: 'l13709', total: 40, paginas: ['LEI Nº 13.709, DE 14 DE AGOSTO DE 2018. Dispõe sobre a proteção de dados.'] }
  gemini({ tipo: 'lei', titulo: 'LGPD', materia: 'direito digital' })
  expect((await pedir(`/api/estudos/${estudo}/tipo`, comeco)).corpo).toEqual({ tipo: 'lei', titulo: 'LGPD', materia: 'Direito Digital' })
  gemini({ tipo: 'livro', titulo: 'X', materia: 'Inventada' })
  expect((await pedir(`/api/estudos/${estudo}/tipo`, comeco)).corpo.materia).toBeNull()
  expect((await pedir(`/api/estudos/${estudo}/tipo`, { ...comeco, paginas: ['', ' '] })).status).toBe(400)
})

test('cronograma: usa só o que é da pessoa, desconta o que fez hoje e deixa de fora o que ela tirou', async () => {
  const nada = (await pedir('/api/cronograma', undefined, maria)).corpo
  expect(nada).toEqual({ semana: null, estudos: [], feitas: [], dias: [] })
  const { id: estudo } = (await pedir('/api/estudos', { nome: 'Da Maria' }, maria)).corpo
  const { id: materia } = (await pedir(`/api/estudos/${estudo}/materias`, { nome: 'M' }, maria)).corpo
  await pedir(`/api/estudos/${estudo}/trilha`, { etapas: [{ titulo: 'Um', materia }, { titulo: 'Dois', materia }] }, maria, 'PUT')
  const guardar = (corpo: object, cookie = maria) => pedir('/api/cronograma', corpo, cookie, 'PUT')
  const semana = [60, 60, 60, 60, 60, 60, 60]
  expect((await guardar({ semana: [0, 0, 0, 0, 0, 0, 0], estudos: [] })).status).toBe(400)
  expect((await guardar({ semana, estudos: [{ id: estudo, dentro: true, prova: '31/12/2030' }] })).status).toBe(400)
  expect((await guardar({ semana, estudos: [{ id: estudo, dentro: true, prova: '2099-01-01' }] })).status).toBe(200)
  // o estudo de outra pessoa não muda
  await guardar({ semana, estudos: [{ id: estudo, dentro: false, prova: null }] }, kaio)
  let c = (await pedir('/api/cronograma', undefined, maria)).corpo
  expect(c.estudos).toMatchObject([{ id: estudo, dentro: true, prova: '2099-01-01', faltam: 0 }])
  expect(c.dias[0].blocos).toMatchObject([{ titulo: 'Um', minutos: 30 }, { titulo: 'Dois', minutos: 30 }])

  const { etapas } = (await pedir(`/api/estudos/${estudo}/trilha`, undefined, maria)).corpo
  await pedir(`/api/estudos/${estudo}/trilha/${etapas[0].id}`, { feita: true }, maria, 'PUT')
  c = (await pedir('/api/cronograma', undefined, maria)).corpo
  expect(c.feitas).toMatchObject([{ titulo: 'Um', minutos: 30 }])
  expect(c.dias[0].blocos).toMatchObject([{ titulo: 'Dois', minutos: 30 }])

  await guardar({ semana, estudos: [{ id: estudo, dentro: false, prova: null }] })
  c = (await pedir('/api/cronograma', undefined, maria)).corpo
  expect(c.dias.every((d: { blocos: object[] }) => d.blocos.length === 0)).toBe(true)
})

test('continuar: a primeira leitura, depois a última aberta na página em que parou', async () => {
  const { id: estudo } = (await pedir('/api/estudos', { nome: 'Leitura' }, maria)).corpo
  const { id: materia } = (await pedir(`/api/estudos/${estudo}/materias`, { nome: 'M' }, maria)).corpo
  const ler = async () => (await pedir('/api/estudos', undefined, maria)).corpo.find((e: { id: string }) => e.id === estudo).ler
  expect(await ler()).toBeNull()

  const [um] = await db.insert(conteudo).values({ materiaId: materia, titulo: 'Um', texto: 'a' }).returning()
  const [dois] = await db.insert(conteudo).values({ materiaId: materia, titulo: 'Dois', texto: 'b' }).returning()
  expect(await ler()).toBe(`/materias/${materia}/ler/${um.id}`)
  expect((await pedir(`/api/conteudos/${dois.id}/lido`, {}, kaio, 'PUT')).status).toBe(404)
  expect((await pedir(`/api/conteudos/${dois.id}/lido`, {}, maria, 'PUT')).status).toBe(200)
  expect(await ler()).toBe(`/materias/${materia}/ler/${dois.id}`)

  const { id: material } = (await pedir('/api/materiais', { estudo, titulo: 'Lei', rascunhos: [], paginas: ['um', 'dois'] }, maria)).corpo
  expect((await pedir(`/api/materiais/${material}/lido`, { pagina: 0 }, maria, 'PUT')).status).toBe(400)
  expect((await pedir(`/api/materiais/${material}/lido`, { pagina: 2 }, kaio, 'PUT')).status).toBe(404)
  await pedir(`/api/materiais/${material}/lido`, { pagina: 2 }, maria, 'PUT')
  expect(await ler()).toBe(`/materiais/${material}?pagina=2`)
})

test('questões criadas seguem a banca do edital e as provas enviadas, só do próprio estudo', async () => {
  const { id: estudo } = (await pedir('/api/estudos', { nome: 'Banca' })).corpo
  const { id: edital } = (await pedir('/api/materiais', { estudo, titulo: 'Edital', rascunhos: [], paginas: ['Conteúdo programático'] })).corpo
  const { id: materia } = (await pedir(`/api/estudos/${estudo}/materias`, { nome: 'Direito' })).corpo
  await pedir('/api/materiais', { estudo, titulo: 'Lei', rascunhos: [], paginas: ['Art. 1º A lei vale para todos.'] }).then(({ corpo }) => pedir(`/api/materiais/${corpo.id}/materia`, { materia }, kaio, 'PUT'))
  const banca = async () => (await pedir('/api/estudos')).corpo.find((e: { id: string }) => e.id === estudo).banca
  const criar = async (tipo: string) => {
    const q = { trecho: 'A lei vale para todos.', pagina: 0, tipo: 'certo_errado', enunciado: `Nova ${Math.random()}`, alternativas: [], gabarito: 'C', explicacao: 'Está no texto.' }
    const f = gemini({ materia: 'Direito', questoes: [q] }, { respostas: [{ numero: 1, resposta: 'C' }] })
    expect((await pedir(`/api/materias/${materia}/questoes-do-texto`, { quantas: 5, tipo })).status).toBe(201)
    const pedido: string = JSON.stringify(JSON.parse(f.mock.calls.at(-2)![1]!.body as string).contents)
    vi.restoreAllMocks()
    return pedido
  }
  expect(await criar('misto')).not.toContain('ESTILO')

  const programa = { tipo: 'multipla', materias: [{ nome: 'Direito', topicos: [] }] }
  gemini({ cargos: [] }, { ...programa, banca: ' FGV ' })
  await pedir(`/api/materiais/${edital}/edital`, {})
  expect(await banca()).toBe('FGV')
  expect(await criar('misto')).toContain('Todas com tipo=\\"multipla\\"')

  // a que a pessoa escreveu fica, mesmo lendo o edital de novo; renomear sem falar da banca não apaga
  await pedir(`/api/estudos/${estudo}`, { nome: 'Banca', banca: 'Cebraspe' }, kaio, 'PUT')
  await pedir(`/api/estudos/${estudo}`, { nome: 'Banca 2' }, kaio, 'PUT')
  gemini({ cargos: [] }, { ...programa, banca: 'FGV' })
  await pedir(`/api/materiais/${edital}/edital`, {})
  expect(await banca()).toBe('Cebraspe')

  const copiada = (enunciado: string) => ({ numero: 1, pagina: 1, materia: 'Direito', tipo: 'multipla', enunciado, alternativas: ['a', 'b', 'c', 'd', 'e'], gabarito: 'A', duvida: null })
  await pedir('/api/materiais', { estudo, titulo: 'Prova', rascunhos: [copiada('Assinale a opção correta.')] })
  const { id: outro } = (await pedir('/api/estudos', { nome: 'Outro' })).corpo
  await pedir('/api/materiais', { estudo: outro, titulo: 'Prova', rascunhos: [copiada('De outro estudo.')] })
  const pedido = await criar('misto')
  expect(pedido).toContain('Assinale a opção correta.')
  expect(pedido).toContain('multipla: 5 alternativas')
  // a prova enviada vale mais que o costume da banca
  expect(pedido).toContain('Todas com tipo=\\"multipla\\"')
  expect(pedido).toContain('Cebraspe')
  expect(pedido).not.toContain('De outro estudo.')
  // as que a própria IA criou não viram modelo
  expect(pedido).not.toContain('Nova 0')
  await pedir(`/api/estudos/${estudo}`, { nome: 'Banca', banca: '' }, kaio, 'PUT')
  expect(await banca()).toBeNull()
})

test('questão errada vira ficha, volta conforme a resposta e é só da pessoa', async () => {
  const dia = (n: number) => somarDias(dataDe(new Date()), n)
  const { id: estudo } = (await pedir('/api/estudos', { nome: 'Fichas' })).corpo
  const { id: materia } = (await pedir(`/api/estudos/${estudo}/materias`, { nome: 'Direito' })).corpo
  const nova = async (enunciado: string) => (await pedir(`/api/materias/${materia}/questoes`, { tipo: 'certo_errado', enunciado, gabarito: 'C' })).corpo.id as string
  const [certa, errada, branca] = [await nova('Certa.'), await nova('Errada.'), await nova('Em branco.')]
  const responder = (q: string, resposta: string | null) => pedir(`/api/questoes/${q}/tentativas`, { resposta })
  const fichas = async () => (await pedir(`/api/estudos/${estudo}/revisao`)).corpo.fichas.map((f: { id: string; intervalo: number; volta: string }) => [f.id, f.intervalo, f.volta])
  const erros = async () => (await pedir('/api/estudos')).corpo.find((e: { id: string }) => e.id === estudo).erros
  expect(await erros()).toEqual({ total: 0, hoje: 0 })
  await responder(certa, 'C'); await responder(errada, 'E'); await responder(branca, null)
  expect((await fichas()).sort()).toEqual([[errada, 1, dia(1)], [branca, 1, dia(1)]].sort())
  expect(await erros()).toEqual({ total: 2, hoje: 0 })

  const revisar = (corpo: object, cookie = kaio) => pedir(`/api/questoes/${errada}/revisao`, corpo, cookie, 'PUT')
  const dela = async () => (await fichas()).find(([id]: [string]) => id === errada).slice(1)
  expect((await revisar({ como: 'facil', intervalo: 1 })).status).toBe(200)
  // o reenvio não anda duas vezes
  await revisar({ como: 'facil', intervalo: 1 })
  expect(await dela()).toEqual([3, dia(3)])
  await revisar({ como: 'dificil', intervalo: 3 })
  expect(await dela()).toEqual([6, dia(6)])
  await responder(errada, 'E')
  expect(await dela()).toEqual([1, dia(1)])

  expect((await revisar({ como: 'facil', intervalo: 1 }, maria)).status).toBe(404)
  expect((await pedir(`/api/estudos/${estudo}/revisao`, undefined, maria)).status).toBe(404)
  expect((await revisar({ como: 'mais ou menos', intervalo: 1 })).status).toBe(400)
  expect(await dela()).toEqual([1, dia(1)])

  // a migração aproveita os erros de antes: só conta a última resposta
  await responder(branca, 'C')
  await db.execute(sql`delete from revisao`)
  await db.execute(sql.raw(readFileSync('drizzle/0018_revisao.sql', 'utf8').split('--> statement-breakpoint').at(-1)!))
  expect(await fichas()).toEqual([[errada, 1, dia(0)]])
  expect(await erros()).toEqual({ total: 1, hoje: 1 })
})

test('peso: vem em % ou das questões de cada matéria, e metade dos números não vale', () => {
  const m = (porcento: number, questoes = 0, pontos = 0) => ({ porcento, questoes, pontos })
  expect(pesos([m(30), m(27.5), m(0)])).toEqual([30, 28, undefined])
  // 20 questões de 1 ponto e 30 de 2
  expect(pesos([m(0, 20, 1), m(0, 30, 2)])).toEqual([25, 75])
  expect(pesos([m(0, 20), m(0)])).toEqual([undefined, undefined])
  expect(['Edital 1', 'AWS_Exam-Guide.pdf', 'Guia da prova CLF-C02'].every(ehEdital)).toBe(true)
  expect(ehEdital('Guia de estudo')).toBe(false)
  const dela = (peso: number | null) => ({ peso })
  expect(maisTempo(dela(40), [dela(40), dela(20), dela(null)])).toBeCloseTo(4 / 3)
  expect([maisTempo(dela(90), [dela(90), dela(10)]), maisTempo(dela(10), [dela(90), dela(10)])]).toEqual([1.5, 0.75])
  expect([maisTempo(dela(null), [dela(90), dela(10)]), maisTempo(dela(90), [dela(90)])]).toEqual([1, 1])
})

test('peso do guia chega ao cronograma, e o que a pessoa escreveu fica', async () => {
  const { id: estudo } = (await pedir('/api/estudos', { nome: 'Certificação' }, maria)).corpo
  const { id: guia } = (await pedir('/api/materiais', { estudo, titulo: 'Guia da prova', rascunhos: [], paginas: ['Domínio 1: 60%'] }, maria)).corpo
  const materias = [{ nome: 'Redes', topicos: [], porcento: 60 }, { nome: 'Custos', topicos: [], porcento: 20 }]
  gemini({ cargos: [] }, { tipo: 'multipla', materias })
  const lido = (await pedir(`/api/materiais/${guia}/edital`, {}, maria)).corpo
  expect(lido.materias.map((m: { peso: number }) => m.peso)).toEqual([60, 20])
  const criar = () => pedir(`/api/estudos/${estudo}/programa`, { materias: lido.materias }, maria)
  const [custos, redes] = (await criar()).corpo as { id: string }[]
  await pedir(`/api/estudos/${estudo}/trilha`, { etapas: [{ titulo: 'Um', materia: redes.id }, { titulo: 'Dois', materia: custos.id }] }, maria, 'PUT')
  await pedir('/api/cronograma', { semana: [240, 240, 240, 240, 240, 240, 240], estudos: [{ id: estudo, dentro: true, prova: null }] }, maria, 'PUT')
  const minutos = async () => (await pedir('/api/cronograma', undefined, maria)).corpo.dias[0].blocos.filter((b: { estudo: string }) => b.estudo === estudo).map((b: { minutos: number }) => b.minutos)
  expect(await minutos()).toEqual([45, 25])

  const mudar = (corpo: object, cookie = maria) => pedir(`/api/materias/${redes.id}`, { nome: 'Redes', ...corpo }, cookie, 'PUT')
  const peso = async () => (await pedir('/api/materias', undefined, maria)).corpo.find((m: { id: string }) => m.id === redes.id).peso
  expect((await mudar({ peso: 10 })).status).toBe(200)
  await criar()
  await mudar({})
  expect(await peso()).toBe(10)
  expect((await mudar({ peso: 101 })).status).toBe(400)
  expect((await mudar({ peso: 50 }, kaio)).status).toBe(404)
  await mudar({ peso: null })
  expect(await peso()).toBeNull()
})

test('simulado: divide pelo peso, passa adiante o que falta e desconta a errada', () => {
  const partes = (n: number, m: [number | null, number][]) => [...dividir(n, m.map(([peso, tem], i) => ({ id: String(i), peso, tem }))).values()]
  expect(partes(10, [[60, 50], [30, 50], [10, 50]])).toEqual([6, 3, 1])
  expect(partes(10, [[60, 2], [30, 50], [10, 50]])).toEqual([2, 6, 2])
  expect(partes(10, [[null, 50], [null, 50]])).toEqual([5, 5])
  expect(partes(50, [[80, 3], [null, 4]])).toEqual([3, 4])
  expect([notaDe(6, 4, 10, 0), notaDe(6, 4, 10, 1), notaDe(6, 4, 12, 4), notaDe(1, 9, 10, 1), notaDe(0, 0, 0, 1)]).toEqual([60, 20, 41.7, 0, 0])
})

test('simulado: esconde o gabarito, guarda as respostas, corrige uma vez e fecha sozinho no fim do tempo', async () => {
  const { id: estudo } = (await pedir('/api/estudos', { nome: 'Simulado' })).corpo
  const { id: materia } = (await pedir(`/api/estudos/${estudo}/materias`, { nome: 'Direito' })).corpo
  const lista = `/api/estudos/${estudo}/simulados`
  const regras = { quantas: 4, minutos: 10, anulam: 1 }
  expect((await pedir(lista, regras)).status).toBe(400)
  for (let i = 0; i < 4; i++) await pedir(`/api/materias/${materia}/questoes`, { tipo: 'certo_errado', enunciado: `Questão ${i}.`, gabarito: 'C', explicacao: 'Segredo.' })
  expect((await pedir(lista, regras, maria)).status).toBe(404)

  const { id } = (await pedir(lista, regras)).corpo
  const ver = async (qual = id) => (await pedir(`/api/simulados/${qual}`)).corpo
  let s = await ver()
  expect(s).toMatchObject({ resultado: null, respostas: {}, restam: expect.any(Number) })
  expect(s.restam).toBeGreaterThan(590)
  expect(JSON.stringify(s)).not.toContain('Segredo')
  expect(s.questoes.map((q: { gabarito: null }) => q.gabarito)).toEqual([null, null, null, null])
  const [a, b, c, d] = s.questoes.map((q: { id: string }) => q.id) as string[]
  const marcar = (questao: string, resposta: string | null, cookie = kaio) => pedir(`/api/simulados/${id}/resposta`, { questao, resposta }, cookie, 'PUT')
  await Promise.all([marcar(a, 'C'), marcar(b, 'E'), marcar(c, 'E')])
  await marcar(c, null)
  expect((await ver()).respostas).toEqual({ [a]: 'C', [b]: 'E' })
  expect((await marcar(a, 'C', maria)).status).toBe(404)
  expect((await marcar(crypto.randomUUID(), 'C')).status).toBe(404)
  expect((await marcar(a, 'Z')).status).toBe(400)
  for (const [rota, corpo] of [[`/api/simulados/${id}`, undefined], [`/api/simulados/${id}/entregar`, { respostas: {} }]] as const) expect((await pedir(rota, corpo, maria)).status).toBe(404)

  // a de "d" não tinha chegado: vai na entrega. Entregar duas vezes não conta em dobro
  const entregar = () => pedir(`/api/simulados/${id}/entregar`, { respostas: { [a]: 'C', [b]: 'E', [d]: 'C', [crypto.randomUUID()]: 'C' } })
  await Promise.all([entregar(), entregar()])
  s = await ver()
  expect(s.resultado).toEqual({ certas: 2, erradas: 1, emBranco: 1, nota: 25, materias: [{ id: materia, nome: 'Direito', certas: 2, total: 4 }] })
  expect(s.questoes[0].explicacao).toBe('Segredo.')
  expect((await marcar(c, 'C')).status).toBe(404)
  expect((await pedir(`/api/materias/${materia}/resumo`)).corpo).toMatchObject({ acertos: 2, erros: 1, emBranco: 0 })
  expect((await pedir(`/api/estudos/${estudo}/revisao`)).corpo.fichas.map((f: { id: string }) => f.id)).toEqual([b])

  // largou no meio: fecha com o que já tinha, e a questão em branco vem primeiro da próxima vez
  const { id: outro } = (await pedir(lista, { ...regras, quantas: 1 })).corpo
  expect((await ver(outro)).questoes[0].id).toBe(c)
  await db.execute(sql`update simulado set respostas = jsonb_build_object(${c}::text, 'C'), comecou_em = now() - interval '11 minutes' where id = ${outro}`)
  await db.execute(sql`update simulado set comecou_em = now() - interval '1 hour' where id = ${id}`)
  const { feitos, regras: padrao } = (await pedir(lista)).corpo
  expect(feitos.map((f: { nota: number }) => f.nota)).toEqual([100, 25])
  expect(padrao).toEqual({ questoes: 1, minutos: 10, anulam: 1 })
})

test('o que mais cai: conta só as de prova, junta nomes iguais e não repete o que já separou', async () => {
  const { id: estudo } = (await pedir('/api/estudos', { nome: 'Cai' })).corpo
  const { id: materia } = (await pedir(`/api/estudos/${estudo}/materias`, { nome: 'Português' })).corpo
  const rota = `/api/estudos/${estudo}/assuntos`
  expect((await pedir(rota)).corpo).toEqual({ nome: 'Cai', faltam: 0, materias: [] })
  const nova = (enunciado: string, explicacao?: string) => pedir(`/api/materias/${materia}/questoes`, { tipo: 'certo_errado', enunciado, gabarito: 'C', explicacao })
  for (const n of [1, 2, 3, 4]) await nova(`Da prova ${n}.`)
  await nova('Criada pela IA.', 'Porque sim.')
  expect((await pedir(rota)).corpo.faltam).toBe(4)
  for (const metodo of ['GET', 'POST']) expect((await pedir(rota, metodo === 'POST' ? {} : undefined, maria)).status).toBe(404)

  const f = gemini({ itens: [{ numero: 1, assunto: 'Regência' }, { numero: 2, assunto: 'Crase' }, { numero: 3, assunto: ' crase ' }] })
  const feito = (await pedir(rota, {})).corpo
  expect(enviado(f)).not.toContain('Criada pela IA')
  // a que ele pulou vai para o fim
  expect(feito).toEqual({ nome: 'Cai', faltam: 0, materias: [{ id: materia, nome: 'Português', total: 4, assuntos: [{ nome: 'Crase', n: 2 }, { nome: 'Regência', n: 1 }, { nome: 'Outros', n: 1 }] }] })

  await nova('Da prova 5.')
  f.mockClear()
  gemini({ itens: [{ numero: 1, assunto: 'CRASE' }] })
  expect((await pedir(rota, {})).corpo.materias[0].assuntos[0]).toEqual({ nome: 'Crase', n: 3 })
  expect(enviado(f)).toContain('Regência')
  expect(enviado(f)).not.toContain('Da prova 1.')
  f.mockClear()
  expect((await pedir(rota, {})).status).toBe(200)
  expect(f).not.toHaveBeenCalled()
})

test('vídeo do YouTube: guarda pelo link, resume uma vez e só para quem é dono', async () => {
  const id = 'jBRraXRTECM'
  for (const link of [`https://youtu.be/${id}?si=abc`, `https://www.youtube.com/watch?app=desktop&v=${id}&t=30s`, `youtube.com/shorts/${id}`, `Veja: https://m.youtube.com/live/${id}`]) expect(videoDe(link), link).toBe(id)
  for (const link of ['https://vimeo.com/123', 'https://youtube.com/@canal', `https://youtu.be/${id}x`, '', null]) expect(videoDe(link)).toBe(null)

  const { id: estudo } = (await pedir('/api/estudos', { nome: 'Aulas' })).corpo
  const { id: materia } = (await pedir(`/api/estudos/${estudo}/materias`, { nome: 'Português' })).corpo
  const rota = `/api/materias/${materia}/videos`
  const f = vi.spyOn(globalThis, 'fetch').mockClear()
  expect((await pedir(rota, { link: 'https://vimeo.com/123' })).status).toBe(400)
  expect((await pedir(rota, { link: `https://youtu.be/${id}` }, maria)).status).toBe(404)
  expect(f).not.toHaveBeenCalled()
  f.mockResolvedValueOnce(new Response('Not Found', { status: 404 }))
  expect((await pedir(rota, { link: `https://youtu.be/${id}` })).status).toBe(400)
  f.mockResolvedValueOnce(Response.json({ title: 'Crase' }))
  const { id: video } = (await pedir(rota, { link: `https://youtu.be/${id}` })).corpo
  expect((await pedir(`/api/conteudos/${video}`)).corpo).toMatchObject({ titulo: 'Crase', texto: '', endereco: `https://www.youtube.com/watch?v=${id}` })

  f.mockClear()
  expect((await pedir(`/api/conteudos/${video}/resumo`, {}, maria)).status).toBe(404)
  expect(f).not.toHaveBeenCalled()
  // não coube no limite por minuto: vai de novo com menos quadros
  f.mockResolvedValueOnce(new Response('', { status: 429 }))
  gemini({ partes: [{ subtitulo: 'Regra', paragrafos: ['Fusão de a com a.'], itens: [] }] })
  expect((await pedir(`/api/conteudos/${video}/resumo`, {})).status).toBe(200)
  expect(f).toHaveBeenCalledTimes(2)
  expect(enviado(f)).toContain('"fps":0.1')
  expect((await pedir(`/api/conteudos/${video}`)).corpo.texto).toBe('## Regra\n\nFusão de a com a.')
  expect((await pedir(`/api/conteudos/${video}/resumo`, {})).status).toBe(200)
  expect(f).toHaveBeenCalledTimes(2)
})

test('tempo pelo acerto: quem sabe menos leva mais, e poucas respostas puxam pouco', () => {
  expect([tempoPeloAcerto(0, 0), tempoPeloAcerto(9, 10)]).toEqual([1, 0.6])
  expect(tempoPeloAcerto(5, 10)).toBeCloseTo(1)
  expect(tempoPeloAcerto(0, 4)).toBeGreaterThan(tempoPeloAcerto(0, 1))
  expect(tempoPeloAcerto(0, 1)).toBeGreaterThan(1)
  expect(tempoPeloAcerto(4, 4)).toBeLessThan(1)
})

test('diagnóstico: cria só o que falta, fica com as conferidas e o branco puxa tempo no cronograma', async () => {
  const { id: estudo } = (await pedir('/api/estudos', { nome: 'Do zero' })).corpo
  const rota = `/api/estudos/${estudo}/diagnostico`
  expect((await pedir(rota, {}, maria)).status).toBe(404)
  expect((await pedir(rota, {})).status).toBe(400)
  const { id: a } = (await pedir(`/api/estudos/${estudo}/materias`, { nome: 'Direito' })).corpo
  const { id: b } = (await pedir(`/api/estudos/${estudo}/materias`, { nome: 'Lógica' })).corpo
  for (const n of [1, 2, 3, 4, 5]) await pedir(`/api/materias/${a}/questoes`, { tipo: 'certo_errado', enunciado: `Direito ${n}.`, gabarito: 'C' })

  const nova = (n: number, pagina = 1) => ({ trecho: '', pagina, tipo: 'certo_errado', enunciado: `Lógica ${n}.`, alternativas: [], gabarito: 'C', explicacao: 'Porque sim.' })
  const f = gemini({ materia: '', questoes: [nova(1), nova(2), nova(3), nova(4, 9)] }, { respostas: [{ numero: 1, resposta: 'C' }, { numero: 2, resposta: 'E' }, { numero: 3, resposta: 'C' }, { numero: 4, resposta: 'C' }] })
  f.mockClear()
  const feito = await pedir(rota, {})
  expect(feito.status).toBe(201)
  expect(JSON.stringify(f.mock.calls[0])).toContain('1. Lógica')
  expect(JSON.stringify(f.mock.calls[0])).not.toContain('. Direito')
  const prova = (await pedir(`/api/simulados/${feito.corpo.id}`)).corpo
  expect(prova).toMatchObject({ diagnostico: true, resultado: null })
  // a que ele errou ao responder de novo e a de matéria que não existe ficam de fora
  expect(prova.questoes.map((q: { enunciado: string }) => q.enunciado)).toEqual(['Direito 1.', 'Direito 2.', 'Direito 3.', 'Direito 4.', 'Lógica 1.', 'Lógica 3.'])
  expect(prova.questoes[4]).toMatchObject({ gabarito: null, explicacao: null })

  const cronograma = async () => (await pedir('/api/cronograma')).corpo.estudos.find((e: { id: string }) => e.id === estudo)
  expect((await cronograma()).diagnosticar).toBe(true)
  const respostas = Object.fromEntries(prova.questoes.slice(0, 4).map((q: { id: string }) => [q.id, 'C']))
  expect((await pedir(`/api/simulados/${feito.corpo.id}/entregar`, { respostas })).status).toBe(200)
  expect((await cronograma()).diagnosticar).toBe(false)
  const lista = (await pedir(`/api/estudos/${estudo}/simulados`)).corpo
  expect(lista).toMatchObject({ diagnosticado: true, regras: null })

  await db.execute(sql`update estudo set fora_do_cronograma = true where id <> ${estudo}`)
  const leituras = await db.insert(conteudo).values([a, b].map((materiaId) => ({ materiaId, titulo: 'Texto', texto: 'a'.repeat(20_000) }))).returning({ id: conteudo.id })
  expect((await pedir(`/api/estudos/${estudo}/trilha`, { etapas: [a, b].map((materia, i) => ({ titulo: materia, materia, orientacao: '', leitura: leituras[i].id })) }, kaio, 'PUT')).status).toBe(200)
  await pedir('/api/cronograma', { semana: [600, 600, 600, 600, 600, 600, 600], estudos: [] }, kaio, 'PUT')
  const blocos = (await pedir('/api/cronograma')).corpo.dias.flatMap((d: { blocos: { titulo: string; minutos: number }[] }) => d.blocos)
  const minutos = (id: string) => blocos.filter((x: { titulo: string }) => x.titulo === id).reduce((n: number, x: { minutos: number }) => n + x.minutos, 0)
  // sem o diagnóstico, a primeira levaria mais, por ter mais questões
  expect([minutos(a), minutos(b)]).toEqual([25, 35])
})

test('fichas da pessoa: entram na mesma revisão que os erros e só a dona mexe', async () => {
  const { id: estudo } = (await pedir('/api/estudos', { nome: 'Fichas' })).corpo
  const { id: materia } = (await pedir(`/api/estudos/${estudo}/materias`, { nome: 'Inglês' })).corpo
  const { id: deMaria } = (await pedir(`/api/estudos/${(await pedir('/api/estudos', { nome: 'Dela' }, maria)).corpo.id}/materias`, { nome: 'Dela' }, maria)).corpo
  const boa = { materia, frente: ' to run ', verso: 'correr' }
  for (const ruim of [{ ...boa, frente: ' ' }, { ...boa, verso: '' }, { ...boa, materia: 'x' }]) expect((await pedir('/api/fichas', ruim)).status).toBe(400)
  expect((await pedir('/api/fichas', boa, maria)).status).toBe(404)
  const { id } = (await pedir('/api/fichas', boa)).corpo
  const { id: errada } = (await pedir(`/api/materias/${materia}/questoes`, { tipo: 'certo_errado', enunciado: 'Errada.', gabarito: 'C' })).corpo
  await db.insert(revisao).values({ questaoId: errada, intervalo: 1, volta: '2020-01-01' })

  const fichas = async () => (await pedir(`/api/estudos/${estudo}/revisao`)).corpo.fichas
  expect(await fichas()).toMatchObject([{ id: errada, propria: false, gabarito: 'C' }, { id, propria: true, enunciado: 'to run', explicacao: 'correr', intervalo: 1 }])
  const conta = async () => (await pedir('/api/estudos')).corpo.find((e: { id: string }) => e.id === estudo).erros
  expect(await conta()).toEqual({ total: 2, hoje: 1 })

  const rota = `/api/fichas/${id}`
  const passar = (cookie = kaio) => pedir(`${rota}/revisao`, { como: 'facil', intervalo: 1 }, cookie, 'PUT')
  expect((await passar(maria)).status).toBe(404)
  // o reenvio não anda duas vezes
  for (let i = 0; i < 2; i++) expect((await passar()).status).toBe(200)
  expect((await fichas())[1].intervalo).toBe(3)

  expect((await pedir(rota, { ...boa, materia: deMaria }, maria, 'PUT')).status).toBe(404)
  expect((await pedir(rota, { ...boa, materia: deMaria }, kaio, 'PUT')).status).toBe(404)
  expect((await pedir(rota, { ...boa, verso: 'correr, funcionar' }, kaio, 'PUT')).status).toBe(200)
  expect((await fichas())[1]).toMatchObject({ explicacao: 'correr, funcionar', intervalo: 3 })
  expect((await pedir(rota, undefined, maria, 'DELETE')).status).toBe(404)
  expect((await pedir(rota, undefined, kaio, 'DELETE')).status).toBe(200)
  expect(await conta()).toEqual({ total: 1, hoje: 1 })
})
