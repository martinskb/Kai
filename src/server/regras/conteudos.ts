import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import { z } from 'zod'
import type { App } from '../../apps'
import { conteudo, materia, type Db } from '../db/schema'
import { temEspaco } from './materiais'
import { materiaExiste } from './materias'
import { RegraInvalida } from './questoes'

const semTitulo = 'O título precisa ter de 1 a 200 caracteres.'
/** O endereço vira link na tela: só http e https, para nada rodar ao tocar. */
export const novoConteudo = z.object({
  titulo: z.string(semTitulo).trim().min(1, semTitulo).max(200, semTitulo),
  texto: z.string().trim().max(20_000, 'O texto pode ter até 20 mil letras. Divida por tópico.').transform((t) => t.replaceAll('\0', '')),
  endereco: z.url({ protocol: /^https?$/, hostname: z.regexes.domain, error: 'O endereço precisa começar com https://.' }).max(2000, 'O endereço está comprido demais.').nullable(),
}).refine((c) => c.texto || c.endereco, 'Mande um texto ou um endereço.')

const daPessoa = (db: Db, userId: string, id: string) =>
  and(eq(conteudo.id, id), inArray(conteudo.materiaId, db.select({ id: materia.id }).from(materia).where(eq(materia.userId, userId))))

/** Nulo quando a matéria não é da pessoa. */
export async function criarConteudo(db: Db, userId: string, materiaId: string, dados: z.output<typeof novoConteudo>, origem: App | null = null) {
  if (!(await materiaExiste(db, userId, materiaId))) return null
  await temEspaco(db, userId)
  return (await db.insert(conteudo).values({ ...dados, materiaId, origem }).returning({ id: conteudo.id }))[0]
}

/** Sem o texto inteiro, para a lista não pesar; `letras` diz o tamanho. */
export async function listarConteudos(db: Db, userId: string, materiaId: string) {
  if (!(await materiaExiste(db, userId, materiaId))) return null
  return db.select({
    id: conteudo.id, titulo: conteudo.titulo, endereco: conteudo.endereco, origem: conteudo.origem,
    comeco: sql<string>`left(${conteudo.texto}, 200)`, letras: sql`length(${conteudo.texto})`.mapWith(Number),
  }).from(conteudo).where(eq(conteudo.materiaId, materiaId)).orderBy(asc(conteudo.criadoEm))
}

export async function buscarConteudo(db: Db, userId: string, id: string) {
  const [c] = await db.select({
    id: conteudo.id, materiaId: conteudo.materiaId, materia: materia.nome, estudoId: materia.estudoId,
    titulo: conteudo.titulo, texto: conteudo.texto, endereco: conteudo.endereco, origem: conteudo.origem,
  }).from(conteudo).innerJoin(materia, eq(materia.id, conteudo.materiaId)).where(daPessoa(db, userId, id))
  return c ?? null
}

export async function editarConteudo(db: Db, userId: string, id: string, mudanca: Partial<z.input<typeof novoConteudo>>): Promise<boolean> {
  const antes = await buscarConteudo(db, userId, id)
  if (!antes) return false
  const dados = novoConteudo.safeParse({ titulo: antes.titulo, texto: antes.texto, endereco: antes.endereco, ...mudanca })
  if (!dados.success) throw new RegraInvalida(dados.error.issues[0].message)
  return (await db.update(conteudo).set(dados.data).where(daPessoa(db, userId, id)).returning({ id: conteudo.id })).length > 0
}

export const marcarLido = async (db: Db, userId: string, id: string): Promise<boolean> =>
  (await db.update(conteudo).set({ lidoEm: new Date() }).where(daPessoa(db, userId, id)).returning({ id: conteudo.id })).length > 0

export const apagarConteudo = async (db: Db, userId: string, id: string): Promise<boolean> =>
  (await db.delete(conteudo).where(daPessoa(db, userId, id)).returning({ id: conteudo.id })).length > 0
