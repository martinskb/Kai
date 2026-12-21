import type { Auth } from './auth'

// Passa por fora do cadastro (que é fechado), então a validação é feita aqui.
export function validarSenha(senha: string) {
  if (senha.length < 8 || senha.length > 128) throw new Error('A senha precisa ter de 8 a 128 caracteres.')
}

const buscar = (ctx: Awaited<Auth['$context']>, username: string) =>
  ctx.adapter.findOne<{ id: string }>({ model: 'user', where: [{ field: 'username', value: username }] })

const credencial = (userId: string, password: string) =>
  ({ userId, accountId: userId, providerId: 'credential', password })

export async function criarConta(auth: Auth, usuario: string, senha: string): Promise<string> {
  const nome = usuario.toLowerCase()
  if (!/^[a-z0-9_.]{3,30}$/.test(nome)) {
    throw new Error('Usuário inválido: use de 3 a 30 letras sem acento, números, ponto ou _.')
  }
  validarSenha(senha)
  const ctx = await auth.$context
  if (await buscar(ctx, nome)) throw new Error(`O usuário "${nome}" já existe. Para definir a senha dele: npm run conta -- senha ${nome}`)
  const hash = await ctx.password.hash(senha)
  const { id } = await ctx.internalAdapter.createUser({
    name: usuario,
    email: `${nome}@estudos.invalid`,
    username: nome,
    displayUsername: usuario,
    emailVerified: false,
  }, { method: 'admin' })
  await ctx.internalAdapter.linkAccount(credencial(id, hash))
  return id
}

export async function trocarSenha(auth: Auth, usuario: string, senha: string): Promise<void> {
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
}
