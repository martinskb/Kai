import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import * as schema from './schema'

const migrationsFolder = fileURLToPath(new URL('../../../drizzle', import.meta.url))

export async function abrirBanco(pasta?: string): Promise<schema.Db> {
  if (pasta) mkdirSync(pasta, { recursive: true })
  const db = drizzle(new PGlite(pasta), { schema })
  await migrate(db, { migrationsFolder })
  return db
}
