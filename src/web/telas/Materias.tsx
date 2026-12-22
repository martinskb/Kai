import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import type { listarMaterias } from '../../server/regras/materias'
import { api } from '../api'
import { CapaMateria, Figura } from '../capa'
import { Erro, Esqueleto, useDados } from '../comum'

export type ListaDeMaterias = Awaited<ReturnType<typeof listarMaterias>>

export function Materias() {
  const { dados, erro, recarregar } = useDados(() => api<ListaDeMaterias>('/api/materias'), 'materias')
  if (erro) return <div className="pagina"><Erro mensagem={erro} tentar={recarregar} /></div>
  if (!dados) return <Esqueleto tipo="inicio" />

  const faltaEm = (m: ListaDeMaterias[number]) => m.totalQuestoes - m.certas
  // a que mais falta acertar; sem questões ainda, a primeira
  const [vez] = dados.toSorted((a, b) => faltaEm(b) - faltaEm(a))

  if (!vez) {
    return (
      <section className="vitrine">
        <Figura desenho="livro" cor="azul" cheia={30} />
        <div className="painel">
          <h1>Comece aqui</h1>
          <p>Crie uma matéria e coloque questões nela. Cada acerto acende um pedaço da capa.</p>
          <NovaMateria aoCriar={recarregar} />
          <Link className="continuar suave" to="/importar">Ou envie o PDF de uma prova</Link>
        </div>
      </section>
    )
  }

  const falta = faltaEm(vez)
  return (
    <>
      <section className="vitrine">
        <CapaMateria materia={vez} />
        <div className="painel">
          <h1 className="nome"><Link to={`/materias/${vez.id}`}>{vez.nome}</Link></h1>
          {vez.totalQuestoes === 0 ? <p>Coloque a primeira questão para começar a acender a capa.</p> : (
            <p className="placar-da-vez">
              <span>{falta === 0 ? 'capa completa' : falta === 1 ? 'falta 1 para completar a capa' : `faltam ${falta} para completar a capa`}</span>
              <strong>{vez.certas}<small>/{vez.totalQuestoes}</small><span className="so-leitor"> certas</span></strong>
            </p>
          )}
          {vez.totalQuestoes === 0 ? <Link className="continuar" to={`/materias/${vez.id}/questoes/nova`}>Criar questão</Link> : (
            <>
              <Link className="continuar no-celular" to={`/materias/${vez.id}/treino`}>Treino rápido</Link>
              <Link className="continuar no-computador" to={`/materias/${vez.id}/responder`}>Continuar</Link>
            </>
          )}
        </div>
      </section>
      <section className="materias">
        <div className="titulo-com-acao"><h2>Matérias</h2><Link className="botao" to="/importar">Enviar PDF</Link></div>
        <ul className="quadro">
          {dados.map((m) => (
            <li key={m.id}>
              <Link to={`/materias/${m.id}`}>
                <CapaMateria materia={m} />
                <b>{m.nome}</b>
                <small>{m.totalQuestoes === 0 ? 'sem questões' : `${m.certas} de ${m.totalQuestoes} certas`}</small>
              </Link>
            </li>
          ))}
        </ul>
        <NovaMateria aoCriar={recarregar} />
      </section>
    </>
  )
}

function NovaMateria({ aoCriar }: { aoCriar: () => void }) {
  const [nome, setNome] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function criar(evento: FormEvent) {
    evento.preventDefault()
    setErro('')
    setEnviando(true)
    try {
      await api('/api/materias', { corpo: { nome } })
      setNome('')
      aoCriar()
    } catch (e) {
      setErro((e as Error).message)
    }
    setEnviando(false)
  }

  return (
    <form onSubmit={criar} className="nova-materia">
      <label htmlFor="nome">Nova matéria</label>
      <div className="acoes">
        <input id="nome" required maxLength={120} value={nome} onChange={(e) => setNome(e.target.value)} />
        <button className="principal" disabled={enviando}>Criar</button>
      </div>
      {erro && <p role="alert" className="erro">{erro}</p>}
    </form>
  )
}
