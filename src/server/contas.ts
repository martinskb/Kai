import { and, eq, exists, ne } from 'drizzle-orm'
import type { Auth } from './auth'
import { desconectar } from './conexoes'
import { account, session, user, type Db } from './db/schema'
import { RegraInvalida } from './regras/questoes'

// Passa por fora do cadastro (que é fechado), então a validação é feita aqui.
export function validarSenha(senha: string) {
  if (senha.length < 8 || senha.length > 128) throw new RegraInvalida('A senha precisa ter de 8 a 128 caracteres.')
}

const buscar = (ctx: Awaited<Auth['$context']>, username: string) =>
  ctx.adapter.findOne<{ id: string }>({ model: 'user', where: [{ field: 'username', value: username }] })

const credencial = (userId: string, password: string) =>
  ({ userId, accountId: userId, providerId: 'credential', password })

export async function criarConta(auth: Auth, usuario: string, senha: string, provisoria = false): Promise<string> {
  const nome = usuario.toLowerCase()
  if (!/^[a-z0-9_.]{3,30}$/.test(nome)) {
    throw new RegraInvalida('Usuário inválido: use de 3 a 30 letras sem acento, números, ponto ou _.')
  }
  validarSenha(senha)
  const ctx = await auth.$context
  if (await buscar(ctx, nome)) throw new RegraInvalida(`O usuário "${nome}" já existe.`)
  const hash = await ctx.password.hash(senha)
  const { id } = await ctx.internalAdapter.createUser({
    name: usuario,
    email: `${nome}@estudos.invalid`,
    username: nome,
    displayUsername: usuario,
    emailVerified: false,
    trocarSenha: provisoria,
  }, { method: 'admin' })
  await ctx.internalAdapter.linkAccount(credencial(id, hash))
  return id
}

export async function trocarSenha(db: Db, auth: Auth, usuario: string, senha: string): Promise<void> {
  validarSenha(senha)
  const ctx = await auth.$context
  const pessoa = await buscar(ctx, usuario.toLowerCase())
  if (!pessoa) throw new Error(`O usuário "${usuario}" não existe.`)
  const hash = await ctx.password.hash(senha)
  // sem transação, criarConta pode parar antes da senha; updatePassword não avisaria
  const contas = await ctx.internalAdapter.findAccounts(pessoa.id)
  if (contas.some((c) => c.providerId === 'credential')) await ctx.internalAdapter.updatePassword(pessoa.id, hash)
  else await ctx.internalAdapter.linkAccount(credencial(pessoa.id, hash))
  await ctx.internalAdapter.deleteUserSessions(pessoa.id)
  await desconectar(db, pessoa.id)
}

/** Troca feita pela própria pessoa; a sessão em uso continua e as outras caem. */
export async function mudarPropriaSenha(
  db: Db, auth: Auth, { userId, sessaoId }: { userId: string; sessaoId: string }, atual: string, nova: string,
): Promise<void> {
  validarSenha(nova)
  // o hash ignora diferenças de largura e composição dos caracteres
  if (nova.normalize('NFKC') === atual.normalize('NFKC')) throw new RegraInvalida('A senha nova precisa ser diferente da atual.')
  const { password } = await auth.$context
  const daPessoa = and(eq(account.userId, userId), eq(account.providerId, 'credential'))
  const [conta] = await db.select({ hash: account.password }).from(account).where(daPessoa)
  const incorreta = new RegraInvalida('A senha atual está incorreta.')
  if (!conta?.hash || !(await password.verify({ hash: conta.hash, password: atual }))) throw incorreta
  const hash = await password.hash(nova)
  // só vale sobre a senha conferida: quem administra pode ter gerado outra neste meio-tempo
  const trocadas = await db.update(account).set({ password: hash }).where(and(daPessoa, eq(account.password, conta.hash))).returning({ id: account.id })
  if (trocadas.length === 0) throw incorreta
  await db.update(user).set({ trocarSenha: false }).where(and(
    eq(user.id, userId),
    exists(db.select({ id: account.id }).from(account).where(and(daPessoa, eq(account.password, hash)))),
  ))
  await db.delete(session).where(and(eq(session.userId, userId), ne(session.id, sessaoId)))
  await desconectar(db, userId)
}
