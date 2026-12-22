import { parsePath, UNSAFE_createBrowserHistory as criarHistorico, type To } from 'react-router'
import { passo } from './passo'

const CHAVE = 'caminho'
const indice = (): number => history.state?.idx ?? 0

let aoChegar: (() => void) | null = null
// registrado antes do roteador: a parada no meio do caminho não chega a virar tela
window.addEventListener('popstate', (evento) => {
  if (!aoChegar) return
  evento.stopImmediatePropagation()
  const seguir = aoChegar
  aoChegar = null
  // fora do evento, senão o React pula a animação
  setTimeout(seguir)
})

const base = criarHistorico({ v5Compat: true })

const lida = (): string[] => {
  try { return JSON.parse(sessionStorage.getItem(CHAVE) ?? '[]') } catch { return [] }
}
/** Endereços da base até a tela atual; o navegador só conta a posição. */
function pilha(): string[] {
  const guardada = lida()
  return Array.from({ length: indice() + 1 }, (_, i) => (i === indice() ? location.pathname : guardada[i] ?? ''))
}
const anotar = () => sessionStorage.setItem(CHAVE, JSON.stringify(pilha()))

function recuar(quantas: number, depois: () => void) {
  if (quantas === 0) return depois()
  aoChegar = depois
  history.go(-quantas)
}

function ir(to: To, state: unknown, trocando: boolean) {
  // um toque repetido enquanto ainda recua não conta
  if (aoChegar) return
  const { pathname = location.pathname, search = '' } = typeof to === 'string' ? parsePath(to) : to
  // antes de sair, para a volta saber por onde passou
  anotar()
  const { voltar, trocar } = passo(pilha(), pathname, search)
  recuar(voltar, () => {
    base[trocar || trocando ? 'replace' : 'push'](to, state)
    anotar()
  })
}

export const historico: typeof base = {
  get action() { return base.action },
  get location() { return base.location },
  listen: base.listen,
  createHref: base.createHref,
  createURL: base.createURL,
  encodeLocation: base.encodeLocation,
  go: base.go,
  push: (to, state) => ir(to, state, false),
  replace: (to, state) => ir(to, state, true),
}

/** Quem abre o app direto em outra tela também volta para o Início antes de sair. */
export function porBase() {
  const { pathname, search, hash, state } = base.location
  if (indice() !== 0 || pathname === '/' || pathname === '/entrar') return
  base.replace('/')
  anotar()
  base.push({ pathname, search, hash }, state)
  anotar()
}

/** Abre o app do zero em `rota`, sem deixar as telas de antes para trás. */
export const recomecar = (rota: string) => recuar(indice(), () => location.replace(rota))
