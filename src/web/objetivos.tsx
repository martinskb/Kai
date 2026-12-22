import { useRef, useState, type FormEvent } from 'react'
import type { listarObjetivos } from '../server/regras/objetivos'
import { api } from './api'
import { useDados } from './comum'
import { Veio } from './conexoes'
import type { Estudo } from './estudos'

type Objetivo = Awaited<ReturnType<typeof listarObjetivos>>[number]
const numero = new Intl.NumberFormat('pt-BR')
const dia = (data: string) => new Date(`${data}T12:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: new Date().getFullYear() === +data.slice(0, 4) ? undefined : 'numeric' }).replaceAll(' de ', ' ').replace('.', '')

/** Quanto falta, em dias do calendário de quem olha. */
export function faltam(data: string, agora = new Date()): string {
  const [a, m, d] = data.split('-').map(Number)
  const n = Math.round((Date.UTC(a, m - 1, d) - Date.UTC(agora.getFullYear(), agora.getMonth(), agora.getDate())) / 86_400_000)
  return n < 0 ? 'já foi' : n === 0 ? 'é hoje' : n === 1 ? 'é amanhã' : `faltam ${n} dias`
}

function Formulario({ de, aoSalvar, fechar }: { de?: Objetivo; aoSalvar: () => void; fechar: () => void }) {
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [comMeta, setComMeta] = useState(!!de && de.total > 1)

  async function fazer(acao: () => Promise<unknown>) {
    setErro('')
    setEnviando(true)
    try {
      await acao()
      aoSalvar()
      fechar()
    } catch (e) {
      setErro((e as Error).message)
      setEnviando(false)
    }
  }
  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const f = new FormData(evento.currentTarget)
    const corpo = { texto: String(f.get('texto')), ate: String(f.get('ate')) || null, ...(comMeta ? { feito: Number(f.get('feito')), total: Number(f.get('total')) } : { feito: de?.total === 1 ? de.feito : 0, total: 1 }) }
    void fazer(() => api(de ? `/api/objetivos/${de.id}` : '/api/objetivos', { metodo: de ? 'PUT' : 'POST', corpo }))
  }

  return (
    <form onSubmit={enviar}>
      <h1>{de ? 'Mudar objetivo' : 'Qual é o objetivo?'}</h1>
      <input name="texto" aria-label="Objetivo" required maxLength={160} autoComplete="off" defaultValue={de?.texto} placeholder="Fechar Português até janeiro" />
      <label>Até quando<input type="date" name="ate" defaultValue={de?.ate ?? ''} /></label>
      <label className="com-meta"><input type="checkbox" checked={comMeta} onChange={(e) => setComMeta(e.target.checked)} />Tem meta em número</label>
      {comMeta && (
        <div className="numeros">
          <label>Já foi<input type="number" name="feito" min={0} step={1} inputMode="numeric" required defaultValue={de?.feito ?? 0} /></label>
          <label>Meta<input type="number" name="total" min={1} step={1} inputMode="numeric" required defaultValue={de && de.total > 1 ? de.total : ''} /></label>
        </div>
      )}
      {erro && <p role="alert" className="erro">{erro}</p>}
      <p className="acoes">
        <button className="principal" disabled={enviando}>{de ? 'Guardar' : 'Adicionar'}</button>
        <button type="button" onClick={fechar}>Cancelar</button>
        {de && <button type="button" className="discreto" disabled={enviando} onClick={() => void fazer(() => api(`/api/objetivos/${de.id}`, { metodo: 'DELETE' }))}>Apagar</button>}
      </p>
    </form>
  )
}

export function Objetivos() {
  const { dados = [], recarregar } = useDados(() => api<Objetivo[]>('/api/objetivos'), 'objetivos')
  const janela = useRef<HTMLDialogElement>(null)
  const [aberto, setAberto] = useState<{ de?: Objetivo; vez: number } | null>(null)
  const [erro, setErro] = useState('')
  const abrir = (de?: Objetivo) => {
    setAberto((antes) => ({ de, vez: (antes?.vez ?? 0) + 1 }))
    janela.current?.showModal()
  }
  const marcar = (o: Objetivo) => {
    setErro('')
    api(`/api/objetivos/${o.id}`, { metodo: 'PUT', corpo: { ...o, feito: o.feito ? 0 : 1 } }).then(recarregar, (e: Error) => setErro(e.message))
  }
  return (
    <section className="objetivos">
      <h2>Objetivos</h2>
      <ul>
        {dados.map((o) => {
          const pronto = o.feito >= o.total
          return (
            <li key={o.id} className={pronto ? 'pronto' : undefined}>
              {o.total === 1 && <button type="button" className="marcar" aria-pressed={pronto} aria-label={`Marcar “${o.texto}” como feito`} onClick={() => marcar(o)} />}
              <button type="button" className="objetivo" onClick={() => abrir(o)}>
                <span>{o.texto}</span>
                {o.origem && <Veio origem={o.origem} />}
                {(o.total > 1 || o.ate) && <small>{[o.total > 1 && `${numero.format(o.feito)} de ${numero.format(o.total)}`, o.ate && (pronto ? dia(o.ate) : `${dia(o.ate)}, ${faltam(o.ate)}`)].filter(Boolean).join(', ')}</small>}
                {o.total > 1 && <span className="barra-dupla" aria-hidden="true"><i className="certas" style={{ flexGrow: Math.min(o.feito, o.total), minWidth: 0 }} /><i style={{ flexGrow: Math.max(o.total - o.feito, 0), minWidth: 0 }} /></span>}
              </button>
            </li>
          )
        })}
        <li><button type="button" className="vaga" onClick={() => abrir()}><i aria-hidden="true" />Novo objetivo</button></li>
      </ul>
      {erro && <p role="alert" className="erro">{erro}</p>}
      <dialog ref={janela} className="janela" aria-label="Objetivo" {...{ closedby: 'any' }}>
        {aberto && <Formulario key={aberto.vez} de={aberto.de} aoSalvar={recarregar} fechar={() => janela.current?.close()} />}
      </dialog>
    </section>
  )
}

/** A data da prova de cada estudo, escolhida ali mesmo. */
export function Provas({ estudos, aoTrocar }: { estudos: Estudo[]; aoTrocar: () => void }) {
  const [erro, setErro] = useState('')
  const marcar = (id: string, prova: string | null) => {
    setErro('')
    api(`/api/estudos/${id}/prova`, { metodo: 'PUT', corpo: { prova } }).then(aoTrocar, (e: Error) => setErro(e.message))
  }
  const porData = estudos.toSorted((a, b) => ((a.prova ?? '9999') < (b.prova ?? '9999') ? -1 : 1))
  return (
    <section className="provas">
      <h2>Data da prova</h2>
      <ul>
        {porData.map((e) => (
          <li key={e.id}>
            <p>{e.nome}<small>{e.prova ? faltam(e.prova) : 'sem data'}</small></p>
            {/* só ao sair do campo: digitar o ano passa por datas que não são a escolhida */}
            <input key={e.prova} type="date" aria-label={`Data da prova de ${e.nome}`} defaultValue={e.prova ?? ''} onBlur={(x) => { if (x.target.validity.valid && x.target.value !== (e.prova ?? '')) marcar(e.id, x.target.value || null) }} />
          </li>
        ))}
      </ul>
      {erro && <p role="alert" className="erro">{erro}</p>}
    </section>
  )
}
