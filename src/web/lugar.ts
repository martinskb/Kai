type Caixa = { top: number; bottom: number; left: number }
const ALTURA = 240, LARGURA = 272, FOLGA = 8

/** Onde o menu abre: abaixo do item, acima se não couber, e no pé da tela quando o item toma tudo. */
export function lugar(item: Caixa, tela: { largura: number; altura: number }): { left: number; top?: number; bottom?: number } {
  const left = Math.max(FOLGA, Math.min(item.left, tela.largura - LARGURA - FOLGA))
  if (tela.altura - item.bottom >= ALTURA) return { left, top: Math.max(FOLGA, item.bottom + FOLGA) }
  if (item.top >= ALTURA) return { left, bottom: Math.max(FOLGA, tela.altura - item.top + FOLGA) }
  return { left, bottom: FOLGA * 2 }
}
