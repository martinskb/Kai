import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { username } from 'better-auth/plugins'
import * as schema from './db/schema'
import { limparErro, textoDoErro } from './log'

export function criarAuth(db: schema.Db, opcoes: { segredo: string; baseURL: string }) {
  return betterAuth({
    secret: opcoes.segredo,
    baseURL: opcoes.baseURL,
    database: drizzleAdapter(db, { provider: 'pg', schema }),
    emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 10 },
    // as duas primeiras revelam quais usuários existem; a última separaria o usuário do e-mail interno
    disabledPaths: ['/sign-up/email', '/is-username-available', '/update-user'],
    plugins: [username()],
    // o registro padrão da biblioteca imprime o erro inteiro
    logger: {
      log: (nivel, mensagem, ...args) => console[nivel](`[Better Auth] ${[mensagem, ...args].map(textoDoErro).join(' ')}`),
    },
    // o roteador ainda dá console.error no objeto, depois deste gancho e sem passar pelo logger
    onAPIError: { onError: limparErro },
  })
}

export type Auth = ReturnType<typeof criarAuth>
