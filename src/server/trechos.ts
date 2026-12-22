/** Um pedaço de material, do tamanho de um tópico curto. */
export type Trecho<F> = { fonte: F; topico: string; texto: string }

const TAMANHO = 900
const MAXIMO = 5500
const COMUNS = new Set('que qual quais como para pra por com sem uma uns umas dos das nos nas sobre quando onde quem porque pelo pela esse essa isso este esta ser sao foi tem ter mais menos entre ate nao sim cada quanto quantos quantas explique explica diga significa'.split(' '))
const TITULO = /^(#{1,4} |Art\.? ?\d|Artigo \d|CAP[ÍI]TULO |SE[ÇC][ÃA]O |T[ÍI]TULO |ANEXO |\d+(\.\d+)*\.? +\p{Lu})/u

export const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036fºª°]/g, '').toLowerCase()

/** O que procurar numa pergunta: palavras de conteúdo e números (artigo 5), cortadas perto da raiz. */
export const termosDe = (pergunta: string) => [...new Set((semAcento(pergunta).match(/[a-z]{3,}|\d+/g) ?? [])
  .filter((t) => !COMUNS.has(t)).map((t) => (/\d/.test(t) ? t : t.slice(0, Math.max(4, t.length - 2)))))]

/** Corta por tópico: um título abre pedaço novo, e um pedaço cheio continua com o mesmo título à vista. */
export function emTrechos<F>(texto: string, fonte: F): Trecho<F>[] {
  const partes: Trecho<F>[] = []
  let topico = ''
  let junto = ''
  const fechar = () => {
    if (junto.trim()) partes.push({ fonte, topico, texto: junto.trim() })
    junto = ''
  }
  for (const linha of texto.split('\n')) {
    const titulo = TITULO.test(linha.trim())
    if (titulo) {
      fechar()
      const nome = linha.trim().replace(/^#+ /, '')
      topico = /^Art\S* ?\d+/.exec(nome)?.[0] ?? nome.slice(0, 90)
    }
    // PDF às vezes vem numa linha só: aí quebra nas frases, e no tamanho se nem frase houver
    for (const frase of linha.length > TAMANHO ? linha.match(/[^.;!?]{1,900}[.;!?]*\s*/g) ?? [] : [linha]) {
      if (junto.length + frase.length > TAMANHO) fechar()
      junto += frase
    }
    junto += '\n'
  }
  fechar()
  return partes
}

/** Os melhores para a pergunta, até o limite de letras. Palavra rara nos pedaços vale mais do que a que aparece em todos. */
export function escolher<F>(pergunta: string, trechos: Trecho<F>[], peso: (fonte: F) => number): Trecho<F>[] {
  const termos = termosDe(pergunta).map((t) => (/\d/.test(t) ? new RegExp(`(?<!\\d)${t}(?!\\d)`) : new RegExp(`(?<![a-z])${t}`)))
  const limpos = trechos.map((t) => semAcento(`${t.topico}\n${t.texto}`))
  const tem = limpos.map((x) => termos.map((t) => t.test(x)))
  const raro = termos.map((_, i) => Math.log(1 + trechos.length / (1 + tem.filter((x) => x[i]).length)))
  const notas = trechos.map((t, i) => ({ t, nota: tem[i].reduce((n, sim, k) => n + (sim ? raro[k] : 0), 0) * peso(t.fonte) }))
    .filter((x) => x.nota > 0).sort((a, b) => b.nota - a.nota)
  const escolhidos: Trecho<F>[] = []
  let letras = 0
  for (const { t, nota } of notas) {
    // muito atrás do melhor é ruído: gasta e atrapalha a resposta
    if (nota < notas[0].nota * 0.35 || escolhidos.length === 8) break
    if (letras + t.texto.length > MAXIMO) continue
    escolhidos.push(t)
    letras += t.texto.length
  }
  return escolhidos
}
