import { eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { lerTom } from '../../tons'
import { foto, questao, tentativa, user, type Db } from '../db/schema'

const invalida = 'Envie uma foto JPEG de até 100 KB.'
// "/9j/" é o começo de todo JPEG em base64; o navegador já manda a foto reduzida
export const novaFoto = z.object({
  imagem: z.string(invalida).max(140_000, invalida).regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/, invalida),
}, invalida)

export async function buscarFoto(db: Db, userId: string): Promise<string | null> {
  const [linha] = await db.select({ imagem: foto.imagem }).from(foto).where(eq(foto.userId, userId))
  return linha?.imagem ?? null
}

export async function guardarFoto(db: Db, userId: string, imagem: string): Promise<void> {
  await db.insert(foto).values({ userId, imagem }).onConflictDoUpdate({ target: foto.userId, set: { imagem } })
}

export async function apagarFoto(db: Db, userId: string): Promise<void> {
  await db.delete(foto).where(eq(foto.userId, userId))
}

export const novoTom = z.object({ tom: z.string().refine((tom) => lerTom(tom) !== null, 'Escolha uma cor da roda.') }, 'Escolha uma cor da roda.')

export async function guardarTom(db: Db, userId: string, tom: string): Promise<void> {
  await db.update(user).set({ tom }).where(eq(user.id, userId))
}

/** Respostas em branco não contam. */
export async function resumoDaPessoa(db: Db, userId: string): Promise<{ respostas: number; acertos: number; dias: number }> {
  const [total] = await db
    .select({
      respostas: sql`count(${tentativa.resposta})`.mapWith(Number),
      acertos: sql`count(*) filter (where ${tentativa.resposta} = ${questao.gabarito})`.mapWith(Number),
      dias: sql`count(distinct (${tentativa.respondidaEm} at time zone 'America/Sao_Paulo')::date) filter (where ${tentativa.resposta} is not null)`.mapWith(Number),
    })
    .from(tentativa)
    .innerJoin(questao, eq(questao.id, tentativa.questaoId))
    .where(eq(tentativa.userId, userId))
  return total
}
