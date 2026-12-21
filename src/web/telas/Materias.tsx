import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import type { listarMaterias } from '../../server/regras/materias'
import { api } from '../api'
import { Carregando, Erro, useDados } from '../comum'
import { Aneis, Quadrado } from '../marca'

export type ListaDeMaterias = Awaited<ReturnType<typeof listarMaterias>>

export function Materias() {
  const { dados, erro, recarregar } = useDados(() => api<ListaDeMaterias>('/api/materias'))
  if (erro) return <div className="pagina"><Erro mensagem={erro} tentar={recarregar} /></div>
  if (!dados) return <div className="pagina"><Carregando /></div>

  const faltaEm = (m: ListaDeMaterias[number]) => m.totalQuestoes - m.certas
  const emFoco = dados.filter((m) => m.totalQuestoes > 0).sort((a, b) => faltaEm(b) - faltaEm(a)).slice(0, 3)

  return (
    <>
      {emFoco.length > 0 && (
        <section className="hoje">
          <Aneis partes={emFoco} faltam={dados.reduce((n, m) => n + faltaEm(m), 0)} />
          <div className="painel">
            <h1>Volta<br />de hoje</h1>
            <ul className="foco">
              {emFoco.map((m, i) => (
                <li key={m.id}>
                  <Link to={`/materias/${m.id}`}>
                    <span className={`marcador anel${i}`} aria-hidden="true" />
                    <span className="nome">{m.nome}</span>
                    <span className="conta">{m.certas}<small>/{m.totalQuestoes}</small><span className="so-leitor"> certas</span></span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link className="continuar no-celular" to={`/materias/${emFoco[0].id}/treino`}>Treino rápido</Link>
            <Link className="continuar no-computador" to={`/materias/${emFoco[0].id}/responder`}>Continuar</Link>
          </div>
        </section>
      )}

      <section className="materias">
        {emFoco.length > 0 ? <h2>Matérias</h2> : <h1>Matérias</h1>}
        {dados.length === 0 ? <p>Crie sua primeira matéria para começar.</p> : (
          <>
            {emFoco.length > 0 && dados.every((m) => m.certas === 0) && <p>Acerte as questões para fechar o quadrado. O centro acende quando você acerta todas.</p>}
            <ul className="quadro">
              {dados.map((m) => (
                <li key={m.id}>
                  <Link to={`/materias/${m.id}`}>
                    <Quadrado certas={m.certas} total={m.totalQuestoes} />
                    <span className="nome">{m.nome}</span>
                    <span>{m.totalQuestoes === 0 ? 'sem questões' : `${m.certas} de ${m.totalQuestoes} certas`}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
        <NovaMateria aoCriar={recarregar} />
      </section>
    </>
  )
}

function NovaMateria({ aoCriar }: { aoCriar: () => void }) {
  const [nome, setNome] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function criar(evento: FormEvent) {
    evento.preventDefault()
    setErro('')
    setEnviando(true)
    try {
      await api('/api/materias', { corpo: { nome } })
      setNome('')
      aoCriar()
    } catch (e) {
      setErro((e as Error).message)
    }
    setEnviando(false)
  }

  return (
    <form onSubmit={criar} className="nova-materia">
      <label htmlFor="nome">Nova matéria</label>
      <div className="acoes">
        <input id="nome" required maxLength={120} value={nome} onChange={(e) => setNome(e.target.value)} />
        <button className="principal" disabled={enviando}>Criar</button>
      </div>
      {erro && <p role="alert" className="erro">{erro}</p>}
    </form>
  )
}
