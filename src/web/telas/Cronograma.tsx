import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import type { verCronograma } from '../../server/regras/cronograma'
import { api } from '../api'
import { Erro, Esqueleto, useDados } from '../comum'

type Dados = Awaited<ReturnType<typeof verCronograma>>
type Bloco = Dados['dias'][number]['blocos'][number]

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const PASSO = 30
const tempo = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`)
const formatar = (data: string, opcoes: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('pt-BR', { ...opcoes, timeZone: 'UTC' }).format(new Date(`${data}T12:00:00Z`))
const curta = (data: string) => formatar(data, { day: 'numeric', month: 'long' })

export function Cronograma() {
  const { dados, erro, recarregar } = useDados(() => api<Dados>('/api/cronograma'), 'cronograma')
  const [ajustando, setAjustando] = useState(false)
  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  if (!dados) return <Esqueleto />
  const volta = <Link className="volta" to="/perfil">Perfil</Link>
  if (dados.estudos.length === 0) return <>{volta}<h1>Cronograma</h1><p>Crie um estudo primeiro.</p><p className="acoes"><Link className="botao principal" to="/">Ir para o início</Link></p></>
  if (!dados.semana || ajustando) return <>{volta}<Ajuste dados={dados} pronto={(mudou) => { setAjustando(false); if (mudou) recarregar() }} /></>

  const nome = (id: string) => dados.estudos.find((e) => e.id === id)!.nome
  const [hoje, ...outros] = dados.dias
  const valem = dados.estudos.filter((e) => e.dentro)
  const semTrilha = valem.filter((e) => e.etapas === 0)
  const bloco = (b: Bloco, i: number) => (
    <li key={i}><Link to={`/estudos/${b.estudo}/trilha`}><span className="com-comeco"><b>{b.rever && 'Rever: '}{b.titulo}</b><span>{nome(b.estudo)}{b.continua && ', continuação'}</span></span><small>{tempo(b.minutos)}</small></Link></li>
  )
  return (
    <>
      {volta}
      <section className="cabeca">
        <div><h1>Cronograma</h1></div>
        <button type="button" onClick={() => setAjustando(true)}>Ajustar</button>
      </section>
      {valem.filter((e) => e.faltam > 0 && e.prova).map((e) => (
        <p key={e.id} className="aperto">{e.nome}: não cabe tudo até {curta(e.prova!)}.</p>
      ))}
      <div className="duas">
        <section>
          <h2>Hoje</h2>
          {hoje.blocos.length === 0 && <p>{dados.feitas.length > 0 ? 'Por hoje é só!' : 'Dia livre.'}</p>}
          <ul className="fichas">
            {dados.feitas.map((f, i) => <li key={`f${i}`} className="feito"><Link to={`/estudos/${f.estudo}/trilha`}><span className="com-comeco"><b>{f.titulo}</b><span>{nome(f.estudo)}</span></span><small>feito</small></Link></li>)}
            {hoje.blocos.map(bloco)}
          </ul>
          {semTrilha.length > 0 && (
            <>
              <h2>Sem trilha ainda</h2>
              <ul className="fichas">{semTrilha.map((e) => <li key={e.id}><Link to={`/estudos/${e.id}/trilha`}><b>{e.nome}</b><small>montar</small></Link></li>)}</ul>
            </>
          )}
          {valem.some((e) => e.diagnosticar) && (
            <>
              <h2>Sem diagnóstico ainda</h2>
              <ul className="fichas">{valem.filter((e) => e.diagnosticar).map((e) => <li key={e.id}><Link to={`/estudos/${e.id}/simulados`}><b>{e.nome}</b><small>fazer</small></Link></li>)}</ul>
            </>
          )}
          {valem.some((e) => e.fim || e.prova) && (
            <>
              <h2>Quando termina</h2>
              <ul className="fichas">{valem.filter((e) => e.fim || e.prova).map((e) => <li key={e.id}><div><b>{e.nome}</b><small>{e.fim && `termina em ${curta(e.fim)}`}{e.fim && e.prova && ', '}{e.prova && `prova em ${curta(e.prova)}`}</small></div></li>)}</ul>
            </>
          )}
        </section>
        <section>
          <h2>Próximos dias</h2>
          {outros.every((d) => d.blocos.length === 0) && <p>Nada marcado.</p>}
          {outros.filter((d) => d.blocos.length > 0).map((d) => (
            <section key={d.data} className="dia">
              <h3>{formatar(d.data, { weekday: 'long', day: 'numeric', month: 'short' })}</h3>
              <ul className="fichas">{d.blocos.map(bloco)}</ul>
            </section>
          ))}
        </section>
      </div>
    </>
  )
}

function Ajuste({ dados, pronto }: { dados: Dados; pronto: (mudou: boolean) => void }) {
  const [semana, setSemana] = useState(dados.semana ?? [0, 60, 60, 60, 60, 60, 0])
  const [estudos, setEstudos] = useState(dados.estudos.map(({ id, nome, dentro, prova }) => ({ id, nome, dentro, prova })))
  const [salvando, setSalvando] = useState(false)
  const [falha, setFalha] = useState('')
  const somar = (dia: number, n: number) => setSemana((s) => s.map((m, i) => (i === dia ? Math.min(720, Math.max(0, m + n)) : m)))
  const mudar = (id: string, m: Partial<(typeof estudos)[number]>) => setEstudos((l) => l.map((e) => (e.id === id ? { ...e, ...m } : e)))
  async function salvar(e: FormEvent) {
    e.preventDefault()
    setFalha('')
    setSalvando(true)
    try {
      await api('/api/cronograma', { metodo: 'PUT', corpo: { semana, estudos: estudos.map(({ nome: _, ...x }) => x) } })
      pronto(true)
    } catch (erro) {
      setFalha((erro as Error).message)
      setSalvando(false)
    }
  }
  return (
    <form className="ajuste" onSubmit={(e) => void salvar(e)}>
      <h1>Quanto tempo você tem?</h1>
      <div className="duas">
        <ul className="fichas">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <li key={d}><div>
              <b>{DIAS[d]}</b>
              <button type="button" aria-label={`Menos tempo, ${DIAS[d]}`} disabled={semana[d] === 0} onClick={() => somar(d, -PASSO)}>−</button>
              <output className={semana[d] ? undefined : 'aviso'}>{semana[d] ? tempo(semana[d]) : 'folga'}</output>
              <button type="button" aria-label={`Mais tempo, ${DIAS[d]}`} disabled={semana[d] === 720} onClick={() => somar(d, PASSO)}>+</button>
            </div></li>
          ))}
        </ul>
        <section>
          <h2>O que você quer estudar?</h2>
          <ul className="fichas">
            {estudos.map((e) => (
              <li key={e.id}><div className="entra">
                <label><input type="checkbox" checked={e.dentro} onChange={(x) => mudar(e.id, { dentro: x.target.checked })} /><b>{e.nome}</b></label>
                {e.dentro && <label className="prova">Prova<input type="date" value={e.prova ?? ''} onChange={(x) => mudar(e.id, { prova: x.target.value || null })} /></label>}
              </div></li>
            ))}
          </ul>
        </section>
      </div>
      {falha && <p role="alert" className="erro">{falha}</p>}
      <p className="acoes"><button className="principal" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>{dados.semana && <button type="button" disabled={salvando} onClick={() => pronto(false)}>Cancelar</button>}</p>
    </form>
  )
}
