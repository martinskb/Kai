import { beforeEach, expect, test, vi } from 'vitest'

vi.stubGlobal('window', new EventTarget())
const { modoDeInstalar } = await import('../src/web/instalar')
const { ficouVelha } = await import('../src/web/versao')

beforeEach(() => { vi.unstubAllGlobals() })

test('como instalar em cada aparelho', () => {
  const modo = (ua: string, instalado = false, temAviso = false) => modoDeInstalar({ ua, instalado, temAviso })
  expect([modo('Android Chrome', false, true), modo('Android Firefox'), modo('iPhone Safari'), modo('iPhone CriOS'), modo('X11 Linux'), modo('Android', true, true)])
    .toEqual(['botao', 'menu', 'ios', 'ios-safari', 'nada', 'nada'])
})

test('versão nova: só quando a página aponta para outro código', () => {
  const pagina = '<script type="module" src="/assets/index-NOVO.js"></script>'
  expect(ficouVelha(pagina, '/assets/index-VELHO.js')).toBe(true)
  expect(ficouVelha(pagina, '/assets/index-NOVO.js')).toBe(false)
  // resposta estranha ou sem conexão não pode prender o app recarregando
  expect(ficouVelha('', '/assets/index-VELHO.js')).toBe(false)
  expect(ficouVelha('<h1>Entre na rede</h1>', '/assets/index-VELHO.js')).toBe(false)
})

