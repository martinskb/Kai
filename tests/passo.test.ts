import { expect, test } from 'vitest'
import { passo } from '../src/web/passo'

/** Segue os toques e devolve a pilha final. */
function andar(...alvos: string[]) {
  let pilha = ['/']
  for (const alvo of alvos) {
    const [caminho] = alvo.split('?')
    const { voltar, trocar } = passo(pilha, caminho)
    pilha = pilha.slice(0, pilha.length - voltar - (trocar ? 1 : 0)).concat(caminho)
  }
  return pilha
}

test('o Início é a base: chegar nele esvazia a pilha, e voltar dali sai do app', () => {
  expect(andar('/perfil', '/senha', '/')).toEqual(['/'])
  expect(andar('/estudos/a', '/materias/b', '/materias/b/treino', '/')).toEqual(['/'])
  expect(andar('/')).toEqual(['/'])
})

test('trocar de aba ou de estudo não empilha: voltar leva ao Início', () => {
  expect(andar('/estudos/a', '/perfil', '/estudos/a')).toEqual(['/', '/estudos/a'])
  expect(andar('/estudos/a', '/materias/b', '/perfil')).toEqual(['/', '/perfil'])
  expect(andar('/estudos/a', '/materias/b', '/estudos/c')).toEqual(['/', '/estudos/c'])
})

test('voltar por um link é voltar de verdade, e cada tela lembra de onde veio', () => {
  expect(andar('/estudos/a', '/materias/b', '/estudos/a')).toEqual(['/', '/estudos/a'])
  expect(andar('/estudos/a', '/materias/b', '/materias/b/treino', '/materias/b')).toEqual(['/', '/estudos/a', '/materias/b'])
  expect(andar('/estudos/a', '/importar?estudo=a')).toEqual(['/', '/estudos/a', '/importar'])
  expect(andar('/materias/b/treino', '/materias/b')).toEqual(['/', '/materias/b'])
})
