import { expect, test } from 'vitest'
import { linhasDe } from '../src/web/linhas'
import type { Estudo } from '../src/web/estudos'

const estudo = (id: string, ...materias: [total: number, respondidas: number, certas: number][]) =>
  ({ id, nome: id, materias: materias.map(([totalQuestoes, respondidas, certas], i) => ({ id: `${id}${i}`, nome: `M${i}`, totalQuestoes, respondidas, certas })) }) as unknown as Estudo

test('um estudo mostra as matérias dele; vários, um por linha; sem questão não aparece', () => {
  const a = estudo('a', [10, 6, 4], [0, 0, 0])
  expect(linhasDe([a])).toMatchObject([{ id: 'a0', total: 10, certas: 4, erradas: 2 }])
  expect(linhasDe([a, estudo('b', [5, 1, 1], [5, 2, 0]), estudo('c')])).toMatchObject([{ id: 'a' }, { id: 'b', total: 10, certas: 1, erradas: 2 }])
  expect(linhasDe([estudo('c')])).toEqual([])
})
