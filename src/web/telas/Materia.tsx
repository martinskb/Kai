import { Link, useParams } from 'react-router'
import type { listarMaterias } from '../../server/regras/materias'
import type { Questao } from '../../server/regras/questoes'
import type { resumo } from '../../server/regras/tentativas'
import { api } from '../api'
import { Carregando, Erro, useDados } from '../comum'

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
  const { dados, erro, recarregar } = useDados(() => Promise.all([
    api<Placar>(`/api/materias/${id}/resumo`),
    api<Questao[]>(`/api/materias/${id}/questoes`),
    api<Awaited<ReturnType<typeof listarMaterias>>>('/api/materias'),
  ]))

  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  if (!dados) return <Carregando />
  const [placar, questoes, materias] = dados

  return (
    <>
      <nav><Link to="/">← Matérias</Link></nav>
      <h1>{materias.find((m) => m.id === id)?.nome}</h1>
      <Totais {...placar} />
      <p className="acoes">
        <Link className="botao principal" to={`/materias/${id}/responder`}>Responder</Link>
        <Link className="botao" to={`/materias/${id}/questoes/nova`}>Nova questão</Link>
      </p>
      <h2>Questões</h2>
      {questoes.length === 0 ? <p>Ainda não há questões nesta matéria.</p> : (
        <ol className="lista">
          {questoes.map((q, i) => (
            <li key={q.id}>
              <span className="resumida">{q.enunciado}</span>
              <Link className="botao" to={`/materias/${id}/questoes/${q.id}`} aria-label={`Editar questão ${i + 1}`}>Editar</Link>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}
