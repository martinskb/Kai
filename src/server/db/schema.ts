import { index, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import type { PgDatabase } from 'drizzle-orm/pg-core'
import { user } from './auth-schema'

export * from './auth-schema'

export type Db = PgDatabase<any, typeof import('./schema')>

const userId = () => text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' })
const quando = (nome: string) => timestamp(nome, { withTimezone: true }).notNull().defaultNow()

export const materia = pgTable('materia', {
  id: uuid().primaryKey().defaultRandom(),
  userId: userId(),
  nome: text().notNull(),
  criadaEm: quando('criada_em'),
}, (t) => [index().on(t.userId)])

export const questao = pgTable('questao', {
  id: uuid().primaryKey().defaultRandom(),
  materiaId: uuid('materia_id').notNull().references(() => materia.id, { onDelete: 'cascade' }),
  tipo: text({ enum: ['certo_errado', 'multipla'] }).notNull(),
  enunciado: text().notNull(),
  alternativas: jsonb().$type<string[]>(),
  gabarito: text().notNull(),
  explicacao: text(),
  fonte: text(),
  criadaEm: quando('criada_em'),
}, (t) => [index().on(t.materiaId)])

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
