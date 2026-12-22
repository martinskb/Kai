import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { recomecar } from '../historico'

/** `primeira`: a pessoa entrou com a senha provisória e só sai desta tela com uma senha dela. */
export function TrocarSenha({ usuario, primeira = false, sair }: { usuario: string; primeira?: boolean; sair?: () => void }) {
  const [atual, setAtual] = useState('')
  const [nova, setNova] = useState('')
  const [repetida, setRepetida] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (nova !== repetida) return setErro('As senhas novas não são iguais.')
    setErro('')
    setEnviando(true)
    try {
      await api('/api/senha', { metodo: 'PUT', corpo: { atual, nova } })
      recomecar(primeira ? '/' : '/perfil')
    } catch (e) {
      setErro((e as Error).message)
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={enviar}>
      <h1>{primeira ? 'Crie sua senha' : 'Trocar senha'}</h1>
      {primeira && (
        <p>
          Quem administra o Kai vê seu usuário, quando você entrou, quantas matérias, questões e respostas você tem e seu % de acerto.
          Não vê sua senha, seu conteúdo, sua foto nem seu desempenho por matéria.
        </p>
      )}
      <input type="text" autoComplete="username" value={usuario} readOnly hidden />
      <label htmlFor="atual">{primeira ? 'Senha que você recebeu' : 'Senha atual'}</label>
      <input id="atual" type="password" required autoComplete="current-password" value={atual} onChange={(e) => setAtual(e.target.value)} />
      <label htmlFor="nova">Senha nova (mínimo de 8 caracteres)</label>
      <input id="nova" type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={nova} onChange={(e) => setNova(e.target.value)} />
      <label htmlFor="repetida">Repita a senha nova</label>
      <input id="repetida" type="password" required autoComplete="new-password" value={repetida} onChange={(e) => setRepetida(e.target.value)} />
      {erro && <p role="alert" className="erro">{erro}</p>}
      <p className="acoes">
        <button className="principal" disabled={enviando}>Salvar senha</button>
        {primeira ? <button type="button" onClick={sair}>Sair</button> : <Link className="botao" to="/perfil">Cancelar</Link>}
      </p>
    </form>
  )
}
