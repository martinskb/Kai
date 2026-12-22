import { expect, test } from 'vitest'
import { escreverTom, lerTom, tinta } from '../src/tons'

test('as cores antigas viram pontos da roda, iguais ao que eram', () => {
  expect(tinta(lerTom('vinho')!)).toEqual({ l: .42, c: .145, h: 15 })
  expect(tinta(lerTom('azul')!)).toEqual({ l: .42, c: .125, h: 258 })
})

test('a roda inteira dá uma cor válida, sem salto entre vizinhas', () => {
  let antes = tinta({ matiz: 359, forca: 100 })
  for (let matiz = 0; matiz < 360; matiz++) {
    const cor = tinta(lerTom(escreverTom({ matiz, forca: 100 }))!)
    expect(cor.l).toBeGreaterThanOrEqual(.42)
    expect(cor.l).toBeLessThanOrEqual(.48)
    expect(Math.abs(cor.c - antes.c)).toBeLessThan(.005)
    antes = cor
  }
  expect(tinta({ matiz: 200, forca: 0 }).c).toBe(0)
  for (const ruim of ['', '360-10', '1-101', 'constructor', null]) expect(lerTom(ruim)).toBeNull()
})
