import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { capaDaMateria, CORES, DESENHOS } from '../../capas'
import type { Questao } from '../../server/regras/questoes'
import type { resumo } from '../../server/regras/tentativas'
import { perguntaDe } from '../../rascunho'
import { api } from '../api'
import { CapaMateria, Figura, tomDaCor } from '../capa'
import { Erro, Esqueleto, NaoEncontrado, useDados } from '../comum'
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
  const { dados: estudos } = useEstudos()
  const { dados, erro, recarregar } = useDados(() => Promise.all([
    api<Placar>(`/api/materias/${id}/resumo`),
    api<Questao[]>(`/api/materias/${id}/questoes`),
    api<ListaDeMaterias>('/api/materias'),
  ]), `materia ${id}`)

  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  if (!dados) return <Esqueleto />
  const [placar, questoes, materias] = dados
  const materia = materias.find((m) => m.id === id)
  const estudo = estudos?.find((e) => e.id === materia?.estudoId)
  if (!materia) return <NaoEncontrado texto="Matéria não encontrada." />

  return (
    <>
      {estudo && <Link className="volta" to={`/estudos/${estudo.id}`}>{estudo.nome}</Link>}
      <section className="cabeca">
        <CapaMateria materia={materia} />
        <div>
          <h1 className="nome">{materia.nome}</h1>
          <p className="aviso">{materia.totalQuestoes === 0 ? 'sem questões' : `${materia.certas} de ${materia.totalQuestoes} certas`}</p>
        </div>
      </section>
      <p className="acoes">
        {questoes.some((q) => q.tipo === 'certo_errado') && <Link className="botao treino" to={`/materias/${id}/treino`}>Treino rápido</Link>}
        {questoes.length > 0 && <Link className="botao completas" to={`/materias/${id}/responder`}>Questões completas</Link>}
        <Link className={questoes.length === 0 ? 'botao principal' : 'botao'} to={`/materias/${id}/questoes/nova`}>Nova questão</Link>
        <Link className="botao" to={`/importar?estudo=${materia.estudoId}&materia=${encodeURIComponent(materia.nome)}`}>Enviar PDF</Link>
      </p>
      <Totais {...placar} />
      <h2>Questões</h2>
      {questoes.length === 0 ? <p>Ainda não há questões nesta matéria.</p> : (
        <ol className="lista">
          {questoes.map((q, i) => (
            <li key={q.id}>
              <span className="resumida">{perguntaDe(q.enunciado)}</span>
              <Link className="botao" to={`/materias/${id}/questoes/${q.id}`} aria-label={`Editar questão ${i + 1}`}>Editar</Link>
            </li>
          ))}
        </ol>
      )}
      <TrocarCapa de={materia} rota={`/api/materias/${id}/capa`} aoTrocar={recarregar} />
    </>
  )
}

export function TrocarCapa({ de, rota, aoTrocar }: { de: Parameters<typeof capaDaMateria>[0]; rota: string; aoTrocar: () => void }) {
  const atual = capaDaMateria(de)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function trocar(mudanca: Partial<typeof atual>) {
    setErro('')
    setEnviando(true)
    try {
      await api(rota, { metodo: 'PUT', corpo: { ...atual, ...mudanca } })
      aoTrocar()
    } catch (e) {
      setErro((e as Error).message)
    }
    setEnviando(false)
  }

  return (
    <details className="trocar-capa">
      <summary>Trocar capa</summary>
      <div className="amostras cores" role="group" aria-label="Cor">
        {CORES.map((cor) => <button key={cor} type="button" disabled={enviando} aria-pressed={cor === atual.cor} aria-label={cor} style={tomDaCor(cor)} onClick={() => void trocar({ cor })} />)}
      </div>
      <div className="amostras" role="group" aria-label="Desenho">
        {DESENHOS.map((desenho) => (
          <button key={desenho} type="button" disabled={enviando} aria-pressed={desenho === atual.desenho} aria-label={desenho} onClick={() => void trocar({ desenho })}>
            <Figura desenho={desenho} cor={atual.cor} />
          </button>
        ))}
      </div>
      {erro && <p role="alert" className="erro">{erro}</p>}
    </details>
  )
}
