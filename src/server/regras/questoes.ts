import { and, asc, eq, getTableColumns } from 'drizzle-orm'
import { z } from 'zod'
import { materia, questao, tentativa, type Db } from '../db/schema'
import { daPessoa, materiaExiste } from './materias'

export type Questao = typeof questao.$inferSelect

export class RegraInvalida extends Error {}

/** Respostas aceitas pela questão, conforme o tipo. */
export const opcoes = (q: { tipo: Questao['tipo']; alternativas?: string[] | null }): string[] =>
  q.tipo === 'certo_errado' ? ['C', 'E'] : ['A', 'B', 'C', 'D', 'E'].slice(0, q.alternativas?.length ?? 0)

const texto = (vazio: string) => z.string(vazio).trim().min(1, vazio)

const comum = {
  enunciado: texto('Escreva o enunciado.'),
  explicacao: texto('A explicação está em branco: escreva algo ou deixe sem.').optional(),
  fonte: texto('A fonte está em branco: escreva algo ou deixe sem.').optional(),
}

const quantidade = 'Uma questão de múltipla escolha precisa ter de 2 a 5 alternativas.'
const gabaritoMultipla = 'O gabarito precisa ser a letra de uma das alternativas.'

export const novaQuestao = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('certo_errado'),
    ...comum,
    gabarito: z.enum(['C', 'E'], 'O gabarito precisa ser C (certo) ou E (errado).'),
  }),
  z.object({
    tipo: z.literal('multipla'),
    ...comum,
    alternativas: z.array(texto('Preencha todas as alternativas.'), quantidade).min(2, quantidade).max(5, quantidade),
    gabarito: z.string(gabaritoMultipla),
  }).refine((q) => opcoes(q).includes(q.gabarito), { message: gabaritoMultipla, path: ['gabarito'] }),
], 'Escolha o tipo da questão: certo ou errado, ou múltipla escolha.')

export type NovaQuestao = z.infer<typeof novaQuestao>

// valida de novo para quem não passa pela API; campo ausente vira null e apaga o valor antigo
export function colunas(dados: unknown) {
  const d = novaQuestao.parse(dados)
  return {
    tipo: d.tipo,
    enunciado: d.enunciado,
    gabarito: d.gabarito,
    alternativas: d.tipo === 'multipla' ? d.alternativas : null,
    explicacao: d.explicacao ?? null,
    fonte: d.fonte ?? null,
  }
}

export async function questaoDaPessoa(db: Db, userId: string, questaoId: string): Promise<Questao | null> {
  const [q] = await db
    .select(getTableColumns(questao))
    .from(questao)
    .innerJoin(materia, eq(materia.id, questao.materiaId))
    .where(and(eq(questao.id, questaoId), eq(materia.userId, userId)))
  return q ?? null
}

export async function criarQuestao(db: Db, userId: string, materiaId: string, dados: NovaQuestao): Promise<Questao | null> {
  const valores = colunas(dados)
  if (!(await materiaExiste(db, userId, materiaId))) return null
  const [nova] = await db.insert(questao).values({ materiaId, ...valores }).returning()
  return nova
}

export async function listarQuestoes(db: Db, userId: string, materiaId: string): Promise<Questao[] | null> {
  if (!(await materiaExiste(db, userId, materiaId))) return null
  return db
    .select(getTableColumns(questao))
    .from(questao)
    .innerJoin(materia, eq(materia.id, questao.materiaId))
    .where(daPessoa(userId, materiaId))
    .orderBy(asc(questao.criadaEm))
}

export async function atualizarQuestao(db: Db, userId: string, questaoId: string, dados: NovaQuestao): Promise<Questao | null> {
  const valores = colunas(dados)
  const atual = await questaoDaPessoa(db, userId, questaoId)
  if (!atual) return null
  if (atual.tipo !== valores.tipo) throw new RegraInvalida('O tipo da questão não pode mudar. Crie uma questão nova.')
  // as respostas guardam a letra: mexer nas alternativas trocaria o que a pessoa marcou; só vale acrescentar no fim
  if (atual.alternativas?.some((texto, i) => valores.alternativas?.[i] !== texto)) {
    const [respondida] = await db.select({ id: tentativa.id }).from(tentativa).where(eq(tentativa.questaoId, questaoId)).limit(1)
    if (respondida) throw new RegraInvalida('Esta questão já foi respondida: só dá para acrescentar alternativas no fim. Para mudar as outras, crie uma questão nova.')
  }
  const [atualizada] = await db.update(questao).set(valores).where(eq(questao.id, questaoId)).returning()
  return atualizada
}

/** Leva junto as respostas dadas a ela. */
export async function apagarQuestao(db: Db, userId: string, questaoId: string): Promise<boolean> {
  if (!(await questaoDaPessoa(db, userId, questaoId))) return false
  await db.delete(questao).where(eq(questao.id, questaoId))
  return true
}
