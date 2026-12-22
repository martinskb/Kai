import { useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Apagar, Editar } from './editar'
import { totais, type Estudo, type ListaDeMaterias } from './estudos'
import { lugar } from './lugar'

const DESENHO = {
  enviar: 'M9 14V5.500L5.500 9 4 7.500l6-6 6 6L14.500 9 11 5.500V14zM2 16h16v2H2z',
  editar: 'M2 18v-4L13 3l4 4L6 18zM14 2l1.500-1.500 4 4L18 6z',
  nova: 'M9 2h2v7h7v2h-7v7H9v-7H2V9h7z',
  conferir: 'M7.500 16 1.500 10 3 8.500l4.500 4.500L17 3.500 18.500 5z',
  apagar: 'M7 1h6v2h5v2H2V3h5zM4 7h12l-1 12H5z',
}
type Opcoes = {
  nome: string; rota: string; oQue: string; perde: string
  ir: { icone: keyof typeof DESENHO; texto: string; para: string }[]
  capa?: Parameters<typeof Editar>[0]['de']
  aoTrocar?: () => void; aoApagar: () => void
}

const Icone = ({ d }: { d: string }) => <svg aria-hidden="true" viewBox="0 0 20 20"><path fill="currentColor" d={d} /></svg>

function useOpcoes(o: Opcoes) {
  const irPara = useNavigate()
  const janela = useRef<HTMLDialogElement>(null)
  // o dedo que abriu ainda está na tela: só um toque novo, feito fora do menu, fecha
  const tocou = useRef(false)
  const [modo, setModo] = useState<'opcoes' | 'editar' | 'apagar' | null>(null)
  const [onde, setOnde] = useState<{ caixa: CSSProperties; veu?: string }>({ caixa: {} })
  const fechar = () => janela.current?.close()

  function abrir(item: DOMRect, aceso = false) {
    const { innerWidth: w, innerHeight: h } = window
    // o item fica aceso por um recorte no véu, com os mesmos cantos redondos dele
    const { left: e, right: d, top: t, bottom: b } = item
    const r = Math.min(18, item.height / 2)
    const canto = `A${r} ${r} 0 0 1`
    const veu = aceso ? `path(evenodd, "M0 0H${w}V${h}H0ZM${e + r} ${t}H${d - r}${canto} ${d} ${t + r}V${b - r}${canto} ${d - r} ${b}H${e + r}${canto} ${e} ${b - r}V${t + r}${canto} ${e + r} ${t}Z")` : undefined
    tocou.current = false
    setOnde({ caixa: lugar(item, { largura: w, altura: h }), veu })
    setModo('opcoes')
    janela.current?.showModal()
  }

  const menu = (
    <dialog ref={janela} className="sobreposto" aria-label={`Opções de ${o.nome}`}
      onPointerDown={() => { tocou.current = true }} onClick={(e) => { if (tocou.current && e.target instanceof Element && !e.target.closest('.caixa')) fechar() }}>
      <div className="veu" style={{ clipPath: modo === 'editar' ? undefined : onde.veu }} />
      {modo && (
        <div className={`caixa ${modo}`} style={modo === 'editar' ? undefined : onde.caixa}>
          {modo === 'opcoes' && (
            <>
              {o.ir.map((i) => <button key={i.para} type="button" onClick={() => { fechar(); void irPara(i.para) }}><Icone d={DESENHO[i.icone]} />{i.texto}</button>)}
              {o.capa && <button type="button" onClick={() => setModo('editar')}><Icone d={DESENHO.editar} />Editar</button>}
              <button type="button" className="perigo" onClick={() => setModo('apagar')}><Icone d={DESENHO.apagar} />Apagar</button>
            </>
          )}
          {modo === 'editar' && o.capa && <Editar de={o.capa} rota={o.rota} oQue={o.oQue} aoTrocar={() => o.aoTrocar?.()} fechar={fechar} />}
          {modo === 'apagar' && <Apagar nome={o.nome} rota={o.rota} oQue={o.oQue} perde={o.perde} aoApagar={() => { fechar(); o.aoApagar() }} manter={fechar} />}
        </div>
      )}
    </dialog>
  )
  return { menu, abrir, aberta: () => janela.current?.open === true }
}

