import { and, asc, eq, getTableColumns, inArray, sql } from 'drizzle-orm'
import { z } from 'zod'
import { somarDias } from '../../cronograma'
import type { App } from '../../apps'
import { COMO_FOI, proximoIntervalo, type ComoFoi } from '../../revisao'
import { estudo, ficha, materia, questao, revisao, type Db } from '../db/schema'
import { dataDe } from './cronograma'
import { materiaExiste } from './materias'
import { questaoDaPessoa } from './questoes'

export const comoFoi = z.object({ como: z.enum(COMO_FOI, 'Diga como foi.'), intervalo: z.number().int().min(1) })

const lado = (qual: string, maximo: number) => z.string(`Escreva a ${qual}.`).trim().min(1, `Escreva a ${qual}.`).max(maximo, `A ${qual} pode ter até ${maximo} letras.`).transform((t) => t.replaceAll('\0', ''))
export const novaFicha = z.object({ materia: z.guid('Escolha a matéria.'), frente: lado('pergunta', 1000), verso: lado('resposta', 5000) }, 'Confira a ficha.')

const noDia = (intervalo: number) => ({ intervalo, volta: somarDias(dataDe(new Date()), intervalo) })

/** Quem chama já conferiu que as questões são da pessoa. Errar de novo recomeça a contagem. */
export async function guardarErro(db: Db, questoes: string[]): Promise<void> {
  if (questoes.length === 0) return
  await db.insert(revisao).values(questoes.map((questaoId) => ({ questaoId, ...noDia(1) }))).onConflictDoUpdate({ target: revisao.questaoId, set: noDia(1) })
}

/** As fichas do estudo, da que volta antes à que volta depois. Nulo quando o estudo não é da pessoa. */
export async function fichasDoEstudo(db: Db, userId: string, estudoId: string) {
  const [[e], erros, proprias] = await Promise.all([
    db.select({ nome: estudo.nome }).from(estudo).where(and(eq(estudo.id, estudoId), eq(estudo.userId, userId))),
    db.select({ ...getTableColumns(questao), intervalo: revisao.intervalo, volta: revisao.volta })
      .from(revisao).innerJoin(questao, eq(questao.id, revisao.questaoId)).innerJoin(materia, eq(materia.id, questao.materiaId))
      .where(and(eq(materia.userId, userId), eq(materia.estudoId, estudoId))).orderBy(asc(revisao.volta), asc(questao.id)),
    db.select(getTableColumns(ficha)).from(ficha).innerJoin(materia, eq(materia.id, ficha.materiaId))
      .where(and(eq(materia.userId, userId), eq(materia.estudoId, estudoId))).orderBy(asc(ficha.volta), asc(ficha.id)),
  ])
  if (!e) return null
  const fichas = [
    ...erros.map((q) => ({ ...q, propria: false })),
    ...proprias.map(({ frente, verso, ...f }) => ({ ...f, propria: true, tipo: null, enunciado: frente, alternativas: null, gabarito: null, explicacao: verso })),
  ].sort((a, b) => (a.volta < b.volta ? -1 : a.volta > b.volta ? 1 : 0))
  return { nome: e.nome, hoje: dataDe(new Date()), fichas }
}

/** Quantas fichas cada estudo tem e quantas voltam até hoje. */
export async function contarFichas(db: Db, userId: string) {
  const contas = await Promise.all([contarErros(db, userId), contarProprias(db, userId)])
  const porEstudo = new Map<string, { estudoId: string; total: number; hoje: number }>()
  for (const { estudoId, total, hoje } of contas.flat()) {
    const antes = porEstudo.get(estudoId)
    porEstudo.set(estudoId, { estudoId, total: total + (antes?.total ?? 0), hoje: hoje + (antes?.hoje ?? 0) })
  }
  return [...porEstudo.values()]
}

const contarProprias = (db: Db, userId: string) =>
  db.select({
    estudoId: materia.estudoId, total: sql`count(*)`.mapWith(Number),
    hoje: sql`count(*) filter (where ${ficha.volta} <= ${dataDe(new Date())})`.mapWith(Number),
  }).from(ficha).innerJoin(materia, eq(materia.id, ficha.materiaId)).where(eq(materia.userId, userId)).groupBy(materia.estudoId)

const contarErros = (db: Db, userId: string) =>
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

const minha = (db: Db, userId: string, id: string) =>
  and(eq(ficha.id, id), inArray(ficha.materiaId, db.select({ id: materia.id }).from(materia).where(eq(materia.userId, userId))))

/** Nulo quando a matéria não é da pessoa. */
export async function criarFichas(db: Db, userId: string, materiaId: string, fichas: { frente: string; verso: string }[], origem: App | null = null) {
  if (!(await materiaExiste(db, userId, materiaId))) return null
  return db.insert(ficha).values(fichas.map(({ frente, verso }) => ({ materiaId, frente, verso, origem, ...noDia(1) }))).returning({ id: ficha.id })
}

export async function buscarFicha(db: Db, userId: string, id: string) {
  const [achada] = await db.select().from(ficha).where(minha(db, userId, id))
  return achada
}

/** Mudar o texto não mexe em quando ela volta. */
export async function editarFicha(db: Db, userId: string, id: string, { materia: materiaId, frente, verso }: z.output<typeof novaFicha>): Promise<boolean> {
  if (!(await materiaExiste(db, userId, materiaId))) return false
  return (await db.update(ficha).set({ materiaId, frente, verso }).where(minha(db, userId, id)).returning({ id: ficha.id })).length > 0
}

export const apagarFicha = async (db: Db, userId: string, id: string): Promise<boolean> =>
  (await db.delete(ficha).where(minha(db, userId, id)).returning({ id: ficha.id })).length > 0

/** Igual a `revisar`, para as escritas pela pessoa. */
export async function revisarFicha(db: Db, userId: string, id: string, como: ComoFoi, visto: number): Promise<boolean> {
  const [achada] = await db.select({ id: ficha.id }).from(ficha).where(minha(db, userId, id))
  if (!achada) return false
  await db.update(ficha).set(noDia(proximoIntervalo(como, visto))).where(and(eq(ficha.id, id), eq(ficha.intervalo, visto)))
  return true
}
