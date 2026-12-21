import { useEffect, useState } from 'react'

export type Modo = 'nada' | 'botao' | 'ios' | 'ios-safari' | 'menu'

/** Como instalar neste aparelho; "nada" se já é o app ou se é um computador sem suporte. */
export function modoDeInstalar({ ua, instalado, temAviso }: { ua: string; instalado: boolean; temAviso: boolean }): Modo {
  if (instalado) return 'nada'
  if (temAviso) return 'botao'
  if (/iPhone|iPad|iPod/.test(ua)) return /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua) ? 'ios-safari' : 'ios'
  return /Android/.test(ua) ? 'menu' : 'nada'
}

type Aviso = Event & { prompt: () => Promise<void>; userChoice: Promise<unknown> }

// o navegador avisa uma vez, logo ao abrir; o aviso fica guardado para o botão
let aviso: Aviso | null = null
const ouvintes = new Set<() => void>()
const mudou = (novo: Aviso | null) => { aviso = novo; ouvintes.forEach((o) => o()) }
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); mudou(e as Aviso) })
window.addEventListener('appinstalled', () => mudou(null))

export function useInstalar() {
  const [, redesenhar] = useState(0)
  useEffect(() => {
    const ouvinte = () => redesenhar((n) => n + 1)
    ouvintes.add(ouvinte)
    return () => { ouvintes.delete(ouvinte) }
  }, [])
  const instalado = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
  async function instalar() {
    await aviso?.prompt()
    await aviso?.userChoice
    mudou(null)
  }
  return { modo: modoDeInstalar({ ua: navigator.userAgent, instalado, temAviso: aviso !== null }), instalar }
}

export function ComoInstalar({ modo }: { modo: Modo }) {
  if (modo === 'ios') return <p>Toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>.</p>
  if (modo === 'ios-safari') return <p>Abra este endereço no <b>Safari</b> para poder instalar.</p>
  if (modo === 'menu') return <p>Abra o <b>menu do navegador</b> e toque em <b>Adicionar à tela inicial</b>.</p>
  return null
}

const CHAVE = 'convite-visto'

/** Aparece uma vez por aparelho, depois do login no celular. */
export function useConvite() {
  const { modo, instalar } = useInstalar()
  const [visto, setVisto] = useState(() => { try { return localStorage.getItem(CHAVE) !== null } catch { return true } })
  const dispensar = () => {
    try { localStorage.setItem(CHAVE, '1') } catch { /* sem armazenamento, só some até recarregar */ }
    setVisto(true)
  }
  const mostrar = !visto && modo !== 'nada' && /Android|iPhone|iPad|iPod/.test(navigator.userAgent)
  return { mostrar, modo, instalar, dispensar }
}

export function Convite({ modo, instalar, dispensar }: Omit<ReturnType<typeof useConvite>, 'mostrar'>) {
  return (
    <main className="entrada">
      <section className="convite">
        <img src="/icone-192.png" alt="" width="96" height="96" />
        <h1>Kai na tela inicial</h1>
        <p>Ele abre como aplicativo, em tela cheia, e se atualiza sozinho.</p>
        <ComoInstalar modo={modo} />
        <p className="acoes">
          {modo === 'botao' && <button type="button" className="principal" onClick={() => void instalar().then(dispensar, dispensar)}>Instalar</button>}
          <button type="button" onClick={dispensar}>{modo === 'botao' ? 'Agora não' : 'Continuar'}</button>
        </p>
      </section>
    </main>
  )
}
