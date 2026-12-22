import { eq } from 'drizzle-orm'
import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { z, ZodError } from 'zod'
import type { Auth } from './auth'
import { mudarPropriaSenha } from './contas'
import { user, type Db } from './db/schema'
import { chaveDaConexao, podeTentar, zerarTentativas } from './limite'
import { textoDoErro } from './log'
import {
  apagarCapa, apagarLivro, buscarCapa, criarLivro, dadosDoLivro, editarLivro, guardarCapa, listarLivros, nomeDeLivro, novaCapa, novaLeitura,
  registrarLeitura,
} from './regras/livros'
import { capaEscolhida, criarMateria, listarMaterias, trocarCapa } from './regras/materias'
import { bloquear, criarPessoa, gerarSenha, listarPessoas } from './regras/pessoas'
import { apagarFoto, buscarFoto, guardarFoto, novaFoto, resumoDaPessoa } from './regras/perfil'
import { atualizarQuestao, criarQuestao, listarQuestoes, novaQuestao, RegraInvalida } from './regras/questoes'
import { registrarTentativa, resumo } from './regras/tentativas'
import { sugerirCapa, sugerirDados } from './sugestoes'

const nomeDeMateria = z.object({ nome: z.string('Informe o nome da matéria.') }, 'Informe o nome da matéria.')
const falha = { erro: 'Algo deu errado. Tente de novo.' }
const semResposta = 'Informe a resposta, ou null para deixar em branco.'
const respostaDada = z.object({
  resposta: z.string(semResposta).nullable(),
  id: z.guid('Identificador de resposta inválido.').optional(),
}, semResposta)
const semSenhas = 'Informe a senha atual e a nova.'
const senhas = z.object({ atual: z.string(semSenhas).max(128, semSenhas), nova: z.string(semSenhas) }, semSenhas)
const novaPessoa = z.object({ usuario: z.string('Informe o usuário.') }, 'Informe o usuário.')
const bloqueio = z.object({ bloqueado: z.boolean('Informe se é para bloquear.') }, 'Informe se é para bloquear.')
const muitas = { erro: 'Muitas tentativas. Espere 5 minutos e tente de novo.' }
const UMA_HORA = 60 * 60 * 1000

// exigir JSON impede que outro site grave em nome da pessoa com um formulário comum
async function corpo(c: Context): Promise<unknown> {
  if (!/^application\/json\s*(;|$)/i.test(c.req.header('content-type') ?? '')) {
    throw new RegraInvalida('Envie os dados em JSON.')
  }
  return c.req.json().catch(() => { throw new RegraInvalida('O corpo enviado não é um JSON válido.') })
}

