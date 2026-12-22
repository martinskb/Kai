import { Link, useNavigate, useParams } from 'react-router'
import { Adicionar } from '../adicionar'
import { api } from '../api'
import { CapaQueAnda } from '../capa'
import { Erro, Esqueleto, NaoEncontrado } from '../comum'
import { Veio } from '../conexoes'
import { daVez, situacao, totais, useEstudos, type Estudo as Dados } from '../estudos'
import { daMateria, doEstudo, doMaterial, Mais, Segurar } from '../opcoes'

/** Com trilha, a etapa da vez. Sem ela, a última leitura; sem o que ler, o treino rápido no celular e as questões completas no computador, ou o próximo passo. */
export function Continuar({ estudo, aqui }: { estudo: Dados; aqui?: boolean }) {
  const materia = daVez(estudo)
  const pdf = estudo.materiais.find((m) => m.faltam > 0)
  if (estudo.trilha.proxima) return <Link className="botao principal" to={`/estudos/${estudo.id}/trilha`}>Continuar</Link>
  if (estudo.ler) return <Link className="botao principal" to={estudo.ler}>Continuar</Link>
  const temLeitura = estudo.materiais.length > 0 || estudo.materias.some((m) => m.conteudos > 0)
  if (!materia) {
    // já há o que ler: o próximo passo não é enviar mais um
    if (!pdf && temLeitura) return aqui ? null : <Link className="botao principal" to={`/estudos/${estudo.id}`}>Abrir</Link>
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
  const temLeitura = estudo.materiais.some((m) => m.paginas > 0) || estudo.materias.some((m) => m.conteudos > 0)
  return (
    <>
      <section className="cabeca">
        <CapaQueAnda materia={{ ...estudo, ...totais(estudo) }} />
        <div><h1>{estudo.nome}</h1><p className="aviso">{situacao(estudo)}</p></div>
        <Continuar estudo={estudo} aqui />
        <Mais {...doEstudo(estudo, { aoTrocar: recarregar, aoApagar: () => void irPara('/', { replace: true }) })} />
      </section>
      {(temLeitura || estudo.materias.length > 0) && (
        <p className="acoes">
          {estudo.materias.length > 0 && <Link className="botao" to={`/estudos/${estudo.id}/simulados`}>{totais(estudo).totalQuestoes > 0 ? 'Simulado' : 'Diagnóstico'}</Link>}
          {estudo.materias.some((m) => m.deProva > 0) && <Link className="botao" to={`/estudos/${estudo.id}/assuntos`}>O que mais cai</Link>}
          {estudo.materias.length > 0 && estudo.trilha.total === 0 && <Link className="botao" to={`/estudos/${estudo.id}/trilha`}>Montar trilha</Link>}
          {temLeitura && <Link className="botao" to={`/estudos/${estudo.id}/duvidas`}>Tirar dúvida</Link>}
        </p>
      )}
      {(estudo.trilha.total > 0 || estudo.materias.length > 0) && (
        <ul className="fichas">
          {estudo.trilha.total > 0 && <li><Link to={`/estudos/${estudo.id}/trilha`}>
          <span className="com-comeco"><b>Trilha</b><span>{estudo.trilha.proxima ?? 'Tudo concluído'}</span></span><small>{estudo.trilha.feitas} de {estudo.trilha.total}</small>
          </Link></li>}
          {estudo.materias.length > 0 && <li><Link to={`/estudos/${estudo.id}/erros`}>
            <b>Fichas</b>{estudo.erros.hoje > 0 ? <small className="pendente">{estudo.erros.hoje} para hoje</small> : <small>{estudo.erros.total || 'criar'}</small>}
          </Link></li>}
        </ul>
      )}
      <div className="duas">
        <section>
          <h2>Matérias</h2>
          <ul className="fichas">
            {estudo.materias.map((m) => (
              <Segurar key={m.id} opcoes={daMateria(m, { aoTrocar: recarregar })}><Link to={`/materias/${m.id}`}><CapaQueAnda materia={m} /><b>{m.nome}</b><small>{m.totalQuestoes ? `${m.certas} de ${m.totalQuestoes}` : m.conteudos ? (m.conteudos === 1 ? '1 leitura' : `${m.conteudos} leituras`) : 'sem questões'}</small></Link></Segurar>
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
            {/* o que é de uma matéria aparece dentro dela */}
            {estudo.materiais.filter((m) => !m.materiaId || m.faltam > 0).map((m) => (
              <Segurar key={m.id} opcoes={doMaterial(m, recarregar)}>
                <Link to={m.capitulos ? `/materiais/${m.id}/livro` : m.faltam === 0 && m.paginas > 0 ? `/materiais/${m.id}` : `/importar/${m.id}`}><Veio origem={m.origem} /><b>{m.titulo}</b>
                  {m.faltam > 0 ? <small className="pendente">{m.faltam} para conferir</small>
                    : <small>{m.aprovadas > 0 ? (m.aprovadas === 1 ? '1 questão' : `${m.aprovadas} questões`) : m.paginas === 1 ? '1 página' : `${m.paginas} páginas`}</small>}
                </Link>
              </Segurar>
            ))}
            <li><Link className="vaga ficha" to={`/importar?estudo=${estudo.id}`}><i aria-hidden="true" /><b>Enviar PDF</b></Link></li>
          </ul>
        </section>
      </div>
    </>
  )
}
