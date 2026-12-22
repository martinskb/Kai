import { recomecar } from './historico'

/** Últimas respostas, só na memória: sair ou recarregar apaga, e nada fica no aparelho. */
export let guardado = new Map<string, unknown>()

export async function api<T>(rota: string, opcoes: { metodo?: string; corpo?: unknown; arquivo?: File } = {}): Promise<T> {
  const { corpo, arquivo } = opcoes
  const temCorpo = corpo !== undefined || !!arquivo
  let resposta: Response
  try {
    resposta = await fetch(rota, {
      method: opcoes.metodo ?? (temCorpo ? 'POST' : 'GET'),
      headers: temCorpo ? { 'content-type': arquivo ? 'application/pdf' : 'application/json' } : undefined,
      body: arquivo ?? (temCorpo ? JSON.stringify(corpo) : undefined),
    })
  } catch {
    throw new Error('Não consegui conectar. Veja se a internet está funcionando.')
  }
  // recarregar descarta a sessão que o navegador ainda achava válida
  if (resposta.status === 401) recomecar('/entrar')
  const dados = await resposta.json().catch(() => null)
  if (!resposta.ok || dados === null) throw Object.assign(new Error(dados?.erro ?? 'Não deu certo. Tente de novo.'), { status: resposta.status })
  // gravar muda contagens de outras telas; o mapa novo também descarta leituras que ainda estavam no caminho
  if (temCorpo || opcoes.metodo) guardado = new Map()
  return dados as T
}
