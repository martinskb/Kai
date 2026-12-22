import { ViewTransition, type CSSProperties, type ReactNode } from 'react'
import { capaDaMateria, type Cor, type Desenho } from '../capas'
import type { ListaDeMaterias } from './estudos'

const TONS: Record<Cor, [string, string, string]> = {
  azul: ['#4c7dff', '#152c6e', '#d3dfff'],
  verde: ['#23b08a', '#0b4637', '#c9f5e6'],
  laranja: ['#ff7a45', '#6e2810', '#ffd9c7'],
  amarelo: ['#f2b705', '#574100', '#fff0b8'],
  roxo: ['#9a7bff', '#33206f', '#e4dbff'],
  rosa: ['#f2648f', '#641c38', '#ffd8e4'],
}

/** Tons para as telas que tomam a cor da matéria. */
export const tomDaCor = (cor: Cor) => ({ '--cor': TONS[cor][0], '--funda': TONS[cor][1], '--clara': TONS[cor][2] }) as CSSProperties
export const tomDaMateria = (m: Parameters<typeof capaDaMateria>[0]) => tomDaCor(capaDaMateria(m).cor)

// "l" é a parte clara e "e" a escura; tudo na malha de blocos do logo
const FORMAS: Record<Desenho, (l: string, e: string) => ReactNode> = {
  aspas: (l) => <path fill={l} d="M28 40h54v54L55 150H28l20-56H28zM112 40h54v54l-27 56h-27l20-56h-20z" />,
  templo: (l, e) => <><path fill={l} d="M20 160h160v18H20zM32 60h136v18H32zM44 88h22v62H44zM89 88h22v62H89zM134 88h22v62h-22z" /><path fill={e} d="M32 60 100 24l68 36z" /></>,
  cadeado: (l, e) => <><path fill={l} d="M55 53h90v35h15v88H40V88h15zM73 71v17h54V71z" fillRule="evenodd" /><path fill={e} d="M88 114h24v36H88z" /></>,
  escada: (l, e) => <><path fill="none" stroke={e} strokeWidth="20" d="M18 168h44v-44h44V80h44V36h34" /><path fill={l} d="M136 22h30v30h-30zM48 110h30v30H48z" /></>,
  baloes: (l, e) => <><path fill={l} d="M22 36h104v72H62l-22 24v-24H22z" /><path fill={e} d="M80 88h100v70h-16v22l-22-22H80z" /></>,
  livro: (l, e) => <><path fill={l} d="M24 44h68v116H24zM108 44h68v116h-68z" /><path fill={e} d="M92 44h16v132H92zM40 68h36v12H40zM40 94h36v12H40zM124 68h36v12h-36zM124 94h22v12h-22z" /></>,
  grafico: (l, e) => <><path fill={l} d="M32 112h30v52H32zM86 76h30v88H86zM140 36h30v128h-30z" /><path fill={e} d="M20 164h160v14H20z" /></>,
  contas: (l, e) => <><path fill={l} d="M52 26h20v24h24v20H72v24H52V70H28V50h24zM110 50h62v20h-62z" /><path fill={e} d="M28 116h68v20H28zM28 150h68v20H28zM130 108h20v20h-20zM110 134h62v18h-62zM130 158h20v20h-20z" /></>,
  frasco: (l, e) => <><path fill={l} d="M66 24h68v18h-12v44l48 90H30l48-90V42H66z" /><path fill={e} d="M64 128h72l20 38H44zM92 100h14v14H92z" /></>,
  globo: (l, e) => <><path fill={l} d="M66 22h68v18h26v26h18v68h-18v26h-26v18H66v-18H40v-26H22V66h18V40h26z" /><path fill={e} d="M62 52h38v16h20v26H96v20H76V94H56V68h6zM116 116h36v22h-18v18h-18z" /></>,
  codigo: (l, e) => <><path fill="none" stroke={l} strokeWidth="20" d="M72 50 30 100l42 50M128 50l42 50-42 50" /><path fill={e} d="M106 38h18l-30 124H76z" /></>,
  relogio: (l, e) => <><path fill={l} d="M50 30h100v20h20v100h-20v20H50v-20H30V50h20z" /><path fill={e} d="M92 58h16v40h34v16H92z" /></>,
}

/** Desenho em blocos que acende de baixo para cima; `cheia` vai de 0 a 100. */
export function Figura({ desenho, cor, cheia = 100 }: { desenho: Desenho; cor: Cor; cheia?: number }) {
  // o fundo passa do quadro para a capa larga mostrar o desenho inteiro
  const quadro = { viewBox: '0 0 200 200' }
  const fundo = 'M-400-400h1000v1000h-1000z'
  return (
    <span className="figura" aria-hidden="true" style={tomDaCor(cor)}>
      <svg {...quadro}><path fill="var(--base)" d={fundo} />{FORMAS[desenho]('var(--forma)', 'var(--sombreado)')}</svg>
      {cheia > 0 && <svg {...quadro} className="acesa" style={{ clipPath: `inset(${100 - cheia}% 0 0 0)` }}><path fill="var(--cor)" d={fundo} />{FORMAS[desenho]('var(--clara)', 'var(--funda)')}</svg>}
    </span>
  )
}

export const CapaMateria = ({ materia: m }: { materia: Pick<ListaDeMaterias[number], 'id' | 'nome' | 'desenho' | 'cor' | 'totalQuestoes' | 'certas'> }) =>
  <Figura {...capaDaMateria(m)} cheia={m.totalQuestoes ? (m.certas / m.totalQuestoes) * 100 : 0} />

/** A capa principal de cada tela: vai da lista até o alto da tela seguinte sem sumir. Só uma por id em cada tela. */
export const CapaQueAnda = (p: Parameters<typeof CapaMateria>[0]) => <ViewTransition name={`capa-${p.materia.id}`} share="capa-anda" default="none"><CapaMateria {...p} /></ViewTransition>

/** Círculo azul para certo, X vermelho para errado. */
export const Sinal = ({ certo }: { certo: boolean }) => (
  <svg className={certo ? 'sinal sim' : 'sinal nao'} aria-hidden="true" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="18">
    {certo ? <circle cx="50" cy="50" r="32" /> : <path d="m20 20 60 60M80 20 20 80" />}
  </svg>
)
