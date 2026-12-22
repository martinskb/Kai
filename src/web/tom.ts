import { tinta, type Tom } from '../tons'

/** Pinta o Kai com a cor da pessoa e guarda no aparelho, para a próxima abertura (public/tom.js). */
export function vestir(tom: Tom) {
  const { l, c, h } = tinta(tom)
  const raiz = document.documentElement
  for (const [nome, valor] of Object.entries({ l, c, h })) raiz.style.setProperty(`--${nome}`, String(valor))
  document.cookie = `tom=${l}_${c}_${h}; path=/; max-age=31536000; samesite=lax${location.protocol === 'https:' ? '; secure' : ''}`
  const barra = (tema: string, cor: string) => document.querySelector(`meta[name=theme-color][media*=${tema}]`)?.setAttribute('content', cor)
  barra('light', `oklch(.955 .008 ${h})`)
  barra('dark', `oklch(.145 .018 ${h})`)
}

/** Troca a tela toda, com a nova crescendo por cima da antiga como `animar` mandar. */
async function cobrir(trocar: () => void, animar: (raiz: HTMLElement) => void) {
  const raiz = document.documentElement
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return trocar()
  raiz.classList.add('tingindo')
  try {
    const troca = document.startViewTransition(trocar)
    await troca.ready
    animar(raiz)
    await troca.finished
  } catch { /* aba escondida: já trocou, só não houve animação */ } finally {
    raiz.classList.remove('tingindo')
  }
}

/** A cor nova sai do ponto tocado e já vem mudando tudo por onde passa. */
export const espalhar = (x: number, y: number, tom: Tom) => cobrir(() => vestir(tom), (raiz) => {
  const raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  raiz.animate(
    { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] },
    { duration: 1100, easing: 'cubic-bezier(.45, 0, .3, 1)', pseudoElement: '::view-transition-new(root)', fill: 'both' },
  )
})

/** O ponto da logo se abre, e a tela nova cresce de dentro dele enquanto a antiga passa pelos lados. */
export function abrirPorta(ponto: Element | null, trocar: () => void) {
  if (!ponto) return trocar()
  const { left, top, right, bottom, width } = ponto.getBoundingClientRect()
  return cobrir(trocar, (raiz) => {
    const ritmo = { duration: 1050, easing: 'cubic-bezier(.6, 0, .15, 1)', fill: 'both' } as const
    const nova = '::view-transition-new(root)'
    raiz.animate({ clipPath: [`inset(${top}px ${innerWidth - right}px ${innerHeight - bottom}px ${left}px round 0px)`, `inset(0px 0px 0px 0px round ${width / 2}px)`, 'inset(0px 0px 0px 0px round 0px)'], offset: [0, .92, 1] }, { ...ritmo, pseudoElement: nova })
    // o ponto é branco: o que há dentro aparece aos poucos, sem piscar
    raiz.animate({ opacity: [0, 1] }, { duration: 320, easing: 'ease-out', fill: 'both', pseudoElement: nova })
    raiz.animate({ transformOrigin: Array(2).fill(`${(left + right) / 2}px ${(top + bottom) / 2}px`), scale: ['1', '1.5'] }, { ...ritmo, pseudoElement: '::view-transition-old(root)' })
  })
}
