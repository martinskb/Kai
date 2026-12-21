import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { username } from 'better-auth/plugins'
import * as schema from './db/schema'

export function criarAuth(db: schema.Db, opcoes: { segredo: string; baseURL: string }) {
  return betterAuth({
    secret: opcoes.segredo,
    baseURL: opcoes.baseURL,
    database: drizzleAdapter(db, { provider: 'pg', schema }),
    emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 10 },
    // as duas primeiras revelam quais usuários existem; a última separaria o usuário do e-mail interno
    disabledPaths: ['/sign-up/email', '/is-username-available', '/update-user'],
    plugins: [username()],
  })
}

export type Auth = ReturnType<typeof criarAuth>
