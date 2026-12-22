import { useRef, useState, type FormEvent, type KeyboardEvent, type PointerEvent } from 'react'
import { Link, useParams } from 'react-router'
import type { verTrilha } from '../../server/regras/trilha'
import { api } from '../api'
import { Erro, Esqueleto, useDados } from '../comum'
import { Veio } from '../conexoes'
import { Espera } from '../espera'
import { useEstudos, type Estudo } from '../estudos'
import { Mais } from '../opcoes'

type Dados = NonNullable<Awaited<ReturnType<typeof verTrilha>>>
type Etapa = Dados['etapas'][number]

const lerEm = (l: { tipo: 'material' | 'conteudo'; id: string }, materia: string, pagina: number | null) =>
  l.tipo === 'material' ? `/materiais/${l.id}${pagina ? `?pagina=${pagina}` : ''}` : `/materias/${materia}/ler/${l.id}`

/** A ordem de estudo. A etapa da vez já vem aberta; as outras abrem ao tocar. */
export function Trilha() {
  const { id } = useParams()
  const { dados: estudos, recarregar: recarregarEstudos } = useEstudos()
  const { dados, erro, recarregar } = useDados(() => api<Dados>(`/api/estudos/${id}/trilha`), `trilha ${id}`)
  const [escolhida, setEscolhida] = useState<string | null>()
  const [montando, setMontando] = useState(false)
  const [editando, setEditando] = useState(false)
  const [falha, setFalha] = useState('')
  // a marca aparece na hora; o servidor confirma depois
  const [marcada, setMarcada] = useState<{ etapa: string; feita: boolean }>()
  const estudo = estudos?.find((e) => e.id === id)

  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  if (!dados || !estudo) return <Esqueleto />
  const atualizar = () => { recarregar(); recarregarEstudos() }

  async function montar() {
    setFalha('')
    setMontando(true)
    await api(`/api/estudos/${id}/trilha`, { metodo: 'POST' }).then(atualizar, (e: Error) => setFalha(e.message))
    setMontando(false)
  }
  async function concluir(etapa: string, feita: boolean) {
    setFalha('')
    setMarcada({ etapa, feita })
    setEscolhida(undefined)
    try {
      await api(`/api/estudos/${id}/trilha/${etapa}`, { metodo: 'PUT', corpo: { feita } })
      atualizar()
    } catch (e) {
      setMarcada(undefined)
      setFalha((e as Error).message)
    }
  }

  const etapas = dados.etapas.map((e) => ({ ...e, feita: marcada?.etapa === e.id ? marcada.feita : e.feitaEm !== null }))
  const feitas = etapas.filter((e) => e.feita).length
  const daVez = etapas.findIndex((e) => !e.feita)
  const aberta = escolhida === undefined ? etapas[daVez]?.id : escolhida
  const rever = dados.rever.map((r) => (
    <li key={`${r.materia.id} ${r.topico?.titulo}`} className="rever">
      <span className="marco" aria-hidden="true"><svg viewBox="0 0 20 20"><path fill="currentColor" d="M10 2a8 8 0 1 0 8 8h-3a5 5 0 1 1-5-5v3l5-4.500L10 0z" /></svg></span>
      <div>
        <p className="etapa"><b>Rever: {r.topico?.titulo ?? r.materia.nome}</b><small>{r.topico && `${r.materia.nome}, `}{r.erros === 1 ? '1 erro' : `${r.erros} erros`}</small></p>
        <p className="acoes dentro">
          {r.topico?.leitura && <Link className="botao" to={lerEm(r.topico.leitura, r.materia.id, r.topico.leitura.pagina)}>Ler</Link>}
          <Link className="botao" to={`/materias/${r.materia.id}/responder${r.topico ? `?topico=${encodeURIComponent(r.topico.titulo)}` : ''}`}>Refazer</Link>
        </p>
      </div>
    </li>
  ))
  const volta = <Link className="volta" to={`/estudos/${id}`}>{estudo.nome}</Link>
  if (editando) return <>{volta}<Editor estudo={estudo} antes={dados.etapas} pronto={(mudou) => { setEditando(false); if (mudou) atualizar() }} /></>
  return (
    <>
      {volta}
      <section className="cabeca">
        <div>
          <h1>Trilha</h1>
          {etapas.length > 0 && <p className="aviso"><Veio origem={dados.origem} /> {feitas === etapas.length ? 'Tudo concluído' : `${feitas} de ${etapas.length} concluídas`}</p>}
        </div>
        {etapas.length > 0 && (
          <>
            <button type="button" onClick={() => setEditando(true)}>Editar</button>
            <Mais nome="Trilha" rota={`/api/estudos/${id}/trilha`} oQue="trilha" perde={feitas > 0 ? 'as etapas que você concluiu' : ''} ir={[]} aoApagar={atualizar} />
          </>
        )}
      </section>
      {falha && <p role="alert" className="erro">{falha}</p>}
      {montando ? <Espera texto="Montando a trilha" /> : etapas.length === 0 ? (
        <>
          {estudo.materias.length === 0
            ? <><p className="aviso">Crie as matérias primeiro. Um edital ou um livro já traz tudo.</p><p className="acoes"><Link className="botao principal" to={`/importar?estudo=${id}`}>Enviar PDF</Link></p></>
            : <><p className="aviso">Em que ordem estudar. O Gemini monta uma e você ajusta, ou peça ao seu assistente.</p><p className="acoes"><button type="button" className="principal" onClick={() => void montar()}>Montar trilha</button><button type="button" onClick={() => setEditando(true)}>Montar à mão</button></p></>}
          {rever.length > 0 && <ol className="percurso">{rever}</ol>}
        </>
      ) : (
        <ol className="percurso">
          {daVez < 0 && rever}
          {etapas.map((e, i) => {
            const abriu = aberta === e.id
            const treino = `/materias/${e.materia.id}/`
            const quais = e.topico ? `?topico=${encodeURIComponent(e.topico)}` : ''
            return [i === daVez && rever, (
              <li key={e.id} className={e.feita ? 'feita' : i === daVez ? 'vez' : undefined}>
                <span className="marco" aria-hidden="true">{e.feita ? <svg viewBox="0 0 20 20"><path fill="currentColor" d="M7.500 16 1.500 10 3 8.500l4.500 4.500L17 3.500 18.500 5z" /></svg> : i + 1}</span>
                <div>
                  <button type="button" className="etapa" aria-expanded={abriu} onClick={() => setEscolhida(abriu ? null : e.id)}>
                    <b>{e.titulo}</b><small>{e.materia.nome}{e.feita && <span className="so-leitor">, concluída</span>}</small>
                  </button>
                  {abriu && (
                    <div className="dentro">
                      {e.orientacao && <p>{e.orientacao}</p>}
                      <p className="acoes">
                        {e.leitura
                          ? <Link className="botao" to={lerEm(e.leitura, e.materia.id, e.pagina)} title={e.leitura.titulo}>Ler</Link>
                          : <Link className="botao" to={`/materias/${e.materia.id}`}>Abrir matéria</Link>}
                        {e.questoes.total > 0 && (
                          <>
                            <Link className="botao no-celular" to={`${treino}${e.questoes.rapidas ? 'treino' : 'responder'}${quais}`}>Treinar</Link>
                            <Link className="botao no-computador" to={`${treino}responder${quais}`}>Treinar</Link>
                          </>
                        )}
                        <button type="button" className={e.feita ? undefined : 'principal'} onClick={() => void concluir(e.id, !e.feita)}>{e.feita ? 'Desmarcar' : 'Concluir'}</button>
                      </p>
                    </div>
                  )}
                </div>
              </li>
            )]
          })}
        </ol>
      )}
    </>
  )
}

