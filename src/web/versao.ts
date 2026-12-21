import { useEffect, useRef } from 'react'

/** A página publicada aponta para outro arquivo de código? Então este aqui ficou velho. */
export const ficouVelha = (pagina: string, codigo: string) => /\/assets\/[^"]+\.js/.test(pagina) && !pagina.includes(codigo)

const INTERVALO = 60_000

/**
 * O app instalado fica dias aberto em segundo plano com o código antigo. Ao voltar para ele, ou ao trocar de tela, confere se saiu
 * versão nova e recarrega numa troca de tela, quando não há nada digitado para perder.
 */
export function useVersaoNova(pathname: string) {
  const velha = useRef(false)
  const ultima = useRef(Date.now())
  const caminho = useRef(pathname)

  useEffect(() => {
    if (caminho.current !== pathname) {
      caminho.current = pathname
      if (velha.current) return location.reload()
    }
    const codigo = document.querySelector<HTMLScriptElement>('script[src^="/assets/"]')?.getAttribute('src')
    if (!codigo) return // no desenvolvimento o Vite já atualiza
    async function conferir() {
      if (document.visibilityState !== 'visible' || Date.now() - ultima.current < INTERVALO) return
      ultima.current = Date.now()
      const pagina = await fetch('/', { cache: 'no-store' }).then((r) => (r.ok ? r.text() : ''), () => '')
      if (!ficouVelha(pagina, codigo!)) return
      velha.current = true
      // nestas telas só se lê: dá para trocar já
      if (['/', '/estante', '/perfil'].includes(caminho.current) && !document.activeElement?.matches('input, textarea, select')) location.reload()
    }
    void conferir()
    document.addEventListener('visibilitychange', conferir)
    return () => document.removeEventListener('visibilitychange', conferir)
  }, [pathname])
}
