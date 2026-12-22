import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { api } from '../api'
import { CapaQueAnda } from '../capa'
import { Erro, Esqueleto } from '../comum'
import { situacao, totais, useEstudos, type Estudo } from '../estudos'
import { Continuar } from './Estudo'

const Capa = ({ estudo }: { estudo: Estudo }) => <CapaQueAnda materia={{ ...estudo, ...totais(estudo) }} />

export function Inicio() {
  const { dados, erro, recarregar } = useEstudos()
  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  if (!dados) return <Esqueleto tipo="inicio" />
  if (dados.length === 0) {
    return (
      <div className="primeiro">
        <h1>O que você quer estudar?</h1>
        <NovoEstudo />
        <p className="aviso">Dê um nome. Depois é só colocar os PDFs, e o Kai separa as matérias.</p>
      </div>
    )
  }
  const [ultimo, ...outros] = dados
  return (
    <div className="estudos">
      <h1>Seus estudos</h1>
      <div className={outros.length ? 'grade' : 'grade so-um'}>
        <article className="estudo">
          <Capa estudo={ultimo} />
          <div>
            <p><Link to={`/estudos/${ultimo.id}`}>{ultimo.nome}</Link><small>{situacao(ultimo)}</small></p>
            <Continuar estudo={ultimo} />
          </div>
        </article>
        {outros.length > 0 && <Cartoes estudos={outros.slice(0, 2)} />}
      </div>
      {outros.length > 2 && <Cartoes estudos={outros.slice(2)} />}
      <NovoEstudo rotulo />
    </div>
  )
}

const Cartoes = ({ estudos }: { estudos: Estudo[] }) => (
  <ul className="outros">
    {estudos.map((e) => <li key={e.id}><Link className="estudo" to={`/estudos/${e.id}`}><Capa estudo={e} /><p><b>{e.nome}</b><small>{situacao(e)}</small></p></Link></li>)}
  </ul>
)

function NovoEstudo({ rotulo = false }) {
  const [nome, setNome] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const irPara = useNavigate()

  async function criar(evento: FormEvent) {
    evento.preventDefault()
    setErro('')
    setEnviando(true)
    try {
      const { id } = await api<{ id: string }>('/api/estudos', { corpo: { nome } })
      void irPara(`/estudos/${id}`)
    } catch (e) {
      setErro((e as Error).message)
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={criar} className="novo">
      <label htmlFor="nome" className={rotulo ? undefined : 'so-leitor'}>O que você quer estudar?</label>
      <div className="linha acoes">
        <input id="nome" required maxLength={120} autoComplete="off" placeholder="Concurso, idioma, assunto…" value={nome} onChange={(e) => setNome(e.target.value)} />
        <button className="principal" disabled={enviando}>Criar</button>
      </div>
      {erro && <p role="alert" className="erro">{erro}</p>}
    </form>
  )
}
