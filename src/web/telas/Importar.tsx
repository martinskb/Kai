import { useEffect, useMemo, useState, type ChangeEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import type { QuestaoCriada, Rascunho, TipoDePdf, TipoPedido } from '../../rascunho'
import type { Lido } from '../../server/leitor'
import type { descobrirTipo } from '../../server/tipo'
import { espera } from '../adicionar'
import { api } from '../api'
import { Erro, Esqueleto } from '../comum'
import { conferir, conferirCriadas } from '../conferir'
import { Pedido } from '../criar'
import { useEstudos } from '../estudos'
import { Espera } from '../espera'
import { abrirPdf, capitulosDoPdf, desenharPagina, textoDasPaginas, type Pdf } from '../pdf'

/** PDFs abertos nesta visita, para mostrar a página ao lado da questão. O arquivo não é guardado em lugar nenhum. */
export const abertos = new Map<string, Pdf>()

const PAGINAS = 60
const POR_ENVIO = 100
const NOMES: Record<TipoDePdf, string> = { prova: 'uma prova', gabarito: 'um gabarito', texto: 'um texto', edital: 'um edital', lei: 'uma lei', livro: 'um livro' }
const ESCOLHAS: [TipoDePdf, string][] = [['edital', 'Edital'], ['prova', 'Prova ou lista'], ['livro', 'Livro ou apostila'], ['lei', 'Lei'], ['texto', 'Outra coisa']]

type Visto = { arquivo: File; pdf: Pdf; textos: string[]; capitulos: { titulo: string; pagina: number }[]; tipo: TipoDePdf | null; titulo: string; materia: string | null }

export async function enviarPdf<T>(arquivo: File, pdf: Pdf, como = ''): Promise<T> {
  if (pdf.numPages > PAGINAS) throw new Error(`São ${pdf.numPages} páginas, e cabem ${PAGINAS}. Mande só a parte que interessa.`)
  if (arquivo.size > 20 * 1024 * 1024) throw new Error('O PDF passa de 20 MB.')
  return api<T>(`/api/leitor?paginas=${pdf.numPages}&como=${como}`, { arquivo })
}

/** O Gemini diz o que é, pelas primeiras páginas, e a pessoa confirma antes de qualquer coisa. */
export function Importar() {
  const { dados, erro, recarregar, buscando } = useEstudos()
  const [endereco] = useSearchParams()
  const materia = endereco.get('materia')
  const estudo = dados?.find((e) => e.id === endereco.get('estudo'))
  const irPara = useNavigate()
  const [passo, setPasso] = useState('')
  const [falha, setFalha] = useState('')
  const [visto, setVisto] = useState<Visto | null>(null)
  // o que a pessoa já disse não se pergunta de novo
  const [perguntar, setPerguntar] = useState(true)
  const [aberto, setAberto] = useState<Pdf>()
  const desenhar = useMemo(() => aberto && ((tela: HTMLCanvasElement, sinal: AbortSignal) => desenharPagina(aberto, 1, tela, sinal)), [aberto])

  /** Mostra o andamento e, se não der, o motivo. A pessoa volta para onde estava. */
  async function fazer(texto: string, acao: () => Promise<unknown>) {
    setFalha('')
    setPasso(texto)
    await acao().catch((e: Error) => setFalha(e.message))
    setPasso('')
  }

  const olhar = (arquivo: File) => fazer('Abrindo o PDF', async () => {
    setVisto(null)
    setPerguntar(true)
    const pdf = await abrirPdf(arquivo)
    setAberto(pdf)
    const [textos, capitulos] = [await textoDasPaginas(pdf), await capitulosDoPdf(pdf)]
    setPasso('Vendo o que é')
    const nome = arquivo.name.replace(/\.pdf$/i, '')
    const palpite = await api<Awaited<ReturnType<typeof descobrirTipo>>>(`/api/estudos/${estudo!.id}/tipo`, {
      corpo: { nome: nome.slice(0, 300), total: pdf.numPages, indice: capitulos.slice(0, 40).map((c) => c.titulo.slice(0, 300)), paginas: textos.slice(0, 6).map((t) => t.slice(0, 3000)) },
    // escaneado, ou o Gemini ocupado: a pessoa diz o que é
    }).catch(() => ({ tipo: null, titulo: '', materia: null }))
    setVisto({ arquivo, pdf, textos, capitulos, ...palpite, titulo: palpite.titulo || nome })
  })

  /** Em partes: um livro inteiro não cabe em um envio só. */
  async function guardar(v: Visto, lidos: Omit<Rascunho, 'id'>[] = [], comCapitulos = false) {
    const rascunhos = materia ? lidos.map((r) => ({ ...r, materia })) : lidos
    if (!v.textos.some((t) => t.trim()) && rascunhos.length === 0) throw new Error('Este PDF é só imagem, não dá para ler.')
    // o começo pode ser só a capa: as primeiras páginas com texto precisam ir no primeiro envio
    const { id } = await api<{ id: string }>('/api/materiais', { corpo: {
      estudo: estudo!.id, titulo: v.titulo.slice(0, 200), rascunhos, paginas: v.textos.slice(0, POR_ENVIO), total: v.textos.length, ...(comCapitulos && v.capitulos.length > 1 && { capitulos: v.capitulos }),
    } })
    try {
      for (let i = POR_ENVIO; i < v.textos.length; i += POR_ENVIO) await api(`/api/materiais/${id}/paginas`, { corpo: { paginas: v.textos.slice(i, i + POR_ENVIO) } })
      const dona = estudo!.materias.find((m) => m.nome === (materia ?? (v.tipo === 'lei' ? v.materia : null)))
      if (dona && rascunhos.length === 0) await api(`/api/materiais/${id}/materia`, { metodo: 'PUT', corpo: { materia: dona.id } })
    } catch (e) {
      // pela metade, pareceria inteiro
      await api(`/api/materiais/${id}`, { metodo: 'DELETE' }).catch(() => {})
      throw e
    }
    abertos.set(id, v.pdf)
    return id
  }

  const lerProva = (v: Visto) => fazer('Lendo as questões', async () => {
    const lido = await enviarPdf<Lido>(v.arquivo, v.pdf, 'questoes')
    if (lido.tipo !== 'questoes' || lido.questoes.length === 0) throw new Error('Não achei nenhuma questão neste PDF.')
    const id = await guardar({ ...v, titulo: lido.titulo || v.titulo }, conferir(lido.questoes, v.textos))
    void irPara(`/importar/${id}`, { state: { anuladas: lido.anuladas, faltando: lido.faltando } })
  })
  const criar = (v: Visto, quantas: number, tipo: TipoPedido) => fazer('Criando as questões', async () => {
    const novas = await enviarPdf<QuestaoCriada[]>(v.arquivo, v.pdf, `criar&quantas=${quantas}&tipo=${tipo}&estudo=${estudo!.id}`)
    void irPara(`/importar/${await guardar(v, conferirCriadas(novas, v.textos))}`)
  })
  const soGuardar = (v: Visto, depois: 'edital' | 'livro' | '') => fazer('Guardando', async () => {
    const id = await guardar(v, [], depois === 'livro')
    void irPara(depois ? `/materiais/${id}/${depois}` : `/materiais/${id}`)
  })

  const seguir = { edital: (v: Visto) => void soGuardar(v, 'edital'), livro: (v: Visto) => void soGuardar(v, 'livro'), prova: (v: Visto) => void lerProva(v) }

  function escolher(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    // limpa para o mesmo arquivo poder ser escolhido de novo
    evento.target.value = ''
    if (arquivo) void olhar(arquivo)
  }

  // veio do começo com o PDF já escolhido
  useEffect(() => {
    if (!estudo || !espera.pdf) return
    const pdf = espera.pdf
    espera.pdf = null
    void olhar(pdf)
  }, [estudo])

  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  if (!dados) return <Esqueleto />
  if (!estudo) return buscando ? <Esqueleto /> : <Navigate to="/" replace />
  if (passo) return <Espera key={desenhar ? 'com' : 'sem'} texto={passo} desenhar={desenhar} />
  const v = visto
  const onde = materia ?? v?.materia
  return (
    <>
      <Link className="volta" to={`/estudos/${estudo.id}`}>{estudo.nome}</Link>
      <h1>{v ? v.titulo : 'Enviar PDF'}</h1>
      {!v && <p>Edital, prova, livro, lei, o que você tiver.</p>}
      {falha && <p role="alert" className="erro">{falha}</p>}
      {v && !v.tipo && (
        <>
          <p>O que é este PDF?</p>
          <ul className="fichas">{ESCOLHAS.map(([tipo, nome]) => <li key={tipo}><button type="button" onClick={() => { setVisto({ ...v, tipo }); setPerguntar(false); if (tipo in seguir) seguir[tipo as keyof typeof seguir](v) }}><b>{nome}</b></button></li>)}</ul>
        </>
      )}
      {v?.tipo && (
        <section className="achado" role="status">
          <h2>{perguntar ? `É ${NOMES[v.tipo]}?` : 'O que você quer fazer?'}</h2>
          {v.tipo in seguir && <p className="acoes"><button type="button" className="principal" onClick={() => seguir[v.tipo as keyof typeof seguir](v)}>Sim</button></p>}
          {v.tipo === 'gabarito' && <p>Mande a prova primeiro.</p>}
          {(v.tipo === 'lei' || v.tipo === 'texto') && <p className="acoes"><button type="button" className="principal" onClick={() => void soGuardar(v, '')}>{v.tipo === 'lei' && onde ? `Pôr em ${onde}` : 'Quero ler'}</button></p>}
          {(v.tipo === 'texto' || v.tipo === 'lei') && v.pdf.numPages <= PAGINAS && <Pedido comTipo ocupado={false} pedir={(quantas, tipo) => void criar(v, quantas, tipo)} />}
          <p className="acoes">
            {v.tipo in seguir && <button type="button" onClick={() => void soGuardar(v, '')}>Só quero ler</button>}
            <button type="button" onClick={() => { setPerguntar(true); setVisto({ ...v, tipo: null }) }}>Não é isso</button>
          </p>
        </section>
      )}
      <label className={v ? 'botao arquivo' : 'botao principal arquivo'}>{v ? 'Escolher outro' : 'Escolher PDF'}<input type="file" accept="application/pdf" className="so-leitor" onChange={escolher} /></label>
      <p className="aviso">O Google pode usar o que você enviar. Melhor não mandar nada pessoal.</p>
    </>
  )
}
