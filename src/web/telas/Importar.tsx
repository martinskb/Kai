import { useEffect, useMemo, useState, type ChangeEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import type { QuestaoCriada, Rascunho, TipoPedido } from '../../rascunho'
import type { Lido } from '../../server/leitor'
import { espera } from '../adicionar'
import { api } from '../api'
import { Erro, Esqueleto } from '../comum'
import { conferir, conferirCriadas } from '../conferir'
import { Pedido } from '../criar'
import { useEstudos } from '../estudos'
import { Espera } from '../espera'
import { abrirPdf, desenharPagina, textoDasPaginas, type Pdf } from '../pdf'

/** PDFs abertos nesta visita, para mostrar a página ao lado da questão. O arquivo não é guardado em lugar nenhum. */
export const abertos = new Map<string, Pdf>()

const PAGINAS = 60
/** Edital grande nem precisa ir inteiro para o Gemini descobrir o que é. */
const pareceEdital = (textos: string[]) => /edital/i.test(textos.slice(0, 3).join(' ')) && /conte[úu]dos? program[áa]tico|objetos? de (avalia|conhecimento)/i.test(textos.join(' '))
const NOMES = { questoes: 'uma prova', gabarito: 'um gabarito', assunto: 'um texto para estudar', edital: 'um edital', outro: 'outra coisa' }

export async function enviarPdf<T>(arquivo: File, pdf: Pdf, como = ''): Promise<T> {
  if (pdf.numPages > PAGINAS) throw new Error(`O PDF tem ${pdf.numPages} páginas; o limite é ${PAGINAS}. Envie só a parte que interessa.`)
  return api<T>(`/api/leitor?paginas=${pdf.numPages}&como=${como}`, { arquivo })
}

export function Importar() {
  const { dados, erro, recarregar, buscando } = useEstudos()
  const [endereco] = useSearchParams()
  const materia = endereco.get('materia')
  const estudo = dados?.find((e) => e.id === endereco.get('estudo'))
  const irPara = useNavigate()
  const [passo, setPasso] = useState('')
  const [falha, setFalha] = useState('')
  const [outro, setOutro] = useState<{ arquivo: File; tipo: Lido['tipo']; titulo: string } | null>(null)
  const [aberto, setAberto] = useState<Pdf>()
  const desenhar = useMemo(() => aberto && ((tela: HTMLCanvasElement, sinal: AbortSignal) => desenharPagina(aberto, 1, tela, sinal)), [aberto])

  async function ler(arquivo: File, como = '') {
    setFalha('')
    setOutro(null)
    setPasso('Abrindo o PDF')
    try {
      const pdf = await abrirPdf(arquivo)
      setAberto(pdf)
      const textos = await textoDasPaginas(pdf)
      if (!como && pdf.numPages > PAGINAS && pareceEdital(textos)) {
        setOutro({ arquivo, tipo: 'edital', titulo: '' })
        setPasso('')
        return
      }
      setPasso('Lendo o PDF')
      const lido = await enviarPdf<Lido>(arquivo, pdf, como)
      if (lido.tipo !== 'questoes') setOutro({ arquivo, tipo: lido.tipo, titulo: lido.titulo })
      else if (lido.questoes.length === 0) setFalha('Não achei nenhuma questão neste PDF.')
      else {
        await guardar(arquivo, pdf, lido.titulo, textos, conferir(lido.questoes, textos), { anuladas: lido.anuladas, faltando: lido.faltando })
        return
      }
    } catch (e) {
      setFalha((e as Error).message)
    }
    setPasso('')
  }

  async function guardar(arquivo: File, pdf: Pdf, titulo: string, paginas: string[], lidos: Omit<Rascunho, 'id'>[], state?: object, edital = false) {
    const rascunhos = materia ? lidos.map((r) => ({ ...r, materia })) : lidos
    const { id } = await api<{ id: string }>('/api/materiais', { corpo: { estudo: estudo!.id, titulo: titulo || arquivo.name.replace(/\.pdf$/i, ''), rascunhos, paginas } })
    abertos.set(id, pdf)
    void irPara(edital ? `/materiais/${id}/edital` : rascunhos.length > 0 ? `/importar/${id}` : `/estudos/${estudo!.id}`, { state })
  }

  async function criar({ arquivo, titulo }: { arquivo: File; titulo: string }, quantas: number, tipo: TipoPedido) {
    setFalha('')
    setPasso('Criando as questões')
    try {
      const pdf = await abrirPdf(arquivo)
      const textos = await textoDasPaginas(pdf)
      const novas = await enviarPdf<QuestaoCriada[]>(arquivo, pdf, `criar&quantas=${quantas}&tipo=${tipo}`)
      await guardar(arquivo, pdf, titulo, textos, conferirCriadas(novas, textos))
      return
    } catch (e) {
      setFalha((e as Error).message)
    }
    setPasso('')
  }

  async function soGuardar({ arquivo, titulo }: { arquivo: File; titulo: string }, edital = false) {
    setFalha('')
    setPasso('Guardando')
    try {
      const pdf = await abrirPdf(arquivo)
      await guardar(arquivo, pdf, titulo, await textoDasPaginas(pdf), [], undefined, edital)
      return
    } catch (e) {
      setFalha((e as Error).message)
    }
    setPasso('')
  }

  function escolher(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    // limpa para o mesmo arquivo poder ser escolhido de novo
    evento.target.value = ''
    if (arquivo) void ler(arquivo)
  }

  // veio do começo com o PDF já escolhido
  useEffect(() => {
    if (!estudo || !espera.pdf) return
    const pdf = espera.pdf
    espera.pdf = null
    void ler(pdf)
  }, [estudo])

  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  if (!dados) return <Esqueleto />
  if (!estudo) return buscando ? <Esqueleto /> : <Navigate to="/" replace />
  if (passo) return <Espera key={desenhar ? 'com' : 'sem'} texto={passo} desenhar={desenhar} />
  return (
    <>
      <Link className="volta" to={`/estudos/${estudo.id}`}>{estudo.nome}</Link>
      <h1>Enviar PDF</h1>
      {!outro && <p>Edital, prova, lista de questões ou um texto para estudar.</p>}
      {falha && <p role="alert" className="erro">{falha}</p>}
      {outro && (
        <section className="achado" role="status">
          <h2>Parece {NOMES[outro.tipo]}</h2>
          {outro.tipo === 'gabarito' ? <p>Mande a prova primeiro. O gabarito vem depois.</p> : outro.tipo === 'edital' ? (
            <>
              <p>O Kai pode criar as matérias dele, com resumos e questões.</p>
              <p className="acoes"><button type="button" className="principal" onClick={() => void soGuardar(outro, true)}>Montar o estudo</button></p>
            </>
          ) : (
            <>
              <p>Quer questões sobre ele?</p>
              <Pedido comTipo ocupado={false} pedir={(quantas, tipo) => void criar(outro, quantas, tipo)} />
            </>
          )}
          <p className="acoes">
            {outro.tipo !== 'gabarito' && <button type="button" onClick={() => void soGuardar(outro)}>Só guardar</button>}
            <button type="button" onClick={() => void ler(outro.arquivo, 'questoes')}>É uma prova</button>
          </p>
        </section>
      )}
      <label className={outro ? 'botao arquivo' : 'botao principal arquivo'}>{outro ? 'Escolher outro' : 'Escolher PDF'}<input type="file" accept="application/pdf" className="so-leitor" onChange={escolher} /></label>
      <p className="aviso">Quem lê é o Gemini, do Google, e no plano grátis ele pode aproveitar o arquivo. Não envie nada pessoal.</p>
    </>
  )
}
