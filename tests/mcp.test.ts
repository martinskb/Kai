import { eq } from 'drizzle-orm'
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { appDoEndereco } from '../src/apps'
import { criarApp } from '../src/server/app'
import { criarAuth, type Auth } from '../src/server/auth'
import { desconectar, listarConexoes } from '../src/server/conexoes'
import { criarConta, trocarSenha } from '../src/server/contas'
import { abrirBanco } from '../src/server/db/local'
import { limite, user, type Db } from '../src/server/db/schema'
import { bloquear, tornarAdmin } from '../src/server/regras/pessoas'

const base = 'http://localhost:5173'
const volta = 'https://claude.ai/api/mcp/auth_callback'
const senha = 'senha-de-teste-1'
let db: Db
let auth: Auth
let app: ReturnType<typeof criarApp>

const json = (rota: string, corpo: unknown, cookie = '', metodo = 'POST') =>
  app.request(rota, { method: metodo, headers: { 'content-type': 'application/json', origin: base, cookie }, body: JSON.stringify(corpo) })
const formulario = (rota: string, dados: Record<string, string>) => app.request(rota, { method: 'POST', body: new URLSearchParams(dados) })

async function entrar(usuario: string, oauth_query?: string) {
  const r = await json('/api/auth/sign-in/username', { username: usuario, password: senha, oauth_query })
  expect(r.status).toBe(200)
  return { cookie: r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; '), corpo: await r.json() }
}

const registrar = (endereco: string) =>
  json('/api/auth/oauth2/register', { client_name: 'Claude', redirect_uris: [endereco], token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'] })

const verificador = 'v'.repeat(60)
async function pedirAcesso(cliente: string, cookie = '') {
  const desafio = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verificador))).toString('base64url')
  const busca = new URLSearchParams({
    client_id: cliente, redirect_uri: volta, response_type: 'code', scope: 'estudos offline_access', state: 'abc',
    code_challenge: desafio, code_challenge_method: 'S256', resource: `${base}/mcp`,
  })
  return app.request(`/api/auth/oauth2/authorize?${busca}`, { headers: { cookie, accept: 'text/html' } })
}

/** O caminho do Claude: registra, a pessoa entra e permite. */
async function permitir(usuario: string) {
  const { client_id } = await (await registrar(volta)).json()
  const porta = await pedirAcesso(client_id)
  expect(porta.status).toBe(302)
  const destino = porta.headers.get('location')!
  expect(destino).toMatch(/^\/conectar\?/)
  const { cookie, corpo } = await entrar(usuario, destino.split('?')[1])
  expect(corpo.url).toMatch(/\/conectar\?/)
  const permitido = await json('/api/auth/oauth2/consent', { accept: true, oauth_query: corpo.url.split('?')[1] }, cookie)
  expect(permitido.status).toBe(200)
  const url = new URL((await permitido.json()).url)
  expect(`${url.origin}${url.pathname}`).toBe(volta)
  expect(url.searchParams.get('state')).toBe('abc')
  return { cookie, client_id: client_id as string, code: url.searchParams.get('code')! }
}

const trocarCodigo = (code: string, client_id: string) => formulario('/api/auth/oauth2/token', {
  grant_type: 'authorization_code', code, client_id, redirect_uri: volta, code_verifier: verificador, resource: `${base}/mcp`,
})

async function conectar(usuario: string) {
  const { cookie, client_id, code } = await permitir(usuario)
  const troca = await trocarCodigo(code, client_id)
  const acesso = await troca.json()
  expect(troca.status, JSON.stringify(acesso)).toBe(200)
  return { cookie, client_id, token: acesso.access_token as string, renovar: acesso.refresh_token as string }
}

const mcp = (token: string, method: string, params: unknown = {}, extra: Record<string, string> = {}) => app.request('/mcp', {
  method: 'POST',
  headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': '2025-06-18', ...extra },
  body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
})
async function pedir(token: string, method: string, params?: unknown) {
  const r = await mcp(token, method, params)
  expect(r.status).toBe(200)
  const texto = await r.text()
  return JSON.parse(texto.startsWith('{') ? texto : texto.split('\n').find((l) => l.startsWith('data: {'))!.slice(6)).result
}
async function usar(token: string, name: string, args: unknown = {}) {
  const r = await pedir(token, 'tools/call', { name, arguments: args })
  const texto = r.content[0].text
  return r.isError ? { erro: texto } : JSON.parse(texto)
}

const avisados: string[] = []

// cada teste começa sem ter gastado os registros desta rede
beforeEach(async () => { await db.delete(limite) })
beforeAll(async () => {
  db = await abrirBanco()
  auth = criarAuth(db, { segredo: 'segredo-ficticio-so-de-teste-0123456789-abcdefghij', baseURL: base })
  app = criarApp(db, auth, undefined, async (endereco) => [`lido de ${endereco}`], {
    ouvir: async (pessoa) => Response.json({ pessoa }), avisar: async (pessoa) => { avisados.push(pessoa) },
  })
  for (const nome of ['kaio', 'maria', 'joao']) await criarConta(auth, nome, senha)
})

test('só o Claude, o ChatGPT e o próprio computador recebem acesso', async () => {
  expect(appDoEndereco(volta)).toBe('claude')
  expect(appDoEndereco('https://chatgpt.com/connector/oauth/x')).toBe('chatgpt')
  expect(appDoEndereco('http://127.0.0.1:3000/callback')).toBe('computador')
  for (const ruim of ['https://claude.ai.golpe.com/x', 'https://golpe.com/claude.ai', 'https://eu@claude.ai/x', 'http://claude.ai/x', 'https://claude.ai:8443/x', 'javascript:alert(1)', 'nada']) {
    expect(appDoEndereco(ruim), ruim).toBeNull()
    expect((await registrar(ruim)).status, ruim).toBe(400)
  }
})

