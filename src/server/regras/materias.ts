import { and, count, desc, eq, isNotNull, max, sql } from 'drizzle-orm'
import { z } from 'zod'
import { CORES, DESENHOS, type Cor, type Desenho } from '../../capas'
import { conteudo, estudo, ficha, materia, material, questao, tentativa, type Db } from '../db/schema'
import { RegraInvalida } from './questoes'

export type Materia = typeof materia.$inferSelect

export const daPessoa = (userId: string, materiaId: string) =>
  and(eq(materia.id, materiaId), eq(materia.userId, userId))

export async function materiaExiste(db: Db, userId: string, materiaId: string): Promise<boolean> {
  const linhas = await db.select({ id: materia.id }).from(materia).where(daPessoa(userId, materiaId))
  return linhas.length > 0
}

function nomeLimpo(nome: string): string {
  const limpo = nome.trim()
  if (!limpo || limpo.length > 120) throw new RegraInvalida('O nome da matéria precisa ter de 1 a 120 caracteres.')
  return limpo
}

/** Nulo quando o estudo não é da pessoa. */
export async function criarMateria(db: Db, userId: string, estudoId: string, nome: string, peso?: number): Promise<Materia | null> {
  const limpo = nomeLimpo(nome)
  const [dono] = await db.select({ id: estudo.id }).from(estudo).where(and(eq(estudo.id, estudoId), eq(estudo.userId, userId)))
  if (!dono) return null
  const [nova] = await db.insert(materia).values({ userId, estudoId, nome: limpo, peso }).returning()
  return nova
}

/** Sem peso no pedido, o que está fica; nulo, sai. */
export const renomearMateria = async (db: Db, userId: string, id: string, nome: string, peso?: number | null): Promise<boolean> =>
  (await db.update(materia).set({ nome: nomeLimpo(nome), peso }).where(daPessoa(userId, id)).returning({ id: materia.id })).length > 0

/** Leva junto as questões e as respostas. */
export const apagarMateria = async (db: Db, userId: string, id: string): Promise<boolean> =>
  (await db.delete(materia).where(daPessoa(userId, id)).returning({ id: materia.id })).length > 0

export const capaEscolhida = z.object({
  desenho: z.enum(DESENHOS, 'Esse desenho não existe.'), cor: z.enum(CORES, 'Essa cor não existe.'),
}, 'Escolha o desenho e a cor.')

export async function trocarCapa(db: Db, userId: string, id: string, capa: z.output<typeof capaEscolhida>): Promise<boolean> {
  return (await db.update(materia).set(capa).where(daPessoa(userId, id)).returning({ id: materia.id })).length > 0
}

/** `respondidas` e `certas` olham só a última resposta de cada questão, sem contar as em branco. */
export async function listarMaterias(
  db: Db, userId: string,
): Promise<{ id: string; estudoId: string; nome: string; desenho: Desenho | null; cor: Cor | null; totalQuestoes: number; deProva: number; respondidas: number; certas: number; respondidaEm: Date | null; topicos: string[] | null; peso: number | null; conteudos: number; fichas: number }[]> {
  const ultima = db
    .selectDistinctOn([tentativa.questaoId], { questaoId: tentativa.questaoId, resposta: tentativa.resposta, em: tentativa.respondidaEm })
    .from(tentativa)
    .where(and(eq(tentativa.userId, userId), isNotNull(tentativa.resposta)))
    .orderBy(tentativa.questaoId, desc(tentativa.respondidaEm))
    .as('ultima')
  const linhas = await db
    .select({
      id: materia.id, estudoId: materia.estudoId, nome: materia.nome, desenho: materia.desenho, cor: materia.cor, topicos: materia.topicos, peso: materia.peso, totalQuestoes: count(questao.id),
      // sem explicação: copiada de prova ou escrita à mão, nunca criada por IA
      deProva: sql`count(${questao.id}) filter (where ${questao.explicacao} is null)`.mapWith(Number), respondidas: count(ultima.questaoId),
      certas: sql`count(*) filter (where ${ultima.resposta} = ${questao.gabarito})`.mapWith(Number),
      respondidaEm: max(ultima.em),
      // o que há para ler nela: textos, links e materiais ligados
      fichas: sql`(select count(*) from ${ficha} where ${ficha.materiaId} = ${materia.id})`.mapWith(Number),
      conteudos: sql`(select count(*) from ${conteudo} where ${conteudo.materiaId} = ${materia.id}) + (select count(*) from ${material} where ${material.materiaId} = ${materia.id})`.mapWith(Number),
    })
    .from(materia)
    .leftJoin(questao, eq(questao.materiaId, materia.id))
    .leftJoin(ultima, eq(ultima.questaoId, questao.id))
    .where(eq(materia.userId, userId))
    .groupBy(materia.id)
  // ordenado aqui porque a ordenação do banco depende do collation e erra os acentos
  return linhas.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}
