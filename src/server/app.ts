import { eq } from 'drizzle-orm'
import { oauthProviderAuthServerMetadata } from '@better-auth/oauth-provider'
import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { z, ZodError } from 'zod'
import { enderecoDoMcp, type Auth } from './auth'
import { desconectar, limparRegistros, listarConexoes, pessoaDoAcesso } from './conexoes'
import { mudarPropriaSenha } from './contas'
import { user, type Db } from './db/schema'
import { appDoEndereco } from '../apps'
import { QUANTAS, TIPOS, type TipoPedido } from '../rascunho'
import { criarDoPdf, criarParecidas, lerGabarito, lerProva, PAGINAS, criarDoTexto } from './leitor'
import { chaveDaConexao, podeTentar, zerarTentativas } from './limite'
import { textoDoErro } from './log'
import { apontar } from './rever'
import { comecoDoPdf, descobrirTipo } from './tipo'
import { acharCapitulos, capitulosEscolhidos, exercitarCapitulo, montarLivro, verLivro } from './livro'
import { guardarCronograma, novoCronograma, verCronograma } from './regras/cronograma'
import { concluirEtapa, definirTrilha, novaTrilha, verTrilha } from './regras/trilha'
import { criarDiagnostico } from './diagnostico'
import { guardarVideo, resumirVideo } from './video'
import { oQueMaisCai, separarPorAssunto } from './assuntos'
import { criarPrograma, escreverResumos, lerEdital, montarTrilha, pedidoDoEdital, programa, textoDaMateria } from './edital'
import { apagarDuvida, listarDuvidas, novaDuvida, responderDuvida } from './duvidas'
import { apagarConteudo, marcarLido, buscarConteudo, listarConteudos } from './regras/conteudos'
import { lerEndereco } from './documento'
import { criarMcp, type LerDocumento } from './mcp'
import { criarSimulado, entregarSimulado, novoSimulado, responderNoSimulado, respostaNoSimulado, respostasNoSimulado, simuladosDoEstudo, verSimulado } from './regras/simulado'
import { apagarFicha, comoFoi, criarFichas, editarFicha, fichasDoEstudo, novaFicha, revisar, revisarFicha } from './regras/revisao'
import { apagarEstudo, criarEstudo, dataDaProva, estiloDoEstudo, estudoEditado, listarEstudos, marcarProva, nomeDeEstudo, renomearEstudo, trocarCapaDoEstudo } from './regras/estudos'
import {
  acrescentarPaginas, maisPaginas, MAXIMO_DO_LIVRO, apagarMaterial, aprovadas, aprovar, buscarMaterial, criarMaterial, guardarRascunhos, novoMaterial, rascunhosEditados, lerPaginas, ligarMaterial, marcarPagina } from './regras/materiais'
import { apagarMateria, capaEscolhida, criarMateria, listarMaterias, renomearMateria, trocarCapa } from './regras/materias'
import { bloquear, criarPessoa, excluirPessoa, gerarSenha, listarPessoas } from './regras/pessoas'
import { apagarFoto, buscarFoto, guardarFoto, guardarTom, novaFoto, novoTom, resumoDaPessoa } from './regras/perfil'
import { apagarObjetivo, criarObjetivo, editarObjetivo, listarObjetivos, novoObjetivo } from './regras/objetivos'
import { apagarQuestao, atualizarQuestao, criarQuestao, listarQuestoes, novaQuestao, RegraInvalida } from './regras/questoes'
import { registrarTentativa, resumo } from './regras/tentativas'

const nomeDeMateria = z.object({ nome: z.string('Informe o nome da matéria.') }, 'Informe o nome da matéria.')
const materiaEditada = nomeDeMateria.extend({ peso: z.number('O peso vai de 1 a 100.').int('Use um número inteiro no peso.').min(1, 'O peso vai de 1 a 100.').max(100, 'O peso vai de 1 a 100.').nullable().optional() })
const falha = { erro: 'Não deu certo. Tente de novo.' }
const semResposta = 'Informe a resposta, ou null para deixar em branco.'
const respostaDada = z.object({
  resposta: z.string(semResposta).nullable(),
  id: z.guid('Identificador de resposta inválido.').optional(),
}, semResposta)
const quantidade = z.coerce.number().refine((n) => (QUANTAS as readonly number[]).includes(n), 'Escolha quantas questões criar.')
const parecidas = z.object({ quantas: quantidade }, 'Escolha quantas questões criar.')
const doTipo = z.enum(Object.keys(TIPOS) as [TipoPedido, ...TipoPedido[]], 'Escolha o tipo das questões.')
const semSenhas = 'Informe a senha atual e a nova.'
const senhas = z.object({ atual: z.string(semSenhas).max(128, semSenhas), nova: z.string(semSenhas) }, semSenhas)
const novaPessoa = z.object({ usuario: z.string('Informe o usuário.') }, 'Informe o usuário.')
const bloqueio = z.object({ bloqueado: z.boolean('Informe se é para bloquear.') }, 'Informe se é para bloquear.')
const muitas = { erro: 'Muitas tentativas. Espere 5 minutos e tente de novo.' }
const conexao = z.object({ app: z.enum(['claude', 'chatgpt', 'computador'], 'Escolha o que desconectar.') }, 'Escolha o que desconectar.')
const registro = z.object({ redirect_uris: z.array(z.string()).min(1).max(10) })
const MB = 1024 * 1024
const UMA_HORA = 60 * 60 * 1000

