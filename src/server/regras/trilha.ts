import { and, asc, desc, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import type { App } from '../../apps'
import type { Topico } from '../../rascunho'
import { conteudo, estudo, material, materia, questao, tentativa, type Db, type Etapa, type Trilha } from '../db/schema'
import { RegraInvalida } from './questoes'

const daPessoa = (userId: string, id: string) => and(eq(estudo.id, id), eq(estudo.userId, userId))

export const novaTrilha = z.array(z.object({
  // de uma etapa que já existe: guarda o que foi concluído mesmo se o título mudar
  id: z.guid().optional(),
  titulo: z.string().trim().min(1, 'Toda etapa precisa de um título.').max(200, 'O título da etapa está comprido demais.'),
  materia: z.guid('Escolha a matéria de cada etapa.'),
  orientacao: z.string().trim().max(300, 'A orientação pode ter até 300 letras.').default(''),
  leitura: z.guid('A leitura não existe.').nullable().default(null),
  pagina: z.number().int().positive().nullable().default(null),
  topico: z.string().trim().min(1).max(200).nullable().default(null),
}), 'Mande as etapas da trilha.').max(200, 'A trilha pode ter até 200 etapas.')

/** O que dá para ler no estudo: textos e links das matérias, e materiais com texto. */
export async function leiturasDoEstudo(db: Db, userId: string, estudoId: string) {
  const [textos, materiais] = await Promise.all([
    db.select({ id: conteudo.id, materia: conteudo.materiaId, titulo: conteudo.titulo }).from(conteudo).innerJoin(materia, eq(materia.id, conteudo.materiaId))
      .where(and(eq(materia.userId, userId), eq(materia.estudoId, estudoId))).orderBy(asc(conteudo.criadoEm)),
    db.select({ id: material.id, materia: material.materiaId, titulo: material.titulo }).from(material)
      .where(and(eq(material.userId, userId), eq(material.estudoId, estudoId))).orderBy(asc(material.criadoEm)),
  ])
  return [...textos.map((t) => ({ ...t, tipo: 'conteudo' as const })), ...materiais.map((m) => ({ ...m, tipo: 'material' as const }))]
}

/** Os tópicos em que a última resposta foi errada, do que mais errou ao que menos. Acertar a questão tira ela daqui. */
export async function paraRever(db: Db, userId: string, estudoId: string) {
  const ultimas = await db.selectDistinctOn([tentativa.questaoId], {
    resposta: tentativa.resposta, gabarito: questao.gabarito, topico: questao.topico, materia: materia.id, nome: materia.nome,
  }).from(tentativa).innerJoin(questao, eq(questao.id, tentativa.questaoId)).innerJoin(materia, eq(materia.id, questao.materiaId))
    .where(and(eq(tentativa.userId, userId), eq(materia.userId, userId), eq(materia.estudoId, estudoId)))
    .orderBy(tentativa.questaoId, desc(tentativa.respondidaEm))
  const grupos = new Map<string, { materia: { id: string; nome: string }; topico: Topico | null; erros: number }>()
  for (const { resposta, gabarito, topico, materia: id, nome } of ultimas) {
    if (resposta === null || resposta === gabarito) continue
    const chave = `${id} ${topico?.titulo ?? ''}`
    const g = grupos.get(chave)
    if (g) g.erros += 1
    else grupos.set(chave, { materia: { id, nome }, topico, erros: 1 })
  }
  return [...grupos.values()].sort((a, b) => b.erros - a.erros)
}

/** Nulo quando o estudo não é da pessoa. Etapa de matéria apagada some; leitura apagada deixa a etapa sem ela. */
export async function verTrilha(db: Db, userId: string, estudoId: string) {
  const [[e], materias, leituras, contagem, rever] = await Promise.all([
    db.select({ trilha: estudo.trilha }).from(estudo).where(daPessoa(userId, estudoId)),
    db.select({ id: materia.id, nome: materia.nome }).from(materia).where(and(eq(materia.userId, userId), eq(materia.estudoId, estudoId))),
    leiturasDoEstudo(db, userId, estudoId),
    db.select({ materia: questao.materiaId, topico: sql<string | null>`${questao.topico}->>'titulo'`, tipo: questao.tipo, n: sql`count(*)`.mapWith(Number) })
      .from(questao).innerJoin(materia, eq(materia.id, questao.materiaId)).where(and(eq(materia.userId, userId), eq(materia.estudoId, estudoId)))
      .groupBy(questao.materiaId, sql`2`, questao.tipo),
    paraRever(db, userId, estudoId),
  ])
  if (!e) return null
  const contar = (materiaId: string, topico: string | null) => {
    const estas = contagem.filter((c) => c.materia === materiaId && (topico === null || c.topico === topico))
    const somar = (l: typeof estas) => l.reduce((n, c) => n + c.n, 0)
    return { total: somar(estas), rapidas: somar(estas.filter((c) => c.tipo === 'certo_errado')) }
  }
  return {
    origem: e.trilha?.origem ?? null,
    // uma lista grande de erros desanima: os piores primeiro, e os outros aparecem conforme estes saem
    rever: rever.slice(0, 3),
    etapas: (e.trilha?.etapas ?? []).flatMap((x) => {
      const m = materias.find((y) => y.id === x.materia)
      const l = leituras.find((y) => y.id === x.leitura)
      return m ? [{ ...x, materia: m, leitura: l ? { id: l.id, titulo: l.titulo, tipo: l.tipo } : null, questoes: contar(x.materia, x.topico) }] : []
    }),
  }
}

/** Troca a trilha inteira; vazia, apaga. O que a pessoa já concluiu continua concluído. Sem `origem`, fica a que estava. */
export async function definirTrilha(db: Db, userId: string, estudoId: string, etapas: z.output<typeof novaTrilha>, origem?: App | null) {
  const [[e], materias, leituras] = await Promise.all([
    db.select({ trilha: estudo.trilha }).from(estudo).where(daPessoa(userId, estudoId)),
    db.select({ id: materia.id }).from(materia).where(and(eq(materia.userId, userId), eq(materia.estudoId, estudoId))),
    leiturasDoEstudo(db, userId, estudoId),
  ])
  if (!e) return null
  const sobram = [...(e.trilha?.etapas ?? [])]
  const novas: Etapa[] = etapas.map((nova, i) => {
    if (!materias.some((m) => m.id === nova.materia)) throw new RegraInvalida(`Etapa ${i + 1}: a matéria não é deste estudo.`)
    if (nova.leitura && !leituras.some((l) => l.id === nova.leitura)) throw new RegraInvalida(`Etapa ${i + 1}: a leitura não é deste estudo.`)
    const onde = sobram.findIndex((v) => (nova.id ? v.id === nova.id : v.materia === nova.materia && v.titulo.toLowerCase() === nova.titulo.toLowerCase()))
    const [velha] = onde >= 0 ? sobram.splice(onde, 1) : []
    return { ...nova, id: velha?.id ?? crypto.randomUUID(), feitaEm: velha?.feitaEm ?? null }
  })
  const trilha: Trilha | null = novas.length > 0 ? { origem: origem === undefined ? e.trilha?.origem ?? null : origem, etapas: novas } : null
  await db.update(estudo).set({ trilha }).where(daPessoa(userId, estudoId))
  return { etapas: novas.length, concluidas: novas.filter((x) => x.feitaEm).length }
}

export async function concluirEtapa(db: Db, userId: string, estudoId: string, etapaId: string, feita: boolean): Promise<boolean> {
  const [e] = await db.select({ trilha: estudo.trilha }).from(estudo).where(daPessoa(userId, estudoId))
  if (!e?.trilha?.etapas.some((x) => x.id === etapaId)) return false
  const trilha: Trilha = { ...e.trilha, etapas: e.trilha.etapas.map((x) => (x.id === etapaId ? { ...x, feitaEm: feita ? new Date().toISOString() : null } : x)) }
  // o assistente pode ter trocado a trilha neste instante
  const feito = await db.update(estudo).set({ trilha }).where(and(daPessoa(userId, estudoId), eq(estudo.trilha, e.trilha))).returning({ id: estudo.id })
  if (feito.length === 0) throw new RegraInvalida('A trilha mudou agora. Tente de novo.')
  return true
}
