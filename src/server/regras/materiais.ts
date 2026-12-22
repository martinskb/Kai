import { and, asc, between, desc, eq, exists, notExists, sql } from 'drizzle-orm'
import { z } from 'zod'
import type { App } from '../../apps'
import { DUVIDAS, type Rascunho } from '../../rascunho'
import { conteudo, estudo, materia, material, pagina, questao, type Db } from '../db/schema'
import { comFim } from '../livro'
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
  explicacao: z.string().max(5000, 'A explicação está comprida demais.').optional(),
  fonte: z.string().max(300).optional(),
  topico: z.object({
    titulo: z.string().trim().min(1).max(200),
    leitura: z.object({ tipo: z.enum(['material', 'conteudo']), id: z.guid(), pagina: z.number().int().positive().nullable() }).nullable(),
  }).optional(),
}, invalido)
/** Um livro grande chega em partes. */
export const MAXIMO_DO_LIVRO = 1500
const muitos = 'São questões demais em um arquivo só.'
// o Postgres não aceita o caractere nulo, que alguns PDFs trazem
const paginas = z.array(z.string(invalido).transform((t) => t.replaceAll('\0', '').slice(0, 50_000))).max(200, 'O PDF tem páginas demais.')
export const novoMaterial = z.object({
  estudo: z.guid('Escolha o estudo.'),
  titulo: z.string(invalido).trim().max(200).transform((t) => t || 'PDF sem nome'),
  rascunhos: z.array(rascunho, invalido).max(400, muitos),
  paginas: paginas.default([]),
  // o índice que o próprio arquivo do livro traz; total: o texto ainda pode vir em partes
  capitulos: z.array(z.object({ titulo: z.string().max(1000), pagina: z.number().int() })).max(200).optional(),
  total: z.number().int().min(1).max(MAXIMO_DO_LIVRO).optional(),
}, invalido).refine((m) => m.rascunhos.length > 0 || m.paginas.some((t) => t.trim()), 'Este PDF não tem texto para ler.')
export const maisPaginas = z.object({ paginas: paginas.min(1) }, invalido)
export const rascunhosEditados = z.object({ rascunhos: z.array(rascunho.extend({ id: z.guid(invalido) }), invalido).max(400, muitos) }, invalido)
export const aprovadas = z.object({ ids: z.array(z.guid(invalido), invalido).min(1, invalido).max(400, muitos) }, invalido)

const daPessoa = (userId: string, id: string) => and(eq(material.id, id), eq(material.userId, userId))

export const listarMateriais = (db: Db, userId: string) => db
  .select({ id: material.id, estudoId: material.estudoId, titulo: material.titulo, aprovadas: material.aprovadas, origem: material.origem, materiaId: material.materiaId, capitulos: sql<number>`coalesce(jsonb_array_length(${material.capitulos}), 0)`.mapWith(Number), faltam: sql<number>`jsonb_array_length(${material.rascunhos})`.mapWith(Number),
    paginas: sql<number>`(select count(*) from ${pagina} where ${pagina.materialId} = ${material.id})`.mapWith(Number) })
  .from(material).where(eq(material.userId, userId)).orderBy(desc(material.criadoEm))

export async function buscarMaterial(db: Db, userId: string, id: string) {
  const [m] = await db.select({ id: material.id, estudoId: material.estudoId, titulo: material.titulo, rascunhos: material.rascunhos, origem: material.origem }).from(material).where(daPessoa(userId, id))
  return m ?? null
}

// o banco grátis tem 512 MB para todo mundo
const MAXIMO_POR_PESSOA = 50 * 1024 * 1024
export async function temEspaco(db: Db, userId: string) {
  const [{ usado }] = await db.select({ usado: sql<number>`coalesce(sum(pg_column_size(${pagina.texto})), 0)`.mapWith(Number) })
    .from(pagina).innerJoin(material, eq(material.id, pagina.materialId)).where(eq(material.userId, userId))
  const [{ lido }] = await db.select({ lido: sql<number>`coalesce(sum(pg_column_size(${conteudo.texto})), 0)`.mapWith(Number) })
    .from(conteudo).innerJoin(materia, eq(materia.id, conteudo.materiaId)).where(eq(materia.userId, userId))
  if (usado + lido > MAXIMO_POR_PESSOA) throw new RegraInvalida('Acabou o espaço. Apague algum material antes.')
}