test('um registro não mistura aplicativos, para a marca não mentir', async () => {
  expect((await json('/api/auth/oauth2/register', { client_name: 'x', redirect_uris: [volta, 'http://localhost/cb'], token_endpoint_auth_method: 'none' })).status).toBe(400)
})

test('sem acesso, o servidor diz onde entrar', async () => {
  const r = await mcp('inventado', 'tools/list')
  expect(r.status).toBe(401)
  const onde = /resource_metadata="([^"]+)"/.exec(r.headers.get('www-authenticate')!)![1]
  const recurso = await (await app.request(onde)).json()
  expect(recurso.resource).toBe(`${base}/mcp`)
  const login = await (await app.request('/.well-known/oauth-authorization-server/api/auth')).json()
  expect(login.issuer).toBe(recurso.authorization_servers[0])
  expect(login.registration_endpoint).toBe(`${base}/api/auth/oauth2/register`)
  expect(login.code_challenge_methods_supported).toContain('S256')
})

test('conectar, ler, criar rascunho e desconectar', async () => {
  const { cookie, token, renovar, client_id } = await conectar('kaio')
  expect(await (await app.request('/api/conexoes', { headers: { cookie } })).json()).toEqual([{ app: 'claude', nome: 'Claude', ids: [client_id] }])

  const { tools } = await pedir(token, 'tools/list')
  expect(tools.map((t: { name: string }) => t.name)).toEqual(['listar_estudos', 'ler_material', 'buscar_no_material', 'listar_questoes', 'ver_desempenho', 'criar_estudo', 'salvar_questoes', 'listar_rascunhos', 'editar_rascunho', 'ligar_material', 'enviar_material', 'completar_material', 'criar_materia', 'listar_conteudos', 'ler_conteudo', 'criar_conteudo', 'editar_conteudo', 'ver_trilha', 'definir_trilha', 'ver_simulados', 'criar_simulado', 'criar_diagnostico', 'ver_simulado', 'entregar_simulado', 'listar_fichas', 'criar_fichas', 'editar_ficha', 'guardar_video', 'resumir_video', 'ver_cronograma', 'definir_cronograma', 'listar_objetivos', 'guardar_objetivo', 'renomear', 'apagar'])

  const { id: estudo } = await usar(token, 'criar_estudo', { nome: 'INSS' })
  const guardado = await json('/api/materiais', { estudo, titulo: 'Apostila', rascunhos: [], paginas: ['A posse ocorre em 30 dias.\0', 'O EXERCÍCIO começa em 15 dias.'] }, cookie)
  expect(guardado.status).toBe(201)
  const { id: material } = await guardado.json()
  expect((await usar(token, 'listar_estudos'))[0].materiais).toEqual([{ id: material, titulo: 'Apostila', paginas: 2, aprovadas: 0, faltam: 0, origem: null, materia: null }])
  expect(await usar(token, 'ler_material', { material, de: 2 })).toEqual({ titulo: 'Apostila', estudoId: estudo, origem: null, total: 2, paginas: [{ numero: 2, texto: 'O EXERCÍCIO começa em 15 dias.' }] })
  expect(await usar(token, 'buscar_no_material', { estudo, termo: 'exercício' })).toMatchObject([{ material, pagina: 2 }])

  const q = { materia: 'Lei 8.112', tipo: 'certo_errado', enunciado: 'A posse ocorre em 30 dias.', gabarito: 'C', explicacao: 'Está no texto.', pagina: 1, material }
  expect(await usar(token, 'salvar_questoes', { estudo, titulo: 'Posse', questoes: [{ ...q, gabarito: 'A' }] })).toMatchObject({ guardadas: 0, descartadas: [{ questao: 1, motivo: 'O gabarito precisa ser C (certo) ou E (errado).' }] })
  expect(await usar(token, 'salvar_questoes', { estudo, titulo: 'Posse', questoes: [q] })).toMatchObject({ guardadas: 1 })
  const [visto] = await usar(token, 'listar_estudos')
  expect(visto.materias).toEqual([])
  expect(visto.materiais.find((m: { titulo: string }) => m.titulo === 'Posse')).toMatchObject({ faltam: 1, aprovadas: 0 })

  // sair do Kai derruba o acesso curto, mas o assistente renova sozinho; desconectar derruba os dois na hora
  await json('/api/auth/sign-out', {}, cookie)
  expect((await mcp(token, 'tools/list')).status).toBe(401)
  const renovado = await (await formulario('/api/auth/oauth2/token', { grant_type: 'refresh_token', refresh_token: renovar, client_id, resource: `${base}/mcp` })).json()
  expect((await mcp(renovado.access_token, 'tools/list')).status).toBe(200)
  const { cookie: outra } = await entrar('kaio')
  expect((await json('/api/conexoes', { app: 'claude' }, outra, 'DELETE')).status).toBe(200)
  expect((await mcp(renovado.access_token, 'tools/list')).status).toBe(401)
  expect((await formulario('/api/auth/oauth2/token', { grant_type: 'refresh_token', refresh_token: renovado.refresh_token, client_id, resource: `${base}/mcp` })).ok).toBe(false)
  expect(await (await app.request('/api/conexoes', { headers: { cookie: outra } })).json()).toEqual([])
})

