import { and, eq, sql } from 'drizzle-orm'
import { questao, tentativa, type Db } from '../db/schema'
import { materiaExiste } from './materias'
import { opcoes, questaoDaPessoa, RegraInvalida } from './questoes'

export async function registrarTentativa(
  db: Db, userId: string, questaoId: string, resposta: string | null,
): Promise<{ acertou: boolean | null; gabarito: string; explicacao: string | null } | null> {
  const q = await questaoDaPessoa(db, userId, questaoId)
  if (!q) return null
  if (resposta !== null && !opcoes(q).includes(resposta)) {
    throw new RegraInvalida('Essa resposta não existe nesta questão.')
  }
  await db.insert(tentativa).values({ userId, questaoId, resposta })
  return { acertou: resposta === null ? null : resposta === q.gabarito, gabarito: q.gabarito, explicacao: q.explicacao }
}

const contar = (filtro: ReturnType<typeof sql>) => sql`count(*) filter (where ${filtro})`.mapWith(Number)

export async function resumo(
  db: Db, userId: string, materiaId: string,
): Promise<{ acertos: number; erros: number; emBranco: number } | null> {
  if (!(await materiaExiste(db, userId, materiaId))) return null
  const [total] = await db
    .select({
      acertos: contar(sql`${tentativa.resposta} = ${questao.gabarito}`),
      erros: contar(sql`${tentativa.resposta} <> ${questao.gabarito}`),
      emBranco: contar(sql`${tentativa.resposta} is null`),
    })
    .from(tentativa)
    .innerJoin(questao, eq(questao.id, tentativa.questaoId))
    .where(and(eq(tentativa.userId, userId), eq(questao.materiaId, materiaId)))
  return total
}
