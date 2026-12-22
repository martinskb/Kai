import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { appDoEndereco } from '../../apps'
import { api } from '../api'
import { NaoEncontrado } from '../comum'
import { Simbolo } from '../conexoes'
import { Logo } from '../marca'

/** A pessoa decide se o assistente entra. O endereço da tela vem assinado pelo servidor, que confere tudo de novo. */
export function Conectar({ usuario, admin }: { usuario: string; admin: boolean }) {
  const [endereco] = useSearchParams()
  const [erro, setErro] = useState('')
  const [permitindo, setPermitindo] = useState(false)
  const app = appDoEndereco(endereco.get('redirect_uri') ?? '')
  if (!app) return <main className="pagina"><NaoEncontrado texto="Este link não vale mais." /></main>
  const nome = { claude: 'o Claude', chatgpt: 'o ChatGPT', computador: 'este aplicativo do computador' }[app]

  async function responder(accept: boolean) {
    setErro('')
    setPermitindo(accept)
    try {
      const { url } = await api<{ url: string }>('/api/auth/oauth2/consent', { corpo: { accept, oauth_query: location.search.slice(1) } })
      location.href = url
    } catch {
      setErro('Demorou demais. Volte ao assistente e conecte de novo.')
      setPermitindo(false)
    }
  }

  return (
    <main className="conectar">
      <div className={permitindo ? 'par juntos' : 'par'} aria-hidden="true"><Logo /><Simbolo app={app} /></div>
      <h1>Conectar {nome}?</h1>
      <p>Ele vai ver seus estudos, PDFs, questões e acertos. Também pode criar, mudar e apagar tudo isso.</p>
      {admin && <p>Como você administra o Kai, ele também entra nas contas das outras pessoas.</p>}
      <p>As questões que ele criar, você confere antes.</p>
      {erro && <p role="alert" className="erro">{erro}</p>}
      <p className="acoes">
        <button type="button" className="principal" disabled={permitindo} onClick={() => void responder(true)}>{permitindo ? 'Conectando…' : 'Permitir'}</button>
        <button type="button" disabled={permitindo} onClick={() => void responder(false)}>Agora não</button>
      </p>
      <small>Conta {usuario}</small>
    </main>
  )
}
