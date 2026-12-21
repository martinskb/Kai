import { beforeAll, beforeEach, expect, test } from 'vitest'
import { abrirBanco } from '../src/server/db/local'
import type { Db } from '../src/server/db/schema'
import { criarMateria, listarMaterias, type Materia } from '../src/server/regras/materias'
import {
  atualizarQuestao, criarQuestao, listarQuestoes, novaQuestao, RegraInvalida, type NovaQuestao,
} from '../src/server/regras/questoes'
import { registrarTentativa, resumo } from '../src/server/regras/tentativas'
import { criarPessoa } from './ajuda'

const ce: NovaQuestao = { tipo: 'certo_errado', enunciado: 'x', gabarito: 'C' }
const multi: NovaQuestao = { tipo: 'multipla', enunciado: 'x', alternativas: ['a', 'b', 'c'], gabarito: 'B' }

let db: Db, kaio: string, maria: string, m: Materia

beforeAll(async () => {
  db = await abrirBanco()
  kaio = await criarPessoa(db, 'kaio')
  maria = await criarPessoa(db, 'maria')
})
beforeEach(async () => { m = await criarMateria(db, kaio, 'LGPD') })

test('corrige e resume, separando em branco', async () => {
  const q = (await criarQuestao(db, kaio, m.id, ce))!
  expect((await registrarTentativa(db, kaio, q.id, 'C'))!.acertou).toBe(true)
  expect((await registrarTentativa(db, kaio, q.id, 'E'))!.acertou).toBe(false)
  expect((await registrarTentativa(db, kaio, q.id, null))!.acertou).toBeNull()
  expect(await resumo(db, kaio, m.id)).toEqual({ acertos: 1, erros: 1, emBranco: 1 })
})
test('corrigir o gabarito corrige o histórico', async () => {
  const q = (await criarQuestao(db, kaio, m.id, ce))!
  await registrarTentativa(db, kaio, q.id, 'E')
  await atualizarQuestao(db, kaio, q.id, { ...ce, gabarito: 'E' })
  expect(await resumo(db, kaio, m.id)).toEqual({ acertos: 1, erros: 0, emBranco: 0 })
})
test('matéria sem tentativas resume em zeros', async () => {
  expect(await resumo(db, kaio, m.id)).toEqual({ acertos: 0, erros: 0, emBranco: 0 })
})
test('uma pessoa não enxerga nem altera nada da outra', async () => {
  const q = (await criarQuestao(db, kaio, m.id, ce))!
  expect(await listarMaterias(db, maria)).toEqual([])
  expect(await listarQuestoes(db, maria, m.id)).toBeNull()
  expect(await criarQuestao(db, maria, m.id, ce)).toBeNull()
  expect(await atualizarQuestao(db, maria, q.id, { ...ce, gabarito: 'E' })).toBeNull()
  expect(await registrarTentativa(db, maria, q.id, 'C')).toBeNull()
  expect(await resumo(db, maria, m.id)).toBeNull()
})
test('tipo da questão não muda', async () => {
  const q = (await criarQuestao(db, kaio, m.id, ce))!
  await expect(atualizarQuestao(db, kaio, q.id, multi)).rejects.toThrow(RegraInvalida)
})
test('questão respondida não perde alternativas e o placar fica intacto', async () => {
  const q = (await criarQuestao(db, kaio, m.id, multi))!
  await registrarTentativa(db, kaio, q.id, 'B')
  await registrarTentativa(db, kaio, q.id, 'C')
  const menor: NovaQuestao = { ...multi, alternativas: ['b', 'c'], gabarito: 'A' }
  await expect(atualizarQuestao(db, kaio, q.id, menor)).rejects.toThrow(
    new RegraInvalida('Esta questão já foi respondida: só dá para acrescentar alternativas no fim. Para mudar as outras, crie uma questão nova.'),
  )
  expect(await atualizarQuestao(db, maria, q.id, menor)).toBeNull()
  expect(await listarQuestoes(db, kaio, m.id)).toEqual([q])
  expect(await resumo(db, kaio, m.id)).toEqual({ acertos: 1, erros: 1, emBranco: 0 })
})
test('questão sem tentativas pode perder alternativas', async () => {
  const q = (await criarQuestao(db, kaio, m.id, multi))!
  expect(await atualizarQuestao(db, kaio, q.id, { ...multi, alternativas: ['a', 'b'] })).toMatchObject({ alternativas: ['a', 'b'] })
})
test('questão respondida aceita alternativa no fim e outro gabarito, mas não troca de ordem', async () => {
  const q = (await criarQuestao(db, kaio, m.id, multi))!
  await registrarTentativa(db, kaio, q.id, 'C')
  await expect(atualizarQuestao(db, kaio, q.id, { ...multi, alternativas: ['b', 'a', 'c'] })).rejects.toThrow(RegraInvalida)
  const maior: NovaQuestao = { ...multi, enunciado: 'y', alternativas: ['a', 'b', 'c', 'w'], gabarito: 'C' }
  expect(await atualizarQuestao(db, kaio, q.id, maior)).toMatchObject({ enunciado: 'y', alternativas: ['a', 'b', 'c', 'w'], gabarito: 'C' })
  expect(await resumo(db, kaio, m.id)).toEqual({ acertos: 1, erros: 0, emBranco: 0 })
})
test('resposta que não existe na questão é recusada e não é gravada', async () => {
  const q = (await criarQuestao(db, kaio, m.id, multi))!
  await expect(registrarTentativa(db, kaio, q.id, 'D')).rejects.toThrow(RegraInvalida)
  expect(await resumo(db, kaio, m.id)).toEqual({ acertos: 0, erros: 0, emBranco: 0 })
})
test.each([
  { ...ce, gabarito: 'X' }, { ...ce, enunciado: '  ' }, { ...multi, gabarito: 'D' },
  { ...multi, alternativas: ['a'] }, { ...multi, alternativas: ['a', ' '] },
])('novaQuestao recusa dados inválidos', (d) => expect(novaQuestao.safeParse(d).success).toBe(false))

test('matérias em ordem alfabética, com total; atualizar substitui tudo', async () => {
  const ana = await criarPessoa(db, 'ana')
  await criarMateria(db, ana, 'Zoologia')
  const etica = await criarMateria(db, ana, ' Ética ')
  const q = (await criarQuestao(db, ana, etica.id, { ...ce, explicacao: 'porque sim', fonte: 'prova' }))!
  expect(await atualizarQuestao(db, ana, q.id, ce)).toMatchObject({ explicacao: null, fonte: null })
  expect((await listarMaterias(db, ana)).map((x) => [x.nome, x.totalQuestoes])).toEqual([['Ética', 1], ['Zoologia', 0]])
})
test('as regras valem mesmo para quem chama sem validar antes', async () => {
  await expect(criarMateria(db, kaio, '  ')).rejects.toThrow(RegraInvalida)
  await expect(criarQuestao(db, kaio, m.id, { ...ce, gabarito: 'X' } as NovaQuestao)).rejects.toThrow()
  expect(await listarQuestoes(db, kaio, m.id)).toEqual([])
})
