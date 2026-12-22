import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { estudo, type Db } from '../db/schema'
import { listarMateriais } from './materiais'
import { listarMaterias, type capaEscolhida } from './materias'

export const nomeDeEstudo = z.object({
  nome: z.string('Informe o que você quer estudar.').trim().min(1, 'Informe o que você quer estudar.').max(120, 'O nome está comprido demais.'),
}, 'Informe o que você quer estudar.')

export const criarEstudo = async (db: Db, userId: string, nome: string) =>
  (await db.insert(estudo).values({ userId, nome }).returning({ id: estudo.id }))[0]

export const trocarCapaDoEstudo = async (db: Db, userId: string, id: string, capa: z.output<typeof capaEscolhida>): Promise<boolean> =>
  (await db.update(estudo).set(capa).where(and(eq(estudo.id, id), eq(estudo.userId, userId))).returning({ id: estudo.id })).length > 0

/** Tudo de uma vez, com o estudado por último na frente. */
export async function listarEstudos(db: Db, userId: string) {
  const [estudos, materias, materiais] = await Promise.all([
    db.select({ id: estudo.id, nome: estudo.nome, desenho: estudo.desenho, cor: estudo.cor, criadoEm: estudo.criadoEm }).from(estudo).where(eq(estudo.userId, userId)),
    listarMaterias(db, userId),
    listarMateriais(db, userId),
  ])
  return estudos.map(({ criadoEm, ...e }) => {
    const dentro = materias.filter((m) => m.estudoId === e.id)
    const mexidoEm = Math.max(criadoEm.getTime(), ...dentro.map((m) => m.respondidaEm?.getTime() ?? 0))
    return { ...e, mexidoEm, materias: dentro, materiais: materiais.filter((m) => m.estudoId === e.id) }
  }).sort((a, b) => b.mexidoEm - a.mexidoEm)
}
