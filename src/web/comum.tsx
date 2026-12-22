import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { aoMudar } from './ao-vivo'
import { guardado } from './api'

/**
 * Carrega ao montar; `recarregar` busca de novo sem tirar da tela o que já está lá.
 * `quando`: ao mudar, busca de novo.
 * Com `chave`, a volta à tela mostra na hora o que ela tinha e atualiza por trás. Não use em formulários: eles nasceriam com dado velho.
 */
export function useDados<T>(carregar: () => Promise<T>, chave?: string, quando?: string) {
  const [estado, setEstado] = useState<{ dados?: T; erro?: string }>(() => ({ dados: chave ? guardado.get(chave) as T | undefined : undefined }))
  const [vez, setVez] = useState(0)
  const atual = `${vez} ${quando}`
  const [feito, setFeito] = useState('')
  const pedida = useRef(false)
  useEffect(() => {
    let vivo = true
    const aPedido = pedida.current
    pedida.current = false
    const lugar = guardado
    carregar().then(
      (dados) => {
        if (chave) lugar.set(chave, dados)
        if (vivo) setEstado({ dados })
      },
      // na volta à tela, sem conexão, o que estava guardado continua valendo
      (e: Error & { status?: number }) => { if (vivo) setEstado((antes) => (!aPedido && antes.dados && e.status !== 404 ? antes : { erro: e.message })) },
    ).finally(() => { if (vivo) setFeito(atual) })
    return () => { vivo = false }
  }, [vez, quando])
  // sem chave é formulário ou treino em andamento: não troca nada por baixo da pessoa
  useEffect(() => (chave ? aoMudar(() => setVez((v) => v + 1)) : undefined), [chave])
  const recarregar = () => {
    pedida.current = true
    setEstado((e) => ({ dados: e.dados }))
    setVez((v) => v + 1)
  }
  return { ...estado, recarregar, buscando: feito !== atual }
}

/** Formas do tamanho do que vem depois, para a tela não pular. */
export function Esqueleto({ tipo = 'pagina' }: { tipo?: 'pagina' | 'inicio' | 'estante' | 'livro' | 'foco' }) {
  const quadro = <div className="quadro">{[0, 1, 2, 3].map((i) => <div key={i}><i className={tipo === 'estante' ? 'livro' : 'quadrada'} /><i className="linha" /></div>)}</div>
  return (
    <div role="status" className="esqueleto">
      <span className="so-leitor">Carregando…</span>
      {tipo === 'inicio' && <div className="estudos"><i className="titulo" /><div className="grade"><i className="bloco" /><i className="bloco" /></div></div>}
      {tipo === 'estante' && <div className="materias"><i className="titulo" />{quadro}</div>}
      {tipo === 'livro' && <div className="destaque"><div className="lendo"><i className="livro" /></div><div className="sobre"><i className="titulo" /><i className="linha" /><i className="linha" /></div></div>}
      {tipo === 'foco' && <div className="tela-foco" />}
      {tipo === 'pagina' && <><i className="titulo" /><i className="bloco" /><i className="linha" /><i className="linha" /><i className="linha" /></>}
    </div>
  )
}

export function Erro({ mensagem, tentar }: { mensagem: string; tentar: () => void }) {
  return (
    <>
      <p role="alert" className="erro">{mensagem}</p>
      <p className="acoes">
        <button type="button" onClick={tentar}>Tentar de novo</button>
        <Link className="botao" to="/">Ir para o início</Link>
      </p>
    </>
  )
}

export function NaoEncontrado({ texto = 'Não encontrado.' }) {
  return (
    <>
      <h1>{texto}</h1>
      <Link className="botao" to="/">Ir para o início</Link>
    </>
  )
}
