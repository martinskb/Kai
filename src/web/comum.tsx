import { useEffect, useState } from 'react'
import { Link } from 'react-router'

/** Carrega ao montar; `recarregar` busca de novo sem tirar da tela o que já está lá. */
export function useDados<T>(carregar: () => Promise<T>) {
  const [estado, setEstado] = useState<{ dados?: T; erro?: string }>({})
  const [vez, setVez] = useState(0)
  useEffect(() => {
    let vivo = true
    carregar().then(
      (dados) => { if (vivo) setEstado({ dados }) },
      (e: Error) => { if (vivo) setEstado({ erro: e.message }) },
    )
    return () => { vivo = false }
  }, [vez])
  const recarregar = () => {
    setEstado((e) => ({ dados: e.dados }))
    setVez((v) => v + 1)
  }
  return { ...estado, recarregar }
}

export const Carregando = () => <p role="status">Carregando…</p>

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