/** Nulo quando o estudo não é da pessoa. */
export async function criarMaterial(db: Db, userId: string, { estudo: estudoId, titulo, rascunhos, paginas = [], capitulos, total = paginas.length }: z.input<typeof novoMaterial>, origem: App | null = null, materiaId: string | null = null) {
  const [dono] = await db.select({ id: estudo.id }).from(estudo).where(and(eq(estudo.id, estudoId), eq(estudo.userId, userId)))
  if (!dono) return null
  if (paginas.length > 0) await temEspaco(db, userId)
  const [m] = await db.insert(material)
    .values({ userId, estudoId, titulo, origem, materiaId, capitulos: capitulos?.length ? comFim(capitulos, total) : null, rascunhos: rascunhos.map((r) => ({ ...r, id: crypto.randomUUID() })) }).returning({ id: material.id })
  // PDF escaneado não tem texto: guardar páginas vazias faria parecer que dá para ler
  if (paginas.some((t) => t.trim())) {
    try {
      await db.insert(pagina).values(paginas.map((texto, i) => ({ materialId: m.id, numero: i + 1, texto })))
    } catch (erro) {
      // sem transação na nuvem: não deixa um material pela metade
      await db.delete(material).where(daPessoa(userId, m.id))
      throw erro
    }
  }
  return m
}

/** Continua um texto que veio em partes. Nulo quando o material não é da pessoa. */
export async function acrescentarPaginas(db: Db, userId: string, id: string, paginas: string[], maximo: number, origem: App | null) {
  const m = (await listarMateriais(db, userId)).find((x) => x.id === id)
  if (!m) return null
  // senão o texto de um se passaria pelo do outro
  if (m.origem !== origem) throw new RegraInvalida('Só dá para completar um material que você enviou. Crie outro.')
  await temEspaco(db, userId)
  if (m.paginas + paginas.length > maximo) throw new RegraInvalida('O texto é grande demais para um material só. Crie outro.')
  await db.insert(pagina).values(paginas.map((texto, i) => ({ materialId: id, numero: m.paginas + i + 1, texto })))
  return { paginas: m.paginas + paginas.length }
}

export const renomearMaterial = async (db: Db, userId: string, id: string, titulo: string): Promise<boolean> =>
  (await db.update(material).set({ titulo }).where(daPessoa(userId, id)).returning({ id: material.id })).length > 0

export const marcarPagina = async (db: Db, userId: string, id: string, pagina: number): Promise<boolean> =>
  (await db.update(material).set({ lidoEm: new Date(), paginaLida: pagina }).where(daPessoa(userId, id)).returning({ id: material.id })).length > 0

/** Falso quando o material não é da pessoa ou a matéria não é do mesmo estudo. */
export const ligarMaterial = async (db: Db, userId: string, id: string, materiaId: string | null): Promise<boolean> =>
  (await db.update(material).set({ materiaId }).where(and(daPessoa(userId, id), materiaId === null ? undefined
    : exists(db.select({ id: materia.id }).from(materia).where(and(eq(materia.id, materiaId), eq(materia.userId, userId), eq(materia.estudoId, material.estudoId))))))
    .returning({ id: material.id })).length > 0

/** Muda uma questão que ainda espera conferência. Nulo quando ela não está mais lá. */
export async function editarRascunho(db: Db, userId: string, id: string, rascunhoId: string, mudanca: Partial<Rascunho>): Promise<Rascunho | null> {
  const m = await buscarMaterial(db, userId, id)
  const antes = m?.rascunhos.find((r) => r.id === rascunhoId)
  if (!m || !antes) return null
  if (mudanca.explicacao !== undefined && antes.explicacao === undefined) throw new RegraInvalida('Esta questão foi copiada de uma prova e não leva explicação.')
  const nova: Rascunho = { ...antes, ...mudanca }
  colunas({ ...nova, fonte: undefined, explicacao: nova.explicacao?.trim() || undefined })
  // a pessoa pode estar aprovando agora mesmo: só grava se nada mudou desde a leitura
  const feito = await db.update(material).set({ rascunhos: m.rascunhos.map((r) => (r === antes ? nova : r)) })
    .where(and(daPessoa(userId, id), eq(material.rascunhos, m.rascunhos))).returning({ id: material.id })
  if (feito.length === 0) throw new RegraInvalida('A pessoa mexeu nestas questões agora. Leia os rascunhos de novo.')
  return nova
}

export const apagarMaterial = async (db: Db, userId: string, id: string): Promise<boolean> =>
  (await db.delete(material).where(daPessoa(userId, id)).returning({ id: material.id })).length > 0

/** Nulo quando o material não é da pessoa. */
export async function lerPaginas(db: Db, userId: string, id: string, de: number, ate: number) {
  const m = (await listarMateriais(db, userId)).find((x) => x.id === id)
  if (!m) return null
  const paginas = await db.select({ numero: pagina.numero, texto: pagina.texto }).from(pagina)
    .where(and(eq(pagina.materialId, id), between(pagina.numero, de, ate))).orderBy(asc(pagina.numero))
  const [{ capitulos }] = await db.select({ capitulos: material.capitulos }).from(material).where(daPessoa(userId, id))
  return { titulo: m.titulo, estudoId: m.estudoId, origem: m.origem, total: m.paginas, paginas, ...(capitulos && { capitulos }) }
}

