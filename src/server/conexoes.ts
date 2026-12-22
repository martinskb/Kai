import { and, eq, exists, gt, inArray, isNull, lt, notExists, or } from 'drizzle-orm'
import { appDoEndereco, type App } from '../apps'
import { oauthAccessToken, oauthClient, oauthConsent, oauthRefreshToken, user, type Db } from './db/schema'

async function embaralhar(token: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return Buffer.from(hash).toString('base64url')
}

/** Quem é a pessoa deste acesso, conferido a cada pedido: bloquear ou desconectar vale na hora. */
export async function pessoaDoAcesso(db: Db, cabecalho: string | undefined, recurso: string): Promise<{ id: string; app: App; admin: boolean } | null> {
  const token = /^Bearer ([A-Za-z0-9._~+/-]{1,200}=*)$/i.exec(cabecalho ?? '')?.[1]
  if (!token) return null
  const [achado] = await db.select({ id: user.id, admin: user.admin, resources: oauthAccessToken.resources, scopes: oauthAccessToken.scopes, enderecos: oauthClient.redirectUris })
    .from(oauthAccessToken).innerJoin(user, eq(user.id, oauthAccessToken.userId))
    .innerJoin(oauthClient, eq(oauthClient.clientId, oauthAccessToken.clientId))
    .where(and(
      eq(oauthAccessToken.token, await embaralhar(token)), gt(oauthAccessToken.expiresAt, new Date()), isNull(oauthAccessToken.revoked),
      eq(user.bloqueado, false), eq(user.trocarSenha, false),
      // um código pendente ou uma renovação no instante do corte ainda gera acesso; sem a permissão, ele não vale
      exists(db.select({ id: oauthConsent.id }).from(oauthConsent)
        .where(and(eq(oauthConsent.userId, oauthAccessToken.userId), eq(oauthConsent.clientId, oauthAccessToken.clientId)))),
    ))
  const app = achado?.enderecos.map(appDoEndereco)[0]
  return app && achado.resources?.includes(recurso) && achado.scopes.includes('estudos') ? { id: achado.id, app, admin: achado.admin } : null
}

/** Uma linha por aplicativo, mesmo que a pessoa tenha conectado mais de uma vez. */
export async function listarConexoes(db: Db, userId: string) {
  const temVivo = (t: typeof oauthRefreshToken | typeof oauthAccessToken) => exists(db.select({ id: t.id }).from(t)
    .where(and(eq(t.userId, userId), eq(t.clientId, oauthClient.clientId), isNull(t.revoked), gt(t.expiresAt, new Date()))))
  const vivos = await db.select({ id: oauthClient.clientId, nome: oauthClient.name, enderecos: oauthClient.redirectUris })
    .from(oauthClient).innerJoin(oauthConsent, and(eq(oauthConsent.clientId, oauthClient.clientId), eq(oauthConsent.userId, userId)))
    .where(or(temVivo(oauthRefreshToken), temVivo(oauthAccessToken)))
  const apps = new Map<App, { app: App; nome: string; ids: string[] }>()
  for (const c of vivos) {
    const app = appDoEndereco(c.enderecos[0]) ?? 'computador'
    const nome = app === 'claude' ? 'Claude' : app === 'chatgpt' ? 'ChatGPT' : c.nome?.slice(0, 60) || 'Aplicativo no computador'
    const junto = apps.get(app)
    if (junto) junto.ids.push(c.id)
    else apps.set(app, { app, nome, ids: [c.id] })
  }
  return [...apps.values()]
}

/** Sem `clientes`, corta todos. Os acessos caem junto com as chaves de renovação e o consentimento. */
export async function desconectar(db: Db, userId: string, clientes?: string[]): Promise<void> {
  for (const t of [oauthRefreshToken, oauthAccessToken, oauthConsent]) {
    await db.delete(t).where(and(eq(t.userId, userId), clientes && inArray(t.clientId, clientes)))
  }
}

/** Registros que ninguém chegou a autorizar não ficam no banco, nem os acessos vencidos. */
export async function limparRegistros(db: Db): Promise<void> {
  const umMes = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  await db.delete(oauthAccessToken).where(lt(oauthAccessToken.expiresAt, umMes))
  await db.delete(oauthClient).where(and(
    lt(oauthClient.createdAt, umMes),
    notExists(db.select({ id: oauthConsent.id }).from(oauthConsent).where(eq(oauthConsent.clientId, oauthClient.clientId))),
  ))
}
