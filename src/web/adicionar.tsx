import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { api } from './api'
import { Figura } from './capa'

type Campo = { pergunta: string; exemplo: string; maximo: number; criar: (nome: string) => Promise<unknown> }

function UmNome({ pergunta, exemplo, maximo, criar, cancelar }: Campo & { cancelar?: () => void }) {
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const formulario = evento.currentTarget
    setErro('')
    setEnviando(true)
    try {
      await criar(String(new FormData(formulario).get('nome')))
      formulario.reset()
      cancelar?.()
    } catch (e) {
      setErro((e as Error).message)
    }
    setEnviando(false)
  }

  return (
    <form onSubmit={enviar}>
      <h1>{pergunta}</h1>
      <input name="nome" aria-label={pergunta} required maxLength={maximo} autoComplete="off" placeholder={exemplo} />
      {erro && <p role="alert" className="erro">{erro}</p>}
      <p className="acoes">
        <button className="principal" disabled={enviando}>{enviando ? 'Criando…' : cancelar ? 'Adicionar' : 'Começar'}</button>
        {cancelar && <button type="button" onClick={cancelar}>Cancelar</button>}
      </p>
    </form>
  )
}

/** O lugar vago no fim de uma lista: tem a forma dos itens dela e abre uma janela para dar o nome. */
export function Adicionar({ className, children, ...campo }: Campo & { className: string; children: ReactNode }) {
  const janela = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button type="button" className={`vaga ${className}`} onClick={() => janela.current?.showModal()}><i aria-hidden="true" />{children}</button>
      <dialog ref={janela} className="janela" aria-label={campo.pergunta} {...{ closedby: 'any' }}>
        <UmNome {...campo} cancelar={() => janela.current?.close()} />
      </dialog>
    </>
  )
}

export const novoEstudo = (nome: string) => api<{ id: string }>('/api/estudos', { corpo: { nome } })
export const EXEMPLO = 'Concurso, idioma, assunto…'

/** Sem nenhum estudo ainda: capas acendendo e uma pergunta só. */
export const Comeco = ({ pergunta, criar }: Pick<Campo, 'pergunta' | 'criar'>) => (
  <div className="comeco">
    <div className="faixa"><Figura desenho="livro" cor="azul" /><Figura desenho="globo" cor="laranja" cheia={55} /><Figura desenho="grafico" cor="roxo" cheia={0} /></div>
    <UmNome pergunta={pergunta} exemplo={EXEMPLO} maximo={120} criar={criar} />
  </div>
)
