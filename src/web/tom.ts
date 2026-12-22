import { TONS, type Tom } from '../tons'

/** Pinta o Kai com a cor da pessoa e guarda no aparelho, para a próxima abertura. */
export function vestir(tom: Tom) {
  document.documentElement.dataset.tom = tom
  document.cookie = `tom=${tom}; path=/; max-age=31536000; samesite=lax${location.protocol === 'https:' ? '; secure' : ''}`
  const trocar = (qual: string, campo: string, valor: string) => document.querySelector(qual)?.setAttribute(campo, valor)
  trocar('meta[name=theme-color][media*=light]', 'content', TONS[tom].claro)
  trocar('meta[name=theme-color][media*=dark]', 'content', TONS[tom].escuro)
}

let ultima: ViewTransition | undefined

/** A cor nova sai do lugar tocado e cobre a tela, como uma gota. */
export function pingar(de: Element, mudar: () => void) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return mudar()
  const { left, top, width, height } = de.getBoundingClientRect()
  const x = left + width / 2, y = top + height / 2
  const raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const raiz = document.documentElement
  raiz.classList.add('gota')
  const troca = ultima = document.startViewTransition(mudar)
  // tocar em outra cor no meio cancela a gota anterior: a rejeição é esperada
  troca.ready.then(() => raiz.animate(
    { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] },
    { duration: 950, easing: 'cubic-bezier(.6, 0, .3, 1)', pseudoElement: '::view-transition-new(root)' },
  ), () => {})
  void troca.finished.finally(() => { if (ultima === troca) raiz.classList.remove('gota') })
}
