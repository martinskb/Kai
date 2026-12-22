import type { QuestaoLida, Rascunho } from '../rascunho'

// espaços, hífens de fim de linha e aspas mudam entre o texto do PDF e a cópia sem mudar o sentido
const liso = (texto: string) => texto.normalize('NFKC').replace(/[\s\u00ad\-‐‑–—"“”'‘’]/g, '')

/** Compara cada questão com o texto do PDF. O que não estiver lá, palavra por palavra, volta com dúvida. */
export function conferir(questoes: QuestaoLida[], paginas: string[]): Omit<Rascunho, 'id'>[] {
  const lisas = paginas.map(liso)
  const tudo = lisas.join('')
  const acha = (trecho: string) => {
    const onde = tudo.indexOf(trecho)
    if (onde < 0) return false
    // seguir com minúscula é sinal de frase cortada no meio; "a)" é a primeira alternativa
    return !/^\p{Ll}(?![).])/u.test(tudo.slice(onde + trecho.length))
  }
  return questoes.map(({ figura, ...q }) => {
    // texto de apoio e enunciado ficam em lugares diferentes da página
    const trechos = [...q.enunciado.split('\n\n'), ...q.alternativas].map(liso).filter(Boolean)
    const noFim = trechos[q.enunciado.split('\n\n').length - 1] ?? ''
    const achada = lisas.findIndex((t) => noFim && t.includes(noFim))
    const pagina = achada >= 0 ? achada + 1 : q.pagina && q.pagina >= 1 && q.pagina <= paginas.length ? q.pagina : null
    const semTexto = pagina ? lisas[pagina - 1].length < 80 : tudo.length < 80
    const duvida = !trechos.every(acha) ? (semTexto ? 'escaneado' : 'texto') : figura ? 'figura' : null
    return { ...q, pagina, duvida }
  })
}
