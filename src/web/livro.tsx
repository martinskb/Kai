import type { ReactNode } from 'react'
import type { listarLivros } from '../server/regras/livros'

export type Livro = Awaited<ReturnType<typeof listarLivros>>[number]

export const tempo = (minutos: number) =>
  minutos < 60 ? `${minutos} min` : `${Math.floor(minutos / 60)}h${minutos % 60 ? String(minutos % 60).padStart(2, '0') : ''}`

export const unidade = (l: Livro, quantas: number) =>
  l.unidade === 'paginas' ? (quantas === 1 ? 'página' : 'páginas') : (quantas === 1 ? 'capítulo' : 'capítulos')

export function progresso(l: Livro): string {
  if (l.situacao === 'quero') return 'quero ler'
  if (l.situacao === 'terminado') return 'terminado'
  return `${l.unidade === 'paginas' ? 'pág.' : 'cap.'} ${l.atual}${l.total ? ` de ${l.total}` : ''}`
}

/** Quanto falta, pelo ritmo das leituras já feitas; com menos de 10 minutos o palpite seria ruim. */
export function falta(l: Livro): string | null {
  if (!l.total || l.situacao === 'terminado' || !l.avancou || l.minutosAvancando < 10) return null
  return tempo(Math.max(1, Math.round((l.total - l.atual) * (l.minutosAvancando / l.avancou))))
}

/** A capa ganha cor de baixo para cima conforme a leitura. Sem total não há medida: fica colorida. */
export function Capa({ livro: l }: { livro: Livro }) {
  const lido = l.situacao === 'quero' ? 0 : l.situacao === 'terminado' || !l.total ? 100 : (l.atual / l.total) * 100
  const endereco = `/api/livros/${l.id}/capa?v=${l.capa}`
  return (
    <span className="capa" aria-hidden="true">
      {l.capa ? (
        <>
          <img className="apagada" src={endereco} alt="" />
          <img src={endereco} alt="" style={{ clipPath: `inset(${100 - lido}% 0 0 0)` }} />
        </>
      ) : (
        <>
          <span className="cheio" style={{ height: `${lido}%` }} />
          <span className="titulo">{l.nome}</span>
        </>
      )}
      {l.capa && lido > 0 && lido < 100 && <span className="linha-lida" style={{ bottom: `${lido}%` }} />}
    </span>
  )
}

export function Destaque({ livro: l, titulo, children }: { livro: Livro; titulo: ReactNode; children?: ReactNode }) {
  const resta = falta(l)
  return (
    <section className="destaque">
      <div className="lendo">
        <Capa livro={l} />
        <div className="marca-pagina">
          {l.situacao === 'lendo' ? <p><strong>{l.atual}</strong>{l.total ? `de ${l.total} ${unidade(l, l.total)}` : unidade(l, l.atual)}</p> : <p><strong className="palavra">{progresso(l)}</strong></p>}
          {l.minutos > 0 && <p><b>{tempo(l.minutos)} de leitura</b>{resta && <><br />faltam cerca de {resta}</>}</p>}
        </div>
      </div>
      <div className="sobre">
        <h1 className="nome">{titulo}</h1>
        {(l.autor || l.editora) && <p className="aviso">{[l.autor, l.editora].filter(Boolean).join(', ')}</p>}
        {l.resumo && <p>{l.resumo}</p>}
        {children}
      </div>
    </section>
  )
}
