import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import type { listarMaterias } from '../../server/regras/materias'
import { api } from '../api'
import { Carregando, Erro, useDados } from '../comum'

type Lista = Awaited<ReturnType<typeof listarMaterias>>

export function Materias({ usuario, sair, erroAoSair }: { usuario: string; sair: () => void; erroAoSair: string }) {
  const { dados, erro, recarregar } = useDados(() => api<Lista>('/api/materias'))
  const [nome, setNome] = useState('')
  const [erroAoCriar, setErroAoCriar] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function criar(evento: FormEvent) {
    evento.preventDefault()
    setErroAoCriar('')
    setEnviando(true)
    try {
      await api('/api/materias', { corpo: { nome } })
      setNome('')
      recarregar()
    } catch (e) {
      setErroAoCriar((e as Error).message)
    }
    setEnviando(false)
  }

  return (
    <>
      <header>
        <span>{usuario}</span>
        <button type="button" onClick={sair}>Sair</button>
      </header>
      {erroAoSair && <p role="alert" className="erro">{erroAoSair}</p>}
      <h1>Matérias</h1>
      {erro ? <Erro mensagem={erro} tentar={recarregar} /> : !dados ? <Carregando /> : dados.length === 0 ? (
        <p>Crie sua primeira matéria para começar.</p>
      ) : (
        <ul className="lista">
          {dados.map((m) => (
            <li key={m.id}>
              <Link to={`/materias/${m.id}`}>
                <span>{m.nome}</span>
                <small>{m.totalQuestoes} {m.totalQuestoes === 1 ? 'questão' : 'questões'}</small>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={criar}>
        <label htmlFor="nome">Nova matéria</label>
        <input id="nome" required maxLength={120} value={nome} onChange={(e) => setNome(e.target.value)} />
        {erroAoCriar && <p role="alert" className="erro">{erroAoCriar}</p>}
        <button className="principal" disabled={enviando}>Criar matéria</button>
      </form>
    </>
  )
}