test('o assistente monta a trilha; só com o que é do estudo', async () => {
  const { cookie, token } = await conectar('kaio')
  const { id: estudo } = await usar(token, 'criar_estudo', { nome: 'Em ordem' })
  const { id: outro } = await usar(token, 'criar_estudo', { nome: 'Outro' })
  const materia = async (de: string) => (await (await json(`/api/estudos/${de}/materias`, { nome: 'm' }, cookie)).json()).id
  const [minha, alheia] = [await materia(estudo), await materia(outro)]
  expect(await usar(token, 'definir_trilha', { estudo, etapas: [{ titulo: 'Um', materia: minha }, { titulo: 'Dois', materia: alheia }] })).toEqual({ erro: expect.stringContaining('Etapa 2: a matéria') })
  expect(await usar(token, 'ver_trilha', { estudo })).toEqual({ origem: null, rever: [], etapas: [] })
  expect(await usar(token, 'definir_trilha', { estudo, etapas: [{ titulo: 'Um', materia: minha, orientacao: 'Leia.' }] })).toEqual({ etapas: 1, concluidas: 0 })
  expect(await usar(token, 'ver_trilha', { estudo })).toMatchObject({ origem: 'claude', etapas: [{ titulo: 'Um', orientacao: 'Leia.', leitura: null }] })
})

test('uma pessoa não alcança o que é de outra', async () => {
  const maria = await conectar('maria')
  const { cookie } = await entrar('kaio')
  const { id: estudo } = await (await json('/api/estudos', { nome: 'Só do Kaio' }, cookie)).json()
  const { id: material } = await (await json('/api/materiais', { estudo, titulo: 'x', rascunhos: [], paginas: ['segredo'] }, cookie)).json()
  const { id: materia } = await (await json(`/api/estudos/${estudo}/materias`, { nome: 'm' }, cookie)).json()
  expect(await usar(maria.token, 'listar_estudos')).toEqual([])
  expect(await usar(maria.token, 'buscar_no_material', { estudo, termo: 'segredo' })).toEqual([])
  const q = { materia: 'm', tipo: 'certo_errado', enunciado: 'x', gabarito: 'C', explicacao: 'x' }
  for (const [nome, args] of [['ler_material', { material }], ['listar_questoes', { materia }], ['ver_desempenho', { materia }], ['ver_trilha', { estudo }], ['definir_trilha', { estudo, etapas: [{ titulo: 'Um', materia }] }], ['salvar_questoes', { estudo, titulo: 'x', questoes: [q] }]] as const) {
    expect(await usar(maria.token, nome, args), nome).toEqual({ erro: expect.stringContaining('Não encontrei') })
  }
  expect((await app.request(`/api/materiais/${material}`, { method: 'DELETE', headers: { cookie: maria.cookie } })).status).toBe(404)
})

test('a renovação vale uma vez e o acesso novo funciona', async () => {
  const { renovar, client_id } = await conectar('maria')
  const pedido = { grant_type: 'refresh_token', refresh_token: renovar, client_id, resource: `${base}/mcp` }
  const novo = await (await formulario('/api/auth/oauth2/token', pedido)).json()
  expect((await mcp(novo.access_token, 'tools/list')).status).toBe(200)
  expect((await formulario('/api/auth/oauth2/token', pedido)).ok).toBe(false)
})

test('bloqueio, senha provisória e senha nova cortam o assistente', async () => {
  const [{ id }] = await db.select({ id: user.id }).from(user).where(eq(user.username, 'joao'))
  const a = await conectar('joao')
  await db.update(user).set({ trocarSenha: true }).where(eq(user.id, id))
  expect((await mcp(a.token, 'tools/list')).status).toBe(401)
  expect((await json('/api/auth/oauth2/consent', { accept: true, oauth_query: 'x' }, a.cookie)).status).toBe(401)
  await db.update(user).set({ trocarSenha: false }).where(eq(user.id, id))
  expect((await mcp(a.token, 'tools/list')).status).toBe(200)

  expect((await json('/api/senha', { atual: senha, nova: 'outra-senha-22' }, a.cookie, 'PUT')).status).toBe(200)
  expect((await mcp(a.token, 'tools/list')).status).toBe(401)
  expect((await json('/api/senha', { atual: 'outra-senha-22', nova: senha }, a.cookie, 'PUT')).status).toBe(200)

  const b = await conectar('joao')
  await bloquear(db, id, true)
  await bloquear(db, id, false)
  expect((await mcp(b.token, 'tools/list')).status).toBe(401)
})

test('um código guardado antes do corte não vira acesso, e a senha trocada pelo terminal corta tudo', async () => {
  const [{ id }] = await db.select({ id: user.id }).from(user).where(eq(user.username, 'maria'))
  const { client_id, code } = await permitir('maria')
  await desconectar(db, id)
  const acesso = await (await trocarCodigo(code, client_id)).json()
  if (acesso.access_token) expect((await mcp(acesso.access_token, 'tools/list')).status).toBe(401)
  expect(await listarConexoes(db, id)).toEqual([])

  const { token } = await conectar('maria')
  await trocarSenha(db, auth, 'maria', senha)
  expect((await mcp(token, 'tools/list')).status).toBe(401)
})

test('registro enorme é recusado', async () => {
  const corpo = JSON.stringify({ client_name: 'x'.repeat(20_000), redirect_uris: [volta] })
  const r = await app.request('/api/auth/oauth2/register', { method: 'POST', headers: { 'content-type': 'application/json', 'content-length': String(corpo.length) }, body: corpo })
  expect(r.status).toBe(413)
})

