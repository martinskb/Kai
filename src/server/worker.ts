import { DurableObject, env } from 'cloudflare:workers'
import { hashPassword, verifyPassword } from 'better-auth/crypto'
import { criarApp } from './app'
import { criarAuth } from './auth'
import { abrirNuvem } from './db/nuvem'
import { lerEndereco } from './documento'
import { RegraInvalida } from './regras/questoes'

// o hash custa mais do que os 10 ms de processamento que o plano grátis dá ao Worker; o Durable Object tem mais folga
export class Senhas extends DurableObject {
  async hash(senha: string) { return hashPassword(senha) }
  async verify(dados: { hash: string; password: string }) { return verifyPassword(dados) }
}

// tirar o texto de um PDF também passa dos 10 ms; o erro volta como dado porque a chamada perde a classe dele
export class Leitor extends DurableObject {
  async ler(endereco: string): Promise<{ paginas: string[] } | { erro: string }> {
    try {
      return { paginas: await lerEndereco(endereco) }
    } catch (erro) {
      if (erro instanceof RegraInvalida) return { erro: erro.message }
      throw erro
    }
  }
}

// um por pessoa: segura as telas abertas dela e avisa quando um assistente muda algo. Dorme entre um aviso e outro
export class Avisos extends DurableObject {
  fetch() {
    const { 0: daTela, 1: daqui } = new WebSocketPair()
    this.ctx.acceptWebSocket(daqui)
    // responde ao pulso da tela sem acordar
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('.', '.'))
    return new Response(null, { status: 101, webSocket: daTela } as ResponseInit)
  }
  async avisar() {
    for (const tela of this.ctx.getWebSockets()) {
      try { tela.send('mudou') } catch { /* já fechou */ }
    }
  }
}

let app: ReturnType<typeof criarApp> | undefined

async function ligar() {
  const db = abrirNuvem(env.DATABASE_URL)
  const auth = criarAuth(db, {
    segredo: env.BETTER_AUTH_SECRET,
    baseURL: env.BASE_URL,
    senha: {
      hash: (senha) => env.SENHAS.getByName('unico').hash(senha),
      verify: (dados) => env.SENHAS.getByName('unico').verify(dados),
    },
  })
  // a biblioteca de login consulta o banco ao ligar
  await auth.$context
  return criarApp(db, auth, env.GEMINI_API_KEY, async (endereco) => {
    // um leitor por arquivo: um PDF pesado não prende os outros
    const lido = await env.LEITOR.getByName(crypto.randomUUID()).ler(endereco)
    if ('erro' in lido) throw new RegraInvalida(lido.erro)
    return lido.paginas
  }, {
    ouvir: (pessoa, pedido) => env.AVISOS.getByName(pessoa).fetch(pedido),
    avisar: (pessoa) => env.AVISOS.getByName(pessoa).avisar(),
  })
}

export default {
  async fetch(pedido: Request) {
    // só guarda depois de ligado: se quem abriu fechar a página no meio, a espera morre com o pedido e os seguintes ficariam presos nela
    return (app ??= await ligar()).fetch(pedido)
  },
}
