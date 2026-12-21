export const Logo = () => (
  <svg className="logo" role="img" aria-label="Kai" viewBox="0 10 184 110">
    <path fill="currentColor" d="M0 10h16v110H0z M16 78 42 50h22L16 101z M24 86 38 72 69 120H47z M168 50h16v70h-16z" />
    <path className="ponto" d="M168 20h16v16h-16z M105 73h24v24h-24z" />
    <path d="M82 57h63v56H89V80" fill="none" stroke="currentColor" strokeWidth="14" />
  </svg>
)

/** Três molduras e o centro: cada quarto do caminho fecha mais uma. */
export function Quadrado({ certas, total }: { certas: number; total: number }) {
  const voltas = total ? Math.floor((certas / total) * 4) : 0
  return (
    <svg className="quadrado" aria-hidden="true" viewBox="0 0 100 100">
      {[6, 21, 36].map((em, i) => (
        <rect key={em} className={i < voltas ? 'cheia' : ''} x={em} y={em} width={100 - 2 * em} height={100 - 2 * em} />
      ))}
      <path className={voltas === 4 ? 'aceso' : ''} d="M46 46h8v8h-8z" />
    </svg>
  )
}

/** As três matérias do momento em anéis; no centro, quantas questões faltam acertar. */
export function Aneis({ partes, faltam }: { partes: { certas: number; totalQuestoes: number }[]; faltam: number }) {
  return (
    <div className="aneis">
      <svg aria-hidden="true" viewBox="0 0 600 600">
        {[37, 95, 153].map((em, i) => {
          const lado = 600 - 2 * em
          const parte = partes[i]
          const feito = parte?.totalQuestoes ? (parte.certas / parte.totalQuestoes) * 100 : 0
          return (
            <g key={em}>
              <rect x={em} y={em} width={lado} height={lado} />
              {feito > 0 && <rect className={`anel${i}`} x={em} y={em} width={lado} height={lado} pathLength={100} strokeDasharray={`${feito} 100`} />}
            </g>
          )
        })}
      </svg>
      <p><strong>{faltam}</strong>para acertar</p>
    </div>
  )
}

export const Avatar = ({ foto, usuario }: { foto: string | null; usuario: string }) =>
  <span className="avatar">{foto ? <img src={foto} alt="" /> : <span aria-hidden="true">{usuario.charAt(0)}</span>}</span>
