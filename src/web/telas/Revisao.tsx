import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { emDias, proximoIntervalo, type ComoFoi } from '../../revisao'
import type { fichasDoEstudo } from '../../server/regras/revisao'
import { api } from '../api'
import { Sinal, tomDaMateria } from '../capa'
import { Erro, Esqueleto, NaoEncontrado, useDados } from '../comum'
import { useEstudos, type ListaDeMaterias } from '../estudos'
import { ignorarRepetido } from './Responder'

type Fichas = NonNullable<Awaited<ReturnType<typeof fichasDoEstudo>>>
type Ficha = Fichas['fichas'][number]

const POR_VEZ = 20
const COMO: [ComoFoi, string][] = [['errei', 'Errei'], ['dificil', 'Difícil'], ['facil', 'Fácil']]
const diasAte = (hoje: string, volta: string) => Math.round((Date.parse(volta) - Date.parse(hoje)) / 86_400_000)

function useFichas() {
  const { id } = useParams()
  const lidas = useDados(() => api<Fichas>(`/api/estudos/${id}/revisao`))
  const { dados: estudos } = useEstudos()
  return { ...lidas, id, materias: estudos?.find((e) => e.id === id)?.materias }
}

export function Erros() {
  const { dados, erro, recarregar, id, materias } = useFichas()
  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  if (!dados || !materias) return <Esqueleto />
  const paraHoje = dados.fichas.filter((f) => f.volta <= dados.hoje).length
  return (
    <>
      <p><Link to={`/estudos/${id}`}>{dados.nome}</Link></p>
      <h1>Caderno de erros</h1>
      {dados.fichas.length === 0 ? <p>Nenhum erro por aqui.</p> : (
        <p className="acoes">
          {paraHoje > 0
            ? <Link className="botao principal" to={`/estudos/${id}/revisao`}>Revisar {Math.min(paraHoje, POR_VEZ)}</Link>
            : <Link className="botao" to={`/estudos/${id}/revisao?todas`}>Revisar antes da hora</Link>}
        </p>
      )}
      {materias.map((m) => {
        const dela = dados.fichas.filter((f) => f.materiaId === m.id)
        return dela.length > 0 && (
          <section key={m.id}>
            <h2>{m.nome}</h2>
            <ul className="fichas erros">
              {dela.map((f) => <li key={f.id}><Link to={`/estudos/${id}/revisao?questao=${f.id}`}><b>{f.enunciado}</b><small>{emDias(diasAte(dados.hoje, f.volta))}</small></Link></li>)}
            </ul>
          </section>
        )
      })}
    </>
  )
}

export function Revisao() {
  const { dados, erro, recarregar, id, materias } = useFichas()
  const [busca] = useSearchParams()
  if (erro) return <div className="pagina"><Erro mensagem={erro} tentar={recarregar} /></div>
  if (!dados || !materias) return <div className="pagina"><Esqueleto /></div>
  const uma = busca.get('questao')
  const fichas = dados.fichas.filter((f) => (uma ? f.id === uma : busca.has('todas') || f.volta <= dados.hoje)).slice(0, POR_VEZ)
  const voltar = `/estudos/${id}/erros`
  if (fichas.length === 0) return <div className="pagina">{uma ? <NaoEncontrado texto="Ficha não encontrada." /> : <><h1>Nada para hoje</h1><p className="acoes"><Link className="botao" to={voltar}>Voltar</Link></p></>}</div>
  return <Rodada fichas={fichas} materias={materias} voltar={voltar} />
}

function Rodada({ fichas, materias, voltar }: { fichas: Ficha[]; materias: ListaDeMaterias; voltar: string }) {
  const [indice, setIndice] = useState(0)
  const [aberta, setAberta] = useState(false)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const ocupado = useRef(false)
  const foco = useRef<HTMLHeadingElement>(null)
  const ficha = fichas[indice]
  // a tela guarda a cor da última ficha até o fim
  const materia = materias.find((m) => m.id === (ficha ?? fichas.at(-1)!).materiaId)!
  useEffect(() => { if (indice > 0 || aberta) foco.current?.focus() }, [indice, aberta])

  async function responder(como: ComoFoi) {
    if (ocupado.current) return
    ocupado.current = true
    setEnviando(true)
    setErro('')
    try {
      await api(`/api/questoes/${ficha.id}/revisao`, { metodo: 'PUT', corpo: { como, intervalo: ficha.intervalo } })
      setIndice(indice + 1)
      setAberta(false)
    } catch (e) {
      setErro((e as Error).message)
    }
    ocupado.current = false
    setEnviando(false)
  }

  if (!ficha) {
    return (
      <div className="tela-treino" style={tomDaMateria(materia)}><div className="rodada fim">
        <h1 ref={foco} tabIndex={-1}>Terminou</h1>
        <p>{fichas.length === 1 ? '1 ficha revisada' : `${fichas.length} fichas revisadas`}</p>
        <Link className="botao principal" to={voltar}>Voltar ao caderno</Link>
      </div></div>
    )
  }
  const certoOuErrado = ficha.tipo === 'certo_errado'
  return (
    <div className="tela-treino" style={tomDaMateria(materia)}><div className={certoOuErrado ? 'rodada' : 'rodada varias'} onClickCapture={ignorarRepetido}>
      <nav className="alto"><span>{materia.nome}</span><Link to={voltar}>Sair</Link></nav>
      <div className="trilha" aria-hidden="true">{fichas.map((f, i) => <span key={f.id} className={i < indice ? 'feita' : i === indice ? 'atual' : ''} />)}</div>
      <h1 ref={aberta ? undefined : foco} tabIndex={-1}>Ficha {indice + 1} de {fichas.length}</h1>
      <p className="enunciado">{ficha.enunciado}</p>
      {!certoOuErrado && (
        <ol className="lista-de-opcoes">
          {(ficha.alternativas ?? []).map((texto, i) => {
            const certa = aberta && 'ABCDE'[i] === ficha.gabarito
            return <li key={i} className={certa ? 'certa' : undefined}><strong>{'ABCDE'[i]}</strong><span>{texto}{certa && <span className="so-leitor"> (gabarito)</span>}</span>{certa && <Sinal certo />}</li>
          })}
        </ol>
      )}
      {aberta && (
        <section className="resposta">
          <h2 ref={foco} tabIndex={-1}>{certoOuErrado ? <><Sinal certo={ficha.gabarito === 'C'} /> {ficha.gabarito === 'C' ? 'Certo' : 'Errado'}</> : `Resposta: ${ficha.gabarito}`}</h2>
          {ficha.explicacao && <p className="enunciado">{ficha.explicacao}</p>}
        </section>
      )}
      {erro && <p role="alert" className="erro">{erro}</p>}
      {aberta ? (
        <div className="como-foi" role="group" aria-label="Como foi?">
          {COMO.map(([como, nome]) => <button key={como} type="button" disabled={enviando} onClick={() => void responder(como)}><b>{nome}</b><small>{emDias(proximoIntervalo(como, ficha.intervalo))}</small></button>)}
        </div>
      ) : <button type="button" className="principal" onClick={() => setAberta(true)}>Ver resposta</button>}
    </div></div>
  )
}
