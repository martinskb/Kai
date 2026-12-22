import { expect, test } from 'vitest'
import { abrirBanco } from '../src/server/db/local'
import { estudo, materia, questao, tentativa } from '../src/server/db/schema'
import { criarPessoa } from './ajuda'

test('apagar a matéria leva junto questões e tentativas', async () => {
  const db = await abrirBanco()
  const userId = await criarPessoa(db, 'kaio')
  const [e] = await db.insert(estudo).values({ userId, nome: 'Concurso' }).returning()
  const [m] = await db.insert(materia).values({ userId, estudoId: e.id, nome: 'LGPD' }).returning()
  const [q] = await db.insert(questao).values({
    materiaId: m.id, tipo: 'certo_errado', enunciado: 'x', gabarito: 'C' }).returning()
  await db.insert(tentativa).values({ userId, questaoId: q.id, resposta: null })
  await db.delete(materia)
  expect(await db.select().from(tentativa)).toEqual([])
})