/** O item abre as opções dele ao segurar, com o botão direito ou pela tecla de menu. */
export function Segurar({ opcoes, como: Como = 'li', className, children }: { opcoes: Opcoes; como?: 'li' | 'article'; className?: string; children: ReactNode }) {
  const { menu, abrir, aberta } = useOpcoes(opcoes)
  const espera = useRef(0)
  const inicio = useRef({ x: 0, y: 0 })
  const segurou = useRef(false)
  const parar = () => clearTimeout(espera.current)

  function apertar(e: PointerEvent<HTMLElement>) {
    segurou.current = false
    if (aberta() || e.pointerType === 'mouse' || !e.isPrimary) return
    const item = e.currentTarget
    inicio.current = { x: e.clientX, y: e.clientY }
    parar()
    espera.current = window.setTimeout(() => {
      segurou.current = true
      navigator.vibrate?.(10)
      abrir(item.getBoundingClientRect(), true)
    }, 420)
  }
  function pedir(e: MouseEvent<HTMLElement>) {
    if (e.target instanceof Element && e.target.closest('dialog')) return
    e.preventDefault()
    // no toque o Android também manda este evento: quem decide é o tempo segurando
    if (aberta() || (e.nativeEvent as globalThis.PointerEvent).pointerType === 'touch') return
    abrir(e.button === 2 ? new DOMRect(e.clientX, e.clientY, 0, 0) : e.currentTarget.getBoundingClientRect(), e.button !== 2)
  }
  return (
    <Como className={className} data-segurar="" onPointerDown={apertar} onPointerUp={parar} onPointerCancel={parar} onContextMenu={pedir}
      onPointerMove={(e) => { if (Math.hypot(e.clientX - inicio.current.x, e.clientY - inicio.current.y) > 10) parar() }}
      onDragStart={(e) => e.preventDefault()}
      onClickCapture={(e) => { if (segurou.current) { segurou.current = false; e.preventDefault(); e.stopPropagation() } }}>
      {children}{menu}
    </Como>
  )
}

/** As mesmas opções, no alto da tela do item. */
export function Mais(opcoes: Opcoes) {
  const { menu, abrir } = useOpcoes(opcoes)
  return (
    <>
      <button type="button" className="mais" aria-label="Mais opções" aria-haspopup="dialog" onClick={(e) => abrir(e.currentTarget.getBoundingClientRect())}>
        <Icone d="M2 8h4v4H2zM8 8h4v4H8zM14 8h4v4h-4z" />
      </button>
      {menu}
    </>
  )
}

type Depois = { aoTrocar: () => void; aoApagar?: () => void }
type Materia = ListaDeMaterias[number]

export const doEstudo = (e: Estudo, { aoTrocar, aoApagar = aoTrocar }: Depois): Opcoes => ({
  nome: e.nome, rota: `/api/estudos/${e.id}`, oQue: 'estudo', capa: { ...e, ...totais(e) }, aoTrocar, aoApagar,
  perde: e.materias.length + e.materiais.length === 0 ? '' : 'tudo o que está dentro dele',
  ir: [{ icone: 'enviar', texto: 'Enviar PDF', para: `/importar?estudo=${e.id}` }],
})

export const enviarPara = (m: { estudoId: string; nome: string }) => `/importar?estudo=${m.estudoId}&materia=${encodeURIComponent(m.nome)}`

export const daMateria = (m: Materia, { aoTrocar, aoApagar = aoTrocar }: Depois): Opcoes => ({
  nome: m.nome, rota: `/api/materias/${m.id}`, oQue: 'matéria', capa: m, aoTrocar, aoApagar,
  perde: [
    m.conteudos > 0 && (m.conteudos === 1 ? 'a leitura dela' : `as ${m.conteudos} leituras dela`),
    m.totalQuestoes > 0 && (m.totalQuestoes === 1 ? 'a questão dela com as suas respostas' : `as ${m.totalQuestoes} questões dela com as suas respostas`),
    m.fichas > 0 && (m.fichas === 1 ? 'a ficha que você escreveu' : `as ${m.fichas} fichas que você escreveu`),
  ].filter((x) => x !== false).join(', ').replace(/, ([^,]*)$/, ' e $1'),
  ir: [
    { icone: 'nova', texto: 'Nova questão', para: `/materias/${m.id}/questoes/nova` },
    { icone: 'enviar', texto: 'Enviar PDF', para: enviarPara(m) },
  ],
})

export const daQuestao = (q: { id: string; materiaId: string }, pergunta: string, aoApagar: () => void): Opcoes => ({
  nome: pergunta.length > 60 ? `${pergunta.slice(0, 60).trimEnd()}…` : pergunta, rota: `/api/questoes/${q.id}`, oQue: 'questão', perde: 'as suas respostas a ela', aoApagar,
  ir: [{ icone: 'editar', texto: 'Editar', para: `/materias/${q.materiaId}/questoes/${q.id}` }],
})

export const daFicha = (f: { id: string; enunciado: string }, estudo: string, aoApagar: () => void): Opcoes => ({
  nome: f.enunciado.length > 60 ? `${f.enunciado.slice(0, 60).trimEnd()}…` : f.enunciado, rota: `/api/fichas/${f.id}`, oQue: 'ficha', perde: '', aoApagar,
  ir: [{ icone: 'editar', texto: 'Editar', para: `/estudos/${estudo}/fichas/${f.id}` }],
})

export const doConteudo = (c: { id: string; titulo: string }, aoApagar: () => void): Opcoes => ({
  nome: c.titulo, rota: `/api/conteudos/${c.id}`, oQue: 'leitura', perde: '', ir: [], aoApagar,
})

export const doMaterial = (m: { id: string; titulo: string; faltam: number }, aoApagar: () => void): Opcoes => ({
  nome: m.titulo, rota: `/api/materiais/${m.id}`, oQue: 'material', aoApagar,
  perde: m.faltam > 0 ? 'o que falta conferir dele' : 'o texto dele',
  ir: m.faltam > 0 ? [{ icone: 'conferir', texto: 'Conferir', para: `/importar/${m.id}` }] : [],
})
