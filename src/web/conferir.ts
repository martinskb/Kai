import type { QuestaoCriada, QuestaoLida, Rascunho } from '../rascunho'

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

/** Questão criada não está no PDF; o que precisa estar é o trecho que a sustenta. */
export function conferirCriadas(questoes: QuestaoCriada[], paginas: string[]): Omit<Rascunho, 'id'>[] {
  const lisas = paginas.map(liso)
  const tudo = lisas.join('')
  return questoes.map(({ trecho, confere, explicacao, ...q }) => {
    const base = liso(trecho)
    const achada = base ? lisas.findIndex((t) => t.includes(base)) : -1
    const pagina = achada >= 0 ? achada + 1 : q.pagina && q.pagina >= 1 && q.pagina <= paginas.length ? q.pagina : null
    // sem letras na página, só a pessoa pode comparar
    const semTexto = pagina ? lisas[pagina - 1].length < 80 : tudo.length < 80
    const duvida = !confere ? 'resposta' : base && tudo.includes(base) ? null : semTexto ? 'escaneado' : 'trecho'
    return { ...q, numero: null, pagina, duvida, explicacao: `${explicacao}\n\nNo texto: “${trecho}”`.slice(0, 5000) }
  })
}
