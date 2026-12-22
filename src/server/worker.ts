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

let app: ReturnType<typeof criarApp> | undefined

export default {
  fetch(pedido: Request) {
    if (!app) {
      const db = abrirNuvem(env.DATABASE_URL)
      app = criarApp(db, criarAuth(db, {
        segredo: env.BETTER_AUTH_SECRET,
        baseURL: env.BASE_URL,
        senha: {
          hash: (senha) => env.SENHAS.getByName('unico').hash(senha),
          verify: (dados) => env.SENHAS.getByName('unico').verify(dados),
        },
      }), env.GEMINI_API_KEY, async (endereco) => {
        // um leitor por arquivo: um PDF pesado não prende os outros
        const lido = await env.LEITOR.getByName(crypto.randomUUID()).ler(endereco)
        if ('erro' in lido) throw new RegraInvalida(lido.erro)
        return lido.paginas
      })
    }
    return app.fetch(pedido)
  },
}
