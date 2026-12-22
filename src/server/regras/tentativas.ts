import { and, eq, sql } from 'drizzle-orm'
import { questao, tentativa, type Db } from '../db/schema'
import { materiaExiste } from './materias'
import { guardarErro } from './revisao'
import { opcoes, questaoDaPessoa, RegraInvalida, type Questao } from './questoes'

export async function registrarTentativa(
  db: Db, userId: string, questaoId: string, resposta: string | null, id: string = crypto.randomUUID(),
): Promise<{ resposta: string | null; acertou: boolean | null; gabarito: string; explicacao: string | null; questao: Questao } | null> {
  const q = await questaoDaPessoa(db, userId, questaoId)
  if (!q) return null
  if (resposta !== null && !opcoes(q).includes(resposta)) {
    throw new RegraInvalida('Essa resposta não existe nesta questão.')
  }
  const novas = await db.insert(tentativa).values({ id, userId, questaoId, resposta }).onConflictDoNothing().returning()
  if (novas.length === 0) {
    // reenvio depois de uma queda: vale a resposta que já estava gravada
    const [gravada] = await db.select().from(tentativa)
      .where(and(eq(tentativa.id, id), eq(tentativa.userId, userId), eq(tentativa.questaoId, questaoId)))
    if (!gravada) return null
    resposta = gravada.resposta
  }
  if (resposta !== q.gabarito) await guardarErro(db, [questaoId])
  return { resposta, acertou: resposta === null ? null : resposta === q.gabarito, gabarito: q.gabarito, explicacao: q.explicacao, questao: q }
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
