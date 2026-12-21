import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { api } from '../api'
import { Erro, Esqueleto, useDados } from '../comum'
import { Capa, Destaque, progresso, type Livro } from '../livro'

export function Estante() {
  const { dados, erro, recarregar } = useDados(() => api<Livro[]>('/api/livros'), 'livros')
  if (erro) return <div className="pagina"><Erro mensagem={erro} tentar={recarregar} /></div>
  if (!dados) return <Esqueleto tipo="estante" />
  const lendo = dados.find((l) => l.situacao === 'lendo')
  return (
    <>
      {lendo && (
        <Destaque livro={lendo} titulo={<Link to={`/estante/${lendo.id}`}>{lendo.nome}</Link>}>
          <Link className="continuar" to={`/estante/${lendo.id}/ler`}>Ler agora</Link>
        </Destaque>
      )}
      <section className="materias">
        {lendo ? <h2>Estante</h2> : <h1>Estante</h1>}
        {dados.length === 0 && <p>Coloque aqui um livro que você está lendo ou quer ler.</p>}
        <ul className="quadro">
          {dados.map((l) => (
            <li key={l.id}>
              <Link to={`/estante/${l.id}`}>
                <Capa livro={l} />
                <span className="nome">{l.nome}</span>
                <span>{progresso(l)}</span>
              </Link>
            </li>
          ))}
        </ul>
        <NovoLivro />
      </section>
    </>
  )
}

function NovoLivro() {
  const [nome, setNome] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const irPara = useNavigate()

  async function criar(evento: FormEvent) {
    evento.preventDefault()
    setErro('')
    setEnviando(true)
    try {
      const { id } = await api<{ id: string }>('/api/livros', { corpo: { nome } })
      void irPara(`/estante/${id}`, { state: { buscar: true } })
    } catch (e) {
      setErro((e as Error).message)
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={criar} className="nova-materia">
      <label htmlFor="nome">Novo livro</label>
      <div className="acoes">
        <input id="nome" required maxLength={200} value={nome} onChange={(e) => setNome(e.target.value)} />
        <button className="principal" disabled={enviando}>Colocar</button>
      </div>
      {erro && <p role="alert" className="erro">{erro}</p>}
    </form>
  )
}