test('pedido adulterado, outro site e rotas fechadas não passam', async () => {
  const { client_id } = await (await registrar(volta)).json()
  const { cookie } = await entrar('maria')
  const tela = (await pedirAcesso(client_id, cookie)).headers.get('location')!.split('?')[1]
  const mexido = new URLSearchParams(tela)
  mexido.set('redirect_uri', 'https://golpe.com/x')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  expect((await json('/api/auth/oauth2/consent', { accept: true, oauth_query: mexido.toString() }, cookie)).ok).toBe(false)
  const negado = await (await json('/api/auth/oauth2/consent', { accept: false, oauth_query: tela }, cookie)).json()
  expect(new URL(negado.url).searchParams.get('error')).toBe('access_denied')
  const { token } = await conectar('maria')
  expect((await mcp(token, 'tools/list', {}, { origin: 'https://golpe.com' })).status).toBe(403)
  for (const rota of ['oauth2/get-clients', 'oauth2/get-consents', 'admin/oauth2/resources', 'oauth2/userinfo']) {
    expect((await app.request(`/api/auth/${rota}`, { headers: { cookie } })).status, rota).toBe(404)
  }
})

test('o assistente envia, renomeia e apaga só o que é da pessoa, e tudo leva a marca dele', async () => {
  const { token, cookie } = await conectar('kaio')
  const outra = await conectar('joao')
  const { id: estudo } = await usar(token, 'criar_estudo', { nome: 'ANPD' })
  const enviado = await usar(token, 'enviar_material', { estudo, titulo: 'Resumo', texto: 'Art. 1º Esta lei.' })
  expect(enviado).toMatchObject({ paginas: 1, comeco: 'Art. 1º Esta lei.' })
  expect(await usar(token, 'completar_material', { material: enviado.material, texto: 'Art. 2º Fim.' })).toEqual({ paginas: 2 })
  expect(await usar(token, 'ler_material', { material: enviado.material })).toMatchObject({ paginas: [{ numero: 1 }, { numero: 2, texto: 'Art. 2º Fim.' }] })
  const { id: meu } = await (await json('/api/materiais', { estudo, titulo: 'Meu', rascunhos: [], paginas: ['meu texto'] }, cookie)).json()
  expect((await usar(token, 'completar_material', { material: meu, texto: 'intruso' })).erro).toMatch('você enviou')
  expect((await usar(token, 'enviar_material', { estudo, titulo: 'x' })).erro).toMatch('um dos dois')
  expect(await usar(token, 'enviar_material', { estudo, titulo: 'Lei', endereco: 'https://exemplo.gov.br/lei.pdf' })).toMatchObject({ paginas: 1, comeco: 'lido de https://exemplo.gov.br/lei.pdf' })

  const { material } = await usar(token, 'salvar_questoes', { estudo, titulo: 'Treino', questoes: [{ materia: 'LGPD', tipo: 'certo_errado', enunciado: 'A lei existe.', gabarito: 'C', explicacao: 'Art. 1º' }] })
  const { rascunhos, origem } = await (await app.request(`/api/materiais/${material}`, { headers: { cookie } })).json()
  expect(origem).toBe('claude')
  await json(`/api/materiais/${material}/aprovar`, { ids: [rascunhos[0].id] }, cookie)
  const [aqui] = (await usar(token, 'listar_estudos')).filter((e: { id: string }) => e.id === estudo)
  const materia = aqui.materias[0].id
  const [questao] = (await usar(token, 'listar_questoes', { materia })).questoes
  expect(questao.origem).toBe('claude')

  // o que é de outra pessoa não existe para este acesso
  for (const [tipo, id] of [['estudo', estudo], ['materia', materia], ['material', material], ['questao', questao.id]]) {
    expect((await usar(outra.token, 'apagar', { tipo, id, confirmado: true })).erro, tipo).toMatch('Não encontrei')
    if (tipo !== 'questao') expect((await usar(outra.token, 'renomear', { tipo, id, nome: 'meu' })).erro, tipo).toMatch('Não encontrei')
  }
  expect((await usar(outra.token, 'enviar_material', { estudo, titulo: 'x', texto: 'y' })).erro).toMatch('Não encontrei')
  expect((await usar(outra.token, 'completar_material', { material: enviado.material, texto: 'y' })).erro).toMatch('Não encontrei')
  expect((await usar(outra.token, 'criar_materia', { estudo, nome: 'y' })).erro).toMatch('Não encontrei')

  await usar(token, 'renomear', { tipo: 'materia', id: materia, nome: 'Proteção de dados' })
  expect((await usar(token, 'apagar', { tipo: 'questao', id: questao.id, confirmado: true })).apagado).toBe(true)
  const aviso = await usar(token, 'apagar', { tipo: 'estudo', id: estudo })
  expect(aviso).toMatchObject({ apagado: false, nome: 'ANPD' })
  expect((await usar(token, 'listar_estudos')).some((e: { id: string }) => e.id === estudo)).toBe(true)
  expect(await usar(token, 'apagar', { tipo: 'estudo', id: estudo, confirmado: true })).toEqual({ apagado: true, nome: 'ANPD' })
  const { id: vazio } = await usar(token, 'criar_estudo', { nome: '_54' })
  expect(await usar(token, 'apagar', { tipo: 'estudo', id: vazio })).toEqual({ apagado: true, nome: '_54' })
})

test('o que o assistente muda avisa as telas da pessoa, e só as dela', async () => {
  const { token, cookie } = await conectar('kaio')
  avisados.length = 0
  await usar(token, 'listar_estudos')
  await usar(token, 'criar_materia', { estudo: crypto.randomUUID(), nome: 'x' })
  expect(avisados).toEqual([])
  await usar(token, 'criar_estudo', { nome: 'Ao vivo' })
  expect(avisados).toHaveLength(1)

  const ouvir = (headers: Record<string, string>) => app.request('/api/avisos', { headers: { upgrade: 'websocket', origin: base, ...headers } })
  expect(await (await ouvir({ cookie })).json()).toEqual({ pessoa: avisados[0] })
  expect(await (await ouvir({ cookie: (await conectar('joao')).cookie })).json()).not.toEqual({ pessoa: avisados[0] })
  expect((await ouvir({})).status).toBe(401)
  expect((await ouvir({ cookie, origin: 'https://outro.com' })).status).toBe(403)
})

