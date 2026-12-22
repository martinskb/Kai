import type { CSSProperties } from 'react'

const DEGRAUS = [0, 1, 2, 3, 4, 5, 6]

/** A escada da entrada. O ponto da logo sobe até `degrau` (0 a 6), um a um, e acende o caminho. */
export const Subida = ({ degrau }: { degrau: number }) => (
  <svg className="subida" aria-hidden="true" viewBox="0 0 700 540" shapeRendering="crispEdges">
    {DEGRAUS.map((i) => <rect key={i} className={i <= degrau ? 'aceso' : undefined} style={{ '--i': i } as CSSProperties} x={i * 100} y={480 - i * 62} width="100" height={500} />)}
    <g className="ponto-anda" style={{ translate: `${degrau * 100}px 0` }}>
      <rect className="ponto-pula" style={{ translate: `0 ${-degrau * 62}px` }} x="24" y="428" width="52" height="52" />
    </g>
  </svg>
)
