import { and, asc, eq, ne } from 'drizzle-orm'
import { z } from 'zod'
import { conteudo, estudo, materia, material, type Db } from '../db/schema'
import { listarMateriais } from './materiais'
import { listarMaterias, type capaEscolhida } from './materias'

export const nomeDeEstudo = z.object({
  nome: z.string('Informe o que você quer estudar.').trim().min(1, 'Informe o que você quer estudar.').max(120, 'O nome está comprido demais.'),
}, 'Informe o que você quer estudar.')

export const criarEstudo = async (db: Db, userId: string, nome: string) =>
  (await db.insert(estudo).values({ userId, nome }).returning({ id: estudo.id }))[0]

const daPessoa = (userId: string, id: string) => and(eq(estudo.id, id), eq(estudo.userId, userId))

export const renomearEstudo = async (db: Db, userId: string, id: string, nome: string): Promise<boolean> =>
  (await db.update(estudo).set({ nome }).where(daPessoa(userId, id)).returning({ id: estudo.id })).length > 0

/** Leva junto matérias, questões, respostas e PDFs do estudo. */
export const apagarEstudo = async (db: Db, userId: string, id: string): Promise<boolean> =>
  (await db.delete(estudo).where(daPessoa(userId, id)).returning({ id: estudo.id })).length > 0

export const trocarCapaDoEstudo = async (db: Db, userId: string, id: string, capa: z.output<typeof capaEscolhida>): Promise<boolean> =>
  (await db.update(estudo).set(capa).where(daPessoa(userId, id)).returning({ id: estudo.id })).length > 0

type Leitura = { estudoId: string; materiaId: string | null; rota: string; lidoEm: Date | null }
/** A última leitura aberta; sem nenhuma, a primeira da matéria em que mais falta acertar. */
function paraLer(leituras: Leitura[], materias: { id: string; totalQuestoes: number; certas: number }[]): string | null {
  const lidas = leituras.filter((l) => l.lidoEm).sort((a, b) => +b.lidoEm! - +a.lidoEm!)
  if (lidas.length) return lidas[0].rota
  const ordem = materias.toSorted((a, b) => (b.totalQuestoes - b.certas) - (a.totalQuestoes - a.certas))
  for (const m of ordem) {
    const primeira = leituras.find((l) => l.materiaId === m.id)
    if (primeira) return primeira.rota
  }
  return null
}

/** Tudo de uma vez, com o estudado por último na frente. */
export async function listarEstudos(db: Db, userId: string) {
  const [estudos, materias, materiais, textos, paginas] = await Promise.all([
    db.select({ id: estudo.id, nome: estudo.nome, desenho: estudo.desenho, cor: estudo.cor, trilha: estudo.trilha, criadoEm: estudo.criadoEm }).from(estudo).where(eq(estudo.userId, userId)),
    listarMaterias(db, userId),
    listarMateriais(db, userId),
    db.select({ id: conteudo.id, materiaId: conteudo.materiaId, estudoId: materia.estudoId, lidoEm: conteudo.lidoEm }).from(conteudo)
      .innerJoin(materia, eq(materia.id, conteudo.materiaId)).where(and(eq(materia.userId, userId), ne(conteudo.texto, ''))).orderBy(asc(conteudo.criadoEm)),
    db.select({ id: material.id, lidoEm: material.lidoEm, paginaLida: material.paginaLida }).from(material).where(eq(material.userId, userId)),
  ])
  const leituras: Leitura[] = [
    ...textos.map((t) => ({ ...t, rota: `/materias/${t.materiaId}/ler/${t.id}` })),
    // o edital se consulta, não se estuda
    ...materiais.filter((m) => m.paginas > 0 && !/edital/i.test(m.titulo)).map((m) => {
      const lido = paginas.find((p) => p.id === m.id)
      return { estudoId: m.estudoId, materiaId: m.materiaId, lidoEm: lido?.lidoEm ?? null, rota: `/materiais/${m.id}?pagina=${lido?.paginaLida ?? 1}` }
    }),
  ]
  return estudos.map(({ criadoEm, trilha, ...e }) => {
    const dentro = materias.filter((m) => m.estudoId === e.id)
    const doEstudo = leituras.filter((l) => l.estudoId === e.id)
    const mexidoEm = Math.max(criadoEm.getTime(), ...doEstudo.map((l) => l.lidoEm?.getTime() ?? 0), ...dentro.map((m) => m.respondidaEm?.getTime() ?? 0))
    const etapas = trilha?.etapas.filter((x) => dentro.some((m) => m.id === x.materia)) ?? []
    return { ...e, ler: paraLer(doEstudo, dentro), trilha: { total: etapas.length, feitas: etapas.filter((x) => x.feitaEm).length, proxima: etapas.find((x) => !x.feitaEm)?.titulo ?? null }, mexidoEm, materias: dentro, materiais: materiais.filter((m) => m.estudoId === e.id) }
  }).sort((a, b) => b.mexidoEm - a.mexidoEm)
}
