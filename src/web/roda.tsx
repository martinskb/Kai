import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { tinta, type Tom } from '../tons'
import { espalhar, vestir } from './tom'

const VOLTAS = Array.from({ length: 25 }, (_, i) => { const { l, c, h } = tinta({ matiz: (i * 15) % 360, forca: 100 }); return `oklch(${l + .1} ${c * 1.15} ${h})` })
const FUNDO = `radial-gradient(closest-side, oklch(.52 0 0), transparent), conic-gradient(from 90deg, ${VOLTAS.join(', ')})`
const PASSOS: Record<string, [number, number]> = { ArrowRight: [5, 0], ArrowLeft: [-5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }

/** Tocar espalha a cor a partir do dedo; arrastar vai pintando na hora. */
export function Roda({ tom, aoEscolher }: { tom: Tom; aoEscolher: (tom: Tom) => void }) {
  const [atual, setAtual] = useState(tom)
  const gesto = useRef<{ x: number; y: number; arrastou: boolean } | null>(null)

  function noPonto(e: PointerEvent<HTMLElement>): Tom {
    const { left, top, width } = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - left - width / 2, y = e.clientY - top - width / 2
    return { matiz: Math.round(Math.atan2(y, x) * 180 / Math.PI + 360) % 360, forca: Math.min(100, Math.round(Math.hypot(x, y) / (width / 2) * 100)) }
  }
  function mover(e: PointerEvent<HTMLElement>) {
    const g = gesto.current
    if (!g || (!g.arrastou && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 6)) return
    g.arrastou = true
    const novo = noPonto(e)
    setAtual(novo)
    vestir(novo)
  }
  async function soltar(e: PointerEvent<HTMLElement>) {
    const g = gesto.current
    gesto.current = null
    if (!g) return
    const novo = noPonto(e)
    setAtual(novo)
    if (g.arrastou) vestir(novo)
    else await espalhar(e.clientX, e.clientY, novo)
    aoEscolher(novo)
  }
  function tecla(e: KeyboardEvent) {
    const passo = PASSOS[e.key]
    if (!passo) return
    e.preventDefault()
    const novo = { matiz: (atual.matiz + passo[0] + 360) % 360, forca: Math.max(0, Math.min(100, atual.forca + passo[1])) }
    setAtual(novo)
    vestir(novo)
  }
  const giro = atual.matiz * Math.PI / 180
  return (
    <div
      className="roda" style={{ background: FUNDO }} role="slider" tabIndex={0} aria-label="Cor do Kai"
      aria-valuemin={0} aria-valuemax={359} aria-valuenow={atual.matiz} aria-valuetext={`Matiz ${atual.matiz}, força ${atual.forca}%`}
      onPointerDown={(e) => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); gesto.current = { x: e.clientX, y: e.clientY, arrastou: false } }}
      onPointerMove={mover} onPointerUp={(e) => void soltar(e)} onPointerCancel={() => { gesto.current = null; vestir(tom); setAtual(tom) }}
      onKeyDown={tecla} onKeyUp={(e) => { if (PASSOS[e.key]) aoEscolher(atual) }}
    >
      <i style={{ left: `${50 + Math.cos(giro) * atual.forca / 2}%`, top: `${50 + Math.sin(giro) * atual.forca / 2}%` }} />
    </div>
  )
}
