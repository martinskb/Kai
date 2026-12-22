import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import type { criarPrograma, lerEdital } from '../../server/edital'
import { api } from '../api'
import { Espera } from '../espera'
import { useEstudos } from '../estudos'

type Lido = NonNullable<Awaited<ReturnType<typeof lerEdital>>>
type Programa = Extract<Lido, { materias: unknown }>
type Criada = Awaited<ReturnType<typeof criarPrograma>>[number]

/** O edital vira matérias, resumos e questões. Cada matéria é um pedido separado: parar no meio não perde as prontas. */
export function Montar() {
  const { id } = useParams()
  const irPara = useNavigate()
  const { dados: estudos } = useEstudos()
  const estudo = estudos?.find((e) => e.materiais.some((m) => m.id === id))
  const [cargos, setCargos] = useState<string[]>()
  const [programa, setPrograma] = useState<Programa>()
  const [lendo, setLendo] = useState('')
  const [falha, setFalha] = useState('')
  const [feitas, setFeitas] = useState<{ materia: Criada; estado: 'espera' | 'indo' | 'pronta' | 'falhou' }[]>()
  const pediu = useRef(false)
  const vivo = useRef(true)

  async function ler(cargo?: string) {
    setFalha('')
    setLendo('Lendo o edital')
    try {
      const lido = await api<Lido>(`/api/materiais/${id}/edital`, { corpo: { cargo } })
      if ('cargos' in lido) setCargos(lido.cargos)
      else setPrograma(lido)
    } catch (e) {
      setFalha((e as Error).message)
    }
    setLendo('')
  }
  useEffect(() => {
    vivo.current = true
    if (!pediu.current) { pediu.current = true; void ler() }
    return () => { vivo.current = false }
  }, [])

  async function montar(escolhidas: Programa['materias'], escrever: boolean) {
    setFalha('')
    setLendo('Criando as matérias')
    let criadas: Criada[]
    try {
      criadas = await api<Criada[]>(`/api/estudos/${estudo!.id}/programa`, { corpo: { materias: escolhidas } })
    } catch (e) {
      setFalha((e as Error).message)
      setLendo('')
      return
    }
    if (!escrever) return void irPara(`/estudos/${estudo!.id}`)
    setLendo('')
    await escreverTodas(criadas.map((materia) => ({ materia, estado: 'espera' as const })))
  }

  async function escreverTodas(fila: NonNullable<typeof feitas>) {
    const marcar = (qual: string, mudanca: Partial<(typeof fila)[number]>) => {
      fila = fila.map((f) => (f.materia.id === qual ? { ...f, ...mudanca } : f))
      setFeitas(fila)
    }
    setFalha('')
    setFeitas(fila)
    for (const { materia, estado } of fila) {
      if (!vivo.current) return
      if (estado === 'pronta') continue
      marcar(materia.id, { estado: 'indo' })
      let agora = materia
      try {
        // o que já existe fica: uma segunda vez só completa o que falta
        if (agora.conteudos === 0) {
          await api(`/api/materias/${materia.id}/resumos`, { metodo: 'POST' })
          agora = { ...agora, conteudos: 1 }
        }
        if (agora.questoes === 0) await api(`/api/materias/${materia.id}/questoes-do-texto`, { corpo: { quantas: 10, tipo: programa!.tipo } })
        marcar(materia.id, { estado: 'pronta', materia: { ...agora, questoes: 10 } })
      } catch (e) {
        marcar(materia.id, { estado: 'falhou', materia: agora })
        // o limite do dia não volta em segundos: insistir só gastaria pedidos
        if (/limite|Muitas/.test((e as Error).message)) { setFalha((e as Error).message); return }
      }
    }
  }

  const voltar = estudo && <Link className="volta" to={`/estudos/${estudo.id}`}>{estudo.nome}</Link>
  if (lendo) return <Espera key={lendo} texto={lendo} />
  const andando = feitas?.some((f) => f.estado === 'indo')
  const prontas = feitas?.filter((f) => f.estado === 'pronta').length ?? 0
  return (
    <>
      {voltar}
      <h1>{feitas ? (prontas === feitas.length ? 'Pronto para estudar' : 'Montando') : 'O que cai na prova'}</h1>
      {falha && <p role="alert" className="erro">{falha}</p>}
      {feitas ? (
        <>
          <p className="aviso" role="status">
            {prontas} de {feitas.length} prontas. {andando ? 'Deixe esta tela aberta.' : prontas > 0 ? 'Dê uma olhada nas questões antes de estudar.' : ''}
          </p>
          <ul className="fichas">
            {feitas.map(({ materia, estado }) => (
              <li key={materia.id}><Link to={`/materias/${materia.id}`} target={andando ? '_blank' : undefined}><b>{materia.nome}</b>
                <small className={estado === 'indo' ? 'procurando' : undefined}>{{ espera: 'na fila', indo: 'escrevendo…', pronta: 'pronta', falhou: 'não deu' }[estado]}</small></Link></li>
            ))}
          </ul>
          {!andando && (
            <p className="acoes">
              {prontas < feitas.length && <button type="button" className="principal" onClick={() => void escreverTodas(feitas)}>Continuar</button>}
              {estudo && prontas === feitas.length && <Link className="botao principal" to={`/estudos/${estudo.id}/trilha`}>{estudo.trilha.total > 0 ? 'Ver trilha' : 'Montar trilha'}</Link>}
              {estudo && <Link className="botao" to={`/estudos/${estudo.id}`}>Ir para o estudo</Link>}
            </p>
          )}
        </>
      ) : programa ? (
        <form className="programa" onSubmit={(e) => {
          e.preventDefault()
          const quais = new FormData(e.currentTarget).getAll('materia').map(Number)
          const escrever = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'escrever'
          if (quais.length > 0) void montar(quais.map((i) => programa.materias[i]), escrever)
          else setFalha('Escolha ao menos uma matéria.')
        }}>
          <p>Achei {programa.materias.length === 1 ? 'uma matéria' : `${programa.materias.length} matérias`}. Desmarque o que não quiser.</p>
          <ul className="fichas">
            {programa.materias.map((m, i) => (
              <li key={i}><label><input type="checkbox" name="materia" value={i} defaultChecked /><b>{m.nome}</b><small>{m.topicos.length} {m.topicos.length === 1 ? 'tópico' : 'tópicos'}{m.peso && `, ${m.peso}%`}</small></label></li>
            ))}
          </ul>
          <p className="acoes">
            <button className="principal" value="escrever" disabled={!estudo}>Quero com resumos e questões</button>
            <button value="so" disabled={!estudo}>Só as matérias</button>
          </p>
          <p className="aviso">Cerca de um minuto por matéria. É IA escrevendo, então vale conferir.</p>
        </form>
      ) : cargos ? (
        <>
          <p>Para qual cargo?</p>
          <ul className="fichas">{cargos.map((c) => <li key={c}><button type="button" onClick={() => void ler(c)}><b>{c}</b></button></li>)}</ul>
        </>
      ) : falha && <p className="acoes"><button type="button" onClick={() => void ler()}>Tentar de novo</button></p>}
    </>
  )
}
