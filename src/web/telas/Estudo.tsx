import { Link, useNavigate, useParams } from 'react-router'
import { Adicionar } from '../adicionar'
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
          <ul className="fichas">
            {estudo.materias.map((m) => (
              <li key={m.id}><Link to={`/materias/${m.id}`}><CapaQueAnda materia={m} /><b>{m.nome}</b><small>{m.totalQuestoes ? `${m.certas} de ${m.totalQuestoes}` : 'sem questões'}</small></Link></li>
            ))}
            <li>
              <Adicionar className="ficha" pergunta="Qual é a matéria?" exemplo="Nome da matéria" maximo={120}
                criar={async (nome) => { await api(`/api/estudos/${estudo.id}/materias`, { corpo: { nome } }); recarregar() }}><b>Nova matéria</b></Adicionar>
            </li>
          </ul>
        </section>
        <section>
          <h2>Materiais</h2>
          <ul className="fichas">
            {estudo.materiais.map((m) => (
              <li key={m.id}>
                <Link to={`/importar/${m.id}`}><b>{m.titulo}</b>
                  {m.faltam > 0 ? <small className="pendente">{m.faltam} para conferir</small>
                    : <small>{m.aprovadas > 0 ? (m.aprovadas === 1 ? '1 questão' : `${m.aprovadas} questões`) : m.paginas === 1 ? '1 página' : `${m.paginas} páginas`}</small>}
                </Link>
              </li>
            ))}
            <li><Link className="vaga ficha" to={`/importar?estudo=${estudo.id}`}><i aria-hidden="true" /><b>Enviar PDF</b></Link></li>
          </ul>
        </section>
      </div>
      <Editar de={{ ...estudo, ...totais(estudo) }} rota={`/api/estudos/${estudo.id}`} oQue="estudo" aoTrocar={recarregar} aoApagar={() => void irPara('/', { replace: true })}
        perde={estudo.materias.length + estudo.materiais.length === 0 ? '' : 'as matérias, as questões, as respostas e os PDFs dele'} />
    </>
  )
}
