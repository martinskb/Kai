import { useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import type { Fonte } from '../../server/db/schema'
import type { listarDuvidas } from '../../server/duvidas'
import { api } from '../api'
import { Erro, Esqueleto, useDados } from '../comum'
import { useEstudos } from '../estudos'
import { Segurar } from '../opcoes'
import { Texto } from '../texto'

type Duvida = Awaited<ReturnType<typeof listarDuvidas>>[number]

const DeOnde = ({ f }: { f: Fonte }) => (
  <Link to={f.conteudo ? `/materias/${f.materia}/ler/${f.conteudo}` : `/materiais/${f.material}?pagina=${f.pagina}`}>
    {f.titulo}{f.pagina ? `, página ${f.pagina}` : ''}{f.topico && <small>{f.topico}</small>}
  </Link>
)

export function Duvidas() {
  const { id } = useParams()
  const [busca] = useSearchParams()
  const { dados: estudos } = useEstudos()
  const { dados, erro, recarregar } = useDados(() => api<Duvida[]>(`/api/estudos/${id}/duvidas`), `duvidas ${id}`)
  const [pergunta, setPergunta] = useState('')
  const [indo, setIndo] = useState('')
  const [aviso, setAviso] = useState('')
  const [falha, setFalha] = useState('')
  const estudo = estudos?.find((e) => e.id === id)

  async function perguntar(e: FormEvent) {
    e.preventDefault()
    const texto = pergunta.trim()
    if (!texto || indo) return
    setIndo(texto); setAviso(''); setFalha('')
    try {
      const feita = await api<{ resposta: string | null }>(`/api/estudos/${id}/duvidas`, { corpo: { pergunta: texto, materia: busca.get('materia') ?? undefined } })
      if (feita.resposta === null) setAviso('Não achei isso nos materiais deste estudo. Tente com outras palavras ou peça ao seu assistente um texto sobre o assunto.')
      else { setPergunta(''); recarregar() }
    } catch (e) {
      setFalha((e as Error).message)
    }
    setIndo('')
  }

  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  return (
    <>
      <Link className="volta" to={`/estudos/${id}`}>{estudo?.nome ?? 'Estudo'}</Link>
      <h1>Dúvidas</h1>
      <form onSubmit={perguntar} className="perguntar">
        <label htmlFor="pergunta">O que você quer entender?</label>
        <div className="linha acoes">
          <input id="pergunta" value={pergunta} onChange={(e) => setPergunta(e.target.value)} maxLength={500} autoComplete="off" enterKeyHint="send" />
          <button className="principal" disabled={!!indo || !pergunta.trim()}>Perguntar</button>
        </div>
      </form>
      <div role="status">
        {indo && <p className="procurando">Procurando nos seus materiais…</p>}
        {aviso && <p className="aviso">{aviso}</p>}
      </div>
      {falha && <p role="alert" className="erro">{falha}</p>}
      {!dados ? <Esqueleto /> : dados.map((d) => (
        <Segurar key={d.id} como="article" className="duvida" opcoes={{ nome: d.pergunta.slice(0, 60), rota: `/api/duvidas/${d.id}`, oQue: 'dúvida', perde: '', ir: [], aoApagar: recarregar }}>
          <h2>{d.pergunta}</h2>
          <Texto>{d.resposta}</Texto>
          <ul className="fontes" aria-label="De onde veio">{d.fontes.map((f, i) => <li key={i}><DeOnde f={f} /></li>)}</ul>
        </Segurar>
      ))}
    </>
  )
}
