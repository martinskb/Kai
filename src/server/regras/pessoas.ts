import { and, count, eq, exists, or, sql } from 'drizzle-orm'
import type { Auth } from '../auth'
import { desconectar } from '../conexoes'
import { criarConta, trocarSenha } from '../contas'
import { foto, materia, questao, session, tentativa, user, type Db } from '../db/schema'

// 32 sinais, sem l, o, 0 e 1: cada byte sorteia um deles sem favorecer nenhum
const SINAIS = 'abcdefghijkmnpqrstuvwxyz23456789'
const sortearSenha = () =>
  [...crypto.getRandomValues(new Uint8Array(12))].map((b) => SINAIS[b % 32]).join('').replace(/(.{4})(?=.)/g, '$1-')

/** Só o combinado com quem usa: nada de conteúdo, e-mail interno ou desempenho por matéria. */
export async function listarPessoas(db: Db) {
  const materias = db.select({ userId: materia.userId, total: count().as('materias') })
    .from(materia).groupBy(materia.userId).as('m')
  const questoes = db.select({ userId: materia.userId, total: count().as('questoes') })
    .from(questao).innerJoin(materia, eq(materia.id, questao.materiaId)).groupBy(materia.userId).as('q')
  const respostas = db.select({
    userId: tentativa.userId,
    total: sql<number>`count(${tentativa.resposta})`.as('respostas'),
    acertos: sql<number>`count(*) filter (where ${tentativa.resposta} = ${questao.gabarito})`.as('acertos'),
  }).from(tentativa).innerJoin(questao, eq(questao.id, tentativa.questaoId)).groupBy(tentativa.userId).as('r')
  const numero = (coluna: unknown) => sql`coalesce(${coluna}, 0)`.mapWith(Number)
  return db.select({
    id: user.id, usuario: user.username, admin: user.admin, bloqueado: user.bloqueado, trocarSenha: user.trocarSenha,
    temFoto: exists(db.select({ um: sql`1` }).from(foto).where(eq(foto.userId, user.id))).mapWith(Boolean), criadaEm: user.createdAt, ultimoAcesso: user.ultimoAcesso,
    materias: numero(materias.total), questoes: numero(questoes.total),
    respostas: numero(respostas.total), acertos: numero(respostas.acertos),
  }).from(user)
    .leftJoin(materias, eq(materias.userId, user.id))
    .leftJoin(questoes, eq(questoes.userId, user.id))
    .leftJoin(respostas, eq(respostas.userId, user.id))
    .orderBy(user.createdAt)
}

export async function criarPessoa(auth: Auth, usuario: string): Promise<{ usuario: string; senha: string }> {
  const senha = sortearSenha()
  await criarConta(auth, usuario, senha, true)
  return { usuario: usuario.toLowerCase(), senha }
}

// quem administra não é alvo das ações da tela, nem por engano
const alvo = (id: string) => and(eq(user.id, id), eq(user.admin, false))

/** A conta em que o assistente de quem administra vai mexer: a própria ou a de alguém que não administra. */
export async function contaDe(db: Db, quem: string, usuario: string): Promise<string | undefined> {
  const [achada] = await db.select({ id: user.id }).from(user).where(and(eq(user.username, usuario.trim().toLowerCase()), or(eq(user.id, quem), eq(user.admin, false))))
  return achada?.id
}

export async function gerarSenha(db: Db, auth: Auth, id: string): Promise<{ usuario: string; senha: string } | null> {
  // a marca vem antes: se algo falhar no meio, a senha provisória nunca vira definitiva
  const [pessoa] = await db.update(user).set({ trocarSenha: true }).where(alvo(id)).returning({ usuario: user.username })
  if (!pessoa?.usuario) return null
  const senha = sortearSenha()
  await trocarSenha(db, auth, pessoa.usuario, senha)
  // uma troca que a pessoa fazia neste instante pode ter tirado a marca
  await db.update(user).set({ trocarSenha: true }).where(alvo(id))
  return { usuario: pessoa.usuario, senha }
}

export async function bloquear(db: Db, id: string, bloqueado: boolean): Promise<{ bloqueado: boolean } | null> {
  const [pessoa] = await db.update(user).set({ bloqueado }).where(alvo(id)).returning({ bloqueado: user.bloqueado })
  if (!pessoa) return null
  // também ao desbloquear: uma sessão aberta no instante do bloqueio não volta a valer
  await db.delete(session).where(eq(session.userId, id))
  await desconectar(db, id)
  return pessoa
}

/** Leva junto tudo o que é da pessoa: o banco apaga em cascata, inclusive sessões e assistentes conectados. */
export async function excluirPessoa(db: Db, id: string): Promise<boolean> {
  return (await db.delete(user).where(alvo(id)).returning({ id: user.id })).length > 0
}

/** Só uma conta administra por vez. */
export async function tornarAdmin(db: Db, usuario: string): Promise<void> {
  const nome = usuario.toLowerCase()
  const [existe] = await db.select({ id: user.id }).from(user).where(eq(user.username, nome))
  if (!existe) throw new Error(`O usuário "${nome}" não existe.`)
  await db.update(user).set({ admin: sql`${user.username} = ${nome}` })
}
