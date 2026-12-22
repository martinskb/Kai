import { and, asc, eq } from 'drizzle-orm'
import { z } from 'zod'
import type { App } from '../../apps'
import { type Db, objetivo } from '../db/schema'

const numero = z.number('Confira os números.').int('Use números inteiros.').max(1_000_000_000, 'Esse número é grande demais.')
/** Um objetivo sem meta em número é "0 de 1": feito ou não. */
export const novoObjetivo = z.object({
  texto: z.string('Escreva o objetivo.').trim().min(1, 'Escreva o objetivo.').max(160, 'Encurte para até 160 letras.'),
  ate: z.iso.date('Confira a data.').nullable().default(null),
  feito: numero.min(0, 'Confira os números.').default(0),
  total: numero.min(1, 'A meta começa em 1.').default(1),
}, 'Confira o objetivo.')

const campos = { id: objetivo.id, texto: objetivo.texto, ate: objetivo.ate, feito: objetivo.feito, total: objetivo.total, origem: objetivo.origem }
const meu = (userId: string, id: string) => and(eq(objetivo.id, id), eq(objetivo.userId, userId))

export async function listarObjetivos(db: Db, userId: string) {
  const todos = await db.select(campos).from(objetivo).where(eq(objetivo.userId, userId)).orderBy(asc(objetivo.criadoEm))
  // os que faltam na frente, o prazo mais perto primeiro; sem prazo, na ordem em que foram escritos
  const chave = (o: (typeof todos)[number]) => `${o.feito >= o.total ? 1 : 0}${o.ate ?? '9999'}`
  return todos.sort((a, b) => (chave(a) < chave(b) ? -1 : chave(a) > chave(b) ? 1 : 0))
}

export async function criarObjetivo(db: Db, userId: string, novo: z.output<typeof novoObjetivo>, origem: App | null = null) {
  const [feito] = await db.insert(objetivo).values({ userId, ...novo, origem }).returning(campos)
  return feito
}

export const buscarObjetivo = async (db: Db, userId: string, id: string) =>
  (await db.select(campos).from(objetivo).where(meu(userId, id)))[0]

export const editarObjetivo = async (db: Db, userId: string, id: string, novo: z.output<typeof novoObjetivo>) =>
  (await db.update(objetivo).set(novo).where(meu(userId, id)).returning(campos))[0]

export const apagarObjetivo = async (db: Db, userId: string, id: string): Promise<boolean> =>
  (await db.delete(objetivo).where(meu(userId, id)).returning({ id: objetivo.id })).length > 0