test('leitura: o assistente põe textos e links na matéria, só da pessoa e só com endereço seguro', async () => {
  const { token, cookie } = await conectar('kaio')
  const outra = await conectar('joao')
  const { id: estudo } = await usar(token, 'criar_estudo', { nome: 'Leitura' })
  const { id: materia } = await usar(token, 'criar_materia', { estudo, nome: 'LGPD' })
  const { id: conteudo } = await usar(token, 'criar_conteudo', { materia, titulo: 'Bases legais', texto: '## Consentimento\nPrecisa ser livre.' })
  await usar(token, 'criar_conteudo', { materia, titulo: 'A lei', endereco: 'https://www.planalto.gov.br/lei' })
  expect(await usar(token, 'listar_conteudos', { materia })).toMatchObject([
    { titulo: 'Bases legais', endereco: null, origem: 'claude', comeco: expect.stringContaining('Consentimento') },
    { titulo: 'A lei', endereco: 'https://www.planalto.gov.br/lei', letras: 0 },
  ])
  for (const endereco of ['javascript:alert(1)', 'data:text/html,oi', 'lei']) {
    expect((await usar(token, 'criar_conteudo', { materia, titulo: 'x', endereco })).erro, endereco).toMatch('https://')
  }
  expect((await usar(token, 'criar_conteudo', { materia, titulo: 'vazio' })).erro).toMatch('texto ou um endereço')
  expect(await usar(token, 'editar_conteudo', { conteudo, titulo: 'Bases' })).toEqual({ editado: true })
  expect(await usar(token, 'ler_conteudo', { conteudo })).toMatchObject({ titulo: 'Bases', materia: 'LGPD', texto: expect.stringContaining('livre') })
  expect((await usar(token, 'listar_estudos')).find((e: { id: string }) => e.id === estudo).materias[0].conteudos).toBe(2)

  expect((await usar(outra.token, 'criar_conteudo', { materia, titulo: 'x', texto: 'y' })).erro).toBeTruthy()
  for (const [ferramenta, args] of [['ler_conteudo', { conteudo }], ['editar_conteudo', { conteudo, titulo: 'meu' }], ['apagar', { tipo: 'conteudo', id: conteudo, confirmado: true }]] as const) {
    expect((await usar(outra.token, ferramenta, args)).erro, ferramenta).toMatch('Não encontrei este conteúdo')
  }
  expect((await app.request(`/api/conteudos/${conteudo}`, { headers: { cookie: outra.cookie } })).status).toBe(404)
  expect((await app.request(`/api/materias/${materia}/conteudos`, { headers: { cookie: outra.cookie } })).status).toBe(404)
  expect((await app.request(`/api/conteudos/${conteudo}`, { headers: { cookie } })).status).toBe(200)
  expect(await usar(token, 'apagar', { tipo: 'materia', id: materia })).toMatchObject({ apagado: false, perde: expect.stringContaining('2 conteúdo') })
  expect(await usar(token, 'apagar', { tipo: 'conteudo', id: conteudo, confirmado: true })).toEqual({ apagado: true, nome: 'Bases' })
})

