import { and, count, desc, eq, isNotNull, sql } from 'drizzle-orm'
import { z } from 'zod'
import { CORES, DESENHOS, type Cor, type Desenho } from '../../capas'
import { materia, questao, tentativa, type Db } from '../db/schema'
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

export const capaEscolhida = z.object({
  desenho: z.enum(DESENHOS, 'Esse desenho não existe.'), cor: z.enum(CORES, 'Essa cor não existe.'),
}, 'Escolha o desenho e a cor.')

export async function trocarCapa(db: Db, userId: string, id: string, capa: z.output<typeof capaEscolhida>): Promise<boolean> {
  return (await db.update(materia).set(capa).where(daPessoa(userId, id)).returning({ id: materia.id })).length > 0
}

/** `respondidas` e `certas` olham só a última resposta de cada questão, sem contar as em branco. */
export async function listarMaterias(
  db: Db, userId: string,
): Promise<{ id: string; nome: string; desenho: Desenho | null; cor: Cor | null; totalQuestoes: number; respondidas: number; certas: number }[]> {
  const ultima = db
    .selectDistinctOn([tentativa.questaoId], { questaoId: tentativa.questaoId, resposta: tentativa.resposta })
    .from(tentativa)
    .where(and(eq(tentativa.userId, userId), isNotNull(tentativa.resposta)))
    .orderBy(tentativa.questaoId, desc(tentativa.respondidaEm))
    .as('ultima')
  const linhas = await db
    .select({
      id: materia.id, nome: materia.nome, desenho: materia.desenho, cor: materia.cor, totalQuestoes: count(questao.id), respondidas: count(ultima.questaoId),
      certas: sql`count(*) filter (where ${ultima.resposta} = ${questao.gabarito})`.mapWith(Number),
    })
    .from(materia)
    .leftJoin(questao, eq(questao.materiaId, materia.id))
    .leftJoin(ultima, eq(ultima.questaoId, questao.id))
    .where(eq(materia.userId, userId))
    .groupBy(materia.id)
  // ordenado aqui porque a ordenação do banco depende do collation e erra os acentos
  return linhas.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}
