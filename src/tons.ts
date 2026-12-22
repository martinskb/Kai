/** A cor do Kai para cada pessoa: um ponto na roda, com o matiz (0 a 359) e a força (0, cinza, a 100). */
export type Tom = { matiz: number; forca: number }

// as seis cores de antes da roda continuam valendo para quem não trocou
const ANTIGAS: Record<string, number> = { vinho: 15, laranja: 46, amarelo: 84, verde: 160, azul: 258, roxo: 295 }

export function lerTom(valor: unknown): Tom | null {
  if (typeof valor !== 'string') return null
  if (Object.hasOwn(ANTIGAS, valor)) return { matiz: ANTIGAS[valor], forca: 100 }
  const [, matiz, forca] = /^(\d{1,3})-(\d{1,3})$/.exec(valor) ?? []
  return matiz && Number(matiz) < 360 && Number(forca) <= 100 ? { matiz: Number(matiz), forca: Number(forca) } : null
}
export const escreverTom = ({ matiz, forca }: Tom) => `${matiz}-${forca}`

// matiz, luz e força máxima: em cada ponto da roda, até onde a cor vai sem perder a leitura do texto branco por cima
const RODA = [[15, .42, .145], [46, .47, .13], [84, .48, .1], [125, .45, .115], [160, .42, .085], [205, .43, .075], [258, .42, .125], [295, .42, .15], [330, .42, .155], [375, .42, .145]]

/** Luz, força e matiz que o estilo.css usa para tingir tudo. */
export function tinta({ matiz, forca }: Tom) {
  const m = matiz < 15 ? matiz + 360 : matiz
  const i = RODA.findIndex(([ate]) => m <= ate) || 1
  const [a, b] = [RODA[i - 1], RODA[i]]
  const t = (m - a[0]) / (b[0] - a[0])
  const entre = (n: number) => a[n] + (b[n] - a[n]) * t
  return { l: Number(entre(1).toFixed(3)), c: Number((entre(2) * forca / 100).toFixed(4)), h: matiz }
}