test('material ligado à matéria, fonte da questão, descartes com motivo e rascunho editado', async () => {
  const { token, cookie } = await conectar('kaio')
  const outra = await conectar('joao')
  const { id: estudo } = await usar(token, 'criar_estudo', { nome: 'ANPD' })
  const { id: materia } = await usar(token, 'criar_materia', { estudo, nome: 'Economia' })
  const { id: outroEstudo } = await usar(token, 'criar_estudo', { nome: 'Outro' })
  const { id: deOutro } = await usar(token, 'criar_materia', { estudo: outroEstudo, nome: 'Economia' })
  const { material: lei } = await usar(token, 'enviar_material', { estudo, titulo: 'Lei 1', texto: 'Texto da lei' })
  const { material: resumo } = await usar(token, 'enviar_material', { estudo, materia, titulo: 'Resumo – Economia', texto: 'Oferta e procura' })
  const doEstudo = async () => (await usar(token, 'listar_estudos')).find((e: { id: string }) => e.id === estudo)
  expect((await doEstudo()).materiais.map((m: { id: string; materia: string }) => [m.id, m.materia])).toEqual([[resumo, materia], [lei, null]])
  expect(await usar(token, 'ligar_material', { material: lei, materia })).toEqual({ ligado: true })
  expect((await doEstudo()).materias[0].conteudos).toBe(2)
  expect(await usar(token, 'ligar_material', { material: lei, materia: null })).toEqual({ ligado: false })
  expect((await usar(token, 'ligar_material', { material: lei, materia: deOutro })).erro).toMatch('outro estudo')
  expect((await usar(token, 'enviar_material', { estudo, materia: deOutro, titulo: 'x', texto: 'y' })).erro).toBeTruthy()
  expect((await usar(outra.token, 'ligar_material', { material: lei, materia: null })).erro).toMatch('Não encontrei')

  const q = { materia: 'Economia', tipo: 'certo_errado', enunciado: 'A lei fala disso.', gabarito: 'C', explicacao: 'Está lá.' }
  const feito = await usar(token, 'salvar_questoes', { estudo, titulo: 'Lote', questoes: [
    { ...q, material: lei, pagina: 1 }, { ...q, enunciado: ' a LEI  fala disso.' }, { ...q, enunciado: 'b', explicacao: '' }, { ...q, enunciado: 'c', material: lei, pagina: 9 },
    { ...q, enunciado: 'd', pagina: 1 }, { ...q, enunciado: 'e', material: crypto.randomUUID(), pagina: 1 }, { ...q, enunciado: 'f', tipo: 'aberta' },
  ] })
  expect(feito.guardadas).toBe(1)
  expect(feito.descartadas.map((d: { questao: number; motivo: string }) => [d.questao, d.motivo])).toEqual([
    [2, expect.stringMatching('Já existe')], [3, 'Falta a explicação.'], [4, '"Lei 1" tem 1 páginas; a 9 não existe.'],
    [5, expect.stringMatching('Diga de qual material')], [6, expect.stringMatching('não é deste estudo')], [7, expect.stringMatching('certo_errado ou multipla')],
  ])
  expect(await usar(token, 'salvar_questoes', { estudo, titulo: 'Lote', questoes: [q] })).toMatchObject({ material: null, guardadas: 0, descartadas: [{ questao: 1 }] })

  const [r] = await usar(token, 'listar_rascunhos', { material: feito.material })
  expect(r).toMatchObject({ enunciado: 'A lei fala disso.', fonte: 'Lei 1, página 1' })
  expect(await usar(token, 'editar_rascunho', { material: feito.material, questao: r.id, gabarito: 'E' })).toEqual({ editada: true })
  expect((await usar(token, 'editar_rascunho', { material: feito.material, questao: r.id, gabarito: 'B' })).erro).toMatch('gabarito')
  expect((await usar(outra.token, 'editar_rascunho', { material: feito.material, questao: r.id, gabarito: 'C' })).erro).toMatch('Não achei')
  expect((await usar(outra.token, 'listar_rascunhos', { material: feito.material })).erro).toBeTruthy()
  // a tela devolve os rascunhos como recebeu: a fonte não pode se perder no caminho
  const aberto = await (await app.request(`/api/materiais/${feito.material}`, { headers: { cookie } })).json()
  expect((await json(`/api/materiais/${feito.material}`, { rascunhos: aberto.rascunhos }, cookie, 'PUT')).status).toBe(200)
  expect((await json(`/api/materiais/${feito.material}/aprovar`, { ids: [r.id] }, cookie)).status).toBe(200)
  expect((await usar(token, 'listar_questoes', { materia })).questoes[0]).toMatchObject({ gabarito: 'E', fonte: 'Lei 1, página 1' })
  expect((await usar(token, 'editar_rascunho', { material: feito.material, questao: r.id, gabarito: 'C' })).erro).toMatch('Não achei')

  // apagar a matéria devolve o material ao estudo, sem perder o texto
  await usar(token, 'apagar', { tipo: 'materia', id: materia, confirmado: true })
  expect((await doEstudo()).materiais.find((m: { id: string }) => m.id === resumo)).toMatchObject({ paginas: 1, materia: null })
})

const questaoCerta = { tipo: 'certo_errado', enunciado: 'A posse ocorre em 30 dias.', gabarito: 'C', explicacao: 'Está na lei.' }

test('o assistente faz prova, fichas e cronograma', async () => {
  await criarConta(auth, 'aluna', senha)
  const { cookie, token } = await conectar('aluna')
  const { id: estudo } = await usar(token, 'criar_estudo', { nome: 'Concurso' })
  const { id: materia } = await usar(token, 'criar_materia', { estudo, nome: 'Lei' })
  expect(await usar(token, 'criar_simulado', { estudo, quantas: 1 })).toEqual({ erro: 'Este estudo ainda não tem questões.' })
  const { id: questao } = await (await json(`/api/materias/${materia}/questoes`, questaoCerta, cookie)).json()

  const { simulado } = await usar(token, 'criar_simulado', { estudo, quantas: 1 })
  expect(await usar(token, 'criar_simulado', { estudo, quantas: 1 })).toEqual({ erro: expect.stringContaining('Já há uma prova aberta') })
  expect(await usar(token, 'ver_simulado', { simulado })).toMatchObject({ resultado: null, questoes: [{ id: questao, gabarito: null, explicacao: null }] })
  expect(await usar(token, 'entregar_simulado', { simulado, respostas: [{ questao, resposta: 'C' }] })).toMatchObject({ resultado: { certas: 1 }, questoes: [{ gabarito: 'C' }] })
  expect(await usar(token, 'entregar_simulado', { simulado, respostas: [] })).toEqual({ erro: 'Esta prova já foi entregue.' })
  expect(await usar(token, 'ver_simulados', { estudo })).toMatchObject({ feitos: [{ id: simulado, origem: 'claude' }] })

  const { fichas: [ficha] } = await usar(token, 'criar_fichas', { materia, fichas: [{ pergunta: 'Prazo da posse?', resposta: '30 dias' }, { pergunta: 'Exercício?', resposta: '15 dias' }] })
  expect(await usar(token, 'criar_fichas', { materia, fichas: [{ pergunta: ' ', resposta: 'x' }] })).toEqual({ erro: 'Escreva a pergunta.' })
  expect(await usar(token, 'editar_ficha', { ficha, resposta: 'Trinta dias' })).toEqual({ salva: true })
  expect(await usar(token, 'listar_fichas', { estudo })).toContainEqual(expect.objectContaining({ id: ficha, propria: true, pergunta: 'Prazo da posse?', resposta: 'Trinta dias' }))
  expect((await (await app.request(`/api/estudos/${estudo}/revisao`, { headers: { cookie } })).json()).fichas[0].origem).toBe('claude')
  expect(await usar(token, 'apagar', { tipo: 'ficha', id: ficha })).toMatchObject({ apagado: false })
  expect(await usar(token, 'apagar', { tipo: 'ficha', id: ficha, confirmado: true })).toMatchObject({ apagado: true })
  expect(await usar(token, 'listar_fichas', { estudo })).toHaveLength(1)

  expect(await usar(token, 'definir_cronograma', { estudos: [{ estudo, prova: '2030-01-10' }] })).toEqual({ erro: expect.stringContaining('Falta a semana') })
  const semana = [0, 60, 60, 60, 60, 60, 0]
  expect(await usar(token, 'definir_cronograma', { semana })).toMatchObject({ semana, estudos: [{ prova: null, dentro: true }] })
  expect(await usar(token, 'definir_cronograma', { estudos: [{ estudo, prova: '2030-01-10' }] })).toMatchObject({ semana, estudos: [{ prova: '2030-01-10', dentro: true }] })
  expect(await usar(token, 'definir_cronograma', { estudos: [{ estudo, prova: 'amanhã' }] })).toEqual({ erro: 'Confira a data da prova.' })
  expect(await usar(token, 'guardar_video', { materia, link: 'https://exemplo.com' })).toEqual({ erro: 'Este link não é de um vídeo do YouTube.' })

  const outra = (await conectar('joao')).token
  for (const [nome, args] of [
    ['ver_simulados', { estudo }], ['criar_simulado', { estudo, quantas: 1 }], ['criar_diagnostico', { estudo }], ['ver_simulado', { simulado }], ['entregar_simulado', { simulado, respostas: [] }],
    ['listar_fichas', { estudo }], ['criar_fichas', { materia, fichas: [{ pergunta: 'x', resposta: 'x' }] }], ['editar_ficha', { ficha: (await usar(token, 'listar_fichas', { estudo }))[0].id, resposta: 'x' }],
    ['guardar_video', { materia, link: 'https://youtu.be/dQw4w9WgXcQ' }], ['definir_cronograma', { semana, estudos: [{ estudo }] }],
  ] as const) expect(await usar(outra, nome, args), nome).toEqual({ erro: expect.stringContaining('Não encontrei') })
})

