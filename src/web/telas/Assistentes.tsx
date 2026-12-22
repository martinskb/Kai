import { useState } from 'react'
import { Link, useParams } from 'react-router'
import type { App } from '../../apps'
import { api } from '../api'
import { Desenho, mudou, Simbolo, useConexoes } from '../conexoes'
import { Esqueleto } from '../comum'

// OpenCode: símbolo do pacote @lobehub/icons-static-svg (MIT)
const QUAIS = {
  claude: { nome: 'Claude', desenho: <Simbolo app="claude" /> },
  chatgpt: { nome: 'ChatGPT', desenho: <Simbolo app="chatgpt" /> },
  opencode: { nome: 'OpenCode', desenho: <Desenho d="M16 6H8v12h8V6zm4 16H4V2h16v20z" /> },
  outros: { nome: 'Outro', desenho: <Desenho d="M10.5 4h3v6.5H20v3h-6.5V20h-3v-6.5H4v-3h6.5z" /> },
}
type Qual = keyof typeof QUAIS
const AQUI = '/perfil/assistentes'

/** Um caminho para cada assistente. Os nomes em aspas são os que aparecem na tela de lá. */
export function Assistentes() {
  const { dados: conexoes, erro: semLista } = useConexoes()
  const dados = conexoes ?? []
  // no endereço, para o voltar do celular desfazer um passo de cada vez
  const { qual } = useParams()
  const aba = qual && qual in QUAIS ? qual as Qual : null
  const [erro, setErro] = useState('')
  const [saindo, setSaindo] = useState(false)
  const endereco = `${location.origin}/mcp`

  async function desconectar(app: App) {
    setErro('')
    setSaindo(true)
    await api('/api/conexoes', { metodo: 'DELETE', corpo: { app } }).then(() => mudou.dispatchEvent(new Event('mudou')), (e: Error) => setErro(e.message))
    setSaindo(false)
  }

  if (!conexoes && !semLista) return <Esqueleto />
  const escolhendo = !aba && (!!qual || dados.length === 0)

  return (
    <>
      {aba || (qual && dados.length > 0)
        ? <Link className="volta" to={aba && dados.length > 0 ? `${AQUI}/conectar` : AQUI}>{aba && dados.length > 0 ? 'Conectar outro' : 'Assistentes'}</Link>
        : <Link className="volta" to="/perfil">Perfil</Link>}
      <h1>{aba ? QUAIS[aba].nome : escolhendo ? 'Qual você usa?' : 'Assistentes'}</h1>
      {!aba && !escolhendo && (
        <ul className="fichas conectados-aqui">
          {dados.map((c) => <li key={c.app}><div><span className="placa"><Simbolo app={c.app} /></span><b>{c.nome}</b><button type="button" disabled={saindo} onClick={() => void desconectar(c.app)}>Desconectar</button></div></li>)}
          <li><Link className="vaga ficha" to={`${AQUI}/conectar`}><i aria-hidden="true" /><b>Conectar outro</b></Link></li>
        </ul>
      )}
      {erro && <p role="alert" className="erro">{erro}</p>}
      {escolhendo && (
        <ul className="quais">
          {Object.entries(QUAIS).map(([q, { nome, desenho }]) => <li key={q}><Link to={`${AQUI}/${q}`}><span className="placa">{desenho}</span><b>{nome}</b></Link></li>)}
        </ul>
      )}
      {aba && <section className="tutorial" key={aba}>
        {aba === 'claude' && (
          <>
            <Abrir nome="Conectar ao Claude" copiar={endereco} site="https://claude.ai/customize/connectors" />
            <ol>
              <li>Toque em “Add” e em “Add custom connector”.</li>
              <li>Cole o endereço, que já está copiado, e dê o nome Kai.</li>
              <li>Toque em “Connect” e entre com sua conta do Kai.</li>
            </ol>
            <details className="so-terminal">
              <summary>Usa só o Claude Code?</summary>
              <Copiavel texto={`claude mcp add --transport http --scope user kai ${endereco}`} />
              <ol>
                <li>Cole no terminal.</li>
                <li>Abra o Claude Code e digite <code>/mcp</code>.</li>
                <li>Escolha kai e entre com sua conta.</li>
              </ol>
            </details>
          </>
        )}
        {aba === 'chatgpt' && (
          <>
            <Abrir nome="Conectar ao ChatGPT" copiar={endereco} site="https://chatgpt.com/plugins" />
            <ol>
              <li>No computador, toque no + e em “Add custom MCP server”.</li>
              <li>Cole o endereço em “Server URL” e escolha OAuth.</li>
              <li>Crie, instale e entre com sua conta do Kai.</li>
            </ol>
            <p className="aviso">Sem o +? Seu plano do ChatGPT ainda não tem isso.</p>
          </>
        )}
        {aba === 'opencode' && (
          <>
            <Copiavel texto={`opencode mcp add kai --global --url ${endereco}`} />
            <ol>
              <li>Cole no terminal.</li>
              <li>Abra o OpenCode e digite <code>/mcps</code>.</li>
              <li>Escolha kai e entre com sua conta.</li>
            </ol>
          </>
        )}
        {aba === 'outros' && <><p>Para qualquer outro que aceite MCP.</p><Copiavel texto={endereco} /></>}
      </section>}
    </>
  )
}

function Copiavel({ texto }: { texto: string }) {
  const [aviso, setAviso] = useState('')
  return (
    <p className="endereco"><code>{texto}</code>
      <button type="button" onClick={() => void navigator.clipboard.writeText(texto).then(() => setAviso('Copiado'), () => setAviso('Segure para copiar'))}>{aviso || 'Copiar'}</button>
    </p>
  )
}

function Abrir({ nome, copiar, site }: { nome: string; copiar: string; site: string }) {
  const [estado, setEstado] = useState<'' | 'aberto' | 'barrado' | 'sem copia'>('')
  async function abrir() {
    // copia antes: com a outra aba na frente, o navegador recusa
    const copiou = await navigator.clipboard.writeText(copiar).then(() => true, () => false)
    const aba = copiou ? window.open(site, '_blank') : null
    if (aba) aba.opener = null
    setEstado(!copiou ? 'sem copia' : aba ? 'aberto' : 'barrado')
  }
  return (
    <>
      <p><button type="button" className="principal" onClick={() => void abrir()}>{nome}</button></p>
      <div role="status">
        {estado === 'aberto' && <p className="aviso">Endereço copiado.</p>}
        {estado === 'barrado' && <p>Endereço copiado. <a href={site} target="_blank" rel="noreferrer">Abrir a página</a></p>}
        {estado === 'sem copia' && <><Copiavel texto={copiar} /><p><a href={site} target="_blank" rel="noreferrer">Abrir a página</a></p></>}
      </div>
    </>
  )
}
