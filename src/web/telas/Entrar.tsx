import { useState, type FormEvent } from 'react'
import { Logo } from '../marca'
import { Subida } from '../subida'

export function Entrar({ entrar, aoChegar }: { entrar: (usuario: string, senha: string) => Promise<number | null>; aoChegar: () => void }) {
  const [usuario, setUsuario] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [entrou, setEntrou] = useState(false)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setErro('')
    setEnviando(true)
    // 0: o pedido nem chegou ao servidor
    const status = await entrar(usuario.trim(), senha).catch(() => 0)
    if (status === null) return setEntrou(true)
    setEnviando(false)
    // 422: usuário em formato que o plugin recusa, o que para a pessoa é o mesmo erro
    if (status === 401 || status === 422) setErro('Usuário ou senha não conferem.')
    else if (status === 403) setErro('Sua conta está bloqueada. Fale com quem criou ela para você.')
    else if (status === 429) setErro('Muitas tentativas. Volte em 5 minutos.')
    else setErro('Não deu para entrar. Tente de novo.')
  }

  return (
    <form onSubmit={enviar} className="porta">
      {/* preencher faz o ponto subir; o último degrau é entrar */}
      <div className="vitrine"><Logo /><Subida degrau={entrou ? 6 : (usuario ? 2 : 0) + Math.min(3, Math.ceil(senha.length / 3))} aoTopo={aoChegar} /></div>
      <h1>Sua próxima versão <span>começa aqui</span></h1>
      <div className="painel">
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
