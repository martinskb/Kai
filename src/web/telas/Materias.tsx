import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import type { listarMaterias } from '../../server/regras/materias'
import { api } from '../api'
import { Erro, Esqueleto, useDados } from '../comum'
import { Aneis, Quadrado } from '../marca'

export type ListaDeMaterias = Awaited<ReturnType<typeof listarMaterias>>

export function Materias() {
  const { dados, erro, recarregar } = useDados(() => api<ListaDeMaterias>('/api/materias'), 'materias')
  if (erro) return <div className="pagina"><Erro mensagem={erro} tentar={recarregar} /></div>
  if (!dados) return <Esqueleto tipo="inicio" />

  const faltaEm = (m: ListaDeMaterias[number]) => m.totalQuestoes - m.certas
  const emFoco = dados.filter((m) => m.totalQuestoes > 0).sort((a, b) => faltaEm(b) - faltaEm(a)).slice(0, 3)

  if (emFoco.length === 0) {
    const primeira = dados[0]
    return (
      <>
        <section className="hoje">
          <Aneis partes={[]}><strong>0</strong>para acertar</Aneis>
          <div className="painel">
            <h1>Comece<br />aqui</h1>
            <p>{primeira ? 'Falta a primeira questão. Cada acerto fecha um pedaço do quadrado.' : 'Crie uma matéria e coloque questões nela. Cada acerto fecha um pedaço do quadrado.'}</p>
            {!primeira && <NovaMateria aoCriar={recarregar} />}
            {primeira
              ? <Link className="continuar" to={`/materias/${primeira.id}/questoes/nova`}>Criar questão</Link>
              : <Link className="continuar" to="/estante">Ou coloque um livro</Link>}
          </div>
        </section>
        {primeira && <TodasAsMaterias dados={dados} recarregar={recarregar} />}
      </>
    )
  }

  return (
    <>
      <section className="hoje">
        <Aneis partes={emFoco.map((m) => (m.certas / m.totalQuestoes) * 100)}><strong>{dados.reduce((n, m) => n + faltaEm(m), 0)}</strong>para acertar</Aneis>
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
      <TodasAsMaterias dados={dados} recarregar={recarregar} />
    </>
  )
}

function TodasAsMaterias({ dados, recarregar }: { dados: ListaDeMaterias; recarregar: () => void }) {
  return (
    <section className="materias">
      <h2>Matérias</h2>
      {dados.some((m) => m.totalQuestoes > 0) && dados.every((m) => m.certas === 0) && <p>Acerte as questões para fechar o quadrado. O centro acende quando você acerta todas.</p>}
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
      <NovaMateria aoCriar={recarregar} />
    </section>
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
