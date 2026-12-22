import { Espera } from '../espera'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import type { simuladosDoEstudo, verSimulado } from '../../server/regras/simulado'
import { api } from '../api'
import { Sinal, tomDaMateria } from '../capa'
import { Veio } from '../conexoes'
import { Erro, Esqueleto, NaoEncontrado, useDados } from '../comum'
import { Escolha } from '../escolha'
import { totais, useEstudos, type ListaDeMaterias } from '../estudos'
import { ignorarRepetido } from './Responder'
import { Totais } from './Materia'

type Lista = NonNullable<Awaited<ReturnType<typeof simuladosDoEstudo>>>
type Dados = NonNullable<Awaited<ReturnType<typeof verSimulado>>>
type Questao = Dados['questoes'][number]

const numero = (n: number) => n.toLocaleString('pt-BR')
const tempo = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`)
const opcoesDe = (q: Questao): [string, string][] => (q.tipo === 'certo_errado' ? [['C', 'Certo'], ['E', 'Errado']] : (q.alternativas ?? []).map((t, i) => ['ABCDE'[i], t]))
const nomeDe = (q: Questao, letra: string) => (q.tipo === 'certo_errado' ? (letra === 'C' ? 'Certo' : 'Errado') : letra)

export function Simulados() {
  const { id } = useParams()
  const { dados, erro, recarregar } = useDados(() => api<Lista>(`/api/estudos/${id}/simulados`))
  const { dados: estudos } = useEstudos()
  const estudo = estudos?.find((e) => e.id === id)
  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  if (!dados || !estudo) return <Esqueleto />
  const aberto = dados.feitos.find((s) => s.nota === null)
  const feitos = dados.feitos.filter((s) => s.nota !== null)
  const tem = totais(estudo).totalQuestoes
  return (
    <>
      <Link className="volta" to={`/estudos/${id}`}>{estudo.nome}</Link>
      <h1>Simulado</h1>
      {aberto ? <p className="acoes"><Link className="botao principal" to={`/simulados/${aberto.id}/prova`}>Continuar a prova</Link></p>
        : tem === 0 ? estudo.materias.length === 0 && <p>Este estudo ainda não tem matérias.</p>
        : <Montar estudo={id!} tem={tem} regras={dados.regras ?? { questoes: 20, minutos: 60, anulam: /cebraspe|cespe/i.test(estudo.banca ?? '') ? 1 : 0 }} />}
      {!aberto && !dados.diagnosticado && estudo.materias.length > 0 && <Diagnostico estudo={id!} primeiro={tem === 0} />}
      {feitos.length > 0 && (
        <section>
          <h2>Já feitos</h2>
          <ul className="fichas">
            {feitos.map((s) => <li key={s.id}><Link to={`/simulados/${s.id}`}><Veio origem={s.origem} /><b>{new Date(s.comecouEm).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}</b><small>{s.diagnostico ? `Diagnóstico, ${s.total} questões` : <>{s.total} questões, nota {numero(s.nota!)}</>}</small></Link></li>)}
          </ul>
        </section>
      )}
    </>
  )
}

function Diagnostico({ estudo, primeiro }: { estudo: string; primeiro: boolean }) {
  const irPara = useNavigate()
  const [fazendo, setFazendo] = useState(false)
  const [falha, setFalha] = useState('')
  function fazer() {
    setFalha('')
    setFazendo(true)
    api<{ id: string }>(`/api/estudos/${estudo}/diagnostico`, { metodo: 'POST' })
      .then(({ id }) => irPara(`/simulados/${id}/prova`), (e: Error) => { setFalha(e.message); setFazendo(false) })
  }
  if (fazendo) return <Espera texto="Montando a prova" />
  return (
    <section>
      <h2>Diagnóstico</h2>
      <p>Uma prova curta para ver o que você já sabe. Não chute: deixe em branco.</p>
      {falha && <p role="alert" className="erro">{falha}</p>}
      <p className="acoes"><button type="button" className={primeiro ? 'principal' : undefined} onClick={fazer}>Começar diagnóstico</button></p>
    </section>
  )
}

function Montar({ estudo, tem, regras }: { estudo: string; tem: number; regras: NonNullable<Lista['regras']> }) {
  const irPara = useNavigate()
  const maximo = Math.min(200, tem)
  const [quantas, setQuantas] = useState(Math.min(maximo, regras.questoes))
  // com menos questões que a prova de verdade, o tempo encolhe junto
  const justo = (n: number) => Math.min(600, Math.max(5, Math.round((n * regras.minutos) / regras.questoes / 5) * 5))
  const [minutos, setMinutos] = useState(justo(quantas))
  const [anulam, setAnulam] = useState(String(regras.anulam))
  const [enviando, setEnviando] = useState(false)
  const [falha, setFalha] = useState('')
  const mudarQuantas = (n: number) => { const novo = Math.min(maximo, Math.max(1, n)); setQuantas(novo); setMinutos(justo(novo)) }
  // de 5 em 5, passando pelos números redondos
  const passo = (n: number, para: 1 | -1) => (para > 0 ? Math.floor(n / 5) * 5 + 5 : Math.ceil(n / 5) * 5 - 5)
  async function comecar() {
    setFalha('')
    setEnviando(true)
    try {
      const { id } = await api<{ id: string }>(`/api/estudos/${estudo}/simulados`, { corpo: { quantas, minutos, anulam: Number(anulam) } })
      void irPara(`/simulados/${id}/prova`)
    } catch (e) {
      setFalha((e as Error).message)
      setEnviando(false)
    }
  }
  return (
    <form className="ajuste" onSubmit={(e) => { e.preventDefault(); void comecar() }}>
      <ul className="fichas">
        <li><div><b>Questões</b>
          <button type="button" aria-label="Menos questões" disabled={quantas <= 1} onClick={() => mudarQuantas(passo(quantas, -1))}>−</button>
          <output>{quantas}</output>
          <button type="button" aria-label="Mais questões" disabled={quantas >= maximo} onClick={() => mudarQuantas(passo(quantas, 1))}>+</button></div></li>
        <li><div><b>Tempo</b>
          <button type="button" aria-label="Menos tempo" disabled={minutos <= 5} onClick={() => setMinutos(passo(minutos, -1))}>−</button>
          <output>{tempo(minutos)}</output>
          <button type="button" aria-label="Mais tempo" disabled={minutos >= 600} onClick={() => setMinutos(passo(minutos, 1))}>+</button></div></li>
      </ul>
      <Escolha nome="anulam" rotulo="Quantas erradas anulam uma certa?" valor={anulam} aoMudar={setAnulam} opcoes={{ '0': 'Nenhuma', '1': '1', '2': '2', '3': '3', '4': '4', '5': '5' }} />
      {falha && <p role="alert" className="erro">{falha}</p>}
      <p className="acoes"><button className="principal" disabled={enviando}>Começar</button></p>
    </form>
  )
}

export function Prova() {
  const { id } = useParams()
  const { dados, erro, recarregar } = useDados(() => api<Dados>(`/api/simulados/${id}`))
  const { dados: estudos } = useEstudos()
  const materias = estudos?.find((e) => e.id === dados?.estudoId)?.materias
  if (erro) return <div className="pagina"><Erro mensagem={erro} tentar={recarregar} /></div>
  if (dados?.resultado) return <Navigate to={`/simulados/${id}`} replace />
  if (!dados || !materias) return <div className="pagina"><Esqueleto /></div>
  if (dados.questoes.length === 0) return <div className="pagina"><NaoEncontrado texto="As questões deste simulado foram apagadas." /></div>
  return <EmProva dados={dados} materias={materias} />
}

function EmProva({ dados, materias }: { dados: Dados; materias: ListaDeMaterias }) {
  const irPara = useNavigate()
  const { questoes } = dados
  const [respostas, setRespostas] = useState(dados.respostas)
  const [indice, setIndice] = useState(() => Math.max(0, questoes.findIndex((q) => !dados.respostas[q.id])))
  const [fim] = useState(() => Date.now() + dados.restam * 1000)
  const [restam, setRestam] = useState(dados.restam)
  const [entregando, setEntregando] = useState(false)
  const [conferir, setConferir] = useState(false)
  const [falha, setFalha] = useState('')
  const foco = useRef<HTMLHeadingElement>(null)
  const andou = useRef(false)
  const entregou = useRef(false)
  const guardando = useRef(Promise.resolve())
  const questao = questoes[indice]
  const faltam = questoes.filter((q) => !respostas[q.id]).length
  const voltar = `/estudos/${dados.estudoId}/simulados`

  useEffect(() => {
    const relogio = setInterval(() => setRestam(Math.max(0, Math.round((fim - Date.now()) / 1000))), 1000)
    return () => clearInterval(relogio)
  }, [fim])
  useEffect(() => { if (restam === 0) void entregar() }, [restam])
  useEffect(() => { if (andou.current) { foco.current?.focus(); scrollTo(0, 0) } }, [indice])

  function ir(para: number) {
    andou.current = true
    setConferir(false)
    setIndice(para)
  }
  function marcar(letra: string) {
    const { id } = questao
    // tocar de novo desmarca, para poder deixar em branco
    const resposta = respostas[id] === letra ? null : letra
    setRespostas(({ [id]: _, ...outras }) => (resposta ? { ...outras, [id]: resposta } : outras))
    // uma de cada vez, na ordem dos toques; a que falhar vai de novo na entrega
    guardando.current = guardando.current.then(() => api(`/api/simulados/${dados.id}/resposta`, { metodo: 'PUT', corpo: { questao: id, resposta } })).then(() => setFalha(''), () => setFalha('Sem conexão. Suas respostas vão junto na entrega.'))
  }
  async function entregar() {
    if (entregou.current) return
    entregou.current = true
    setEntregando(true)
    setFalha('')
    try {
      await api(`/api/simulados/${dados.id}/entregar`, { corpo: { respostas } })
      void irPara(`/simulados/${dados.id}`, { replace: true })
    } catch (e) {
      entregou.current = false
      setFalha((e as Error).message)
      setEntregando(false)
    }
  }

  const materia = materias.find((m) => m.id === questao.materia.id)
  const relogio = [Math.floor(restam / 3600), Math.floor(restam / 60) % 60, restam % 60].map((n) => String(n).padStart(2, '0')).join(':')
  return (
    <div className="tela-treino" style={materia && tomDaMateria(materia)}><div className="rodada varias">
      <nav className="alto"><span>{questao.materia.nome}</span><span className="relogio" role="timer" aria-label="Tempo que resta">{relogio}</span><Link to={voltar}>Sair</Link></nav>
      <h1 ref={foco} tabIndex={-1}>Questão {indice + 1} de {questoes.length}</h1>
      <p className="enunciado">{questao.enunciado}</p>
      <div className="lista-de-opcoes" role="group" aria-label="Sua resposta" onClickCapture={ignorarRepetido}>
        {opcoesDe(questao).map(([letra, texto]) => (
          <button key={letra} type="button" aria-pressed={respostas[questao.id] === letra} disabled={entregando} onClick={() => marcar(letra)}>
            {questao.tipo === 'certo_errado' ? <Sinal certo={letra === 'C'} /> : <strong>{letra}</strong>}<span>{texto}</span>
          </button>
        ))}
      </div>
      {falha && <p role="alert" className="erro">{falha}</p>}
      {conferir ? (
        <div className="entrega" role="group" aria-label="Entregar a prova" onClickCapture={ignorarRepetido}>
          <p>{faltam === 0 ? 'Entregar agora?' : faltam === 1 ? 'Falta 1 questão em branco. Entregar assim?' : `Faltam ${faltam} em branco. Entregar assim?`}</p>
          <div className="passos">
            <button type="button" autoFocus onClick={() => setConferir(false)}>Voltar</button>
            <button type="button" className="segue" disabled={entregando} onClick={() => void entregar()}>Entregar</button>
          </div>
        </div>
      ) : (
        <div className="passos">
          <button type="button" disabled={indice === 0} onClick={() => ir(indice - 1)}>Anterior</button>
          {indice + 1 < questoes.length
            ? <button type="button" className="segue" onClick={() => ir(indice + 1)}>Próxima</button>
            : <button type="button" className="segue" disabled={entregando} onClick={() => setConferir(true)}>Entregar</button>}
        </div>
      )}
      <ol className="mapa" aria-label="Questões">
        {questoes.map((q, i) => <li key={q.id}><button type="button" className={respostas[q.id] ? 'respondida' : undefined} aria-current={i === indice ? 'step' : undefined} aria-label={`Questão ${i + 1}${respostas[q.id] ? ', respondida' : ''}`} onClick={() => ir(i)}>{i + 1}</button></li>)}
      </ol>
      {!conferir && indice + 1 < questoes.length && <p><button type="button" className="nao-sei" disabled={entregando} onClick={() => setConferir(true)}>Entregar</button></p>}
    </div></div>
  )
}

export function Resultado() {
  const { id } = useParams()
  const { dados, erro, recarregar } = useDados(() => api<Dados>(`/api/simulados/${id}`))
  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  if (!dados) return <Esqueleto />
  if (!dados.resultado) return <Navigate to={`/simulados/${id}/prova`} replace />
  const { nota, certas, erradas, emBranco, materias } = dados.resultado
  return (
    <>
      <Link className="volta" to={`/estudos/${dados.estudoId}/simulados`}>Simulados</Link>
      <h1>{dados.diagnostico ? 'Seu ponto de partida' : 'Sua nota'}</h1>
      {!dados.diagnostico && <p className="nota">{numero(nota)}</p>}
      {dados.diagnostico ? dados.questoes.some((q) => q.fonte?.startsWith('Criada por IA')) && <p className="aviso">Tem questão feita por IA. Vale conferir o que for importante.</p> : <p className="aviso">de 100{dados.anulam > 0 && (dados.anulam === 1 ? ', com cada errada anulando uma certa' : `, com ${dados.anulam} erradas anulando uma certa`)}</p>}
      <Totais acertos={certas} erros={erradas} emBranco={emBranco} />
      <div className="duas">
        <section>
          <h2>Por matéria</h2>
          <ul className="fichas">{materias.map((m) => <li key={m.id}><Link to={`/materias/${m.id}`}><b>{m.nome}</b><small>{m.certas} de {m.total}</small></Link></li>)}</ul>
          <p className="acoes">
            {dados.diagnostico && <Link className="botao principal" to="/perfil/cronograma">Ver cronograma</Link>}
            {erradas > 0 && <Link className="botao" to={`/estudos/${dados.estudoId}/erros`}>Caderno de erros</Link>}
          </p>
        </section>
        <section>
          <h2>Questões</h2>
          <ul className="fichas corrigidas">
            {dados.questoes.map((q) => {
              const sua = dados.respostas[q.id]
              return (
                <li key={q.id}><details>
                  <summary>{sua ? <Sinal certo={sua === q.gabarito} /> : <i className="sinal" />}<span>{q.enunciado}</span></summary>
                  <div>
                    {q.tipo === 'multipla' && <ol type="A">{opcoesDe(q).map(([l, t]) => <li key={l}>{t}</li>)}</ol>}
                    <p>{sua ? `Você marcou ${nomeDe(q, sua)}. ` : 'Em branco. '}Gabarito: {nomeDe(q, q.gabarito!)}.</p>
                    {q.explicacao && <p>{q.explicacao}</p>}
                    {q.fonte?.startsWith('Criada por IA') && <p><Link to={`/materias/${q.materia.id}/questoes/${q.id}`}>Corrigir questão</Link></p>}
                  </div>
                </details></li>
              )
            })}
          </ul>
        </section>
      </div>
    </>
  )
}