type Linha = Pick<Etapa, 'titulo' | 'orientacao' | 'pagina' | 'topico'> & { chave: string; id?: string; materia: string; leitura: string | null }

/** Tudo é mexido aqui e só vale ao salvar. A alça arrasta; no teclado, as setas; sem arrastar, os botões dentro da etapa. */
function Editor({ estudo, antes, pronto }: { estudo: Estudo; antes: Etapa[]; pronto: (mudou: boolean) => void }) {
  const [linhas, setLinhas] = useState<Linha[]>(() => antes.map((e) => ({ chave: e.id, id: e.id, titulo: e.titulo, orientacao: e.orientacao, pagina: e.pagina, topico: e.topico, materia: e.materia.id, leitura: e.leitura?.id ?? null })))
  const [aberta, setAberta] = useState<string>()
  const [levando, setLevando] = useState<string>()
  const [salvando, setSalvando] = useState(false)
  const [falha, setFalha] = useState('')
  const lista = useRef<HTMLOListElement>(null)

  const mover = (chave: string, para: number) => setLinhas((l) => {
    const de = l.findIndex((x) => x.chave === chave)
    if (para < 0 || para >= l.length || de === para) return l
    const novas = l.toSpliced(de, 1)
    return novas.toSpliced(para, 0, l[de])
  })
  const mudar = (chave: string, mudanca: Partial<Linha>) => setLinhas((l) => l.map((x) => (x.chave === chave ? { ...x, ...mudanca } : x)))

  function arrastar(e: PointerEvent, chave: string) {
    if (levando !== chave) return
    // perto da borda a página anda junto
    if (e.clientY < 90) scrollBy(0, -12)
    else if (e.clientY > innerHeight - 90) scrollBy(0, 12)
    const caixas = [...lista.current!.children].map((li) => li.getBoundingClientRect())
    const de = linhas.findIndex((l) => l.chave === chave)
    const para = Math.max(0, caixas.findLastIndex((c) => e.clientY >= c.top))
    // só troca quando a etapa couber debaixo do dedo; senão, ao lado de uma mais alta, ficaria indo e voltando
    const { height } = caixas[de]
    if (para > de ? e.clientY > caixas[para].bottom - height : e.clientY < caixas[para].top + height) mover(chave, para)
  }
  function comSetas(e: KeyboardEvent, chave: string, i: number) {
    const passo = { ArrowUp: -1, ArrowDown: 1 }[e.key]
    if (!passo) return
    e.preventDefault()
    mover(chave, i + passo)
  }
  function nova() {
    const chave = crypto.randomUUID()
    setLinhas((l) => [...l, { chave, titulo: '', orientacao: '', pagina: null, topico: null, materia: estudo.materias[0].id, leitura: null }])
    setAberta(chave)
  }
  async function salvar(e: FormEvent) {
    e.preventDefault()
    setFalha('')
    const vazia = linhas.find((l) => !l.titulo.trim())
    if (vazia) { setAberta(vazia.chave); setFalha('Toda etapa precisa de um título.'); return }
    setSalvando(true)
    try {
      await api(`/api/estudos/${estudo.id}/trilha`, { metodo: 'PUT', corpo: { etapas: linhas.map(({ chave: _, ...l }) => l) } })
      pronto(true)
    } catch (erro) {
      setFalha((erro as Error).message)
      setSalvando(false)
    }
  }

  return (
    <form className="editor" onSubmit={(e) => void salvar(e)}>
      <h1>Editar trilha</h1>
      <ol className="percurso" ref={lista}>
        {linhas.map((l, i) => (
          <li key={l.chave} className={levando === l.chave ? 'levando' : undefined}>
            <button type="button" className="alca" aria-label={`Mover ${l.titulo || 'etapa'}, posição ${i + 1} de ${linhas.length}. Use as setas.`}
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setAberta(undefined); setLevando(l.chave) }} onPointerMove={(e) => arrastar(e, l.chave)}
              onPointerUp={() => setLevando(undefined)} onPointerCancel={() => setLevando(undefined)} onKeyDown={(e) => comSetas(e, l.chave, i)}>
              <svg aria-hidden="true" viewBox="0 0 20 20"><path fill="currentColor" d="M3 5h14v2H3zM3 9h14v2H3zM3 13h14v2H3z" /></svg>
            </button>
            <div>
              {aberta === l.chave ? (
                <div className="dentro campos">
                  <label>Título<input value={l.titulo} maxLength={200} autoFocus={!l.titulo} onChange={(e) => mudar(l.chave, { titulo: e.target.value })} /></label>
                  <label>Matéria
                    <select value={l.materia} onChange={(e) => mudar(l.chave, { materia: e.target.value, leitura: null, pagina: null, topico: null })}>
                      {estudo.materias.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
                    </select>
                  </label>
                  <label>No que prestar atenção<input value={l.orientacao} maxLength={300} onChange={(e) => mudar(l.chave, { orientacao: e.target.value })} /></label>
                  <p className="acoes">
                    <button type="button" disabled={i === 0} onClick={() => mover(l.chave, i - 1)}>Subir</button>
                    <button type="button" disabled={i === linhas.length - 1} onClick={() => mover(l.chave, i + 1)}>Descer</button>
                    <button type="button" onClick={() => setLinhas((x) => x.filter((y) => y.chave !== l.chave))}>Tirar</button>
                    <button type="button" onClick={() => setAberta(undefined)}>Pronto</button>
                  </p>
                </div>
              ) : (
                <button type="button" className="etapa" onClick={() => setAberta(l.chave)}><b>{l.titulo || 'Sem título'}</b><small>{estudo.materias.find((m) => m.id === l.materia)?.nome}</small></button>
              )}
            </div>
          </li>
        ))}
      </ol>
      <p><button type="button" className="vaga ficha" onClick={nova}><i aria-hidden="true" /><b>Nova etapa</b></button></p>
      {falha && <p role="alert" className="erro">{falha}</p>}
      <p className="acoes salvar">
        <button className="principal" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
        <button type="button" disabled={salvando} onClick={() => pronto(false)}>Cancelar</button>
      </p>
    </form>
  )
}
