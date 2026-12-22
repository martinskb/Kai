import { and, desc, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import type { App } from '../../apps'
import { capa, leitura, livro, type Db } from '../db/schema'

const inteiro = (erro: string, min: number) => z.int(erro).min(min, erro).max(100_000, erro)
const opcional = (maximo: number, erro: string) => z.string(erro).trim().max(maximo, erro).nullable().transform((v) => v || null)
const nomeRuim = 'O nome do livro precisa ter de 1 a 200 caracteres.'
const nome = z.string(nomeRuim).trim().min(1, nomeRuim).max(200, nomeRuim)

export const nomeDeLivro = z.object({ nome }, nomeRuim)

export const dadosDoLivro = z.object({
  nome,
  autor: opcional(200, 'O autor pode ter até 200 caracteres.'),
  editora: opcional(120, 'A editora pode ter até 120 caracteres.'),
  resumo: opcional(1000, 'O resumo pode ter até 1000 caracteres.'),
  situacao: z.enum(['quero', 'lendo', 'terminado'], 'Escolha se quer ler, está lendo ou terminou.'),
  unidade: z.enum(['paginas', 'capitulos'], 'Escolha páginas ou capítulos.'),
  atual: inteiro('Informe onde você parou com um número a partir de 0.', 0),
  total: inteiro('O total precisa ser um número a partir de 1.', 1).nullable(),
}, 'Informe os dados do livro.')
  // terminar o livro leva ao fim, sem a pessoa ter que digitar o total de novo
  .transform((d) => (d.situacao === 'terminado' && d.total ? { ...d, atual: d.total } : d))
  .refine((d) => !d.total || d.atual <= d.total, 'Você não pode ter parado depois do fim do livro.')

const capaRuim = 'Envie uma capa JPEG de até 200 KB.'
export const novaCapa = z.object({
  imagem: z.string(capaRuim).max(275_000, capaRuim).regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/, capaRuim),
}, capaRuim)

export const novaLeitura = z.object({
  id: z.guid('Identificador de leitura inválido.'),
  minutos: z.int('Tempo de leitura inválido.').min(1, 'Tempo de leitura inválido.').max(600, 'Uma leitura pode ter até 10 horas.'),
  ate: inteiro('Informe onde você parou com um número a partir de 0.', 0),
}, 'Informe os dados da leitura.')

const doDono = (userId: string, id: string) => and(eq(livro.id, id), eq(livro.userId, userId))

async function existe(db: Db, userId: string, id: string): Promise<boolean> {
  return (await db.select({ id: livro.id }).from(livro).where(doDono(userId, id))).length > 0
}

/** O mexido por último vem primeiro. `avancou` e `minutosAvancando` dão o ritmo de leitura. */
export async function listarLivros(db: Db, userId: string) {
  const soma = (valor: ReturnType<typeof sql>) =>
    sql`(select coalesce(sum(${valor}), 0) from ${leitura} where ${leitura.livroId} = ${livro.id})`.mapWith(Number)
  return db
    .select({
      id: livro.id, nome: livro.nome, autor: livro.autor, editora: livro.editora, resumo: livro.resumo,
      situacao: livro.situacao, unidade: livro.unidade, atual: livro.atual, total: livro.total,
      origem: livro.origem, capa: capa.versao,
      minutos: soma(sql`${leitura.minutos}`),
      avancou: soma(sql`greatest(${leitura.ate} - ${leitura.de}, 0)`),
      minutosAvancando: soma(sql`case when ${leitura.ate} > ${leitura.de} then ${leitura.minutos} else 0 end`),
    })
    .from(livro)
    .leftJoin(capa, eq(capa.livroId, livro.id))
    .where(eq(livro.userId, userId))
    .orderBy(desc(livro.mexidoEm))
}

export async function criarLivro(db: Db, userId: string, dados: { nome: string } & Partial<z.output<typeof dadosDoLivro>>, origem: App | null = null): Promise<{ id: string }> {
  const [novo] = await db.insert(livro).values({ ...dados, userId, origem }).returning({ id: livro.id })
  return novo
}

export async function editarLivro(db: Db, userId: string, id: string, dados: z.output<typeof dadosDoLivro>): Promise<boolean> {
  return (await db.update(livro).set({ ...dados, mexidoEm: new Date() }).where(doDono(userId, id)).returning({ id: livro.id })).length > 0
}

export async function apagarLivro(db: Db, userId: string, id: string): Promise<boolean> {
  return (await db.delete(livro).where(doDono(userId, id)).returning({ id: livro.id })).length > 0
}

export async function buscarCapa(db: Db, userId: string, id: string): Promise<string | null> {
  const [linha] = await db.select({ imagem: capa.imagem }).from(capa).innerJoin(livro, eq(livro.id, capa.livroId)).where(doDono(userId, id))
  return linha?.imagem ?? null
}

export async function guardarCapa(db: Db, userId: string, id: string, imagem: string): Promise<string | null> {
  if (!(await existe(db, userId, id))) return null
  const versao = crypto.randomUUID()
  await db.insert(capa).values({ livroId: id, versao, imagem }).onConflictDoUpdate({ target: capa.livroId, set: { versao, imagem } })
  return versao
}

export async function apagarCapa(db: Db, userId: string, id: string): Promise<boolean> {
  if (!(await existe(db, userId, id))) return false
  await db.delete(capa).where(eq(capa.livroId, id))
  return true
}

/** Repetir o envio com o mesmo `id` não soma o tempo de novo. */
export async function registrarLeitura(db: Db, userId: string, id: string, dados: z.output<typeof novaLeitura>): Promise<boolean> {
  const [l] = await db.select().from(livro).where(doDono(userId, id))
  if (!l) return false
  const ate = l.total ? Math.min(dados.ate, l.total) : dados.ate
  await db.insert(leitura).values({ id: dados.id, livroId: id, minutos: dados.minutos, de: l.atual, ate }).onConflictDoNothing()
  // fora da inserção: se a conexão cair entre as duas, o reenvio completa
  await db.update(livro)
    .set({ atual: ate, situacao: l.total && ate === l.total ? 'terminado' : 'lendo', mexidoEm: new Date() })
    .where(doDono(userId, id))
  return true
}
