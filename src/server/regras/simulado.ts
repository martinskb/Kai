import type { App } from '../../apps'
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { z } from 'zod'
import { dividir, notaDe } from '../../simulado'
import { estudo, materia, questao, simulado, tentativa, type Db } from '../db/schema'
import { listarMaterias } from './materias'
import { RegraInvalida } from './questoes'
import { guardarErro } from './revisao'

export const novoSimulado = z.object({
  quantas: z.number().int().min(1).max(200), minutos: z.number().int().min(1).max(600), anulam: z.number().int().min(0).max(5),
}, 'Confira as regras do simulado.')
const letra = z.string().regex(/^[A-E]$/, 'Essa resposta não existe.')
export const respostaNoSimulado = z.object({ questao: z.guid(), resposta: letra.nullable() }, 'Confira a resposta.')
export const respostasNoSimulado = z.object({ respostas: z.record(z.guid(), letra) }, 'Confira as respostas.')

type Linha = typeof simulado.$inferSelect
// uma conexão lenta não joga fora a última resposta
const FOLGA = 30_000
const fimDe = (s: Linha) => s.comecouEm.getTime() + s.minutos * 60_000
const daPessoa = (userId: string, id: string) => and(eq(simulado.id, id), eq(simulado.userId, userId))

/** Nulo quando o estudo não é da pessoa. */
export async function criarSimulado(db: Db, userId: string, estudoId: string, { quantas, minutos, anulam }: z.output<typeof novoSimulado>, origem: App | null = null) {
  const [dono] = await db.select({ id: estudo.id }).from(estudo).where(and(eq(estudo.id, estudoId), eq(estudo.userId, userId)))
  if (!dono) return null
  const materias = (await listarMaterias(db, userId)).filter((m) => m.estudoId === estudoId && m.totalQuestoes > 0)
  if (materias.length === 0) throw new RegraInvalida('Este estudo ainda não tem questões.')
  // as nunca respondidas primeiro; entre iguais, sorteio
  const todas = await db.select({ id: questao.id, materiaId: questao.materiaId }).from(questao).where(inArray(questao.materiaId, materias.map((m) => m.id)))
    .orderBy(sql`exists (select 1 from ${tentativa} where ${tentativa.questaoId} = ${questao.id})`, sql`random()`)
  const partes = dividir(quantas, materias.map((m) => ({ id: m.id, peso: m.peso, tem: todas.filter((q) => q.materiaId === m.id).length })))
  const questoes = materias.flatMap((m) => todas.filter((q) => q.materiaId === m.id).slice(0, partes.get(m.id)).map((q) => ({ id: q.id, tentativa: crypto.randomUUID() })))
  const [novo] = await db.insert(simulado).values({ userId, estudoId, minutos, anulam, questoes, origem }).returning({ id: simulado.id })
  return novo
}

const comQuestoes = async (db: Db, s: Linha) => {
  const achadas = s.questoes.length === 0 ? [] : await db.select({
    id: questao.id, tipo: questao.tipo, enunciado: questao.enunciado, alternativas: questao.alternativas, gabarito: questao.gabarito,
    explicacao: questao.explicacao, fonte: questao.fonte, materia: { id: materia.id, nome: materia.nome },
  }).from(questao).innerJoin(materia, eq(materia.id, questao.materiaId)).where(inArray(questao.id, s.questoes.map((q) => q.id)))
  return s.questoes.flatMap(({ id }) => achadas.find((q) => q.id === id) ?? [])
}

/** Corrige uma vez só. Parar no meio não estraga: cada passo pode repetir, e o resultado é o último a ser gravado. */
async function fechar(db: Db, antes: Linha, respostas?: Record<string, string>): Promise<Linha> {
  if (antes.resultado) return antes
  await db.update(simulado).set({ terminouEm: new Date(Math.min(Date.now(), fimDe(antes))), respostas }).where(and(eq(simulado.id, antes.id), isNull(simulado.terminouEm)))
  const [s] = await db.select().from(simulado).where(eq(simulado.id, antes.id))
  const questoes = await comQuestoes(db, s)
  const materias = new Map<string, { id: string; nome: string; certas: number; total: number }>()
  let certas = 0
  const respondidas: { id: string; userId: string; questaoId: string; resposta: string }[] = []
  const erradas: string[] = []
  for (const q of questoes) {
    const m = materias.get(q.materia.id) ?? { ...q.materia, certas: 0, total: 0 }
    materias.set(q.materia.id, m)
    m.total += 1
    const resposta = s.respostas[q.id]
    if (!resposta) continue
    respondidas.push({ id: s.questoes.find((x) => x.id === q.id)!.tentativa, userId: s.userId, questaoId: q.id, resposta })
    if (resposta === q.gabarito) { certas += 1; m.certas += 1 } else erradas.push(q.id)
  }
  // em branco não vira erro nem ficha: a pessoa pode nem ter chegado nela
  if (respondidas.length > 0) await db.insert(tentativa).values(respondidas).onConflictDoNothing()
  await guardarErro(db, erradas)
  const resultado = {
    certas, erradas: erradas.length, emBranco: questoes.length - respondidas.length, nota: notaDe(certas, erradas.length, questoes.length, s.anulam),
    materias: [...materias.values()].sort((a, b) => a.certas / a.total - b.certas / b.total),
  }
  await db.update(simulado).set({ resultado }).where(eq(simulado.id, s.id))
  return { ...s, resultado }
}

