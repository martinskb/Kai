import { afterEach, expect, test, vi } from 'vitest'
import { api } from '../src/web/api'
import { recomecar } from '../src/web/historico'

// o histórico só existe no navegador
vi.mock('../src/web/historico', () => ({ recomecar: vi.fn() }))

afterEach(() => vi.unstubAllGlobals())

const responder = (resposta: Response) => {
  const pedido = vi.fn(async () => resposta)
  vi.stubGlobal('fetch', pedido)
  return pedido
}

test('envia o corpo como JSON e devolve a resposta', async () => {
  const pedido = responder(Response.json({ id: '1' }, { status: 201 }))
  expect(await api('/api/materias', { corpo: { nome: 'Direito' } })).toEqual({ id: '1' })
  expect(pedido).toHaveBeenCalledWith('/api/materias', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"nome":"Direito"}',
  })
})

test('lança o texto de erro da API, ou um genérico quando não há JSON', async () => {
  responder(Response.json({ erro: 'Informe o nome da matéria.' }, { status: 400 }))
  await expect(api('/api/materias')).rejects.toThrow('Informe o nome da matéria.')
  responder(new Response('', { status: 500 }))
  await expect(api('/api/materias')).rejects.toThrow('Não deu certo. Tente de novo.')
})

test('sem conexão, a mensagem sai em português', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))
  await expect(api('/api/materias')).rejects.toThrow('Não consegui conectar. Veja se a internet está funcionando.')
})

test('em 401 volta para a tela de entrada', async () => {
  responder(Response.json({ erro: 'Entre com seu usuário e senha.' }, { status: 401 }))
  await expect(api('/api/materias')).rejects.toThrow('Entre com seu usuário e senha.')
  expect(recomecar).toHaveBeenCalledWith('/entrar')
})

test('ler insiste quando o servidor falha; gravar não repete', async () => {
  const pedido = vi.fn(async () => (pedido.mock.calls.length < 3 ? new Response('', { status: 500 }) : Response.json({ ok: 1 })))
  vi.stubGlobal('fetch', pedido)
  expect(await api('/api/materias')).toEqual({ ok: 1 })
  expect(pedido).toHaveBeenCalledTimes(3)
  const gravar = responder(new Response('', { status: 500 }))
  await expect(api('/api/materias', { corpo: {} })).rejects.toThrow()
  expect(gravar).toHaveBeenCalledTimes(1)
})
