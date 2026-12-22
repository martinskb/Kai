import { TONS, type Tom } from '../tons'
import { refazerAnterior } from './historico'

/** Pinta o Kai com a cor da pessoa e guarda no aparelho, para a próxima abertura. */
export function vestir(tom: Tom) {
  document.documentElement.dataset.tom = tom
  document.cookie = `tom=${tom}; path=/; max-age=31536000; samesite=lax${location.protocol === 'https:' ? '; secure' : ''}`
  const trocar = (qual: string, campo: string, valor: string) => document.querySelector(qual)?.setAttribute(campo, valor)
  trocar('meta[name=theme-color][media*=light]', 'content', TONS[tom].claro)
  trocar('meta[name=theme-color][media*=dark]', 'content', TONS[tom].escuro)
}

const quadros = (n: number): Promise<void> => new Promise((ok) => { const um = () => (n-- > 0 ? requestAnimationFrame(um) : ok()); um() })
const LADO = 320
const DURACAO = 1800

/** A cor nova brota de dentro do botão tocado, corre por trás do conteúdo como uma gota e some deixando o Kai já pintado. */
export async function pingar(de: Element, tom: Tom) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return vestir(tom)
  const { left, top, width, height } = de.getBoundingClientRect()
  const x = left + width / 2, y = top + height / 2
  const raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const { alto, claro, escuro } = TONS[tom]
  const fundo = matchMedia('(prefers-color-scheme: dark)').matches ? escuro : claro
  const gota = document.createElement('div')
  gota.className = 'gota'
  // pequena e ampliada: o celular só estica uma imagem pronta, sem redesenhar a tela a cada quadro
  Object.assign(gota.style, {
    width: `${LADO}px`, height: `${LADO}px`, left: `${x - LADO / 2}px`, top: `${y - LADO / 2}px`,
    background: `radial-gradient(closest-side, ${fundo} 62%, ${alto} 90%, transparent)`,
  })
  // a cor cheia, igual à do botão, que se abre no miolo do fundo novo enquanto cresce
  const tinta = document.createElement('i')
  tinta.style.background = `radial-gradient(closest-side, ${alto} 90%, transparent)`
  gota.append(tinta)
  document.body.append(gota)
  const conteudo = document.getElementById('raiz')!
  const apagar = conteudo.animate({ opacity: [1, 1, 0], offset: [0, 0.8, 1] }, { duration: DURACAO, fill: 'forwards' })
  // o botão afunda, incha e solta a gota
  de.animate({ scale: [1, 0.86, 1.12, 1] }, { duration: 600, easing: 'ease-in-out' })
  // o último zero segura a tinta apagada: sem ele, ela volta no fim e pinta a tela toda
  tinta.animate({ opacity: [1, 1, 0, 0], offset: [0, 0.2, 0.6, 1] }, { duration: DURACAO, fill: 'forwards' })
  try {
    // o miolo liso ocupa 62% do raio, e é ele que precisa alcançar o canto mais longe
    const cheia = raio / (LADO / 2 * 0.6), botao = width / LADO
    // um movimento só, do botão ao canto: em etapas, ela freia entre uma e outra e parece travar
    await gota.animate({ transform: [`scale(${botao * 0.7})`, `scale(${cheia})`] }, { duration: DURACAO, easing: 'cubic-bezier(.5, 0, .7, .8)', fill: 'forwards' }).finished
    // só com o conteúdo apagado: a logo e os botões trocam de cor sem ninguém ver, e a foto do gesto de voltar sai limpa
    vestir(tom)
    await quadros(2)
    await refazerAnterior()
    await quadros(4)
    apagar.cancel()
    conteudo.animate({ opacity: [0, 1] }, { duration: 450, easing: 'ease-out' })
    await gota.animate({ opacity: [1, 0] }, { duration: 600, easing: 'ease-in-out', fill: 'forwards' }).finished
  } finally {
    vestir(tom)
    apagar.cancel()
    gota.remove()
  }
}