export function criarApp(db: Db, auth: Auth, chaveGemini?: string) {
  const app = new Hono<{ Variables: { userId: string; sessaoId: string; admin: boolean } }>()

  app.notFound((c) => c.json({ erro: 'Não encontrado.' }, 404))
  app.onError((erro, c) => {
    if (erro instanceof ZodError) return c.json({ erro: erro.issues[0].message }, 400)
    if (erro instanceof RegraInvalida) return c.json({ erro: erro.message }, 400)
    console.error(textoDoErro(erro))
    return c.json(falha, 500)
  })

  app.use('/api/*', bodyLimit({ maxSize: 1024 * 1024, onError: (c) => c.json({ erro: 'Envio grande demais.' }, 413) }))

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
  app.all('/api/auth/*', (c) => c.notFound())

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
  app.get('/api/pessoas', async (c) => c.json(await listarPessoas(db)))
  app.post('/api/pessoas', async (c) => {
    const { usuario } = novaPessoa.parse(await corpo(c))
    return c.json(await criarPessoa(auth, usuario.trim()), 201)
  })
  app.put('/api/pessoas/:id/senha', async (c) => {
    const nova = await gerarSenha(db, auth, c.req.param('id'))
    return nova ? c.json(nova) : c.notFound()
  })
  app.put('/api/pessoas/:id/bloqueio', async (c) => {
    const { bloqueado } = bloqueio.parse(await corpo(c))
    const feito = await bloquear(db, c.req.param('id'), bloqueado)
    return feito ? c.json(feito) : c.notFound()
  })
  for (const rota of ['/api/materias/:id/*', '/api/questoes/:id/*', '/api/livros/:id/*']) {
    app.use(rota, async (c, next) => {
      if (!z.guid().safeParse(c.req.param('id')).success) return c.notFound()
      await next()
    })
  }

  app.get('/api/perfil', async (c) => c.json(await resumoDaPessoa(db, c.get('userId'))))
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

  app.post('/api/materias', async (c) => {
    const { nome } = nomeDeMateria.parse(await corpo(c))
    return c.json(await criarMateria(db, c.get('userId'), nome), 201)
  })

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

  app.put('/api/questoes/:id', async (c) => {
    const dados = novaQuestao.parse(await corpo(c))
    const atualizada = await atualizarQuestao(db, c.get('userId'), c.req.param('id'), dados)
    return atualizada ? c.json(atualizada) : c.notFound()
  })

  app.post('/api/questoes/:id/tentativas', async (c) => {
    const { resposta, id } = respostaDada.parse(await corpo(c))
    const correcao = await registrarTentativa(db, c.get('userId'), c.req.param('id'), resposta, id)
    return correcao ? c.json(correcao, 201) : c.notFound()
  })

  app.get('/api/livros', async (c) => c.json(await listarLivros(db, c.get('userId'))))
  app.post('/api/livros', async (c) => {
    const { nome } = nomeDeLivro.parse(await corpo(c))
    return c.json(await criarLivro(db, c.get('userId'), nome), 201)
  })
  app.put('/api/livros/:id', async (c) => {
    const dados = dadosDoLivro.parse(await corpo(c))
    return await editarLivro(db, c.get('userId'), c.req.param('id'), dados) ? c.json({ salvo: true }) : c.notFound()
  })
  app.delete('/api/livros/:id', async (c) =>
    await apagarLivro(db, c.get('userId'), c.req.param('id')) ? c.json({ apagado: true }) : c.notFound())
  app.post('/api/livros/:id/leituras', async (c) => {
    const dados = novaLeitura.parse(await corpo(c))
    return await registrarLeitura(db, c.get('userId'), c.req.param('id'), dados) ? c.json({ salva: true }, 201) : c.notFound()
  })
  app.get('/api/livros/:id/capa', async (c) => {
    const imagem = await buscarCapa(db, c.get('userId'), c.req.param('id'))
    if (!imagem) return c.notFound()
    const bytes = Uint8Array.from(atob(imagem.slice(imagem.indexOf(',') + 1)), (letra) => letra.charCodeAt(0))
    // só no aparelho da pessoa; trocar a capa muda o endereço
    return c.body(bytes, 200, { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=604800', 'x-content-type-options': 'nosniff' })
  })
  app.put('/api/livros/:id/capa', async (c) => {
    const { imagem } = novaCapa.parse(await corpo(c))
    const versao = await guardarCapa(db, c.get('userId'), c.req.param('id'), imagem)
    return versao ? c.json({ capa: versao }) : c.notFound()
  })
  app.delete('/api/livros/:id/capa', async (c) =>
    await apagarCapa(db, c.get('userId'), c.req.param('id')) ? c.json({ capa: null }) : c.notFound())

  // separadas: o texto chega em segundos e o catálogo de capas às vezes demora
  app.post('/api/sugestoes/livro', async (c) => {
    const { nome } = nomeDeLivro.parse(await corpo(c))
    if (!(await podeTentar(db, `livro:${c.get('userId')}`, 15))) return c.json(muitas, 429)
    return c.json({ sugestao: await sugerirDados(chaveGemini, nome) })
  })
  app.post('/api/sugestoes/capa', async (c) => {
    const { nome } = nomeDeLivro.parse(await corpo(c))
    if (!(await podeTentar(db, `capa:${c.get('userId')}`, 15))) return c.json(muitas, 429)
    return c.json({ imagem: await sugerirCapa(nome) })
  })

  return app
}
