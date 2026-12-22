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
const NOMES: Record<TipoDePdf, string> = { prova: 'uma prova', gabarito: 'um gabarito', texto: 'um texto para estudar', edital: 'um edital', lei: 'uma lei', livro: 'um livro' }
const ESCOLHAS: [TipoDePdf, string][] = [['edital', 'Edital'], ['prova', 'Prova ou lista de questões'], ['livro', 'Livro ou apostila'], ['lei', 'Lei ou norma'], ['texto', 'Outro texto']]

type Visto = { arquivo: File; pdf: Pdf; textos: string[]; capitulos: { titulo: string; pagina: number }[]; tipo: TipoDePdf | null; titulo: string; materia: string | null }

export async function enviarPdf<T>(arquivo: File, pdf: Pdf, como = ''): Promise<T> {
  if (pdf.numPages > PAGINAS) throw new Error(`O PDF tem ${pdf.numPages} páginas; o limite é ${PAGINAS}. Envie só a parte que interessa.`)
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
    if (!v.textos.some((t) => t.trim()) && rascunhos.length === 0) throw new Error('Este PDF é uma imagem, sem texto para guardar.')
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
    const novas = await enviarPdf<QuestaoCriada[]>(v.arquivo, v.pdf, `criar&quantas=${quantas}&tipo=${tipo}`)
    void irPara(`/importar/${await guardar(v, conferirCriadas(novas, v.textos))}`)
  })
  const soGuardar = (v: Visto, depois: 'edital' | 'livro' | '') => fazer('Guardando', async () => {
    const id = await guardar(v, [], depois === 'livro')
    void irPara(depois ? `/materiais/${id}/${depois}` : `/materiais/${id}`)
  })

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
      {!v && <p>Edital, prova, livro, lei ou um texto para estudar.</p>}
      {falha && <p role="alert" className="erro">{falha}</p>}
      {v && !v.tipo && (
        <>
          <p>O que é este PDF?</p>
          <ul className="fichas">{ESCOLHAS.map(([tipo, nome]) => <li key={tipo}><button type="button" onClick={() => setVisto({ ...v, tipo })}><b>{nome}</b></button></li>)}</ul>
        </>
      )}
      {v?.tipo && (
        <section className="achado" role="status">
          <h2>Parece {NOMES[v.tipo]}</h2>
          {v.tipo === 'edital' && <><p>O Kai cria as matérias dele, com resumos e questões.</p><p className="acoes"><button type="button" className="principal" onClick={() => void soGuardar(v, 'edital')}>Montar o estudo</button></p></>}
          {v.tipo === 'livro' && <><p>O Kai separa os capítulos, cria exercícios de cada um e põe na trilha.</p><p className="acoes"><button type="button" className="principal" onClick={() => void soGuardar(v, 'livro')}>Separar por capítulos</button></p></>}
          {v.tipo === 'prova' && <><p>O Kai copia as questões para você conferir.</p><p className="acoes"><button type="button" className="principal" onClick={() => void lerProva(v)}>Ler as questões</button></p></>}
          {v.tipo === 'gabarito' && <p>Mande a prova primeiro. O gabarito vem depois.</p>}
          {v.tipo === 'lei' && <p className="acoes"><button type="button" className="principal" onClick={() => void soGuardar(v, '')}>{onde ? `Guardar em ${onde}` : 'Guardar para ler'}</button></p>}
          {(v.tipo === 'texto' || v.tipo === 'lei') && v.pdf.numPages <= PAGINAS && <Pedido comTipo ocupado={false} pedir={(quantas, tipo) => void criar(v, quantas, tipo)} />}
          <p className="acoes">
            {v.tipo !== 'gabarito' && v.tipo !== 'lei' && <button type="button" onClick={() => void soGuardar(v, '')}>Só guardar</button>}
            <button type="button" onClick={() => setVisto({ ...v, tipo: null })}>É outra coisa</button>
          </p>
        </section>
      )}
      <label className={v ? 'botao arquivo' : 'botao principal arquivo'}>{v ? 'Escolher outro' : 'Escolher PDF'}<input type="file" accept="application/pdf" className="so-leitor" onChange={escolher} /></label>
      <p className="aviso">Quem lê é o Gemini, do Google, e no plano grátis ele pode aproveitar o arquivo. Não envie nada pessoal.</p>
    </>
  )
}
