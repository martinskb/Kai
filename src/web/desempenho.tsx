import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import type { Estudo } from './estudos'
import { linhasDe } from './linhas'

export function Desempenho({ estudos }: { estudos: Estudo[] }) {
  const linhas = linhasDe(estudos)
  if (linhas.length === 0) return null
  const soma = (campo: 'total' | 'certas' | 'erradas') => linhas.reduce((n, l) => n + l[campo], 0)
  const [total, certas, erradas] = [soma('total'), soma('certas'), soma('erradas')]
  const parte = (n: number) => (n / total) * 100
  return (
    <section className="desempenho">
      <h2>Desempenho</h2>
      <div className="rosca">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="50" pathLength="100" />
          {certas > 0 && <circle className="certas" cx="60" cy="60" r="50" pathLength="100" style={{ '--parte': parte(certas) } as CSSProperties} />}
          {erradas > 0 && <circle className="erradas" cx="60" cy="60" r="50" pathLength="100" style={{ '--parte': parte(erradas), '--antes': parte(certas) } as CSSProperties} />}
        </svg>
        <p><b>{Math.round(parte(certas))}%</b><small>certas</small></p>
      </div>
      <dl>
        <div><dt><i className="certas" />Certas</dt><dd>{certas}</dd></div>
        <div><dt><i className="erradas" />Erradas</dt><dd>{erradas}</dd></div>
        <div><dt><i />Por fazer</dt><dd>{total - certas - erradas}</dd></div>
      </dl>
      <ul>
        {linhas.map((l) => (
          <li key={l.id}>
            <Link to={l.para} title={`${l.nome}: ${l.certas} certas, ${l.erradas} erradas, ${l.total - l.certas - l.erradas} por fazer`}>
              <span>{l.nome}</span><small>{l.certas} de {l.total}</small>
              <span className="barra-dupla" aria-hidden="true">
                {l.certas > 0 && <i className="certas" style={{ flexGrow: l.certas }} />}
                {l.erradas > 0 && <i className="erradas" style={{ flexGrow: l.erradas }} />}
                {l.total > l.certas + l.erradas && <i style={{ flexGrow: l.total - l.certas - l.erradas }} />}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
