import { and, count, eq } from 'drizzle-orm'
import { materia, questao, type Db } from '../db/schema'
import { RegraInvalida } from './questoes'

export type Materia = typeof materia.$inferSelect

export const daPessoa = (userId: string, materiaId: string) =>
  and(eq(materia.id, materiaId), eq(materia.userId, userId))

export async function materiaExiste(db: Db, userId: string, materiaId: string): Promise<boolean> {
  const linhas = await db.select({ id: materia.id }).from(materia).where(daPessoa(userId, materiaId))
  return linhas.length > 0
}

export async function criarMateria(db: Db, userId: string, nome: string): Promise<Materia> {
  const limpo = nome.trim()
  if (!limpo || limpo.length > 120) throw new RegraInvalida('O nome da matéria precisa ter de 1 a 120 caracteres.')
  const [nova] = await db.insert(materia).values({ userId, nome: limpo }).returning()
  return nova
}

export async function listarMaterias(db: Db, userId: string): Promise<{ id: string; nome: string; totalQuestoes: number }[]> {
  const linhas = await db
    .select({ id: materia.id, nome: materia.nome, totalQuestoes: count(questao.id) })
    .from(materia)
    .leftJoin(questao, eq(questao.materiaId, materia.id))
    .where(eq(materia.userId, userId))
    .groupBy(materia.id)
  // ordenado aqui porque a ordenação do banco depende do collation e erra os acentos
  return linhas.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}
