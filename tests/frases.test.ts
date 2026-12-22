import { expect, test } from 'vitest'
import { cumprimento, FRASES, sortearFrase } from '../src/web/frases'

test('cumprimento segue a hora do aparelho', () => {
  expect([4, 5, 11, 12, 17, 18, 0].map(cumprimento)).toEqual(['Boa noite', 'Bom dia', 'Bom dia', 'Boa tarde', 'Boa tarde', 'Boa noite', 'Boa noite'])
})

test('mais de cem frases, sem repetir', () => {
  expect(FRASES.length).toBeGreaterThanOrEqual(100)
  expect(new Set(FRASES.map((f) => f.texto)).size).toBe(FRASES.length)
  let antes = sortearFrase()
  for (let i = 0; i < 500; i++) { const agora = sortearFrase(); expect(agora).not.toBe(antes); antes = agora }
})
