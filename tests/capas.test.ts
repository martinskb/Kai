import { expect, test } from 'vitest'
import { capaDaMateria } from '../src/capas'

const de = (nome: string, resto = {}) => capaDaMateria({ id: 'abc', nome, desenho: null, cor: null, ...resto })

test('a capa sai do nome, com ou sem acento', () => {
  expect(['Direito Constitucional', 'LGPD e proteção de dados', 'Português', 'Raciocínio lógico', 'Inglês', 'Lógica de Programação', 'Química'].map((n) => de(n).desenho))
    .toEqual(['templo', 'cadeado', 'aspas', 'escada', 'baloes', 'codigo', 'frasco'])
})

test('nome desconhecido ganha sempre a mesma capa, e a escolha da pessoa vale', () => {
  expect(de('Xadrez')).toEqual(de('Xadrez'))
  expect(de('Português', { cor: 'rosa' })).toEqual({ desenho: 'aspas', cor: 'rosa' })
})
