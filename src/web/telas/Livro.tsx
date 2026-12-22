import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import type { verLivro } from '../../server/livro'
import { api } from '../api'
import { Erro, Esqueleto, useDados } from '../comum'
import { Espera } from '../espera'
import { useEstudos } from '../estudos'

type Dados = NonNullable<Awaited<ReturnType<typeof verLivro>>>

/** Capa, sumário e afins aparecem desmarcados: são parte do arquivo, não do estudo. */
const FORA = /^(capa|contracapa|folha de rosto|sum[áa]rio|[íi]ndice|table of contents|contents|cover|copyright|cr[ée]ditos|dedicat[óo]ria|agradecimentos?|pref[áa]cio|sobre [oa]s? autor|refer[êe]ncias|bibliografia|colofon|ep[íi]grafe|ficha catalogr)/i

/** O livro por capítulos. Cada capítulo é um pedido separado: parar no meio não perde os prontos. */
export function Livro() {
  const { id } = useParams()
  const { dados, erro, recarregar } = useDados(() => api<Dados>(`/api/materiais/${id}/livro`), `livro ${id}`)
  const { dados: estudos, recarregar: recarregarEstudos } = useEstudos()
  const [passo, setPasso] = useState('')
  const [falha, setFalha] = useState('')
  const [estados, setEstados] = useState<Record<number, 'espera' | 'indo' | 'falhou'>>({})
  const pediu = useRef(false)
  const vivo = useRef(true)

  async function achar() {
    setFalha('')
    setPasso('Procurando os capítulos')
    await api(`/api/materiais/${id}/capitulos`, { metodo: 'POST' }).then(recarregar, (e: Error) => setFalha(e.message))
    setPasso('')
  }
  useEffect(() => {
    vivo.current = true
    if (dados && !dados.capitulos && !pediu.current) { pediu.current = true; void achar() }
    return () => { vivo.current = false }
  }, [dados])

  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  if (!dados) return <Esqueleto />
  if (passo) return <Espera key={passo} texto={passo} />
  const estudo = estudos?.find((e) => e.id === dados.estudoId)
  const alto = <><Link className="volta" to={`/estudos/${dados.estudoId}`}>{estudo?.nome ?? 'Estudo'}</Link><h1 className="nome">{dados.titulo}</h1>{falha && <p role="alert" className="erro">{falha}</p>}</>
  if (!dados.capitulos) return <>{alto}{falha && <p className="acoes"><button type="button" onClick={() => void achar()}>Tentar de novo</button></p>}</>
  const { capitulos } = dados
  const paginas = (c: (typeof capitulos)[number]) => (c.ate > c.de ? `págs. ${c.de} a ${c.ate}` : `pág. ${c.de}`)

  async function exercitar(quais: number[]) {
    setFalha('')
    setEstados(Object.fromEntries(quais.map((n) => [n, 'espera' as const])))
    for (const n of quais) {
      if (!vivo.current) return
      setEstados((e) => ({ ...e, [n]: 'indo' }))
      try {
        await api(`/api/materiais/${id}/capitulos/${n}/questoes`, { metodo: 'POST' })
        setEstados(({ [n]: _, ...e }) => e)
        recarregar()
      } catch (e) {
        setEstados((x) => ({ ...x, [n]: 'falhou' }))
        const { message } = e as Error
        setFalha(message)
        // o limite do dia não volta em segundos: insistir só gastaria pedidos
        if (/limite|Muitas/.test(message)) { setEstados({ [n]: 'falhou' }); return }
      }
    }
  }
  async function montar(quais: number[], comExercicios: boolean) {
    setFalha('')
    setPasso('Montando a trilha')
    try {
      await api(`/api/materiais/${id}/livro`, { corpo: { capitulos: quais } })
      recarregar()
      recarregarEstudos()
    } catch (e) {
      setFalha((e as Error).message)
      setPasso('')
      return
    }
    setPasso('')
    if (comExercicios) await exercitar(quais)
  }

  if (!capitulos.some((c) => c.naTrilha)) {
    return (
      <>
        {alto}
        <form className="programa" onSubmit={(e) => {
          e.preventDefault()
          const quais = new FormData(e.currentTarget).getAll('capitulo').map(Number)
          if (quais.length > 0) void montar(quais, (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'exercicios')
          else setFalha('Escolha ao menos um capítulo.')
        }}>
          <p>{capitulos.length === 1 ? 'Um capítulo.' : `${capitulos.length} capítulos.`} Desmarque o que não quiser.</p>
          <ul className="fichas">
            {capitulos.map((c, i) => <li key={i}><label><input type="checkbox" name="capitulo" value={i} defaultChecked={!FORA.test(c.titulo)} /><b>{c.titulo}</b><small>{paginas(c)}</small></label></li>)}
          </ul>
          <p className="acoes"><button className="principal" value="exercicios">Montar com exercícios</button><button value="so">Só a trilha</button></p>
          <p className="aviso">O Gemini cria 10 exercícios por capítulo, só com o texto dele. Leva até meio minuto cada.</p>
        </form>
      </>
    )
  }
  const andando = Object.values(estados).includes('indo')
  const naTrilha = capitulos.map((c, i) => ({ ...c, i })).filter((c) => c.naTrilha)
  const semNada = naTrilha.filter((c) => c.questoes === 0).map((c) => c.i)
  return (
    <>
      {alto}
      <p className="aviso" role="status">{andando ? `${naTrilha.length - semNada.length} de ${naTrilha.length} com exercícios. Deixe o Kai aberto.` : dados.faltam > 0 ? 'Os exercícios esperam você conferir.' : ''}</p>
      {!andando && (
        <p className="acoes">
          {dados.faltam > 0 && <Link className="botao principal" to={`/importar/${id}`}>Conferir {dados.faltam}</Link>}
          <Link className={dados.faltam > 0 ? 'botao' : 'botao principal'} to={`/estudos/${dados.estudoId}/trilha`}>Ver trilha</Link>
          {semNada.length > 0 && <button type="button" onClick={() => void exercitar(semNada)}>{semNada.length === naTrilha.length ? 'Criar exercícios' : 'Criar os que faltam'}</button>}
        </p>
      )}
      <ul className="fichas">
        {naTrilha.map((c) => (
          <li key={c.i}><Link to={`/materiais/${id}?pagina=${c.de}`} target={andando ? '_blank' : undefined}><b>{c.titulo}</b>
            <small className={estados[c.i] === 'indo' ? 'procurando' : undefined}>{estados[c.i] ? { espera: 'na fila', indo: 'escrevendo…', falhou: 'não deu' }[estados[c.i]] : c.questoes ? (c.questoes === 1 ? '1 exercício' : `${c.questoes} exercícios`) : paginas(c)}</small></Link></li>
        ))}
      </ul>
    </>
  )
}
