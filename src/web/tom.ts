import { TONS, type Tom } from '../tons'

/** Pinta o Kai com a cor da pessoa e guarda no aparelho, para a próxima abertura e para o ícone do app. */
export function vestir(tom: Tom) {
  document.documentElement.dataset.tom = tom
  document.cookie = `tom=${tom}; path=/; max-age=31536000; samesite=lax${location.protocol === 'https:' ? '; secure' : ''}`
  const trocar = (qual: string, campo: string, valor: string) => document.querySelector(qual)?.setAttribute(campo, valor)
  trocar('link[rel=icon]', 'href', `/tons/${tom}/icone.svg`)
  trocar('link[rel=apple-touch-icon]', 'href', `/tons/${tom}/icone-180.png`)
  trocar('meta[name=theme-color][media*=light]', 'content', TONS[tom].claro)
  trocar('meta[name=theme-color][media*=dark]', 'content', TONS[tom].escuro)
}
