import type { ReactNode } from 'react'

export const Logo = () => (
  <svg className="logo" role="img" aria-label="Kai" viewBox="0 10 184 110">
    <path fill="currentColor" d="M0 10h16v110H0z M16 78 42 50h22L16 101z M24 86 38 72 69 120H47z M168 50h16v70h-16z" />
    <path className="ponto" d="M168 20h16v16h-16z" />
    <path className="ponto olho" d="M105 73h24v24h-24z" />
    <path d="M82 57h63v56H89V80" fill="none" stroke="currentColor" strokeWidth="14" />
  </svg>
)

/** Três anéis preenchidos de 0 a 100, com o conteúdo no centro. */
export function Aneis({ partes, children }: { partes: number[]; children: ReactNode }) {
  return (
    <div className="aneis">
      <svg aria-hidden="true" viewBox="0 0 600 600">
        {[37, 95, 153].map((em, i) => {
          const medidas = { x: em, y: em, width: 600 - 2 * em, height: 600 - 2 * em }
          return (
            <g key={em}>
              <rect {...medidas} />
              {partes[i] > 0 && <rect className={`anel${i}`} {...medidas} pathLength={100} strokeDasharray={`${partes[i]} 100`} />}
            </g>
          )
        })}
      </svg>
      <div className="centro">{children}</div>
    </div>
  )
}

export const Avatar = ({ foto, usuario }: { foto: string | null; usuario: string }) =>
  <span className="avatar">{foto ? <img src={foto} alt="" /> : <span aria-hidden="true">{usuario.charAt(0)}</span>}</span>
