import { Link, useNavigate, useParams } from 'react-router'
import type { listarConteudos } from '../../server/regras/conteudos'
import type { Questao } from '../../server/regras/questoes'
import type { resumo } from '../../server/regras/tentativas'
import { perguntaDe } from '../../rascunho'
import { api } from '../api'
import { CapaQueAnda } from '../capa'
import { Erro, Esqueleto, NaoEncontrado, useDados } from '../comum'
import { Veio } from '../conexoes'
import { CriarParecidas } from '../criar'
import { site } from './Ler'
import { useEstudos, type ListaDeMaterias } from '../estudos'
import { daMateria, daQuestao, doConteudo, enviarPara, Mais, Segurar } from '../opcoes'

type Conteudos = NonNullable<Awaited<ReturnType<typeof listarConteudos>>>
export type Placar = NonNullable<Awaited<ReturnType<typeof resumo>>>

export function Totais({ acertos, erros, emBranco }: Placar) {
  return (
    <dl className="totais">
      <div><dt>Acertos</dt><dd>{acertos}</dd></div>
      <div><dt>Erros</dt><dd>{erros}</dd></div>
      <div><dt>Em branco</dt><dd>{emBranco}</dd></div>
    </dl>
  )
}

export function Materia() {
  const { id } = useParams()
  const irPara = useNavigate()
  const { dados: estudos } = useEstudos()
  const { dados, erro, recarregar } = useDados(() => Promise.all([
    api<Placar>(`/api/materias/${id}/resumo`),
    api<Questao[]>(`/api/materias/${id}/questoes`),
    api<ListaDeMaterias>('/api/materias'),
    api<Conteudos>(`/api/materias/${id}/conteudos`),
  ]), `materia ${id}`)

  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  // enquanto o resto carrega, o alto da tela já vem da lista de estudos
  const materia = (dados?.[2] ?? estudos?.flatMap((e) => e.materias))?.find((m) => m.id === id)
  const estudo = estudos?.find((e) => e.id === materia?.estudoId)
  if (!materia) return dados ? <NaoEncontrado texto="Matéria não encontrada." /> : <Esqueleto />
  const cabeca = (
    <>
      {estudo && <Link className="volta" to={`/estudos/${estudo.id}`}>{estudo.nome}</Link>}
      <section className="cabeca">
        <CapaQueAnda materia={materia} />
        <div>
          <h1 className="nome">{materia.nome}</h1>
          <p className="aviso">{materia.totalQuestoes === 0 ? (materia.conteudos ? '' : 'sem questões') : `${materia.certas} de ${materia.totalQuestoes} certas`}</p>
        </div>
        <Mais {...daMateria(materia, { aoTrocar: recarregar, aoApagar: () => void irPara(`/estudos/${materia.estudoId}`, { replace: true }) })} />
      </section>
    </>
  )
  if (!dados) return <>{cabeca}<Esqueleto /></>
  const [placar, questoes, , conteudos] = dados

  return (
    <>
      {cabeca}
      <p className="acoes">
        {questoes.some((q) => q.tipo === 'certo_errado') && <Link className="botao treino" to={`/materias/${id}/treino`}>Treino rápido</Link>}
        {questoes.length > 0 && <Link className="botao completas" to={`/materias/${id}/responder`}>Questões completas</Link>}
        {conteudos.length > 0 && <Link className="botao" to={`/estudos/${materia.estudoId}/duvidas?materia=${id}`}>Tirar dúvida</Link>}
        {questoes.length === 0 && (
          <>
            <Link className="botao principal" to={enviarPara(materia)}>Enviar PDF</Link>
            <Link className="botao" to={`/materias/${id}/questoes/nova`}>Nova questão</Link>
          </>
        )}
      </p>
      {questoes.length > 0 && <Totais {...placar} />}
      {conteudos.length > 0 && (
        <>
          <h2>Para ler</h2>
          <ul className="fichas ler">
            {conteudos.map((c) => {
              const miolo = <><Veio origem={c.origem} /><b>{c.titulo}</b><small>{c.endereco ? site(c.endereco) : `${Math.max(1, Math.round(c.letras / 1000))} min`}</small></>
              return (
                <Segurar key={c.id} opcoes={doConteudo(c, recarregar)}>
                  {c.letras === 0 && c.endereco ? <a href={c.endereco} target="_blank" rel="noopener noreferrer">{miolo}</a> : <Link to={`/materias/${id}/ler/${c.id}`}>{miolo}</Link>}
                </Segurar>
              )
            })}
          </ul>
        </>
      )}
      <h2>Questões</h2>
      {questoes.length > 0 && <CriarParecidas materia={materia.id} />}
      {questoes.length === 0 ? <p className="aviso">Nenhuma por enquanto.</p> : (
        <ol className="fichas">
          {questoes.map((q) => (
            <Segurar key={q.id} opcoes={daQuestao(q, perguntaDe(q.enunciado), recarregar)}>
              <Link to={`/materias/${id}/questoes/${q.id}`}><Veio origem={q.origem} /><span className="resumida">{perguntaDe(q.enunciado)}</span></Link>
            </Segurar>
          ))}
        </ol>
      )}
    </>
  )
}
