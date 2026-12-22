import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'
import trabalhador from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = trabalhador

// fontes padrão e decodificadores de imagem (comuns em escaneados); cada um só é baixado se o PDF precisar
const extras = import.meta.glob<string>(
  ['/node_modules/pdfjs-dist/wasm/{jbig2,openjpeg,qcms_bg}.wasm', '/node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}'],
  { query: '?url', import: 'default', eager: true },
)
class Extras {
  async fetch({ filename }: { filename: string }) {
    const endereco = Object.entries(extras).find(([nome]) => nome.endsWith(`/${filename}`))?.[1]
    if (!endereco) throw new Error(`Sem ${filename}`)
    return new Uint8Array(await (await fetch(endereco)).arrayBuffer())
  }
}

export type Pdf = PDFDocumentProxy

export async function abrirPdf(arquivo: File): Promise<Pdf> {
  if (arquivo.size > 20 * 1024 * 1024) throw new Error('O PDF passa de 20 MB.')
  try {
    return await getDocument({ data: await arquivo.arrayBuffer(), BinaryDataFactory: Extras, useWorkerFetch: false, wasmUrl: '/', standardFontDataUrl: '/' }).promise
  } catch (erro) {
    throw new Error((erro as Error).name === 'PasswordException' ? 'O PDF tem senha. Envie uma cópia sem senha.' : 'Este arquivo não abriu como PDF.')
  }
}

export async function textoDasPaginas(pdf: Pdf): Promise<string[]> {
  const textos: string[] = []
  for (let n = 1; n <= pdf.numPages; n++) {
    const { items } = await (await pdf.getPage(n)).getTextContent()
    textos.push(items.map((i) => ('str' in i ? i.str : '')).join(' '))
  }
  return textos
}

export async function desenharPagina(pdf: Pdf, numero: number, tela: HTMLCanvasElement, sinal: AbortSignal) {
  const pagina = await pdf.getPage(numero)
  if (sinal.aborted) return
  const largura = Math.min(1600, tela.parentElement!.clientWidth * Math.max(2, devicePixelRatio))
  const viewport = pagina.getViewport({ scale: largura / pagina.getViewport({ scale: 1 }).width })
  tela.width = viewport.width
  tela.height = viewport.height
  const desenho = pagina.render({ canvas: tela, viewport })
  sinal.addEventListener('abort', () => desenho.cancel())
  await desenho.promise
}
