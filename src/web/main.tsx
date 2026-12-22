/// <reference types="vite/client" />
import { oauthProviderClient } from '@better-auth/oauth-provider/client'
import { inferAdditionalFields, usernameClient } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'
import { lazy, StrictMode, Suspense, useEffect, useLayoutEffect, useRef, useState, ViewTransition } from 'react'
import { createRoot } from 'react-dom/client'
import { unstable_HistoryRouter as Roteador, Link, Navigate, NavLink, Route, Routes, useLocation, useNavigationType } from 'react-router'
import { Erro, Esqueleto, NaoEncontrado } from './comum'
import '@fontsource-variable/golos-text'
import './estilo.css'
import type { Auth } from '../server/auth'
import { useAoVivo } from './ao-vivo'
import { api } from './api'
import { ComEstudos } from './estudos'
import { historico, porBase, recomecar } from './historico'
import { Convite, useConvite } from './instalar'
import { Logo } from './marca'
import { Menu } from './menu'
import { decorrido, relogio, useSessao } from './sessao'
import { EditarQuestao } from './telas/EditarQuestao'
import { Entrar } from './telas/Entrar'
import { Estante } from './telas/Estante'
import { Estudo } from './telas/Estudo'
import { Foco } from './telas/Foco'
import { Inicio } from './telas/Inicio'
import { Duvidas } from './telas/Duvidas'
import { LerConteudo, LerMaterial } from './telas/Ler'
import { Livro } from './telas/Livro'
import { Materia } from './telas/Materia'
import { Montar } from './telas/Montar'
import { Perfil } from './telas/Perfil'
import { Pessoas } from './telas/Pessoas'
import { Conectar } from './telas/Conectar'
import { Responder } from './telas/Responder'
import { TrocarSenha } from './telas/TrocarSenha'
import { useVersaoNova } from './versao'

// o leitor de PDF é grande: só baixa quem abrir estas telas
const Importar = lazy(() => import('./telas/Importar').then((m) => ({ default: m.Importar })))
const Conferir = lazy(() => import('./telas/Conferir').then((m) => ({ default: m.Conferir })))

// depois de uma publicação, a parte pedida pela versão antiga não existe mais: a página nova resolve
// segurar o dedo em botão, link ou capa não abre o menu do navegador; nos textos e campos continua
window.addEventListener('contextmenu', (e) => {
  if ((e as PointerEvent).pointerType === 'touch' && (e.target as Element).closest('a, button, label, img, .menu')) e.preventDefault()
})
window.addEventListener('vite:preloadError', () => location.reload())

const auth = createAuthClient({ plugins: [oauthProviderClient(), usernameClient(), inferAdditionalFields<Auth>()] })

/** Leitura em andamento, visível nas outras telas. */
function Relogio({ pessoa }: { pessoa: string }) {
  const { sessao, agora } = useSessao(pessoa)
  if (!sessao) return null
  return (
    <Link className="mini" to={`/estante/${sessao.livro}/ler`} aria-label={`Voltar à leitura de ${sessao.nome}`}>
      {relogio(decorrido(sessao, agora))}
    </Link>
  )
}

