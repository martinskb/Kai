import { Link, useNavigate, useParams } from 'react-router'
import type { Questao } from '../../server/regras/questoes'
import type { resumo } from '../../server/regras/tentativas'
import { perguntaDe } from '../../rascunho'
import { api } from '../api'
import { CapaQueAnda } from '../capa'
import { Erro, Esqueleto, NaoEncontrado, useDados } from '../comum'
import { CriarParecidas } from '../criar'
import { Editar } from '../editar'
import { useEstudos, type ListaDeMaterias } from '../estudos'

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
          <p className="aviso">{materia.totalQuestoes === 0 ? 'sem questões' : `${materia.certas} de ${materia.totalQuestoes} certas`}</p>
        </div>
      </section>
    </>
  )
  if (!dados) return <>{cabeca}<Esqueleto /></>
  const [placar, questoes] = dados

  return (
    <>
      {cabeca}
      <p className="acoes">
        {questoes.some((q) => q.tipo === 'certo_errado') && <Link className="botao treino" to={`/materias/${id}/treino`}>Treino rápido</Link>}
        {questoes.length > 0 && <Link className="botao completas" to={`/materias/${id}/responder`}>Questões completas</Link>}
        <Link className={questoes.length === 0 ? 'botao principal' : 'botao'} to={`/materias/${id}/questoes/nova`}>Nova questão</Link>
        <Link className="botao" to={`/importar?estudo=${materia.estudoId}&materia=${encodeURIComponent(materia.nome)}`}>Enviar PDF</Link>
      </p>
      <Totais {...placar} />
      <h2>Questões</h2>
      {questoes.length > 0 && <CriarParecidas materia={materia.id} />}
      {questoes.length === 0 ? <p className="aviso">Nenhuma por enquanto.</p> : (
        <ol className="lista">
          {questoes.map((q, i) => (
            <li key={q.id}>
              <span className="resumida">{perguntaDe(q.enunciado)}</span>
              <Link className="botao" to={`/materias/${id}/questoes/${q.id}`} aria-label={`Editar questão ${i + 1}`}>Editar</Link>
            </li>
          ))}
        </ol>
      )}
      <Editar de={materia} rota={`/api/materias/${id}`} oQue="matéria" aoTrocar={recarregar} aoApagar={() => void irPara(`/estudos/${materia.estudoId}`, { replace: true })}
        perde={materia.totalQuestoes === 0 ? '' : materia.totalQuestoes === 1 ? 'a questão dela e as suas respostas' : `as ${materia.totalQuestoes} questões dela e as suas respostas`} />
    </>
  )
}
