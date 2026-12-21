import { user } from '../src/server/db/auth-schema'
import type { Db } from '../src/server/db/schema'

export async function criarPessoa(db: Db, usuario: string): Promise<string> {
  const id = crypto.randomUUID()
  await db.insert(user).values({ id, name: usuario, username: usuario, email: `${usuario}@estudos.invalid` })
  return id
}
