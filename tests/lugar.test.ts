import { expect, test } from 'vitest'
import { lugar } from '../src/web/lugar'

const tela = { largura: 376, altura: 780 }
test('o menu abre abaixo, acima ou no pé, sempre dentro da tela', () => {
  expect(lugar({ top: 100, bottom: 160, left: 16 }, tela)).toEqual({ left: 16, top: 168 })
  expect(lugar({ top: 600, bottom: 660, left: 16 }, tela)).toEqual({ left: 16, bottom: 188 })
  expect(lugar({ top: 100, bottom: 700, left: 260 }, tela)).toEqual({ left: 96, bottom: 16 })
  // item saindo por cima da tela
  expect(lugar({ top: -90, bottom: -20, left: 0 }, tela)).toEqual({ left: 8, top: 8 })
})
