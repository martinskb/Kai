import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { guardado } from './api'

/**
 * Carrega ao montar; `recarregar` busca de novo sem tirar da tela o que já está lá.
 * Com `chave`, a volta à tela mostra na hora o que ela tinha e atualiza por trás. Não use em formulários: eles nasceriam com dado velho.
 */
export function useDados<T>(carregar: () => Promise<T>, chave?: string) {
  const [estado, setEstado] = useState<{ dados?: T; erro?: string }>(() => ({ dados: chave ? guardado.get(chave) as T | undefined : undefined }))
  const [vez, setVez] = useState(0)
  useEffect(() => {
    let vivo = true
    const lugar = guardado
    carregar().then(
      (dados) => {
        if (chave) lugar.set(chave, dados)
        if (vivo) setEstado({ dados })
      },
      // na volta à tela, sem conexão, o que estava guardado continua valendo
      (e: Error) => { if (vivo) setEstado((antes) => (vez === 0 && antes.dados ? antes : { erro: e.message })) },
    )
    return () => { vivo = false }
  }, [vez])
  const recarregar = () => {
    setEstado((e) => ({ dados: e.dados }))
    setVez((v) => v + 1)
  }
  return { ...estado, recarregar }
}

/** Formas do tamanho do que vem depois, para a tela não pular. */
export function Esqueleto({ tipo = 'pagina' }: { tipo?: 'pagina' | 'inicio' | 'estante' | 'livro' | 'foco' }) {
  const quadro = <div className="quadro">{[0, 1, 2, 3].map((i) => <div key={i}><i className={tipo === 'estante' ? 'livro' : 'quadrada'} /><i className="linha" /></div>)}</div>
  return (
    <div role="status" className="esqueleto">
      <span className="so-leitor">Carregando…</span>
      {tipo === 'inicio' && <><div className="hoje"><i className="vermelha" /><div className="painel"><i className="titulo" /><i className="linha" /><i className="linha" /><i className="linha" /></div></div><div className="materias">{quadro}</div></>}
      {tipo === 'estante' && <div className="materias"><i className="titulo" />{quadro}</div>}
      {tipo === 'livro' && <div className="destaque"><i className="vermelha" /><div className="painel"><i className="titulo" /><i className="linha" /><i className="linha" /></div></div>}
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
        <Link className="botao" to="/">Ir para as matérias</Link>
      </p>
    </>
  )
}

export function NaoEncontrado({ texto = 'Não encontrado.' }) {
  return (
    <>
      <h1>{texto}</h1>
      <Link className="botao" to="/">Ir para as matérias</Link>
    </>
  )
}