// exigir JSON impede que outro site grave em nome da pessoa com um formulário comum
async function corpo(c: Context): Promise<unknown> {
  if (!/^application\/json\s*(;|$)/i.test(c.req.header('content-type') ?? '')) {
    throw new RegraInvalida('Envie os dados em JSON.')
  }
  return c.req.json().catch(() => { throw new RegraInvalida('O corpo enviado não é um JSON válido.') })
}

/** Leva às telas abertas da pessoa a notícia de que algo mudou. */
export type Avisos = { ouvir: (pessoa: string, pedido: Request) => Promise<Response>; avisar: (pessoa: string) => Promise<void> }

export function criarApp(db: Db, auth: Auth, chaveGemini?: string, lerDocumento: LerDocumento = lerEndereco, avisos?: Avisos) {
  const app = new Hono<{ Variables: { userId: string; sessaoId: string; admin: boolean } }>()

  app.notFound((c) => c.json({ erro: 'Não encontrado.' }, 404))
  app.onError((erro, c) => {
    if (erro instanceof ZodError) return c.json({ erro: erro.issues[0].message }, 400)
    if (erro instanceof RegraInvalida) return c.json({ erro: erro.message }, 400)
    console.error(textoDoErro(erro))
    return c.json(falha, 500)
  })

  const ate = (maxSize: number, erro: string) => bodyLimit({ maxSize, onError: (c) => c.json({ erro }, 413) })
  const comum = ate(MB, 'Envio grande demais.')
  // aberto a quem não entrou: pequeno, para não encher o banco
  const doRegistro = ate(16 * 1024, 'Registro grande demais.')
  const doTexto = ate(4 * MB, 'O texto do PDF é grande demais.')
  const doPdf = ate(20 * MB, 'O PDF passa de 20 MB.')
  app.use('/api/*', (c, next) => (c.req.path === '/api/leitor' ? doPdf : /^\/api\/materiais(\/[^/]+\/paginas)?$/.test(c.req.path) ? doTexto : c.req.path === '/api/auth/oauth2/register' ? doRegistro : comum)(c, next))

  async function login(c: Context, pedido = c.req.raw) {
    const resposta = await auth.handler(pedido)
    if (resposta.status < 500) return resposta
    // a biblioteca responde 500 sem corpo e nem sempre registra
    console.error(`Erro ${resposta.status} do login em ${c.req.path}`)
    return c.json(falha, 500)
  }
  // só estas rotas da biblioteca ficam abertas: as outras revelam quem tem conta ou aceitam o e-mail interno
  app.get('/api/auth/get-session', (c) => login(c))
  app.post('/api/auth/sign-out', (c) => login(c))
  app.post('/api/auth/sign-in/username', async (c) => {
    const pedido = c.req.raw.clone()
    const { username } = z.object({ username: z.string() }).catch({ username: '' }).parse(await corpo(c))
    const chave = `usuario:${username.toLowerCase().slice(0, 40)}`
    // a Cloudflare sobrescreve este cabeçalho; fora dela todos contam juntos
    const conexao = chaveDaConexao(c.req.header('cf-connecting-ip'))
    if (!(await podeTentar(db, conexao, 30)) || !(await podeTentar(db, chave, 10))) return c.json(muitas, 429)
    const resposta = await login(c, pedido)
    if (resposta.ok) await zerarTentativas(db, chave)
    return resposta
  })

  // login do Claude e do ChatGPT: a biblioteca cuida do protocolo, aqui ficam só as portas abertas
  const cheio = { error: 'temporarily_unavailable', error_description: 'Muitas tentativas. Espere 5 minutos.' }
  const daConexao = (c: Context, nome: string, maximo: number) => podeTentar(db, `${nome}:${chaveDaConexao(c.req.header('cf-connecting-ip'))}`, maximo)
  app.get('/api/auth/oauth2/authorize', (c) => login(c))
  app.post('/api/auth/oauth2/register', async (c) => {
    const pedido = c.req.raw.clone()
    const { redirect_uris } = registro.catch({ redirect_uris: [] }).parse(await corpo(c))
    if (redirect_uris.length === 0 || new Set(redirect_uris.map(appDoEndereco)).size !== 1 || !appDoEndereco(redirect_uris[0])) {
      return c.json({ error: 'invalid_redirect_uri', error_description: 'O Kai só aceita o Claude, o ChatGPT e aplicativos do próprio computador.' }, 400)
    }
    if (!(await daConexao(c, 'registro', 20))) return c.json(cheio, 429)
    await limparRegistros(db)
    return login(c, pedido)
  })
  for (const rota of ['token', 'revoke']) {
    app.post(`/api/auth/oauth2/${rota}`, async (c) => (await daConexao(c, 'acesso', 120)) ? login(c) : c.json(cheio, 429))
  }
  app.post('/api/auth/oauth2/consent', async (c) => {
    const pedido = c.req.raw.clone()
    await corpo(c)
    const sessao = await auth.api.getSession({ headers: c.req.raw.headers })
    if (!sessao || sessao.user.bloqueado || sessao.user.trocarSenha) return c.json({ erro: 'Entre com seu usuário e senha.' }, 401)
    return login(c, pedido)
  })
  app.all('/api/auth/*', (c) => c.notFound())

  const base = auth.options.baseURL
  const mcp = enderecoDoMcp(base)
  const podeMontar = (pessoa: string) => podeTentar(db, `montar:${pessoa}`, 60)
  const servidorMcp = criarMcp({ db, lerDocumento, avisar: avisos?.avisar, chaveGemini, podeMontar })
  const metadados = oauthProviderAuthServerMetadata(auth)
  // o endereço do login tem caminho (/api/auth), e a norma põe esse caminho depois do "well-known"
  app.get('/.well-known/oauth-authorization-server/api/auth', (c) => metadados(c.req.raw))
  for (const rota of ['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp']) {
    app.get(rota, (c) => c.json({
      resource: mcp, resource_name: 'Kai', authorization_servers: [`${base}/api/auth`],
      scopes_supported: ['estudos', 'offline_access'], bearer_methods_supported: ['header'],
    }))
  }
  app.all('/mcp', async (c) => {
    // páginas de outros sites não falam com o servidor por aqui
    const origem = c.req.header('origin')
    if (origem && origem !== base && !['https://claude.ai', 'https://claude.com', 'https://chatgpt.com'].includes(origem)) return c.json({ erro: 'Origem não permitida.' }, 403)
    const pessoa = await pessoaDoAcesso(db, c.req.header('authorization'), mcp)
    if (!pessoa) {
      c.header('WWW-Authenticate', `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource/mcp", scope="estudos offline_access"`)
      return c.json({ erro: 'Conecte o Kai de novo.' }, 401)
    }
    if (!(await podeTentar(db, `mcp:${pessoa.id}`, 300))) return c.json(muitas, 429)
    return servidorMcp(c.req.raw, pessoa)
  })

  app.use('/api/*', async (c, next) => {
    const sessao = await auth.api.getSession({ headers: c.req.raw.headers })
    if (!sessao || sessao.user.bloqueado) return c.json({ erro: 'Entre com seu usuário e senha.' }, 401)
    const { id, admin, ultimoAcesso } = sessao.user
    c.set('userId', id)
    c.set('sessaoId', sessao.session.id)
    c.set('admin', admin === true)
    if (sessao.user.trocarSenha && c.req.path !== '/api/senha') return c.json({ erro: 'Troque a senha inicial para continuar.' }, 403)
    if (!ultimoAcesso || Date.now() - ultimoAcesso.getTime() > UMA_HORA) {
      await db.update(user).set({ ultimoAcesso: new Date() }).where(eq(user.id, id))
    }
    await next()
  })

  // só diz "mudou", nunca o quê; outro site não abre esta ligação
  app.get('/api/avisos', (c) => {
    if (!avisos || c.req.header('upgrade') !== 'websocket') return c.notFound()
    if (c.req.header('origin') !== base) return c.json({ erro: 'Origem não permitida.' }, 403)
    return avisos.ouvir(c.get('userId'), c.req.raw)
  })

  app.put('/api/senha', async (c) => {
    const { atual, nova } = senhas.parse(await corpo(c))
    if (!(await podeTentar(db, `troca:${c.get('userId')}`, 10))) return c.json(muitas, 429)
    await mudarPropriaSenha(db, auth, { userId: c.get('userId'), sessaoId: c.get('sessaoId') }, atual, nova)
    return c.json({ trocada: true })
  })

  for (const rota of ['/api/pessoas', '/api/pessoas/*']) {
    app.use(rota, async (c, next) => {
      if (!c.get('admin')) return c.notFound()
      await next()
    })
  }
  app.get('/api/pessoas/:id/foto', async (c) => {
    const imagem = await buscarFoto(db, c.req.param('id'))
    if (!imagem) return c.notFound()
    return c.body(Buffer.from(imagem.slice(imagem.indexOf(',') + 1), 'base64'), 200, { 'content-type': 'image/jpeg', 'cache-control': 'private, no-cache' })
  })
  app.get('/api/pessoas', async (c) => c.json(await listarPessoas(db)))
  app.post('/api/pessoas', async (c) => {
    const { usuario } = novaPessoa.parse(await corpo(c))
    return c.json(await criarPessoa(auth, usuario.trim()), 201)
  })
  app.put('/api/pessoas/:id/senha', async (c) => {
    const nova = await gerarSenha(db, auth, c.req.param('id'))
    return nova ? c.json(nova) : c.notFound()
  })
  app.delete('/api/pessoas/:id', async (c) => (await excluirPessoa(db, c.req.param('id'))) ? c.json({ excluida: true }) : c.notFound())
  app.put('/api/pessoas/:id/bloqueio', async (c) => {
    const { bloqueado } = bloqueio.parse(await corpo(c))
    const feito = await bloquear(db, c.req.param('id'), bloqueado)
    return feito ? c.json(feito) : c.notFound()
  })
  for (const rota of ['/api/estudos/:id/*', '/api/materias/:id/*', '/api/questoes/:id/*', '/api/materiais/:id/*', '/api/conteudos/:id/*', '/api/duvidas/:id/*', '/api/fichas/:id/*', '/api/objetivos/:id/*']) {
    app.use(rota, async (c, next) => {
      if (!z.guid().safeParse(c.req.param('id')).success) return c.notFound()
      await next()
    })
  }

  app.get('/api/conexoes', async (c) => c.json(await listarConexoes(db, c.get('userId'))))
  app.delete('/api/conexoes', async (c) => {
    const { app: qual } = conexao.parse(await corpo(c))
    const achada = (await listarConexoes(db, c.get('userId'))).find((x) => x.app === qual)
    if (achada) await desconectar(db, c.get('userId'), achada.ids)
    return c.json({ desconectado: true })
  })
  app.get('/api/perfil', async (c) => c.json(await resumoDaPessoa(db, c.get('userId'))))
  app.get('/api/cronograma', async (c) => c.json(await verCronograma(db, c.get('userId'))))
  app.put('/api/cronograma', async (c) => {
    await guardarCronograma(db, c.get('userId'), novoCronograma.parse(await corpo(c)))
    return c.json({ guardado: true })
  })
  app.put('/api/perfil/tom', async (c) => {
    const { tom } = novoTom.parse(await corpo(c))
    await guardarTom(db, c.get('userId'), tom)
    return c.json({ tom })
  })
  app.get('/api/perfil/foto', async (c) => c.json({ imagem: await buscarFoto(db, c.get('userId')) }))
  app.put('/api/perfil/foto', async (c) => {
    const { imagem } = novaFoto.parse(await corpo(c))
    await guardarFoto(db, c.get('userId'), imagem)
    return c.json({ imagem })
  })
  app.delete('/api/perfil/foto', async (c) => {
    await apagarFoto(db, c.get('userId'))
    return c.json({ imagem: null })
  })

  app.get('/api/materias', async (c) => c.json(await listarMaterias(db, c.get('userId'))))

  app.get('/api/estudos', async (c) => c.json(await listarEstudos(db, c.get('userId'))))
  app.post('/api/estudos', async (c) => {
    const { nome } = nomeDeEstudo.parse(await corpo(c))
    return c.json(await criarEstudo(db, c.get('userId'), nome), 201)
  })
  app.put('/api/estudos/:id', async (c) => {
    const { nome, banca } = estudoEditado.parse(await corpo(c))
    return await renomearEstudo(db, c.get('userId'), c.req.param('id'), nome, banca) ? c.json({ nome }) : c.notFound()
  })
  app.delete('/api/estudos/:id', async (c) => (await apagarEstudo(db, c.get('userId'), c.req.param('id')) ? c.json({}) : c.notFound()))
  app.put('/api/estudos/:id/prova', async (c) => {
    const { prova } = dataDaProva.parse(await corpo(c))
    return await marcarProva(db, c.get('userId'), c.req.param('id'), prova) ? c.json({ prova }) : c.notFound()
  })
  app.get('/api/objetivos', async (c) => c.json(await listarObjetivos(db, c.get('userId'))))
  app.post('/api/objetivos', async (c) => c.json(await criarObjetivo(db, c.get('userId'), novoObjetivo.parse(await corpo(c))), 201))
  app.put('/api/objetivos/:id', async (c) => {
    const salvo = await editarObjetivo(db, c.get('userId'), c.req.param('id'), novoObjetivo.parse(await corpo(c)))
    return salvo ? c.json(salvo) : c.notFound()
  })
  app.delete('/api/objetivos/:id', async (c) => (await apagarObjetivo(db, c.get('userId'), c.req.param('id'))) ? c.json({}) : c.notFound())
  app.put('/api/estudos/:id/capa', async (c) => {
    const capa = capaEscolhida.parse(await corpo(c))
    return await trocarCapaDoEstudo(db, c.get('userId'), c.req.param('id'), capa) ? c.json(capa) : c.notFound()
  })
  app.post('/api/estudos/:id/materias', async (c) => {
    const { nome } = nomeDeMateria.parse(await corpo(c))
    const nova = await criarMateria(db, c.get('userId'), c.req.param('id'), nome)
    return nova ? c.json(nova, 201) : c.notFound()
  })

  app.put('/api/materias/:id', async (c) => {
    const { nome, peso } = materiaEditada.parse(await corpo(c))
    return await renomearMateria(db, c.get('userId'), c.req.param('id'), nome, peso) ? c.json({ nome }) : c.notFound()
  })
  app.delete('/api/materias/:id', async (c) => (await apagarMateria(db, c.get('userId'), c.req.param('id')) ? c.json({}) : c.notFound()))
  app.put('/api/materias/:id/capa', async (c) => {
    const capa = capaEscolhida.parse(await corpo(c))
    return await trocarCapa(db, c.get('userId'), c.req.param('id'), capa) ? c.json(capa) : c.notFound()
  })

  app.get('/api/materias/:id/questoes', async (c) => {
    const lista = await listarQuestoes(db, c.get('userId'), c.req.param('id'))
    return lista ? c.json(lista) : c.notFound()
  })

  app.post('/api/materias/:id/questoes', async (c) => {
    const dados = novaQuestao.parse(await corpo(c))
    const nova = await criarQuestao(db, c.get('userId'), c.req.param('id'), dados)
    return nova ? c.json(nova, 201) : c.notFound()
  })

  app.get('/api/materias/:id/resumo', async (c) => {
    const total = await resumo(db, c.get('userId'), c.req.param('id'))
    return total ? c.json(total) : c.notFound()
  })

  app.delete('/api/questoes/:id', async (c) => (await apagarQuestao(db, c.get('userId'), c.req.param('id'))) ? c.json({ apagada: true }) : c.notFound())
  app.put('/api/questoes/:id', async (c) => {
    const dados = novaQuestao.parse(await corpo(c))
    const atualizada = await atualizarQuestao(db, c.get('userId'), c.req.param('id'), dados)
    return atualizada ? c.json(atualizada) : c.notFound()
  })

  app.post('/api/questoes/:id/tentativas', async (c) => {
    const { resposta, id } = respostaDada.parse(await corpo(c))
    const feita = await registrarTentativa(db, c.get('userId'), c.req.param('id'), resposta, id)
    if (!feita) return c.notFound()
    const { questao, ...correcao } = feita
    // a resposta já está gravada: sem achar o tópico, a correção vai sem ele
    const rever = correcao.acertou === false ? await apontar(db, c.get('userId'), questao).catch((erro) => { console.error(textoDoErro(erro)); return null }) : null
    return c.json({ ...correcao, rever }, 201)
  })

  // recebe o PDF cru e só repassa; quem confere e guarda é a tela, que tem o texto do arquivo
  app.post('/api/leitor', async (c) => {
    // tipo que um formulário de outro site não consegue enviar
    if (c.req.header('content-type') !== 'application/pdf') throw new RegraInvalida('Envie um arquivo PDF.')
    const tamanho = Number(c.req.header('content-length'))
    const pdf = c.req.raw.body
    if (!pdf || !(tamanho > 0)) throw new RegraInvalida('O arquivo chegou vazio.')
    const paginas = Number(c.req.query('paginas'))
    if (!Number.isInteger(paginas) || paginas < 1 || paginas > PAGINAS) throw new RegraInvalida(`O PDF pode ter até ${PAGINAS} páginas.`)
    if (!(await podeTentar(db, `leitor:${c.get('userId')}`, 6))) return c.json({ erro: 'Muitos arquivos seguidos. Espere 5 minutos.' }, 429)
    if (c.req.query('como') === 'gabarito') return c.json(await lerGabarito(chaveGemini, pdf, tamanho))
    const materias = (await listarMaterias(db, c.get('userId'))).map((m) => m.nome)
    if (c.req.query('como') === 'criar') {
      const estudo = z.guid('Escolha o estudo.').parse(c.req.query('estudo'))
      return c.json(await criarDoPdf(chaveGemini, pdf, tamanho, paginas, materias, quantidade.parse(c.req.query('quantas')), doTipo.parse(c.req.query('tipo')), await estiloDoEstudo(db, c.get('userId'), estudo)))
    }
    return c.json(await lerProva(chaveGemini, pdf, tamanho, paginas, materias, c.req.query('como') === 'questoes'))
  })
  app.post('/api/estudos/:id/tipo', async (c) => {
    const comeco = comecoDoPdf.parse(await corpo(c))
    const materias = (await listarMaterias(db, c.get('userId'))).filter((m) => m.estudoId === c.req.param('id')).map((m) => m.nome)
    if (!(await podeTentar(db, `tipo:${c.get('userId')}`, 20))) return c.json(muitas, 429)
    return c.json(await descobrirTipo(chaveGemini, comeco, materias))
  })
  app.post('/api/materias/:id/parecidas', async (c) => {
    const { quantas } = parecidas.parse(await corpo(c))
    const dona = (await listarMaterias(db, c.get('userId'))).find((m) => m.id === c.req.param('id'))
    const todas = dona && await listarQuestoes(db, c.get('userId'), dona.id)
    if (!todas) return c.notFound()
    if (todas.length === 0) throw new RegraInvalida('Crie uma questão primeiro.')
    if (!(await podeTentar(db, `leitor:${c.get('userId')}`, 6))) return c.json({ erro: 'Muitos pedidos seguidos. Espere 5 minutos.' }, 429)
    // uma amostra diferente a cada vez, para variar os pontos cobrados
    const modelos = todas.map((q) => ({ q, sorte: Math.random() })).sort((a, b) => a.sorte - b.sorte).slice(0, 15).map(({ q }) => q)
    const novas = await criarParecidas(chaveGemini, dona.nome, modelos, quantas)
    return c.json(await criarMaterial(db, c.get('userId'), {
      estudo: dona.estudoId, titulo: `Parecidas: ${dona.nome}`,
      rascunhos: novas.map(({ trecho: _, confere, ...q }) => ({ ...q, numero: null, pagina: null, materia: dona.nome.slice(0, 80), duvida: confere ? null : 'resposta' as const })),
    }), 201)
  })
  // cada matéria do edital gasta uns três pedidos: cabe um edital grande, não um laço sem fim
  app.post('/api/materiais/:id/edital', async (c) => {
    const { cargo } = pedidoDoEdital.parse(await corpo(c))
    if (!(await podeMontar(c.get('userId')))) return c.json(muitas, 429)
    const lido = await lerEdital(db, chaveGemini, c.get('userId'), c.req.param('id'), cargo)
    return lido ? c.json(lido) : c.notFound()
  })
  app.put('/api/materiais/:id/materia', async (c) => {
    const { materia } = z.object({ materia: z.guid().nullable() }, 'Escolha a matéria.').parse(await corpo(c))
    return await ligarMaterial(db, c.get('userId'), c.req.param('id'), materia) ? c.json({ materia }) : c.notFound()
  })
  app.post('/api/estudos/:id/programa', async (c) => {
    const pedido = programa.parse(await corpo(c))
    if (!(await listarEstudos(db, c.get('userId'))).some((e) => e.id === c.req.param('id'))) return c.notFound()
    return c.json(await criarPrograma(db, c.get('userId'), c.req.param('id'), pedido), 201)
  })
  app.get('/api/estudos/:id/assuntos', async (c) => {
    const cai = await oQueMaisCai(db, c.get('userId'), c.req.param('id'))
    return cai ? c.json(cai) : c.notFound()
  })
  app.post('/api/estudos/:id/assuntos', async (c) => {
    const [userId, id] = [c.get('userId'), c.req.param('id')]
    if (!(await oQueMaisCai(db, userId, id))) return c.notFound()
    if (!(await podeMontar(c.get('userId')))) return c.json(muitas, 429)
    await separarPorAssunto(db, chaveGemini, userId, id)
    return c.json(await oQueMaisCai(db, userId, id))
  })
  app.get('/api/estudos/:id/simulados', async (c) => {
    const simulados = await simuladosDoEstudo(db, c.get('userId'), c.req.param('id'))
    return simulados ? c.json(simulados) : c.notFound()
  })
  app.post('/api/estudos/:id/simulados', async (c) => {
    const novo = await criarSimulado(db, c.get('userId'), c.req.param('id'), novoSimulado.parse(await corpo(c)))
    return novo ? c.json(novo, 201) : c.notFound()
  })
  app.post('/api/estudos/:id/diagnostico', async (c) => {
    if (!(await simuladosDoEstudo(db, c.get('userId'), c.req.param('id')))) return c.notFound()
    if (!(await podeMontar(c.get('userId')))) return c.json(muitas, 429)
    return c.json(await criarDiagnostico(db, chaveGemini, c.get('userId'), c.req.param('id')), 201)
  })
  app.get('/api/simulados/:id', async (c) => {
    const s = await verSimulado(db, c.get('userId'), c.req.param('id'))
    return s ? c.json(s) : c.notFound()
  })
  app.put('/api/simulados/:id/resposta', async (c) => {
    const dada = respostaNoSimulado.parse(await corpo(c))
    return await responderNoSimulado(db, c.get('userId'), c.req.param('id'), dada) ? c.json({ guardada: true }) : c.notFound()
  })
  app.post('/api/simulados/:id/entregar', async (c) => {
    const { respostas } = respostasNoSimulado.parse(await corpo(c))
    return await entregarSimulado(db, c.get('userId'), c.req.param('id'), respostas) ? c.json({ entregue: true }) : c.notFound()
  })
  app.get('/api/estudos/:id/revisao', async (c) => {
    const fichas = await fichasDoEstudo(db, c.get('userId'), c.req.param('id'))
    return fichas ? c.json(fichas) : c.notFound()
  })
  app.put('/api/questoes/:id/revisao', async (c) => {
    const { como, intervalo } = comoFoi.parse(await corpo(c))
    return await revisar(db, c.get('userId'), c.req.param('id'), como, intervalo) ? c.json({ como }) : c.notFound()
  })
  app.post('/api/fichas', async (c) => {
    const nova = novaFicha.parse(await corpo(c))
    const feitas = await criarFichas(db, c.get('userId'), nova.materia, [nova])
    return feitas ? c.json(feitas[0], 201) : c.notFound()
  })
  app.put('/api/fichas/:id', async (c) => (await editarFicha(db, c.get('userId'), c.req.param('id'), novaFicha.parse(await corpo(c)))) ? c.json({ salva: true }) : c.notFound())
  app.delete('/api/fichas/:id', async (c) => (await apagarFicha(db, c.get('userId'), c.req.param('id'))) ? c.json({ apagada: true }) : c.notFound())
  app.put('/api/fichas/:id/revisao', async (c) => {
    const { como, intervalo } = comoFoi.parse(await corpo(c))
    return await revisarFicha(db, c.get('userId'), c.req.param('id'), como, intervalo) ? c.json({ como }) : c.notFound()
  })
  app.get('/api/estudos/:id/trilha', async (c) => {
    const trilha = await verTrilha(db, c.get('userId'), c.req.param('id'))
    return trilha ? c.json(trilha) : c.notFound()
  })
  app.post('/api/estudos/:id/trilha', async (c) => {
    if (!(await verTrilha(db, c.get('userId'), c.req.param('id')))) return c.notFound()
    if (!(await podeMontar(c.get('userId')))) return c.json(muitas, 429)
    return c.json(await montarTrilha(db, chaveGemini, c.get('userId'), c.req.param('id')), 201)
  })
  app.put('/api/estudos/:id/trilha', async (c) => {
    const { etapas } = z.object({ etapas: novaTrilha }, 'Mande as etapas da trilha.').parse(await corpo(c))
    const feita = await definirTrilha(db, c.get('userId'), c.req.param('id'), etapas)
    return feita ? c.json(feita) : c.notFound()
  })
  app.delete('/api/estudos/:id/trilha', async (c) => await definirTrilha(db, c.get('userId'), c.req.param('id'), []) ? c.json({ apagada: true }) : c.notFound())
  app.put('/api/estudos/:id/trilha/:etapa', async (c) => {
    const { feita } = z.object({ feita: z.boolean() }, 'Diga se a etapa foi concluída.').parse(await corpo(c))
    return await concluirEtapa(db, c.get('userId'), c.req.param('id'), c.req.param('etapa'), feita) ? c.json({ feita }) : c.notFound()
  })
  const daPessoaAMateria = async (c: Context) => (await listarMaterias(db, c.get('userId'))).find((m) => m.id === c.req.param('id'))
  app.post('/api/materias/:id/resumos', async (c) => {
    const dona = await daPessoaAMateria(c)
    if (!dona) return c.notFound()
    if (!(await podeMontar(c.get('userId')))) return c.json(muitas, 429)
    return c.json(await escreverResumos(db, chaveGemini, c.get('userId'), dona), 201)
  })
  app.post('/api/materias/:id/questoes-do-texto', async (c) => {
    const { quantas, tipo } = z.object({ quantas: quantidade, tipo: doTipo }).parse(await corpo(c))
    const dona = await daPessoaAMateria(c)
    if (!dona) return c.notFound()
    const texto = await textoDaMateria(db, dona.id)
    if (!texto) throw new RegraInvalida('Falta um texto nesta matéria para criar questões.')
    if (!(await podeMontar(c.get('userId')))) return c.json(muitas, 429)
    const novas = await criarDoTexto(chaveGemini, dona.nome, texto, quantas, tipo, await estiloDoEstudo(db, c.get('userId'), dona.estudoId))
    return c.json(await criarMaterial(db, c.get('userId'), {
      estudo: dona.estudoId, titulo: `Questões: ${dona.nome}`,
      rascunhos: novas.map(({ trecho, confere, ...q }) => ({ ...q, explicacao: `${q.explicacao}\n\nNo texto: “${trecho}”`.slice(0, 5000), numero: null, pagina: null, materia: dona.nome.slice(0, 80), duvida: confere ? null : 'resposta' as const })),
    }), 201)
  })
  app.post('/api/materiais', async (c) => {
    const novo = await criarMaterial(db, c.get('userId'), novoMaterial.parse(await corpo(c)))
    return novo ? c.json(novo, 201) : c.notFound()
  })
  app.post('/api/materiais/:id/paginas', async (c) => {
    const { paginas } = maisPaginas.parse(await corpo(c))
    const feito = await acrescentarPaginas(db, c.get('userId'), c.req.param('id'), paginas, MAXIMO_DO_LIVRO, null)
    return feito ? c.json(feito) : c.notFound()
  })
  app.get('/api/materiais/:id/livro', async (c) => {
    const livro = await verLivro(db, c.get('userId'), c.req.param('id'))
    return livro ? c.json(livro) : c.notFound()
  })
  app.post('/api/materiais/:id/capitulos', async (c) => {
    if (!(await podeMontar(c.get('userId')))) return c.json(muitas, 429)
    return await acharCapitulos(db, chaveGemini, c.get('userId'), c.req.param('id')) ? c.json({ achados: true }, 201) : c.notFound()
  })
  app.post('/api/materiais/:id/livro', async (c) => {
    const { capitulos } = capitulosEscolhidos.parse(await corpo(c))
    const feito = await montarLivro(db, c.get('userId'), c.req.param('id'), capitulos)
    return feito ? c.json(feito, 201) : c.notFound()
  })
  app.post('/api/materiais/:id/capitulos/:n/questoes', async (c) => {
    if (!(await podeMontar(c.get('userId')))) return c.json(muitas, 429)
    const feito = await exercitarCapitulo(db, chaveGemini, c.get('userId'), c.req.param('id'), Number(c.req.param('n')))
    return feito ? c.json(feito, 201) : c.notFound()
  })
  app.get('/api/materiais/:id/paginas', async (c) => {
    const de = z.coerce.number().int().min(1).catch(1).parse(c.req.query('de'))
    const lido = await lerPaginas(db, c.get('userId'), c.req.param('id'), de, de)
    return lido ? c.json(lido) : c.notFound()
  })
  app.get('/api/materias/:id/conteudos', async (c) => {
    const lista = await listarConteudos(db, c.get('userId'), c.req.param('id'))
    return lista ? c.json(lista) : c.notFound()
  })
  app.post('/api/materias/:id/videos', async (c) => {
    const { link } = z.object({ link: z.string().max(500) }, 'Link inválido.').parse(await corpo(c))
    if (!(await daPessoaAMateria(c))) return c.notFound()
    return c.json(await guardarVideo(db, c.get('userId'), c.req.param('id'), link), 201)
  })
  app.post('/api/conteudos/:id/resumo', async (c) => {
    if (!(await buscarConteudo(db, c.get('userId'), c.req.param('id')))) return c.notFound()
    if (!(await podeMontar(c.get('userId')))) return c.json(muitas, 429)
    return (await resumirVideo(db, chaveGemini, c.get('userId'), c.req.param('id'))) ? c.json({ feito: true }) : c.notFound()
  })
  app.get('/api/conteudos/:id', async (c) => {
    const lido = await buscarConteudo(db, c.get('userId'), c.req.param('id'))
    return lido ? c.json(lido) : c.notFound()
  })
  app.put('/api/conteudos/:id/lido', async (c) => (await marcarLido(db, c.get('userId'), c.req.param('id'))) ? c.json({ lido: true }) : c.notFound())
  app.put('/api/materiais/:id/lido', async (c) => {
    const { pagina } = z.object({ pagina: z.int().min(1).max(10_000) }, 'Página inválida.').parse(await corpo(c))
    return await marcarPagina(db, c.get('userId'), c.req.param('id'), pagina) ? c.json({ lido: true }) : c.notFound()
  })
  app.delete('/api/conteudos/:id', async (c) => (await apagarConteudo(db, c.get('userId'), c.req.param('id'))) ? c.json({ apagado: true }) : c.notFound())

  app.get('/api/estudos/:id/duvidas', async (c) => c.json(await listarDuvidas(db, c.get('userId'), c.req.param('id'))))
  app.post('/api/estudos/:id/duvidas', async (c) => {
    const dados = novaDuvida.parse(await corpo(c))
    const feita = await responderDuvida(db, chaveGemini, c.get('userId'), c.req.param('id'), dados, () => podeTentar(db, `duvida:${c.get('userId')}`, 20))
    return feita ? c.json(feita) : c.notFound()
  })
  app.delete('/api/duvidas/:id', async (c) => (await apagarDuvida(db, c.get('userId'), c.req.param('id'))) ? c.json({ apagada: true }) : c.notFound())

  app.delete('/api/materiais/:id', async (c) => (await apagarMaterial(db, c.get('userId'), c.req.param('id'))) ? c.json({ apagado: true }) : c.notFound())
  app.get('/api/materiais/:id', async (c) => {
    const m = await buscarMaterial(db, c.get('userId'), c.req.param('id'))
    return m ? c.json(m) : c.notFound()
  })
  app.put('/api/materiais/:id', async (c) => {
    const { rascunhos } = rascunhosEditados.parse(await corpo(c))
    return await guardarRascunhos(db, c.get('userId'), c.req.param('id'), rascunhos) ? c.json({ rascunhos }) : c.notFound()
  })
  app.post('/api/materiais/:id/aprovar', async (c) => {
    const { ids } = aprovadas.parse(await corpo(c))
    const rascunhos = await aprovar(db, c.get('userId'), c.req.param('id'), ids)
    return rascunhos ? c.json({ rascunhos }) : c.notFound()
  })

  return app
}
