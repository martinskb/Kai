import { expect, test } from 'vitest'
import { distribuir, somarDias, type Fila } from '../src/cronograma'

const etapas = (n: number, minutos: number) => Array.from({ length: n }, (_, i) => ({ titulo: `E${i + 1}`, materia: 'M', minutos, rever: false }))
const fila = (id: string, itens: Fila['itens'], prova: string | null = null): Fila => ({ id, prova, itens })
// 2026-12-22 é terça
const HOJE = '2026-12-22'
const TODO_DIA = [60, 60, 60, 60, 60, 60, 60]

test('cabe no tempo de cada dia, na ordem, e dia sem tempo fica vazio', () => {
  const { dias, estudos } = distribuir(HOJE, [0, 60, 30, 0, 60, 60, 0], [fila('a', etapas(4, 40))])
  expect(dias.slice(0, 6).map((d) => d.blocos.map((b) => [b.titulo, b.minutos, b.continua]))).toEqual([
    [['E1', 30, false]], [], [['E1', 10, true], ['E2', 40, false], ['E3', 10, false]], [['E3', 30, true], ['E4', 30, false]], [], [],
  ])
  expect(estudos).toEqual([{ id: 'a', fim: '2026-12-28', faltam: 0 }])
})

test('o que já foi feito hoje desconta do dia, e passar do tempo não vira dívida', () => {
  expect(distribuir(HOJE, TODO_DIA, [fila('a', etapas(1, 60))], 45).dias[0].blocos).toMatchObject([{ minutos: 15 }])
  expect(distribuir(HOJE, TODO_DIA, [fila('a', etapas(1, 60))], 90).dias.slice(0, 2).map((d) => d.blocos.length)).toEqual([0, 1])
})

test('a prova mais perto pesa mais, nada cai depois dela, e o que não coube é avisado', () => {
  const { dias, estudos } = distribuir(HOJE, TODO_DIA, [fila('longe', etapas(3, 60)), fila('perto', etapas(5, 60), somarDias(HOJE, 3))])
  expect(dias.slice(0, 3).flatMap((d) => d.blocos.map((b) => b.estudo))).toEqual(['perto', 'perto', 'perto'])
  expect(dias.slice(3).some((d) => d.blocos.some((b) => b.estudo === 'perto'))).toBe(false)
  expect(estudos).toEqual([{ id: 'longe', fim: somarDias(HOJE, 5), faltam: 0 }, { id: 'perto', fim: null, faltam: 120 }])
  // prova que já passou não some com o estudo
  expect(distribuir(HOJE, TODO_DIA, [fila('a', etapas(1, 60), '2026-12-01')]).estudos[0].fim).toBe(HOJE)
})

test('dois estudos iguais andam juntos', () => {
  const { dias } = distribuir(HOJE, TODO_DIA, [fila('a', etapas(4, 30)), fila('b', etapas(4, 30))])
  expect(dias.slice(0, 4).map((d) => new Set(d.blocos.map((b) => b.estudo)).size)).toEqual([2, 2, 2, 2])
})