const emDia = async (db: Db, s: Linha) => (s.terminouEm || Date.now() > fimDe(s) + FOLGA ? fechar(db, s) : s)

/** Entregue sem nenhuma resposta não diz nada. */
export const valeComoDiagnostico = (s: Pick<Linha, 'diagnostico' | 'resultado' | 'respostas'>) => s.diagnostico && s.resultado !== null && Object.keys(s.respostas).length > 0

/** O que já foi feito e as regras para o próximo: as do último, senão as do edital. */
export async function simuladosDoEstudo(db: Db, userId: string, estudoId: string) {
  const [[e], linhas] = await Promise.all([
    db.select({ regras: estudo.regras }).from(estudo).where(and(eq(estudo.id, estudoId), eq(estudo.userId, userId))),
    db.select().from(simulado).where(and(eq(simulado.estudoId, estudoId), eq(simulado.userId, userId))).orderBy(desc(simulado.comecouEm)),
  ])
  if (!e) return null
  const feitos = await Promise.all(linhas.map((s) => emDia(db, s)))
  const ultimo = feitos.find((s) => !s.diagnostico)
  return {
    regras: ultimo ? { questoes: ultimo.questoes.length, minutos: ultimo.minutos, anulam: ultimo.anulam } : e.regras,
    diagnosticado: feitos.some(valeComoDiagnostico),
    feitos: feitos.map((s) => ({ id: s.id, diagnostico: s.diagnostico, origem: s.origem, comecouEm: s.comecouEm, total: s.questoes.length, nota: s.resultado?.nota ?? null })),
  }
}

/** Em andamento, vai sem gabarito nem explicação. `restam`: segundos, pelo relógio do servidor. */
export async function verSimulado(db: Db, userId: string, id: string) {
  const [linha] = await db.select().from(simulado).where(daPessoa(userId, id))
  if (!linha) return null
  const s = await emDia(db, linha)
  const questoes = await comQuestoes(db, s)
  const comum = { id: s.id, estudoId: s.estudoId, diagnostico: s.diagnostico, anulam: s.anulam, respostas: s.respostas }
  return s.resultado
    ? { ...comum, resultado: s.resultado, questoes, restam: 0 }
    : { ...comum, resultado: null, questoes: questoes.map((q) => ({ ...q, gabarito: null, explicacao: null })), restam: Math.max(0, Math.round((fimDe(s) - Date.now()) / 1000)) }
}

/** Falso quando não é da pessoa, a questão não está nele ou o tempo acabou. */
export async function responderNoSimulado(db: Db, userId: string, id: string, { questao: q, resposta }: z.output<typeof respostaNoSimulado>): Promise<boolean> {
  return (await db.update(simulado)
    // só mexe nesta resposta: duas quase juntas não se apagam
    .set({ respostas: resposta === null ? sql`${simulado.respostas} - ${q}::text` : sql`${simulado.respostas} || jsonb_build_object(${q}::text, ${resposta}::text)` })
    .where(and(daPessoa(userId, id), isNull(simulado.terminouEm), sql`${simulado.questoes} @> ${JSON.stringify([{ id: q }])}::jsonb`,
      sql`${simulado.comecouEm} + ${simulado.minutos} * interval '1 minute' + ${FOLGA} * interval '1 millisecond' > now()`))
    .returning({ id: simulado.id })).length > 0
}

/** As respostas vêm de novo na entrega: a que não tinha sido guardada por falta de conexão entra aqui. */
export async function entregarSimulado(db: Db, userId: string, id: string, respostas: Record<string, string>): Promise<boolean> {
  const [s] = await db.select().from(simulado).where(daPessoa(userId, id))
  if (!s) return false
  const dele = Object.fromEntries(Object.entries(respostas).filter(([q]) => s.questoes.some((x) => x.id === q)))
  await fechar(db, s, Date.now() > fimDe(s) + FOLGA ? undefined : dele)
  return true
}
