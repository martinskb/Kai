import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../api'
import { Erro, Esqueleto, NaoEncontrado, useDados } from '../comum'
import { Capa, progresso, type Livro } from '../livro'
import { avisarMeta, decorrido, pausada, prepararSom, relogio, useSessao } from '../sessao'

export function Foco({ pessoa }: { pessoa: string }) {
  const { id } = useParams()
  const { dados, erro, recarregar } = useDados(() => api<Livro[]>('/api/livros'), 'livros')
  if (erro) return <div className="pagina"><Erro mensagem={erro} tentar={recarregar} /></div>
  if (!dados) return <Esqueleto tipo="foco" />
  const livro = dados.find((l) => l.id === id)
  return livro ? <Leitura livro={livro} pessoa={pessoa} /> : <div className="pagina"><NaoEncontrado texto="Livro não encontrado." /></div>
}

/** O livro deitado no meio dos anéis, visto em ângulo; o anel de fora mostra o tempo. */
function Palco({ livro, parte = 0, lendo = false }: { livro: Livro; parte?: number; lendo?: boolean }) {
  return (
    <div className={`palco${lendo ? ' lendo-agora' : ''}`} aria-hidden="true">
      <div className="chao">
        <svg viewBox="0 0 400 400">
          {[14, 58].map((em) => <rect key={em} x={em} y={em} width={400 - 2 * em} height={400 - 2 * em} />)}
          {parte > 0 && <rect className="andou" x="14" y="14" width="372" height="372" pathLength={100} strokeDasharray={`${parte} 100`} />}
        </svg>
        <div className="deitado"><Capa livro={livro} /></div>
      </div>
    </div>
  )
}

const Tela = ({ livro: l, children }: { livro: Livro; children: ReactNode }) => (
  <div className="tela-foco">
    <p className="alto"><span>{l.nome}<br /><small>{progresso(l)}</small></span><Link to={`/estante/${l.id}`}>Voltar</Link></p>
    {children}
  </div>
)

function Leitura({ livro: l, pessoa }: { livro: Livro; pessoa: string }) {
  const irPara = useNavigate()
  const { sessao, agora, mudar } = useSessao(pessoa)
  const [parando, setParando] = useState(false)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const correndo = sessao?.desde != null
  const passou = sessao ? decorrido(sessao, agora) : 0
  const bateu = sessao !== null && sessao.alvo > 0 && passou >= sessao.alvo * 60_000

  useEffect(() => {
    if (!correndo) return
    let trava: WakeLockSentinel | undefined
    let vivo = true
    // o sistema solta a trava quando a pessoa troca de aplicativo; pede de novo na volta
    const acender = () => {
      if (document.visibilityState !== 'visible') return
      navigator.wakeLock?.request('screen').then((t) => { if (vivo) trava = t; else void t.release() }, () => {})
    }
    acender()
    document.addEventListener('visibilitychange', acender)
    return () => {
      vivo = false
      document.removeEventListener('visibilitychange', acender)
      void trava?.release()
    }
  }, [correndo])

  useEffect(() => {
    if (!sessao || !bateu || !correndo || sessao.avisou) return
    mudar({ ...sessao, avisou: true })
    avisarMeta()
  }, [bateu, correndo])

  if (!sessao) {
    return (
      <Tela livro={l}>
        <Palco livro={l} />
        <h1>Quanto tempo?</h1>
        <div className="tempos">
          {[15, 30, 45, 0].map((alvo) => (
            <button key={alvo} type="button" onClick={() => {
              prepararSom()
              mudar({ id: crypto.randomUUID(), livro: l.id, nome: l.nome, alvo, somado: 0, desde: Date.now(), avisou: false })
            }}>
              {alvo || 'livre'}{alvo > 0 && <span className="so-leitor"> minutos</span>}
            </button>
          ))}
        </div>
      </Tela>
    )
  }

  if (sessao.livro !== l.id) {
    return (
      <Tela livro={l}>
        <Palco livro={l} />
        <h1>Você já está lendo {sessao.nome}</h1>
        <div className="controles">
          <button type="button" onClick={() => mudar(null)}>Descartar</button>
          <Link to={`/estante/${sessao.livro}/ler`}>Voltar a ele</Link>
        </div>
      </Tela>
    )
  }

  const voltar = () => { prepararSom(); setParando(false); mudar({ ...sessao, desde: Date.now() }) }

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const campos = new FormData(evento.currentTarget)
    setErro('')
    setEnviando(true)
    try {
      await api(`/api/livros/${l.id}/leituras`, { corpo: { id: sessao!.id, minutos: Number(campos.get('minutos')), ate: Number(campos.get('ate')) } })
      mudar(null)
      void irPara(`/estante/${l.id}`, { replace: true })
    } catch (e) {
      setErro((e as Error).message)
      setEnviando(false)
    }
  }

  if (parando) {
    return (
      <div className="tela-foco parada">
        <form onSubmit={guardar}>
          <h1>Onde parou?</h1>
          <label htmlFor="ate">{l.unidade === 'paginas' ? 'Página' : 'Capítulo'}{l.total ? ` (de ${l.total})` : ''}</label>
          <input id="ate" name="ate" type="number" inputMode="numeric" min={0} max={l.total ?? 100000} required autoFocus defaultValue={l.atual || ''} />
          <label htmlFor="minutos">Minutos lidos</label>
          <input id="minutos" name="minutos" type="number" inputMode="numeric" min={1} max={600} required defaultValue={Math.min(600, Math.max(1, Math.round(passou / 60_000)))} />
          {erro && <p role="alert" className="erro">{erro}</p>}
          <button className="principal" disabled={enviando}>Guardar</button>
          <button type="button" disabled={enviando} onClick={voltar}>Continuar lendo</button>
          <button type="button" disabled={enviando} onClick={() => { mudar(null); void irPara(`/estante/${l.id}`, { replace: true }) }}>Descartar esta leitura</button>
        </form>
      </div>
    )
  }

  return (
    <Tela livro={l}>
      <Palco livro={l} lendo={correndo} parte={sessao.alvo ? Math.min(100, (passou / (sessao.alvo * 60_000)) * 100) : 0} />
      <p className="relogio" role="timer">{relogio(passou)}</p>
      <p role="status">{!correndo ? 'pausado' : bateu ? 'meta cumprida' : sessao.alvo ? `de ${sessao.alvo} minutos` : 'leitura livre'}</p>
      <div className="controles">
        <button type="button" onClick={correndo ? () => mudar(pausada(sessao, Date.now())) : voltar}>{correndo ? 'Pausar' : 'Voltar a ler'}</button>
        <button type="button" onClick={() => { mudar(pausada(sessao, Date.now())); setParando(true) }}>Parei aqui</button>
      </div>
    </Tela>
  )
}
