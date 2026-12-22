import { RegraInvalida } from './regras/questoes'

const MAXIMO = 15 * 1024 * 1024
export const MAXIMO_DE_PAGINAS = 400
const POR_PAGINA = 3000

/** Só sites públicos com nome: nada de rede interna, IP, porta ou senha no endereço. */
export function enderecoPublico(endereco: string): URL {
  const url = URL.parse(endereco)
  const nome = url?.hostname ?? ''
  if (!url || url.protocol !== 'https:' || url.port || url.username || url.password
    || !/\.[a-z][a-z0-9-]*[a-z0-9]$/.test(nome) || /\.(localhost|local|internal|test|home|lan|arpa)$/.test(nome)) {
    throw new RegraInvalida('Use um endereço público que comece com https://.')
  }
  return url
}

/** Páginas de site e textos soltos não têm página: viram blocos de tamanho parecido, cortados entre linhas. */
export function emPaginas(texto: string): string[] {
  const paginas: string[] = []
  let atual = ''
  for (const linha of texto.replaceAll('\0', '').split('\n')) {
    for (let i = 0; i === 0 || i < linha.length; i += POR_PAGINA) {
      const parte = linha.slice(i, i + POR_PAGINA)
      if (atual && atual.length + parte.length > POR_PAGINA) { paginas.push(atual.trim()); atual = '' }
      atual += `${parte}\n`
    }
  }
  if (atual.trim()) paginas.push(atual.trim())
  return paginas.filter(Boolean)
}

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ordm: 'º', ordf: 'ª', sect: '§', ndash: '–', mdash: '—', ldquo: '“', rdquo: '”' }
const ACENTOS: Record<string, string> = { acute: '\u0301', grave: '\u0300', circ: '\u0302', tilde: '\u0303', uml: '\u0308', cedil: '\u0327' }
export const textoDoHtml = (html: string) => html
  // o que abre e não fecha vai até o fim: sem isso, uma página feita de má-fé prenderia o leitor
  .replace(/<!--[\s\S]*?(?:-->|$)/g, '')
  .replace(/<(script|style|noscript|svg|title)\b[\s\S]*?(?:<\/\1\s*>|$)/gi, ' ')
  // no HTML a quebra de linha do arquivo é só um espaço
  .replace(/\s+/g, ' ')
  .replace(/<\/?(?:p|div|br|li|tr|h[1-6]|section|article|table|ul|ol|blockquote)\b[^<>]*>/gi, '\n')
  .replace(/<[^<>]*>/g, '')
  .replace(/&(#x[\da-f]{1,6}|#\d{1,7}|\w{2,10});/gi, (tudo, nome: string) => {
    if (nome[0] === '#') {
      const n = /^#x/i.test(nome) ? parseInt(nome.slice(2), 16) : Number(nome.slice(1))
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ''
    }
    const [, letra, acento] = /^([a-z])(acute|grave|circ|tilde|uml|cedil)$/i.exec(nome) ?? []
    return ENTIDADES[nome] ?? (letra ? (letra + ACENTOS[acento.toLowerCase()]).normalize('NFC') : tudo)
  })
  .replace(/[ \t]+/g, ' ').replace(/ ?\n[ \n]*/g, '\n').trim()

async function baixar(endereco: string, buscar: typeof fetch) {
  let url = enderecoPublico(endereco)
  const signal = AbortSignal.timeout(25_000)
  for (let vez = 0; vez < 6; vez++) {
    const r = await buscar(url.href, { redirect: 'manual', signal, headers: { accept: 'application/pdf, text/html, text/plain', 'user-agent': 'Mozilla/5.0 (compatible; Kai)' } })
    const destino = r.headers.get('location')
    if (r.status >= 300 && r.status < 400 && destino) {
      await r.body?.cancel()
      url = enderecoPublico(new URL(destino, url).href)
      continue
    }
    if (!r.ok || !r.body) throw new RegraInvalida(`O site respondeu com erro ${r.status}. Confira o endereço ou mande o texto.`)
    const partes: Uint8Array[] = []
    let tamanho = 0
    for await (const parte of r.body as unknown as AsyncIterable<Uint8Array>) {
      tamanho += parte.length
      if (tamanho > MAXIMO) throw new RegraInvalida('O arquivo passa de 15 MB. Mande o texto em partes.')
      partes.push(parte)
    }
    const dados = new Uint8Array(tamanho)
    let em = 0
    for (const parte of partes) { dados.set(parte, em); em += parte.length }
    return { dados, tipo: r.headers.get('content-type') ?? '' }
  }
  throw new RegraInvalida('O endereço redireciona demais.')
}

/** Baixa um PDF ou uma página e devolve o texto, página por página. */
export async function lerEndereco(endereco: string, buscar: typeof fetch = fetch): Promise<string[]> {
  const { dados, tipo } = await baixar(endereco, buscar).catch((erro) => {
    if (erro instanceof RegraInvalida) throw erro
    throw new RegraInvalida('Não consegui baixar este endereço. Confira se ele abre ou mande o texto.')
  })
  if (new TextDecoder().decode(dados.subarray(0, 1024)).includes('%PDF-')) {
    // só quem manda PDF paga por carregar o leitor
    const { extractText, getDocumentProxy } = await import('unpdf')
    const pdf = await getDocumentProxy(dados).catch(() => { throw new RegraInvalida('Este PDF não abriu. Ele pode ter senha ou estar com defeito.') })
    if (pdf.numPages > MAXIMO_DE_PAGINAS) throw new RegraInvalida(`O PDF passa de ${MAXIMO_DE_PAGINAS} páginas.`)
    const { text } = await extractText(pdf, { mergePages: false })
    if (!text.some((t) => t.trim())) throw new RegraInvalida('Este PDF é só imagem, sem texto. Leia você e mande o texto.')
    return text.map((t) => t.replaceAll('\0', '').slice(0, 50_000))
  }
  if (!/^(text\/(html|plain)|application\/xhtml)/i.test(tipo)) throw new RegraInvalida('O endereço não é um PDF nem uma página de texto.')
  // muito site do governo é windows-1252 e não avisa, ou avisa errado: se não for UTF-8 válido, é ele
  let cru: string
  try { cru = new TextDecoder('utf-8', { fatal: true }).decode(dados) } catch { cru = new TextDecoder('windows-1252').decode(dados) }
  const paginas = emPaginas(/plain/i.test(tipo) ? cru : textoDoHtml(cru))
  if (paginas.length === 0) throw new RegraInvalida('Não achei texto neste endereço.')
  if (paginas.length > MAXIMO_DE_PAGINAS) throw new RegraInvalida('O texto é grande demais para um material só.')
  return paginas
}
