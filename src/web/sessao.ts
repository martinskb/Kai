import { useEffect, useState } from 'react'

/** Leitura em andamento. `alvo` em minutos, 0 para livre; `desde` é nulo quando está pausada. */
export type Sessao = { id: string; livro: string; nome: string; alvo: number; somado: number; desde: number | null; avisou: boolean }

const chaveDe = (pessoa: string) => `foco:${pessoa}`

function ler(pessoa: string): Sessao | null {
  try { return JSON.parse(localStorage.getItem(chaveDe(pessoa)) ?? 'null') } catch { return null }
}

export const decorrido = (s: Sessao, agora: number) => s.somado + (s.desde === null ? 0 : Math.max(0, agora - s.desde))
export const pausada = (s: Sessao, agora: number): Sessao => ({ ...s, somado: decorrido(s, agora), desde: null })
export const relogio = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`

/** Fica no aparelho, para recarregar ou sair da tela não perder o tempo. */
export function useSessao(pessoa: string) {
  const [sessao, setSessao] = useState(() => ler(pessoa))
  const [agora, setAgora] = useState(Date.now)
  const correndo = sessao?.desde != null
  useEffect(() => {
    if (!correndo) return
    const batida = setInterval(() => setAgora(Date.now()), 1000)
    return () => clearInterval(batida)
  }, [correndo])
  function mudar(nova: Sessao | null) {
    try {
      if (nova) localStorage.setItem(chaveDe(pessoa), JSON.stringify(nova))
      else localStorage.removeItem(chaveDe(pessoa))
    } catch { /* sem armazenamento, vale só enquanto a tela estiver aberta */ }
    setAgora(Date.now())
    setSessao(nova)
  }
  return { sessao, agora, mudar }
}

let som: AudioContext | undefined
/** Chamado no toque que começa a leitura: sem um toque antes, o navegador não deixa tocar som depois. */
export function prepararSom() {
  try { som ??= new AudioContext(); void som.resume() } catch { /* aparelho sem áudio */ }
}
export function avisarMeta() {
  navigator.vibrate?.([200, 100, 200])
  if (som?.state !== 'running') return
  for (const [i, nota] of [523, 784].entries()) {
    const inicio = som.currentTime + i * 0.22
    const tom = som.createOscillator()
    const volume = som.createGain()
    tom.frequency.value = nota
    volume.gain.setValueAtTime(0.15, inicio)
    volume.gain.exponentialRampToValueAtTime(0.001, inicio + 0.5)
    tom.connect(volume).connect(som.destination)
    tom.start(inicio)
    tom.stop(inicio + 0.5)
  }
}
