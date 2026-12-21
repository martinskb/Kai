import { DurableObject, env } from 'cloudflare:workers'
import { hashPassword, verifyPassword } from 'better-auth/crypto'
import { criarApp } from './app'
import { criarAuth } from './auth'
import { abrirNuvem } from './db/nuvem'

// o hash custa mais do que os 10 ms de processamento que o plano grátis dá ao Worker; o Durable Object tem mais folga
export class Senhas extends DurableObject {
  async hash(senha: string) { return hashPassword(senha) }
  async verify(dados: { hash: string; password: string }) { return verifyPassword(dados) }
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
      }), env.GEMINI_API_KEY)
    }
    return app.fetch(pedido)
  },
}