/** Trechos em volta do termo, sem diferenciar maiúsculas. */
export async function buscarNasPaginas(db: Db, userId: string, estudoId: string, termo: string) {
  const onde = sql`strpos(lower(${pagina.texto}), lower(${termo}))`
  return db.select({
    material: material.id, titulo: material.titulo, pagina: pagina.numero,
    trecho: sql<string>`substr(${pagina.texto}, greatest(1, ${onde} - 200), 600)`,
  }).from(pagina).innerJoin(material, eq(material.id, pagina.materialId))
    .where(and(eq(material.userId, userId), eq(material.estudoId, estudoId), sql`${onde} > 0`))
    .orderBy(asc(material.criadoEm), asc(pagina.numero)).limit(20)
}

/** Sem rascunhos, sem nenhuma aprovada e sem texto, o material some: não há nada dele para mostrar. */
export async function guardarRascunhos(db: Db, userId: string, id: string, rascunhos: Rascunho[]): Promise<boolean> {
  const feito = await db.update(material).set({ rascunhos }).where(daPessoa(userId, id)).returning({ id: material.id })
  if (rascunhos.length === 0) await db.delete(material).where(and(daPessoa(userId, id), eq(material.aprovadas, 0),
    notExists(db.select({ n: pagina.numero }).from(pagina).where(eq(pagina.materialId, id)))))
  return feito.length > 0
}

/** Vira questão de verdade, na matéria com aquele nome (criada se faltar). Devolve os rascunhos que sobraram. */
export async function aprovar(db: Db, userId: string, id: string, ids: string[]): Promise<Rascunho[] | null> {
  const m = await buscarMaterial(db, userId, id)
  if (!m) return null
  const escolhidos = m.rascunhos.filter((r) => ids.includes(r.id))
  const prontas = escolhidos.map((r) => {
    const fonte = r.fonte ? r.fonte : r.explicacao !== undefined ? `Criada por IA: ${m.titulo}` : r.numero ? `${m.titulo}, questão ${r.numero}` : m.titulo
    try {
      return { r, valores: colunas({ tipo: r.tipo, enunciado: r.enunciado, gabarito: r.gabarito, alternativas: r.alternativas, fonte, explicacao: r.explicacao?.trim() || undefined }), topico: r.topico }
    } catch (erro) {
      if (erro instanceof z.ZodError) throw new RegraInvalida(`Questão ${r.numero ?? 'sem número'}: ${erro.issues[0].message}`)
      throw erro
    }
  })
  const igual = (nome: string) => nome.trim().toLowerCase()
  const materias = new Map((await listarMaterias(db, userId)).filter((x) => x.estudoId === m.estudoId).map((x) => [igual(x.nome), x.id]))
  for (const { r } of prontas) {
    if (!materias.has(igual(r.materia))) materias.set(igual(r.materia), (await criarMateria(db, userId, m.estudoId, r.materia))!.id)
  }
  const agora = Date.now()
  if (prontas.length > 0) {
    // o id do rascunho vira o da questão: aprovar de novo não duplica; os milissegundos guardam a ordem da prova
    const novas = await db.insert(questao)
      .values(prontas.map(({ r, valores, topico }, i) => ({ ...valores, topico, id: r.id, origem: m.origem, materiaId: materias.get(igual(r.materia))!, criadaEm: new Date(agora + i) })))
      .onConflictDoNothing().returning({ id: questao.id })
    await db.update(material).set({ aprovadas: sql`${material.aprovadas} + ${novas.length}` }).where(daPessoa(userId, id))
  }
  const restantes = m.rascunhos.filter((r) => !ids.includes(r.id))
  await guardarRascunhos(db, userId, id, restantes)
  return restantes
}

/** Tudo o que já foi perguntado no estudo, aprovado ou não. */
export async function enunciadosDoEstudo(db: Db, userId: string, estudoId: string): Promise<string[]> {
  const [prontas, conjuntos] = await Promise.all([
    db.select({ enunciado: questao.enunciado }).from(questao).innerJoin(materia, eq(materia.id, questao.materiaId)).where(and(eq(materia.userId, userId), eq(materia.estudoId, estudoId))),
    db.select({ rascunhos: material.rascunhos }).from(material).where(and(eq(material.userId, userId), eq(material.estudoId, estudoId))),
  ])
  return [...prontas, ...conjuntos.flatMap((m) => m.rascunhos)].map((q) => q.enunciado)
}
