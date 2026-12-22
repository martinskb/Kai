import { useEffect, useRef, useState } from 'react'

const RECADOS = ['Leva até um minuto', 'Só deixe o Kai aberto', 'Ainda trabalhando nisso', 'Os maiores demoram um pouco mais']

/** Uma folha que se enche devagar, sem nunca parar. O nível conta o tempo, não o andamento: o Gemini não diz quanto falta. */
export function Espera({ texto, desenhar }: { texto: string; desenhar?: (tela: HTMLCanvasElement, sinal: AbortSignal) => Promise<unknown> }) {
  const tela = useRef<HTMLCanvasElement>(null)
  const [pronta, setPronta] = useState(false)
  const [recado, setRecado] = useState(0)
  useEffect(() => {
    if (!desenhar) return
    const parar = new AbortController()
    // sem o desenho, a folha em branco serve
    desenhar(tela.current!, parar.signal).then(() => { if (!parar.signal.aborted) setPronta(true) }, () => {})
    return () => parar.abort()
  }, [desenhar])
  useEffect(() => {
    const relogio = setInterval(() => setRecado((r) => Math.min(r + 1, RECADOS.length - 1)), 12_000)
    return () => clearInterval(relogio)
  }, [])
  return (
    <div className="espera">
      <div className="papel" aria-hidden="true">
        {desenhar ? <canvas ref={tela} className={pronta ? 'pronta' : undefined} /> : <span className="linhas" />}
        <div className="nivel">{[0, 1].map((n) => <svg key={n} viewBox="0 0 400 20" preserveAspectRatio="none"><path fill="currentColor" d="M0 10q50-14 100 0t100 0 100 0 100 0v11H0z" /></svg>)}</div>
      </div>
      <p role="status">{texto}</p>
      <small key={recado}>{RECADOS[recado]}</small>
    </div>
  )
}
