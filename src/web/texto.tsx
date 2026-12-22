import type { ReactNode } from 'react'

const negrito = (t: string) => t.split(/\*\*(.+?)\*\*/).map((p, i) => (i % 2 ? <strong key={i}>{p}</strong> : p))

/** Títulos, listas e negrito. O resto aparece como veio: nada do texto vira HTML nem link. */
export function Texto({ children }: { children: string }) {
  const blocos: ReactNode[] = []
  let itens: string[] = []
  const fecharLista = () => {
    if (itens.length) blocos.push(<ul key={blocos.length}>{itens.map((t, i) => <li key={i}>{negrito(t)}</li>)}</ul>)
    itens = []
  }
  for (const linha of children.split('\n')) {
    const t = linha.trim()
    const item = /^(?:[-*•]|\d+[.)]) +(.+)/.exec(t)
    if (item) { itens.push(item[1]); continue }
    fecharLista()
    if (!t) continue
    const titulo = /^#{1,4} +(.+)/.exec(t)
    blocos.push(titulo ? <h2 key={blocos.length}>{negrito(titulo[1])}</h2> : <p key={blocos.length}>{negrito(t)}</p>)
  }
  fecharLista()
  return <div className="leitura">{blocos}</div>
}
