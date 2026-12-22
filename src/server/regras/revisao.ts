import { and, asc, eq, getTableColumns, sql } from 'drizzle-orm'
import { z } from 'zod'
import { somarDias } from '../../cronograma'
import { COMO_FOI, proximoIntervalo, type ComoFoi } from '../../revisao'
import { estudo, materia, questao, revisao, type Db } from '../db/schema'
import { dataDe } from './cronograma'
import { questaoDaPessoa } from './questoes'

export const comoFoi = z.object({ como: z.enum(COMO_FOI, 'Diga como foi.'), intervalo: z.number().int().min(1) })

const noDia = (intervalo: number) => ({ intervalo, volta: somarDias(dataDe(new Date()), intervalo) })

/** Quem chama já conferiu que as questões são da pessoa. Errar de novo recomeça a contagem. */
export async function guardarErro(db: Db, questoes: string[]): Promise<void> {
  if (questoes.length === 0) return
  await db.insert(revisao).values(questoes.map((questaoId) => ({ questaoId, ...noDia(1) }))).onConflictDoUpdate({ target: revisao.questaoId, set: noDia(1) })
}

/** As fichas do estudo, da que volta antes à que volta depois. Nulo quando o estudo não é da pessoa. */
export async function fichasDoEstudo(db: Db, userId: string, estudoId: string) {
  const [[e], fichas] = await Promise.all([
    db.select({ nome: estudo.nome }).from(estudo).where(and(eq(estudo.id, estudoId), eq(estudo.userId, userId))),
    db.select({ ...getTableColumns(questao), intervalo: revisao.intervalo, volta: revisao.volta })
      .from(revisao).innerJoin(questao, eq(questao.id, revisao.questaoId)).innerJoin(materia, eq(materia.id, questao.materiaId))
      .where(and(eq(materia.userId, userId), eq(materia.estudoId, estudoId))).orderBy(asc(revisao.volta), asc(questao.id)),
  ])
  return e ? { nome: e.nome, hoje: dataDe(new Date()), fichas } : null
}

/** Quantas fichas cada estudo tem e quantas voltam até hoje. */
export const contarFichas = (db: Db, userId: string) =>
  db.select({
    estudoId: materia.estudoId, total: sql`count(*)`.mapWith(Number),
    hoje: sql`count(*) filter (where ${revisao.volta} <= ${dataDe(new Date())})`.mapWith(Number),
  }).from(revisao).innerJoin(questao, eq(questao.id, revisao.questaoId)).innerJoin(materia, eq(materia.id, questao.materiaId))
    .where(eq(materia.userId, userId)).groupBy(materia.estudoId)

/** `visto`: o intervalo que estava na tela; no reenvio ele já mudou, e a ficha não anda duas vezes. */
export async function revisar(db: Db, userId: string, questaoId: string, como: ComoFoi, visto: number): Promise<boolean> {
  if (!(await questaoDaPessoa(db, userId, questaoId))) return false
  await db.update(revisao).set(noDia(proximoIntervalo(como, visto))).where(and(eq(revisao.questaoId, questaoId), eq(revisao.intervalo, visto)))
  return true
}
