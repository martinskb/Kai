import { useEffect } from 'react'

const ouvintes = new Set<() => void>()
/** Chama quando algo pode ter mudado fora desta tela: um assistente mexeu, ou a pessoa voltou para o Kai. */
export const aoMudar = (f: () => void) => {
  ouvintes.add(f)
  return () => { ouvintes.delete(f) }
}
const avisar = () => ouvintes.forEach((f) => f())

/** Mantém uma ligação com o servidor, que só diz "mudou"; os dados vêm pelos pedidos de sempre. */
export function useAoVivo(pessoa: string | undefined) {
  useEffect(() => {
    if (!pessoa) return
    let fio: WebSocket | undefined
    let espera = 1000
    let tentar: number | undefined
    let caiu = false

    function ligar() {
      clearTimeout(tentar)
      soltar()
      const novo = fio = new WebSocket(`${location.origin.replace('http', 'ws')}/api/avisos`)
      novo.onopen = () => {
        espera = 1000
        // o que mudou enquanto a ligação esteve fora não foi avisado
        if (caiu) avisar()
        caiu = false
      }
      novo.onmessage = ({ data }) => { if (data === 'mudou') avisar() }
      novo.onclose = () => {
        caiu = true
        // escondido não insiste: a volta religa
        if (document.visibilityState === 'visible') tentar = window.setTimeout(ligar, espera)
        espera = Math.min(espera * 2, 60_000)
      }
    }
    function soltar() {
      if (!fio) return
      fio.onopen = fio.onmessage = fio.onclose = null
      fio.close()
    }
    function voltou() {
      if (document.visibilityState !== 'visible') return
      avisar()
      // o celular derruba a ligação sem contar; na volta é mais seguro fazer outra
      ligar()
    }
    ligar()
    // sem conversa nenhuma, a rede derruba a ligação
    const pulso = setInterval(() => { if (fio?.readyState === WebSocket.OPEN) fio.send('.') }, 45_000)
    document.addEventListener('visibilitychange', voltou)
    return () => {
      clearTimeout(tentar)
      clearInterval(pulso)
      document.removeEventListener('visibilitychange', voltou)
      soltar()
    }
  }, [pessoa])
}
