import { and, desc, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { DUVIDAS, type Rascunho } from '../../rascunho'
import { material, questao, type Db } from '../db/schema'
import { criarMateria, listarMaterias } from './materias'
import { colunas, RegraInvalida } from './questoes'

const invalido = 'As questões enviadas não estão no formato esperado.'
const rascunho = z.object({
  numero: z.number().int().nullable(),
  pagina: z.number().int().positive().nullable(),
  materia: z.string().trim().min(1, 'Informe a matéria.').max(80, 'O nome da matéria está comprido demais.'),
  tipo: z.enum(['certo_errado', 'multipla']),
  enunciado: z.string().max(20_000, 'O enunciado está comprido demais.'),
  alternativas: z.array(z.string().max(5000)).max(10),
  gabarito: z.string().max(1).nullable(),
  duvida: z.enum(DUVIDAS).nullable(),
}, invalido)
const muitos = 'São questões demais em um arquivo só.'
export const novoMaterial = z.object({
  titulo: z.string(invalido).trim().max(200).transform((t) => t || 'PDF sem nome'),
  rascunhos: z.array(rascunho, invalido).min(1, 'Não há questões para guardar.').max(400, muitos),
}, invalido)
export const rascunhosEditados = z.object({ rascunhos: z.array(rascunho.extend({ id: z.guid(invalido) }), invalido).max(400, muitos) }, invalido)
export const aprovadas = z.object({ ids: z.array(z.guid(invalido), invalido).min(1, invalido).max(400, muitos) }, invalido)

const daPessoa = (userId: string, id: string) => and(eq(material.id, id), eq(material.userId, userId))

export const listarMateriais = (db: Db, userId: string) => db
  .select({ id: material.id, titulo: material.titulo, faltam: sql<number>`jsonb_array_length(${material.rascunhos})`.mapWith(Number) })
  .from(material).where(eq(material.userId, userId)).orderBy(desc(material.criadoEm))

export async function buscarMaterial(db: Db, userId: string, id: string) {
  const [m] = await db.select({ id: material.id, titulo: material.titulo, rascunhos: material.rascunhos }).from(material).where(daPessoa(userId, id))
  return m ?? null
}

export async function criarMaterial(db: Db, userId: string, { titulo, rascunhos }: z.output<typeof novoMaterial>) {
  const [m] = await db.insert(material)
    .values({ userId, titulo, rascunhos: rascunhos.map((r) => ({ ...r, id: crypto.randomUUID() })) }).returning({ id: material.id })
  return m
}

/** Sem rascunhos, o material some: não há mais nada nele. */
export async function guardarRascunhos(db: Db, userId: string, id: string, rascunhos: Rascunho[]): Promise<boolean> {
  const feito = rascunhos.length > 0
    ? await db.update(material).set({ rascunhos }).where(daPessoa(userId, id)).returning({ id: material.id })
    : await db.delete(material).where(daPessoa(userId, id)).returning({ id: material.id })
  return feito.length > 0
}

/** Vira questão de verdade, na matéria com aquele nome (criada se faltar). Devolve os rascunhos que sobraram. */
export async function aprovar(db: Db, userId: string, id: string, ids: string[]): Promise<Rascunho[] | null> {
  const m = await buscarMaterial(db, userId, id)
  if (!m) return null
  const escolhidos = m.rascunhos.filter((r) => ids.includes(r.id))
  const prontas = escolhidos.map((r) => {
    const fonte = r.numero ? `${m.titulo}, questão ${r.numero}` : m.titulo
    try {
      return { r, valores: colunas({ tipo: r.tipo, enunciado: r.enunciado, gabarito: r.gabarito, alternativas: r.alternativas, fonte }) }
    } catch (erro) {
      if (erro instanceof z.ZodError) throw new RegraInvalida(`Questão ${r.numero ?? 'sem número'}: ${erro.issues[0].message}`)
      throw erro
    }
  })
  const igual = (nome: string) => nome.trim().toLowerCase()
  const materias = new Map((await listarMaterias(db, userId)).map((x) => [igual(x.nome), x.id]))
  for (const { r } of prontas) {
    if (!materias.has(igual(r.materia))) materias.set(igual(r.materia), (await criarMateria(db, userId, r.materia)).id)
  }
  const agora = Date.now()
  if (prontas.length > 0) {
    // o id do rascunho vira o da questão: aprovar de novo não duplica; os milissegundos guardam a ordem da prova
    await db.insert(questao)
      .values(prontas.map(({ r, valores }, i) => ({ ...valores, id: r.id, materiaId: materias.get(igual(r.materia))!, criadaEm: new Date(agora + i) })))
      .onConflictDoNothing()
  }
  const restantes = m.rascunhos.filter((r) => !ids.includes(r.id))
  await guardarRascunhos(db, userId, id, restantes)
  return restantes
}
