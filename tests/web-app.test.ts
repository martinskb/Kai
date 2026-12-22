import { beforeEach, expect, test, vi } from 'vitest'

vi.stubGlobal('window', new EventTarget())
const { modoDeInstalar } = await import('../src/web/instalar')
const { decorrido, pausada, relogio } = await import('../src/web/sessao')
const { ficouVelha } = await import('../src/web/versao')
const { falta, tempo } = await import('../src/web/livro')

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

test('o tempo pausado não conta e o relógio passa de uma hora', () => {
  const s = { id: '1', livro: 'l', nome: 'L', alvo: 30, somado: 60_000, desde: 1000, avisou: false }
  expect(decorrido(s, 31_000)).toBe(90_000)
  expect(decorrido(pausada(s, 31_000), 999_000)).toBe(90_000)
  expect([relogio(65_000), relogio(3_725_000)]).toEqual(['1:05', '62:05'])
})

test('tempo de leitura e quanto falta', () => {
  expect([tempo(45), tempo(60), tempo(125)]).toEqual(['45 min', '1h', '2h05'])
  const l = { id: 'l', nome: 'L', autor: null, editora: null, resumo: null, situacao: 'lendo', unidade: 'paginas', atual: 40, total: 100, capa: null, origem: null, minutos: 25, avancou: 20, minutosAvancando: 20 } as const
  expect([falta(l), falta({ ...l, total: null }), falta({ ...l, avancou: 0 }), falta({ ...l, minutosAvancando: 5 })]).toEqual(['1h', null, null, null])
})
