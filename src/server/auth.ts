import { oauthProvider } from '@better-auth/oauth-provider'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { APIError } from 'better-auth/api'
import { username } from 'better-auth/plugins'
import { eq } from 'drizzle-orm'
import { appDoEndereco } from '../apps'
import * as schema from './db/schema'
import { limparErro, textoDoErro } from './log'

/** O endereço que o Claude e o ChatGPT usam, e o único lugar onde os acessos deles valem. */
export const enderecoDoMcp = (baseURL: string) => `${baseURL}/mcp`

export function criarAuth(db: schema.Db, opcoes: {
  segredo: string; baseURL: string
  /** Na Cloudflare o hash roda fora do Worker; sem isto, vale o da biblioteca. */
  senha?: { hash: (senha: string) => Promise<string>; verify: (dados: { hash: string; password: string }) => Promise<boolean> }
}) {
  return betterAuth({
    secret: opcoes.segredo,
    baseURL: opcoes.baseURL,
    database: drizzleAdapter(db, { provider: 'pg', schema }),
    emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 8, password: opcoes.senha },
    // app.ts já só abre as rotas que usa; aqui é a segunda trava para as que revelam contas ou usam o e-mail interno
    disabledPaths: ['/sign-up/email', '/sign-in/email', '/is-username-available', '/update-user'],
    user: {
      additionalFields: {
        admin: { type: 'boolean', input: false, defaultValue: false },
        bloqueado: { type: 'boolean', input: false, defaultValue: false },
        trocarSenha: { type: 'boolean', input: false, defaultValue: false },
        ultimoAcesso: { type: 'date', input: false, required: false },
        tom: { type: 'string', input: false, defaultValue: 'vinho' },
      },
    },
    databaseHooks: {
      session: {
        create: {
          // só chega aqui quem acertou a senha
          async before(sessao) {
            const [pessoa] = await db.select({ bloqueado: schema.user.bloqueado }).from(schema.user).where(eq(schema.user.id, sessao.userId))
            if (!pessoa || pessoa.bloqueado) throw new APIError('FORBIDDEN', { message: 'Conta bloqueada.' })
          },
        },
      },
    },
    // o limite de tentativas é o de limite.ts, que também conta por usuário
    rateLimit: { enabled: false },
    advanced: { ipAddress: { disableIpTracking: true } },
    plugins: [username(), oauthProvider({
      loginPage: '/conectar',
      consentPage: '/conectar',
      scopes: ['estudos', 'offline_access'],
      // acesso guardado no banco, não assinado: cortar vale na hora
      disableJwtPlugin: true,
      resources: [enderecoDoMcp(opcoes.baseURL)],
      clientRegistrationDefaultResources: [enderecoDoMcp(opcoes.baseURL)],
      // os assistentes se registram sozinhos; app.ts só deixa passar os endereços conhecidos
      allowDynamicClientRegistration: true,
      allowUnauthenticatedClientRegistration: true,
      clientRegistrationDefaultApplicationType: 'infer',
      validateRedirectUri: (endereco, _registrados, confere) => confere && appDoEndereco(endereco) !== null,
      // quem administra o Kai também não mexe nos aplicativos por estas rotas
      clientPrivileges: () => false,
      resourcePrivileges: () => false,
    })],
    // o registro padrão da biblioteca imprime o erro inteiro
    logger: {
      log: (nivel, mensagem, ...args) => console[nivel](`[Better Auth] ${[mensagem, ...args].map(textoDoErro).join(' ')}`),
    },
    // o roteador ainda dá console.error no objeto, depois deste gancho e sem passar pelo logger
    onAPIError: { onError: limparErro },
  })
}

export type Auth = ReturnType<typeof criarAuth>
