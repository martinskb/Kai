import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import type { oQueMaisCai } from '../../server/assuntos'
import { api } from '../api'
import { Erro, Esqueleto, useDados } from '../comum'
import { Espera } from '../espera'

type Dados = NonNullable<Awaited<ReturnType<typeof oQueMaisCai>>>

export function Assuntos() {
  const { id } = useParams()
  const rota = `/api/estudos/${id}/assuntos`
  const { dados: lidos, erro, recarregar } = useDados(() => api<Dados>(rota))
  const [novos, setNovos] = useState<Dados>()
  const [falha, setFalha] = useState('')
  const andando = useRef(false)
  const vivo = useRef(true)
  const dados = novos ?? lidos

  async function separar(agora: Dados) {
    if (andando.current) return
    andando.current = true
    setFalha('')
    try {
      while (agora.faltam > 0 && vivo.current) {
        agora = await api<Dados>(rota, { metodo: 'POST' })
        setNovos(agora)
      }
    } catch (e) {
      setFalha((e as Error).message)
    }
    andando.current = false
  }
  useEffect(() => { vivo.current = true; return () => { vivo.current = false } }, [])
  useEffect(() => { if (lidos) void separar(lidos) }, [lidos])

  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  if (!dados) return <Esqueleto />
  return (
    <>
      <Link className="volta" to={`/estudos/${id}`}>{dados.nome}</Link>
      <h1>O que mais cai</h1>
      {dados.materias.length === 0 && dados.faltam === 0 && (
        <>
          <p>Envie uma prova antiga para ver os assuntos dela aqui.</p>
          <p className="acoes"><Link className="botao principal" to={`/importar?estudo=${id}`}>Enviar prova</Link></p>
        </>
      )}
      {falha ? <><p role="alert" className="erro">{falha}</p><p className="acoes"><button type="button" onClick={() => void separar(dados)}>Tentar de novo</button></p></>
        : dados.faltam > 0 && (dados.materias.length === 0 ? <Espera texto="Lendo as questões" /> : <p className="aviso" role="status">{dados.faltam === 1 ? 'Falta 1 questão' : `Faltam ${dados.faltam} questões`}</p>)}
      <div className="cai">
        {dados.materias.map((m) => (
          <section key={m.id}>
            <h2>{m.nome} <small>{m.total === 1 ? '1 questão' : `${m.total} questões`}</small></h2>
            <ol>
              {m.assuntos.map((a) => (
                <li key={a.nome}><Link to={`/materias/${m.id}/responder?assunto=${encodeURIComponent(a.nome)}`}>
                  <span>{a.nome}</span><b aria-label={a.n === 1 ? '1 questão' : `${a.n} questões`}>{a.n}</b>
                  <i aria-hidden="true" style={{ inlineSize: `${(a.n / Math.max(...m.assuntos.map((x) => x.n))) * 100}%` }} />
                </Link></li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </>
  )
}
