import { useEffect, useState, type CSSProperties } from 'react'

const DEGRAUS = [0, 1, 2, 3, 4, 5, 6]
const TOPO = 6

/** A escada da entrada; o último degrau segue até o fim da tela, e é nele que o formulário fica. O ponto da logo vai até `degrau` pulando um por vez; no topo ele comemora e avisa. */
export function Subida({ degrau, aoTopo }: { degrau: number; aoTopo: () => void }) {
  const [em, setEm] = useState(0)
  const festa = em === TOPO
  useEffect(() => {
    if (em === degrau) return
    const passo = setTimeout(() => setEm(em + Math.sign(degrau - em)), 150)
    return () => clearTimeout(passo)
  }, [em, degrau])
  useEffect(() => {
    if (!festa) return
    const fim = setTimeout(aoTopo, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 950)
    return () => clearTimeout(fim)
    // aoTopo muda a cada desenho da tela; recomeçar a contagem atrasaria a entrada
  }, [festa])
  return (
    <svg className={festa ? 'subida festa' : 'subida'} aria-hidden="true" viewBox="0 0 700 540">
      {DEGRAUS.map((i) => <rect key={i} className={i <= em ? 'aceso' : undefined} style={{ '--i': i } as CSSProperties} x={i * 100} y={480 - i * 62} width={i === TOPO ? 4000 : 100} height={3000} shapeRendering="crispEdges" />)}
      <g className="ponto-anda" style={{ translate: `${em * 100}px 0` }}>
        <g className="ponto-pula" style={{ translate: `0 ${-em * 62}px` }}>
          {festa && [0, 1].map((i) => <rect key={i} className="onda" style={{ '--i': i } as CSSProperties} x="24" y="428" width="52" height="52" />)}
          <rect className="ponto-gira" x="24" y="428" width="52" height="52" />
        </g>
      </g>
    </svg>
  )
}
