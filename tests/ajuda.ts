import { user } from '../src/server/db/auth-schema'
import type { Db } from '../src/server/db/schema'
import { criarEstudo } from '../src/server/regras/estudos'
import { criarMateria } from '../src/server/regras/materias'

export async function criarPessoa(db: Db, usuario: string): Promise<string> {
  const id = crypto.randomUUID()
  await db.insert(user).values({ id, name: usuario, username: usuario, email: `${usuario}@estudos.invalid` })
  return id
}

/** Matéria dentro de um estudo novo. */
export async function materiaDe(db: Db, userId: string, nome: string) {
  const { id } = await criarEstudo(db, userId, 'Estudo')
  return (await criarMateria(db, userId, id, nome))!
}