test('editar: data da prova, banca, peso e capa mudam sem mexer no resto; só na própria conta', async () => {
  for (const nome of ['edita', 'alheia']) await criarConta(auth, nome, senha)
  const [{ token }, outra] = [await conectar('edita'), await conectar('alheia')]
  const { id: estudo } = await usar(token, 'criar_estudo', { nome: 'ANPD' })
  const { id: materia } = await usar(token, 'criar_materia', { estudo, nome: 'Português', peso: 20 })
  const mudar = (dados: object, de = token) => usar(de, 'renomear', dados as Record<string, unknown>)
  await mudar({ tipo: 'estudo', id: estudo, prova: '2030-02-14', banca: 'Cebraspe', desenho: 'cadeado', cor: 'roxo' })
  await mudar({ tipo: 'estudo', id: estudo, nome: 'ANPD 2030', cor: 'azul' })
  await mudar({ tipo: 'materia', id: materia, nome: 'Língua Portuguesa', desenho: 'aspas', cor: 'rosa' })
  const ver = async () => (await usar(token, 'listar_estudos', {}))[0]
  expect(await ver()).toMatchObject({ nome: 'ANPD 2030', prova: '2030-02-14', banca: 'Cebraspe', desenho: 'cadeado', cor: 'azul', materias: [{ nome: 'Língua Portuguesa', peso: 20, desenho: 'aspas', cor: 'rosa' }] })
  await mudar({ tipo: 'estudo', id: estudo, prova: null, banca: '' })
  await mudar({ tipo: 'materia', id: materia, peso: null })
  expect(await ver()).toMatchObject({ nome: 'ANPD 2030', prova: null, banca: null, cor: 'azul', materias: [{ nome: 'Língua Portuguesa', peso: null, cor: 'rosa' }] })
  expect(await mudar({ tipo: 'materia', id: materia, prova: '2030-01-01' })).toEqual({ erro: 'Data da prova e banca são do estudo.' })
  expect(await mudar({ tipo: 'estudo', id: estudo, nome: 'Meu', prova: '2031-01-01' }, outra.token)).toHaveProperty('erro')
  expect((await ver()).nome).toBe('ANPD 2030')
})

