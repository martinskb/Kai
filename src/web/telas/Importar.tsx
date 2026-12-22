import { useState, type ChangeEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import type { Lido } from '../../server/leitor'
import { api } from '../api'
import { Erro, Esqueleto } from '../comum'
import { conferir } from '../conferir'
import { useEstudos } from '../estudos'
import { abrirPdf, textoDasPaginas, type Pdf } from '../pdf'

/** PDFs abertos nesta visita, para mostrar a página ao lado da questão. O arquivo não é guardado em lugar nenhum. */
export const abertos = new Map<string, Pdf>()

const PAGINAS = 60
const NOMES = { questoes: 'uma prova', gabarito: 'um gabarito', assunto: 'um texto para estudar', edital: 'um edital', outro: 'outra coisa' }

export async function enviarPdf<T>(arquivo: File, pdf: Pdf, como = ''): Promise<T> {
  if (pdf.numPages > PAGINAS) throw new Error(`O PDF tem ${pdf.numPages} páginas; o limite é ${PAGINAS}. Envie só a parte que interessa.`)
  return api<T>(`/api/leitor?paginas=${pdf.numPages}&como=${como}`, { arquivo })
}

export function Importar() {
  const { dados, erro, recarregar } = useEstudos()
  const [endereco] = useSearchParams()
  const materia = endereco.get('materia')
  const [escolhido, setEscolhido] = useState(endereco.get('estudo'))
  const irPara = useNavigate()
  const [passo, setPasso] = useState('')
  const [falha, setFalha] = useState('')
  const [outro, setOutro] = useState<{ arquivo: File; tipo: Lido['tipo'] } | null>(null)

  // sem escolha, o estudado por último
  const estudo = dados?.find((e) => e.id === escolhido) ?? dados?.[0]

  async function ler(arquivo: File, como = '') {
    setFalha('')
    setOutro(null)
    setPasso('Abrindo o PDF…')
    try {
      const pdf = await abrirPdf(arquivo)
      const textos = await textoDasPaginas(pdf)
      setPasso('Lendo as questões… Pode levar um minuto. Deixe esta tela aberta.')
      const lido = await enviarPdf<Lido>(arquivo, pdf, como)
      if (lido.tipo !== 'questoes') setOutro({ arquivo, tipo: lido.tipo })
      else if (lido.questoes.length === 0) setFalha('Não achei nenhuma questão neste PDF.')
      else {
        const rascunhos = conferir(lido.questoes, textos).map((r) => (materia ? { ...r, materia } : r))
        const { id } = await api<{ id: string }>('/api/materiais', { corpo: { estudo: estudo!.id, titulo: lido.titulo || arquivo.name.replace(/\.pdf$/i, ''), rascunhos } })
        abertos.set(id, pdf)
        void irPara(`/importar/${id}`, { state: { anuladas: lido.anuladas, faltando: lido.faltando } })
        return
      }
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

  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  if (!dados) return <Esqueleto />
  if (!estudo) return <><h1>Enviar PDF</h1><p>Primeiro diga o que você quer estudar.</p><Link className="botao principal" to="/">Começar</Link></>
  return (
    <>
      <h1>Enviar PDF</h1>
      <p>Mande uma prova ou lista. O Kai copia as questões, e você confere antes de estudar.</p>
      {dados.length > 1 && !materia && (
        <p className="onde"><label htmlFor="estudo">Estudo</label>
          <select id="estudo" value={estudo.id} disabled={!!passo} onChange={(e) => setEscolhido(e.target.value)}>{dados.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select>
        </p>
      )}
      {passo ? <p role="status" className="lendo-pdf">{passo}</p> : (
        <label className="botao principal arquivo">Escolher PDF<input type="file" accept="application/pdf" className="so-leitor" onChange={escolher} /></label>
      )}
      {falha && <p role="alert" className="erro">{falha}</p>}
      {outro && (
        <section className="achado" role="status">
          <h2>Parece {NOMES[outro.tipo]}</h2>
          <p>{outro.tipo === 'gabarito' ? 'Envie primeiro a prova. O gabarito entra na tela de conferir.' : 'Por enquanto eu só leio questões.'}</p>
          <button type="button" onClick={() => void ler(outro.arquivo, 'questoes')}>É uma prova, leia assim mesmo</button>
        </section>
      )}
      <p className="aviso">O arquivo vai para o Gemini, do Google, que no plano grátis pode usá-lo para melhorar os produtos dele. Não envie nada pessoal.</p>
    </>
  )
}
