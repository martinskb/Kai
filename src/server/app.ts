import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { z, ZodError } from 'zod'
import type { Auth } from './auth'
import type { Db } from './db/schema'
import { textoDoErro } from './log'
import { criarMateria, listarMaterias } from './regras/materias'
import { apagarFoto, buscarFoto, guardarFoto, novaFoto, resumoDaPessoa } from './regras/perfil'
import { atualizarQuestao, criarQuestao, listarQuestoes, novaQuestao, RegraInvalida } from './regras/questoes'
import { registrarTentativa, resumo } from './regras/tentativas'

const nomeDeMateria = z.object({ nome: z.string('Informe o nome da matéria.') }, 'Informe o nome da matéria.')
const falha = { erro: 'Algo deu errado. Tente de novo.' }
const semResposta = 'Informe a resposta, ou null para deixar em branco.'
const respostaDada = z.object({ resposta: z.string(semResposta).nullable() }, semResposta)

// exigir JSON impede que outro site grave em nome da pessoa com um formulário comum
async function corpo(c: Context): Promise<unknown> {
  if (!/^application\/json\s*(;|$)/i.test(c.req.header('content-type') ?? '')) {
    throw new RegraInvalida('Envie os dados em JSON.')
  }
  return c.req.json().catch(() => { throw new RegraInvalida('O corpo enviado não é um JSON válido.') })
}

export function criarApp(db: Db, auth: Auth) {
  const app = new Hono<{ Variables: { userId: string } }>()

  app.notFound((c) => c.json({ erro: 'Não encontrado.' }, 404))
  app.onError((erro, c) => {
    if (erro instanceof ZodError) return c.json({ erro: erro.issues[0].message }, 400)
    if (erro instanceof RegraInvalida) return c.json({ erro: erro.message }, 400)
    console.error(textoDoErro(erro))
    return c.json(falha, 500)
  })

  app.use('/api/*', bodyLimit({ maxSize: 1024 * 1024, onError: (c) => c.json({ erro: 'Envio grande demais.' }, 413) }))
  app.on(['GET', 'POST'], '/api/auth/*', async (c) => {
    const resposta = await auth.handler(c.req.raw)
    // a biblioteca responde 500 sem corpo
    return resposta.status >= 500 ? c.json(falha, 500) : resposta
  })

  app.use('/api/*', async (c, next) => {
    const sessao = await auth.api.getSession({ headers: c.req.raw.headers })
    if (!sessao) return c.json({ erro: 'Entre com seu usuário e senha.' }, 401)
    c.set('userId', sessao.user.id)
    await next()
  })
  for (const rota of ['/api/materias/:id/*', '/api/questoes/:id/*']) {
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
    const { resposta } = respostaDada.parse(await corpo(c))
    const correcao = await registrarTentativa(db, c.get('userId'), c.req.param('id'), resposta)
    return correcao ? c.json(correcao, 201) : c.notFound()
  })

  return app
}
