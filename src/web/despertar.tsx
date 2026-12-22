import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { flushSync } from 'react-dom'
import { Logo } from './marca'
import { abrirPorta } from './tom'

// degraus à esquerda e à direita do ponto: cobrem a tela larga e o que entra a cada pulo
const DEGRAUS = Array.from({ length: 18 }, (_, i) => i - 8)

/**
 * Cobre a abertura. O banco dorme quando ninguém usa e leva um instante para responder:
 * enquanto isso o ponto da logo sobe uma escada sem fim. Com a página pronta, ele se abre nela;
 * sem ninguém dentro, a entrada já é a mesma cena e só aparece.
 */
export function Despertar({ pronto, dentro }: { pronto: boolean; dentro: boolean }) {
  const [fase, setFase] = useState<'subindo' | 'saindo' | 'fora'>('subindo')
  const ponto = useRef<SVGRectElement>(null)
  useEffect(() => {
    // só a primeira resposta conta: depois disso, consultar a sessão de novo não cobre a tela
    if (!pronto || fase !== 'subindo') return
    const inicio = performance.now()
    const olhar = setInterval(() => {
      // a tela ainda se montando espera aqui dentro, mas não para sempre
      if (document.querySelector('.esqueleto') && performance.now() - inicio < 5000) return
      clearInterval(olhar)
      if (dentro) void abrirPorta(ponto.current, () => flushSync(() => setFase('fora')))
      else setFase('saindo')
    }, 310)
    return () => clearInterval(olhar)
  }, [pronto, dentro, fase])
  useEffect(() => {
    if (fase !== 'saindo') return
    const relogio = setTimeout(() => setFase('fora'), 400)
    return () => clearTimeout(relogio)
  }, [fase])
  if (fase === 'fora') return null
  return (
    <div className={`despertar ${fase}`} role="status">
      <span className="so-leitor">Abrindo o Kai…</span>
      <Logo />
      <svg aria-hidden="true" viewBox="0 0 100 62">
        <g className="escada">
          {DEGRAUS.map((i) => <rect key={i} className={i <= 0 ? 'aceso' : i === 1 ? 'proximo' : undefined} style={{ '--i': Math.abs(i) } as CSSProperties} x={i * 100} y={-i * 62} width="100" height="3000" shapeRendering="crispEdges" />)}
        </g>
        <rect ref={ponto} className="saltador" x="24" y="-52" width="52" height="52" />
      </svg>
    </div>
  )
}
