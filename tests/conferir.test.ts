import { expect, test } from 'vitest'
import type { QuestaoCriada, QuestaoLida } from '../src/rascunho'
import { conferir, conferirCriadas } from '../src/web/conferir'

const paginas = [
  'PROVA 2026  Texto para o item 1. O Kai é um aplicativo de estu- dos usado por muita gente. 1 A lei vale para todos, salvo nos casos de urgência. 2 Outra frase qualquer da prova.',
  'Questão 3 A capital é: (A) Brasília (B) “São Paulo” 4 Uma questão a mais, para esta página ter bastante texto, como as de verdade têm.',
  '',
]
const q = (dados: Partial<QuestaoLida>): QuestaoLida => ({
  numero: 1, pagina: 1, materia: 'X', tipo: 'certo_errado', enunciado: 'A lei vale para todos, salvo nos casos de urgência.', alternativas: [], gabarito: 'C', figura: false, ...dados,
})
const duvida = (dados: Partial<QuestaoLida>) => conferir([q(dados)], paginas)[0].duvida

test('cópia fiel passa, mesmo com hífen de fim de linha, aspas e texto de apoio longe dela', () => {
  expect(duvida({})).toBe(null)
  expect(duvida({ enunciado: 'O Kai é um aplicativo de estudos usado por muita gente.\n\nA lei vale para todos, salvo nos casos de urgência.' })).toBe(null)
  expect(duvida({ pagina: 2, tipo: 'multipla', enunciado: 'A capital é:', alternativas: ['Brasília', '"São Paulo"'] })).toBe(null)
})

test('palavra trocada, frase cortada e alternativa inventada ficam marcadas', () => {
  expect(duvida({ enunciado: 'A lei vale para todos, inclusive nos casos de urgência.' })).toBe('texto')
  expect(duvida({ enunciado: 'A lei vale para todos, salvo' })).toBe('texto')
  expect(duvida({ pagina: 2, tipo: 'multipla', enunciado: 'A capital é:', alternativas: ['Brasília', 'Recife'] })).toBe('texto')
})

test('página sem texto é escaneada, figura avisa, e a página errada é corrigida', () => {
  expect(duvida({ pagina: 3, enunciado: 'Só na imagem.' })).toBe('escaneado')
  expect(duvida({ figura: true })).toBe('figura')
  expect(conferir([q({ pagina: 2 })], paginas)[0].pagina).toBe(1)
  expect(conferir([q({ pagina: 99, enunciado: 'Não existe.' })], paginas)[0].pagina).toBe(null)
})

test('questão criada só passa com o trecho no PDF e a mesma resposta na segunda vez', () => {
  const criada = (dados: Partial<QuestaoCriada>) => conferirCriadas([{
    pagina: 2, materia: 'X', tipo: 'certo_errado', enunciado: 'Há exceção para a urgência.', alternativas: [], gabarito: 'C', explicacao: 'A lei abre exceção.',
    trecho: 'A lei vale para todos, salvo nos casos de urgência.', confere: true, ...dados,
  }], paginas)[0]
  expect(criada({})).toMatchObject({ duvida: null, pagina: 1, numero: null, explicacao: 'A lei abre exceção.\n\nNo texto: “A lei vale para todos, salvo nos casos de urgência.”' })
  expect(criada({ confere: false }).duvida).toBe('resposta')
  expect(criada({ trecho: 'A lei não vale para ninguém.' }).duvida).toBe('trecho')
  expect(criada({ trecho: '' }).duvida).toBe('trecho')
  expect(criada({ trecho: 'Só na imagem.', pagina: 3 }).duvida).toBe('escaneado')
})