function App() {
  const { pathname } = useLocation()
  const { data: sessao, isPending, error, refetch } = auth.useSession()
  const convite = useConvite()
  const vindo = useNavigationType()
  // tela nova começa do alto; na volta, o navegador devolve a posição
  useLayoutEffect(() => { if (vindo !== 'POP') scrollTo(0, 0) }, [pathname])
  useVersaoNova(pathname)
  const carregou = useRef(false)
  const [erroAoSair, setErroAoSair] = useState('')
  const [foto, setFoto] = useState<string | null>(null)
  const pessoa = sessao?.user.id
  useEffect(() => {
    let vivo = true
    // sem a foto, o topo mostra a inicial
    if (pessoa) api<{ imagem: string | null }>('/api/perfil/foto').then((r) => { if (vivo) setFoto(r.imagem) }, () => {})
    return () => { vivo = false }
  }, [pessoa])

  useAoVivo(pessoa)

  useEffect(() => { if (pessoa) porBase() }, [pessoa])

  // sem sessão a biblioteca volta a "pendente" a cada nova consulta; só a primeira troca a tela
  if (!isPending) carregou.current = true
  if (!carregou.current) return <><header className="topo"><Logo /></header><main className="pagina"><Esqueleto /></main></>
  if (!sessao && error) return <main className="pagina"><Erro mensagem="Não foi possível falar com o servidor." tentar={() => void refetch()} /></main>

  if (!sessao) {
    const entrar = async (usuario: string, senha: string) => {
      const { error: erro } = await auth.signIn.username({ username: usuario, password: senha })
      return erro ? erro.status : null
    }
    return (
      <main>
        <Routes>
          {['/entrar', '/conectar'].map((rota) => <Route key={rota} path={rota} element={<Entrar entrar={entrar} />} />)}
          <Route path="*" element={<Navigate to="/entrar" replace />} />
        </Routes>
      </main>
    )
  }

  async function sair() {
    setErroAoSair('')
    const falhou = await auth.signOut().then((r) => r.error, (e) => e)
    // recarregar apaga o que ficou na memória antes de outra pessoa entrar
    if (falhou) setErroAoSair('Não foi possível sair. Tente de novo.')
    else recomecar('/entrar')
  }

  const usuario = sessao.user.username ?? ''
  if (sessao.user.trocarSenha) {
    return (
      <main className="entrada">
        <TrocarSenha primeira usuario={usuario} sair={sair} />
        {erroAoSair && <p role="alert" className="erro">{erroAoSair}</p>}
      </main>
    )
  }
  if (pathname === '/conectar') return <Conectar usuario={usuario} />
  if (convite.mostrar && pathname === '/') return <Convite {...convite} />
  const telaCheia = /\/(ler|treino)$/.test(pathname)
  return (
    <ComEstudos key={pessoa}>
    <div className={telaCheia ? undefined : 'casco'}>
      {!telaCheia && <Menu foto={foto} usuario={usuario} relogio={<Relogio key={pathname} pessoa={pessoa!} />} />}
      {/* remonta a tela ao trocar de endereço, para não sobrar dado do anterior; a troca é animada pelo navegador */}
      <ViewTransition key={pathname} enter="tela" exit="tela" default="none">
      <main className={telaCheia ? undefined : pathname.startsWith('/estante') ? 'inicio' : 'pagina'}>
        <Suspense fallback={<Esqueleto />}><Routes>
          <Route path="/entrar" element={<Navigate to="/" replace />} />
          <Route path="/" element={<Inicio />} />
          <Route path="/estudos/:id" element={<Estudo />} />
          <Route path="/estudos/:id/duvidas" element={<Duvidas />} />
          <Route path="/materiais/:id/edital" element={<Montar />} />
          <Route path="/materiais/:id" element={<LerMaterial />} />
          <Route path="/materias/:id/ler/:conteudo" element={<LerConteudo />} />
          <Route path="/estante" element={<Estante />} />
          <Route path="/estante/:id" element={<Livro />} />
          <Route path="/estante/:id/ler" element={<Foco pessoa={pessoa!} />} />
          <Route path="/perfil" element={<Perfil usuario={usuario} admin={sessao.user.admin === true} foto={foto} trocarFoto={setFoto} sair={sair} erroAoSair={erroAoSair} />} />
          <Route path="/senha" element={<TrocarSenha usuario={usuario} />} />
          {sessao.user.admin && <Route path="/pessoas" element={<Pessoas />} />}
          <Route path="/materias/:id" element={<Materia />} />
          <Route path="/materias/:id/questoes/nova" element={<EditarQuestao />} />
          <Route path="/materias/:id/questoes/:questaoId" element={<EditarQuestao />} />
          <Route path="/materias/:id/responder" element={<Responder />} />
          <Route path="/materias/:id/treino" element={<Responder rapido />} />
          <Route path="/importar" element={<Importar />} />
          <Route path="/importar/:id" element={<Conferir />} />
          <Route path="*" element={<NaoEncontrado />} />
        </Routes></Suspense>
      </main>
      </ViewTransition>
    </div>
    </ComEstudos>
  )
}

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Roteador history={historico}>
      <App />
    </Roteador>
  </StrictMode>,
)
