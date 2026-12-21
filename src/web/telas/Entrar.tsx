import { useState, type FormEvent } from 'react'
import { Aneis, Logo } from '../marca'

export function Entrar({ entrar }: { entrar: (usuario: string, senha: string) => Promise<number | null> }) {
  const [usuario, setUsuario] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setErro('')
    setEnviando(true)
    // 0: o pedido nem chegou ao servidor
    const status = await entrar(usuario.trim(), senha).catch(() => 0)
    setEnviando(false)
    // 422: usuário em formato que o plugin recusa, o que para a pessoa é o mesmo erro
    if (status === 401 || status === 422) setErro('Usuário ou senha incorretos.')
    else if (status === 403) setErro('Esta conta está bloqueada. Fale com quem administra o Kai.')
    else if (status === 429) setErro('Muitas tentativas. Espere 5 minutos e tente de novo.')
    else if (status !== null) setErro('Não foi possível entrar. Tente de novo.')
  }

  return (
    <form onSubmit={enviar} className="hoje porta">
      {/* cada campo preenchido fecha um anel; o último fecha enquanto entra */}
      <Aneis partes={[usuario ? 100 : 0, Math.min(100, (senha.length / 8) * 100), enviando ? 100 : 0]}><Logo /></Aneis>
      <div className="painel">
        <h1>Vamos<br />estudar</h1>
        <label htmlFor="usuario">Usuário</label>
        <input id="usuario" required autoFocus autoComplete="username" autoCapitalize="none" spellCheck={false}
          value={usuario} onChange={(e) => setUsuario(e.target.value)} />
        <label htmlFor="senha">Senha</label>
        <input id="senha" type="password" required autoComplete="current-password"
          value={senha} onChange={(e) => setSenha(e.target.value)} />
        {erro && <p role="alert" className="erro">{erro}</p>}
        <button className="continuar" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
      </div>
    </form>
  )
}
