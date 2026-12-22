import { useState } from 'react'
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
import { Espera } from '../espera'
import { useEstudos, type ListaDeMaterias } from '../estudos'
import { daMateria, daQuestao, doConteudo, doMaterial, enviarPara, Mais, Segurar } from '../opcoes'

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
  const [fazendo, setFazendo] = useState('')
  const [falha, setFalha] = useState('')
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
  const textos = estudo?.materiais.filter((m) => m.materiaId === id && m.paginas > 0) ?? []
  const temLeitura = conteudos.length + textos.length > 0

  async function comGemini(texto: string, acao: () => Promise<unknown>) {
    setFalha('')
    setFazendo(texto)
    await acao().catch((e: Error) => setFalha(e.message))
    setFazendo('')
  }
  const escrever = () => comGemini('Escrevendo os resumos', async () => { await api(`/api/materias/${id}/resumos`, { metodo: 'POST' }); recarregar() })
  const criar = () => comGemini('Criando as questões', async () => {
    const { id: novo } = await api<{ id: string }>(`/api/materias/${id}/questoes-do-texto`, { corpo: { quantas: 10, tipo: 'misto' } })
    void irPara(`/importar/${novo}`)
  })
  if (fazendo) return <>{cabeca}<Espera texto={fazendo} /></>

  return (
    <>
      {cabeca}
      <p className="acoes">
        {questoes.some((q) => q.tipo === 'certo_errado') && <Link className="botao treino" to={`/materias/${id}/treino`}>Treino rápido</Link>}
        {questoes.length > 0 && <Link className="botao completas" to={`/materias/${id}/responder`}>Questões completas</Link>}
        {temLeitura && <Link className="botao" to={`/estudos/${materia.estudoId}/duvidas?materia=${id}`}>Tirar dúvida</Link>}
        {questoes.length === 0 && (
          <>
            {temLeitura && <button type="button" className="principal" onClick={() => void criar()}>Criar questões</button>}
            <Link className="botao" to={enviarPara(materia)}>Enviar PDF</Link>
            <Link className="botao" to={`/materias/${id}/questoes/nova`}>Nova questão</Link>
          </>
        )}
      </p>
      {questoes.length > 0 && <Totais {...placar} />}
      {falha && <p role="alert" className="erro">{falha}</p>}
      <h2>Para ler</h2>
      {!temLeitura ? (
        <div className="sem-leitura">
          <p className="aviso">Ainda não há resumo desta matéria. O Gemini pode escrever, ou peça ao seu assistente.</p>
          <button type="button" className={questoes.length === 0 ? 'principal' : undefined} onClick={() => void escrever()}>Escrever resumos</button>
        </div>
      ) : (
          <ul className="fichas ler">
            {conteudos.map((c) => {
              const miolo = <><Veio origem={c.origem} /><span className="com-comeco"><b>{c.titulo}</b>{c.comeco && <span>{c.comeco.replace(/^#+ .*$/gm, '').replace(/\*\*/g, '').trim()}</span>}</span><small>{c.endereco ? site(c.endereco) : `${Math.max(1, Math.round(c.letras / 1000))} min`}</small></>
              return (
                <Segurar key={c.id} opcoes={doConteudo(c, recarregar)}>
                  {c.letras === 0 && c.endereco ? <a href={c.endereco} target="_blank" rel="noopener noreferrer">{miolo}</a> : <Link to={`/materias/${id}/ler/${c.id}`}>{miolo}</Link>}
                </Segurar>
              )
            })}
            {textos.map((m) => (
              <Segurar key={m.id} opcoes={doMaterial(m, recarregar)}>
                <Link to={`/materiais/${m.id}${m.capitulos ? '/livro' : ''}`}><Veio origem={m.origem} /><b>{m.titulo}</b><small>{m.capitulos > 1 ? `${m.capitulos} capítulos` : m.paginas === 1 ? '1 página' : `${m.paginas} páginas`}</small></Link>
              </Segurar>
            ))}
          </ul>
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
