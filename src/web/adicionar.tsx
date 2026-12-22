import { useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { api } from './api'
import { Figura } from './capa'

type Campo = { pergunta: string; exemplo: string; maximo: number; criar: (nome: string) => Promise<unknown>; comPdf?: (nome: string, pdf: File) => Promise<unknown> }

function UmNome({ pergunta, exemplo, maximo, criar, comPdf, cancelar }: Campo & { cancelar?: () => void }) {
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    void fazer(evento.currentTarget, criar)
  }

  /** O PDF já basta: sem nome escrito, vale o do arquivo. */
  function escolher(evento: ChangeEvent<HTMLInputElement>) {
    const pdf = evento.target.files?.[0]
    if (pdf) void fazer(evento.target.form!, (nome) => comPdf!((nome.trim() || pdf.name.replace(/\.pdf$/i, '').replaceAll('_', ' ').trim() || 'Novo estudo').slice(0, maximo), pdf))
    evento.target.value = ''
  }

  async function fazer(formulario: HTMLFormElement, acao: (nome: string) => Promise<unknown>) {
    setErro('')
    setEnviando(true)
    try {
      await acao(String(new FormData(formulario).get('nome')))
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
      {comPdf && (
        <label className="vaga ficha com-pdf"><i aria-hidden="true" /><b>Já tenho um PDF<small>Edital, prova, livro, lei…</small></b>
          <input type="file" accept="application/pdf" className="so-leitor" disabled={enviando} onChange={escolher} />
        </label>
      )}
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

/** O PDF escolhido no começo, à espera da tela que lê. */
export const espera: { pdf: File | null } = { pdf: null }

export const novoEstudo = (nome: string) => api<{ id: string }>('/api/estudos', { corpo: { nome } })
export const EXEMPLO = 'Concurso, idioma, assunto…'

/** Criar um estudo pelo nome ou já com um PDF, e ir para ele. */
export function useNovoEstudo() {
  const irPara = useNavigate()
  return {
    pergunta: 'O que você quer estudar?',
    criar: async (nome: string) => irPara(`/estudos/${(await novoEstudo(nome)).id}`),
    comPdf: async (nome: string, pdf: File) => {
      const { id } = await novoEstudo(nome)
      espera.pdf = pdf
      void irPara(`/importar?estudo=${id}`)
    },
  }
}

/** Sem nenhum estudo ainda: capas acendendo e uma pergunta só. */
export const Comeco = ({ pergunta, ...acoes }: Pick<Campo, 'pergunta' | 'criar' | 'comPdf'>) => (
  <div className="comeco">
    <div className="faixa"><Figura desenho="livro" cor="azul" /><Figura desenho="globo" cor="laranja" cheia={55} /><Figura desenho="grafico" cor="roxo" cheia={0} /></div>
    <UmNome pergunta={pergunta} exemplo={EXEMPLO} maximo={120} {...acoes} />
  </div>
)
