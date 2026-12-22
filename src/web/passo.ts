const ABAS = ['/importar', '/estante', '/perfil']

/**
 * Como ir de uma tela a outra sem empilhar repetidas: o Início é sempre a base, abas e estudos ficam logo acima dele,
 * e ir para uma tela por onde a pessoa já passou é voltar até ela. Assim o voltar do Início sai do app.
 * `pilha`: os endereços da base até a tela atual. `voltar`: quantas telas tirar antes; `trocar`: pôr no lugar da que sobrou, em vez de em cima.
 */
export function passo(pilha: string[], alvo: string, busca = ''): { voltar: number; trocar: boolean } {
  const topo = pilha.length - 1
  const ja = alvo === '/' ? 0 : pilha.lastIndexOf(alvo)
  if (ja >= 0) return { voltar: topo - ja, trocar: true }
  // com busca não é a aba: é "enviar para este estudo", que volta para ele
  const primeiroNivel = (ABAS.includes(alvo) && !busca) || /^\/estudos\/[^/]+$/.test(alvo)
  if (primeiroNivel && topo > 0) return { voltar: topo - 1, trocar: true }
  // sair de uma tela para a de cima dela, sem ter vindo de lá
  if (pilha[topo].startsWith(`${alvo}/`)) return { voltar: 0, trocar: true }
  return { voltar: 0, trocar: false }
}
