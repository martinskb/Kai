import { APPS } from '../../apps'
import { sql } from 'drizzle-orm'
import { index, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import type { AnyPgColumn, PgDatabase } from 'drizzle-orm/pg-core'
import { CORES, DESENHOS } from '../../capas'
import type { Rascunho } from '../../rascunho'
import { user } from './auth-schema'

export * from './auth-schema'
export * from './oauth-schema'

export type Db = PgDatabase<any, typeof import('./schema')>

const userId = () => text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' })
const quando = (nome: string) => timestamp(nome, { withTimezone: true }).notNull().defaultNow()

// o que a pessoa quer estudar: um concurso, um idioma, um tema. Matérias e PDFs ficam dentro dele
export const estudo = pgTable('estudo', {
  id: uuid().primaryKey().defaultRandom(),
  userId: userId(),
  nome: text().notNull(),
  desenho: text({ enum: DESENHOS }),
  cor: text({ enum: CORES }),
  criadoEm: quando('criado_em'),
}, (t) => [index().on(t.userId)])
const estudoId = () => uuid('estudo_id').notNull().references(() => estudo.id, { onDelete: 'cascade' })

export const materia = pgTable('materia', {
  id: uuid().primaryKey().defaultRandom(),
  userId: userId(),
  estudoId: estudoId(),
  nome: text().notNull(),
  // nulos: a tela escolhe pelo nome
  desenho: text({ enum: DESENHOS }),
  cor: text({ enum: CORES }),
  // o que o edital cobra desta matéria
  topicos: jsonb().$type<string[]>(),
  criadaEm: quando('criada_em'),
}, (t) => [index().on(t.userId), index().on(t.estudoId)])

// o assistente que mandou; nulo: a própria pessoa, ou o Kai lendo o PDF
const origem = () => text({ enum: APPS })

export const questao = pgTable('questao', {
  id: uuid().primaryKey().defaultRandom(),
  materiaId: uuid('materia_id').notNull().references(() => materia.id, { onDelete: 'cascade' }),
  tipo: text({ enum: ['certo_errado', 'multipla'] }).notNull(),
  enunciado: text().notNull(),
  alternativas: jsonb().$type<string[]>(),
  gabarito: text().notNull(),
  explicacao: text(),
  fonte: text(),
  origem: origem(),
  criadaEm: quando('criada_em'),
}, (t) => [index().on(t.materiaId)])

// PDF lido: guarda as questões que esperam conferência e o texto das páginas, nunca o arquivo
export const material = pgTable('material', {
  id: uuid().primaryKey().defaultRandom(),
  userId: userId(),
  estudoId: estudoId(),
  titulo: text().notNull(),
  // o texto é desta matéria e aparece dentro dela; nulo: vale para o estudo todo
  materiaId: uuid('materia_id').references(() => materia.id, { onDelete: 'set null' }),
  rascunhos: jsonb().$type<Rascunho[]>().notNull(),
  aprovadas: integer().notNull().default(0),
  origem: origem(),
  criadoEm: quando('criado_em'),
}, (t) => [index().on(t.userId), index().on(t.estudoId)])

const ACENTOS = ['áàâãäéèêëíìîïóòôõöúùûüçºª°', 'aaaaaeeeeiiiiooooouuuuc   ']
/** Palavras sem acento e reduzidas à raiz, para "protecao" achar "Proteção". O índice só vale se a busca usar esta mesma expressão. */
export const paraBuscar = (texto: AnyPgColumn) =>
  sql`to_tsvector('portuguese', translate(lower(${texto}), ${sql.raw(`'${ACENTOS[0]}', '${ACENTOS[1]}'`)}))`

export const pagina = pgTable('pagina', {
  materialId: uuid('material_id').notNull().references(() => material.id, { onDelete: 'cascade' }),
  numero: integer().notNull(),
  texto: text().notNull(),
}, (t) => [primaryKey({ columns: [t.materialId, t.numero] }), index('pagina_busca').using('gin', paraBuscar(t.texto))])

// o que ler numa matéria: um texto (resumo, explicação), um endereço de fora, ou os dois
export const conteudo = pgTable('conteudo', {
  id: uuid().primaryKey().defaultRandom(),
  materiaId: uuid('materia_id').notNull().references(() => materia.id, { onDelete: 'cascade' }),
  titulo: text().notNull(),
  texto: text().notNull().default(''),
  endereco: text(),
  origem: origem(),
  criadoEm: quando('criado_em'),
}, (t) => [index().on(t.materiaId), index('conteudo_busca').using('gin', paraBuscar(t.texto))])

export type Fonte = { titulo: string; topico: string; pagina: number | null; material: string | null; materia: string | null; conteudo: string | null }
export const duvida = pgTable('duvida', {
  id: uuid().primaryKey().defaultRandom(),
  userId: userId(),
  estudoId: estudoId(),
  // pergunta e trechos embaralhados: a mesma dúvida sobre o mesmo material não gasta outro pedido
  chave: text().notNull(),
  pergunta: text().notNull(),
  resposta: text().notNull(),
  fontes: jsonb().$type<Fonte[]>().notNull(),
  criadaEm: quando('criada_em'),
}, (t) => [index().on(t.userId, t.estudoId)])

export const limite = pgTable('limite', {
  chave: text().primaryKey(),
  tentativas: integer().notNull(),
  inicio: quando('inicio'),
})

// separada de "user" para a imagem não viajar em toda leitura da sessão
export const foto = pgTable('foto', {
  userId: userId().primaryKey(),
  imagem: text().notNull(),
})

export const tentativa = pgTable('tentativa', {
  id: uuid().primaryKey().defaultRandom(),
  userId: userId(),
  questaoId: uuid('questao_id').notNull().references(() => questao.id, { onDelete: 'cascade' }),
  resposta: text(),
  respondidaEm: quando('respondida_em'),
}, (t) => [index().on(t.userId, t.questaoId)])

export const livro = pgTable('livro', {
  id: uuid().primaryKey().defaultRandom(),
  userId: userId(),
  nome: text().notNull(),
  autor: text(),
  editora: text(),
  resumo: text(),
  situacao: text({ enum: ['quero', 'lendo', 'terminado'] }).notNull().default('quero'),
  unidade: text({ enum: ['paginas', 'capitulos'] }).notNull().default('paginas'),
  atual: integer().notNull().default(0),
  total: integer(),
  origem: origem(),
  mexidoEm: quando('mexido_em'),
}, (t) => [index().on(t.userId)])

// separada de "livro" para as imagens não virem junto com a lista; a versão muda o endereço quando a capa troca
export const capa = pgTable('capa', {
  livroId: uuid('livro_id').primaryKey().references(() => livro.id, { onDelete: 'cascade' }),
  versao: uuid().notNull(),
  imagem: text().notNull(),
})

export const leitura = pgTable('leitura', {
  id: uuid().primaryKey(),
  livroId: uuid('livro_id').notNull().references(() => livro.id, { onDelete: 'cascade' }),
  minutos: integer().notNull(),
  de: integer().notNull(),
  ate: integer().notNull(),
  lidaEm: quando('lida_em'),
}, (t) => [index().on(t.livroId)])
