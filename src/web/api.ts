/** Últimas respostas, só na memória: sair ou recarregar apaga, e nada fica no aparelho. */
export let guardado = new Map<string, unknown>()

export async function api<T>(rota: string, opcoes: { metodo?: string; corpo?: unknown } = {}): Promise<T> {
  const temCorpo = opcoes.corpo !== undefined
  let resposta: Response
  try {
    resposta = await fetch(rota, {
      method: opcoes.metodo ?? (temCorpo ? 'POST' : 'GET'),
      headers: temCorpo ? { 'content-type': 'application/json' } : undefined,
      body: temCorpo ? JSON.stringify(opcoes.corpo) : undefined,
    })
  } catch {
    throw new Error('Sem conexão com o servidor. Tente de novo.')
  }
  // recarregar descarta a sessão que o navegador ainda achava válida
  if (resposta.status === 401) location.assign('/entrar')
  const dados = await resposta.json().catch(() => null)
  if (!resposta.ok || dados === null) throw new Error(dados?.erro ?? 'Algo deu errado. Tente de novo.')
  // gravar muda contagens de outras telas; o mapa novo também descarta leituras que ainda estavam no caminho
  if (temCorpo || opcoes.metodo) guardado = new Map()
  return dados as T
}