test('objetivos: o assistente cria, muda só o que mandou e apaga; a conta dos outros não alcança', async () => {
  for (const nome of ['meta', 'vizinha']) await criarConta(auth, nome, senha)
  const [{ token, cookie }, outra] = [await conectar('meta'), await conectar('vizinha')]
  const { id } = await usar(token, 'guardar_objetivo', { texto: 'Juntar com freelas', total: 2000, ate: '2030-03-01' })
  expect(await usar(token, 'guardar_objetivo', { objetivo: id, feito: 800 })).toMatchObject({ texto: 'Juntar com freelas', ate: '2030-03-01', feito: 800, total: 2000, origem: 'claude' })
  const simples = await usar(token, 'guardar_objetivo', { texto: 'Fechar Português', feito: 1 })
  // na tela: o feito vai para o fim, e a pessoa muda sem perder de quem veio
  const pedido = (rota: string, method = 'GET', corpo?: unknown, de = cookie) => app.request(rota, { method, headers: { cookie: de, 'content-type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined })
  expect((await (await pedido('/api/objetivos')).json()).map((o: { id: string }) => o.id)).toEqual([id, simples.id])
  expect(await (await pedido(`/api/objetivos/${id}`, 'PUT', { texto: 'Freelas', total: 10 })).json()).toEqual({ id, texto: 'Freelas', ate: null, feito: 0, total: 10, origem: 'claude' })
  expect((await pedido('/api/objetivos', 'POST', { texto: ' ' })).status).toBe(400)
  expect((await pedido('/api/objetivos', 'POST', { texto: 'x', total: 0 })).status).toBe(400)

  for (const [metodo, corpo] of [['PUT', { texto: 'meu' }], ['DELETE', undefined]] as const) expect((await pedido(`/api/objetivos/${id}`, metodo, corpo, outra.cookie)).status).toBe(404)
  expect(await usar(outra.token, 'listar_objetivos')).toEqual([])
  expect(await usar(outra.token, 'guardar_objetivo', { objetivo: id, feito: 1 })).toEqual({ erro: expect.stringContaining('Não encontrei') })
  expect(await usar(outra.token, 'apagar', { tipo: 'objetivo', id, confirmado: true })).toEqual({ erro: expect.stringContaining('Não encontrei') })

  expect(await usar(token, 'apagar', { tipo: 'objetivo', id })).toMatchObject({ apagado: false, nome: 'Freelas' })
  expect(await usar(token, 'apagar', { tipo: 'objetivo', id, confirmado: true })).toEqual({ apagado: true, nome: 'Freelas' })

  const { id: estudo } = await usar(token, 'criar_estudo', { nome: 'INSS' })
  expect((await pedido(`/api/estudos/${estudo}/prova`, 'PUT', { prova: '2030-01-10' })).status).toBe(200)
  expect((await (await pedido('/api/estudos')).json())[0].prova).toBe('2030-01-10')
  expect((await pedido(`/api/estudos/${estudo}/prova`, 'PUT', { prova: null }, outra.cookie)).status).toBe(404)
})

test('só o assistente de quem administra entra em outras contas', async () => {
  for (const nome of ['dono', 'visitada']) await criarConta(auth, nome, senha)
  await tornarAdmin(db, 'dono')
  const [dono, visitada] = [await conectar('dono'), await conectar('visitada')]
  const nomes = (l: { nome: string }[]) => l.map((e) => e.nome)

  avisados.length = 0
  const { id: estudo } = await usar(dono.token, 'criar_estudo', { nome: 'Teste', pessoa: 'Visitada' })
  const [{ id: dela }] = await db.select({ id: user.id }).from(user).where(eq(user.username, 'visitada'))
  expect(avisados).toEqual([dela])
  expect(nomes(await usar(visitada.token, 'listar_estudos'))).toEqual(['Teste'])
  expect(await usar(dono.token, 'listar_estudos')).toEqual([])
  expect(nomes(await usar(dono.token, 'listar_estudos', { pessoa: 'visitada' }))).toEqual(['Teste'])
  // o identificador sozinho não basta: sem dizer de quem, vale a própria conta
  expect(await usar(dono.token, 'criar_materia', { estudo, nome: 'm' })).toEqual({ erro: expect.stringContaining('Não encontrei') })
  for (const pessoa of ['ninguem', '%']) expect(await usar(dono.token, 'listar_estudos', { pessoa })).toEqual({ erro: expect.stringContaining('Não encontrei esta pessoa') })

  // campo com o nome errado não acaba na conta de quem administra
  expect((await usar(dono.token, 'criar_estudo', { nome: 'Perdido', usuario: 'visitada' })).erro).toBeTruthy()
  expect(await usar(dono.token, 'listar_estudos')).toEqual([])

  const lista = JSON.stringify(await usar(dono.token, 'listar_pessoas'))
  expect(lista).toContain('visitada')
  expect(lista).not.toMatch(/@|senha"|"id"/)

  // para quem não administra, o campo não existe e nada muda de conta
  expect(await pedir(visitada.token, 'tools/call', { name: 'listar_pessoas', arguments: {} }).catch(() => null)).not.toMatchObject({ content: expect.anything(), isError: false })
  expect(nomes(await usar(visitada.token, 'listar_estudos', { pessoa: 'dono' }))).toEqual(['Teste'])
  expect(JSON.stringify((await pedir(visitada.token, 'tools/list')).tools)).not.toContain('"pessoa"')

  // deixar de administrar vale no pedido seguinte
  await db.update(user).set({ admin: false }).where(eq(user.username, 'dono'))
  expect(await usar(dono.token, 'listar_estudos', { pessoa: 'visitada' })).toEqual([])
  await tornarAdmin(db, 'dono')
})

test('vários assistentes ao mesmo tempo, cada um na sua conta', async () => {
  const contas = Array.from({ length: 6 }, (_, i) => `junto${i}`)
  for (const nome of contas) await criarConta(auth, nome, senha)
  // dois assistentes por pessoa
  const ligados = await Promise.all([...contas, ...contas].map(async (nome) => ({ nome, token: (await conectar(nome)).token })))
  const chefe = (await conectar('dono')).token
  await Promise.all(ligados.flatMap(({ nome, token }, i) => [1, 2, 3].map((n) => usar(token, 'criar_estudo', { nome: `${nome} ${i} ${n}` }))))
  await Promise.all(contas.map((pessoa) => usar(chefe, 'criar_estudo', { nome: `${pessoa} chefe`, pessoa })))
  const [vistos, peloChefe] = await Promise.all([
    Promise.all(ligados.map(({ token }) => usar(token, 'listar_estudos'))),
    Promise.all(contas.map((pessoa) => usar(chefe, 'listar_estudos', { pessoa }))),
  ])
  vistos.concat(peloChefe).forEach((lista: { nome: string }[], i) => {
    const nome = contas[i % 6]
    expect(lista).toHaveLength(7)
    expect(lista.every((e) => e.nome.startsWith(`${nome} `)), nome).toBe(true)
  })
  expect(await usar(chefe, 'listar_estudos')).toEqual([])
})
