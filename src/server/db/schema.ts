import { APPS, type App } from '../../apps'
import { sql } from 'drizzle-orm'
import { boolean, date, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import type { Regras } from '../../simulado'
import type { AnyPgColumn, PgDatabase } from 'drizzle-orm/pg-core'
import { CORES, DESENHOS } from '../../capas'
import type { Rascunho, Topico } from '../../rascunho'
import { user } from './auth-schema'

export * from './auth-schema'
export * from './oauth-schema'

export type Db = PgDatabase<any, typeof import('./schema')>

const userId = () => text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' })
const quando = (nome: string) => timestamp(nome, { withTimezone: true }).notNull().defaultNow()

/** Páginas de um capítulo no arquivo, a primeira e a última. */
export type Capitulo = { titulo: string; de: number; ate: number }
/** Um passo da trilha: uma matéria, o que fazer nela e, se houver, o que ler. */
export type Etapa = { id: string; titulo: string; materia: string; orientacao: string; leitura: string | null; pagina: number | null; topico: string | null; feitaEm: string | null }
export type Trilha = { origem: App | null; etapas: Etapa[] }

// o que a pessoa quer estudar: um concurso, um idioma, um tema. Matérias e PDFs ficam dentro dele
export const estudo = pgTable('estudo', {
  id: uuid().primaryKey().defaultRandom(),
  userId: userId(),
  nome: text().notNull(),
  desenho: text({ enum: DESENHOS }),
  cor: text({ enum: CORES }),
  trilha: jsonb().$type<Trilha>(),
  prova: date(),
  // quem faz a prova: as questões criadas seguem o jeito dela
  banca: text(),
  // as da prova objetiva, lidas do edital
  regras: jsonb().$type<Regras>(),
  foraDoCronograma: boolean('fora_do_cronograma').notNull().default(false),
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
  // quanto vale na prova, em %
  peso: integer(),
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
  topico: jsonb().$type<Topico>(),
  // o que ela cobra, para contar o que mais cai; só nas copiadas de prova
  assunto: text(),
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
  // onde a leitura parou
  lidoEm: timestamp('lido_em', { withTimezone: true }),
  paginaLida: integer('pagina_lida'),
  rascunhos: jsonb().$type<Rascunho[]>().notNull(),
  aprovadas: integer().notNull().default(0),
  // só nos livros
  capitulos: jsonb().$type<Capitulo[]>(),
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
  lidoEm: timestamp('lido_em', { withTimezone: true }),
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

// minutos livres para estudar, de domingo a sábado
export const rotina = pgTable('rotina', {
  userId: userId().primaryKey(),
  semana: jsonb().$type<number[]>().notNull(),
})

export const simulado = pgTable('simulado', {
  id: uuid().primaryKey().defaultRandom(),
  userId: userId(),
  estudoId: estudoId(),
  minutos: integer().notNull(),
  anulam: integer().notNull(),
  // mede o que a pessoa já sabe: aqui, em branco quer dizer "não sei"
  diagnostico: boolean().notNull().default(false),
  // o id da tentativa já nasce aqui: corrigir duas vezes não conta em dobro
  questoes: jsonb().$type<{ id: string; tentativa: string }[]>().notNull(),
  respostas: jsonb().$type<Record<string, string>>().notNull().default({}),
  origem: origem(),
  comecouEm: quando('comecou_em'),
  terminouEm: timestamp('terminou_em', { withTimezone: true }),
  resultado: jsonb().$type<{ certas: number; erradas: number; emBranco: number; nota: number; materias: { id: string; nome: string; certas: number; total: number }[] }>(),
}, (t) => [index().on(t.userId), index().on(t.estudoId)])

// questão errada ou em branco vira ficha e volta de tempos em tempos
export const revisao = pgTable('revisao', {
  questaoId: uuid('questao_id').primaryKey().references(() => questao.id, { onDelete: 'cascade' }),
  // em dias
  intervalo: integer().notNull(),
  volta: date().notNull(),
})

// a que a pessoa escreve: volta como as dos erros
export const ficha = pgTable('ficha', {
  id: uuid().primaryKey().defaultRandom(),
  materiaId: uuid('materia_id').notNull().references(() => materia.id, { onDelete: 'cascade' }),
  frente: text().notNull(),
  verso: text().notNull(),
  origem: origem(),
  // em dias
  intervalo: integer().notNull(),
  volta: date().notNull(),
}, (t) => [index().on(t.materiaId)])

export const objetivo = pgTable('objetivo', {
  id: uuid().primaryKey().defaultRandom(),
  userId: userId(),
  texto: text().notNull(),
  ate: date(),
  // quanto já foi e aonde chegar; sem meta em número, 0 de 1
  feito: integer().notNull().default(0),
  total: integer().notNull().default(1),
  origem: origem(),
  criadoEm: quando('criado_em'),
}, (t) => [index().on(t.userId)])

export const tentativa = pgTable('tentativa', {
  id: uuid().primaryKey().defaultRandom(),
  userId: userId(),
  questaoId: uuid('questao_id').notNull().references(() => questao.id, { onDelete: 'cascade' }),
  resposta: text(),
  respondidaEm: quando('respondida_em'),
}, (t) => [index().on(t.userId, t.questaoId)])
