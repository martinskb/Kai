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

/** A cor nova sai do ponto tocado e já vem mudando tudo por onde passa. */
export async function espalhar(x: number, y: number, tom: Tom) {
  const raiz = document.documentElement
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return vestir(tom)
  raiz.classList.add('tingindo')
  try {
    const troca = document.startViewTransition(() => vestir(tom))
    await troca.ready
    const raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    raiz.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] },
      { duration: 1100, easing: 'cubic-bezier(.45, 0, .3, 1)', pseudoElement: '::view-transition-new(root)', fill: 'both' },
    )
    await troca.finished
  } catch { /* aba escondida: a cor já trocou, só não houve animação */ } finally {
    raiz.classList.remove('tingindo')
  }
}
