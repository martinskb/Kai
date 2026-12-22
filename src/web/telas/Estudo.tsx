import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../api'
import { CapaQueAnda } from '../capa'
import { Erro, Esqueleto, NaoEncontrado } from '../comum'
import { Editar } from '../editar'
import { daVez, situacao, totais, useEstudos, type Estudo as Dados } from '../estudos'

/** No celular o treino rápido; no computador, as questões completas. Sem questões, o próximo passo. */
export function Continuar({ estudo }: { estudo: Dados }) {
  const materia = daVez(estudo)
  const pdf = estudo.materiais.find((m) => m.faltam > 0)
  if (!materia) {
    return pdf
      ? <Link className="botao principal" to={`/importar/${pdf.id}`}>Conferir</Link>
      : <Link className="botao principal" to={`/importar?estudo=${estudo.id}`}>Enviar PDF</Link>
  }
  return (
    <>
      <Link className="botao principal no-celular" to={`/materias/${materia.id}/treino`}>Continuar</Link>
      <Link className="botao principal no-computador" to={`/materias/${materia.id}/responder`}>Continuar</Link>
    </>
  )
}

export function Estudo() {
  const { id } = useParams()
  const irPara = useNavigate()
  const { dados, erro, recarregar, buscando } = useEstudos()
  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  const estudo = dados?.find((e) => e.id === id)
  // um estudo recém-criado ainda não está na lista guardada
  if (!dados || (!estudo && buscando)) return <Esqueleto />
  if (!estudo) return <NaoEncontrado texto="Estudo não encontrado." />
  return (
    <>
      <section className="cabeca">
        <CapaQueAnda materia={{ ...estudo, ...totais(estudo) }} />
        <div><h1>{estudo.nome}</h1><p className="aviso">{situacao(estudo)}</p></div>
        <Continuar estudo={estudo} />
      </section>
      <div className="duas">
        <section>
          <h2>Matérias</h2>
          {estudo.materias.length === 0 && <p className="aviso">O Kai cria as matérias a partir das provas que você enviar.</p>}
          <ul className="fichas">
            {estudo.materias.map((m) => (
              <li key={m.id}><Link to={`/materias/${m.id}`}><CapaQueAnda materia={m} /><b>{m.nome}</b><small>{m.totalQuestoes ? `${m.certas} de ${m.totalQuestoes}` : 'sem questões'}</small></Link></li>
            ))}
          </ul>
          <NovaMateria estudo={estudo.id} aoCriar={recarregar} />
        </section>
        <section>
          <h2>Materiais</h2>
          <ul className="fichas">
            {estudo.materiais.map((m) => (
              <li key={m.id}>
                {m.faltam > 0
                  ? <Link to={`/importar/${m.id}`}><b>{m.titulo}</b><small className="pendente">{m.faltam} para conferir</small></Link>
                  : <span><b>{m.titulo}</b><small>{m.aprovadas === 1 ? '1 questão' : `${m.aprovadas} questões`}</small></span>}
              </li>
            ))}
          </ul>
          <Link className="solta" to={`/importar?estudo=${estudo.id}`}><b>Colocar um PDF</b><small>Prova, lista de questões ou um texto para estudar.</small></Link>
        </section>
      </div>
      <Editar de={{ ...estudo, ...totais(estudo) }} rota={`/api/estudos/${estudo.id}`} oQue="estudo" aoTrocar={recarregar} aoApagar={() => void irPara('/', { replace: true })}
        perde={estudo.materias.length + estudo.materiais.length === 0 ? '' : 'as matérias, as questões, as respostas e os PDFs dele'} />
    </>
  )
}

function NovaMateria({ estudo, aoCriar }: { estudo: string; aoCriar: () => void }) {
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function criar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const formulario = evento.currentTarget
    setErro('')
    setEnviando(true)
    try {
      await api(`/api/estudos/${estudo}/materias`, { corpo: { nome: new FormData(formulario).get('nome') } })
      formulario.reset()
      aoCriar()
    } catch (e) {
      setErro((e as Error).message)
    }
    setEnviando(false)
  }

  return (
    <details className="a-mao">
      <summary>Criar matéria à mão</summary>
      <form onSubmit={criar}>
        <div className="linha acoes">
          <input name="nome" aria-label="Nome da matéria" required maxLength={120} autoComplete="off" />
          <button disabled={enviando}>Criar</button>
        </div>
        {erro && <p role="alert" className="erro">{erro}</p>}
      </form>
    </details>
  )
}
