/// <reference types="vite/client" />
import { oauthProviderClient } from '@better-auth/oauth-provider/client'
import { inferAdditionalFields, usernameClient } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'
import { lazy, StrictMode, Suspense, useEffect, useLayoutEffect, useRef, useState, ViewTransition } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { unstable_HistoryRouter as Roteador, Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router'
import { Esqueleto, NaoEncontrado } from './comum'
import '@fontsource-variable/golos-text'
import './estilo.css'
import type { Auth } from '../server/auth'
import { useAoVivo } from './ao-vivo'
import { api, guardado } from './api'
import { ComEstudos } from './estudos'
import { historico, porBase, recomecar } from './historico'
import { Convite, useConvite } from './instalar'
import { Menu } from './menu'
import { Despertar } from './despertar'
import { escreverTom, lerTom } from '../tons'
import { abrirPorta, vestir } from './tom'
import { EditarQuestao } from './telas/EditarQuestao'
import { Entrar } from './telas/Entrar'
import { Estudo } from './telas/Estudo'
import { Inicio } from './telas/Inicio'
import { Duvidas } from './telas/Duvidas'
import { LerConteudo, LerMaterial } from './telas/Ler'
import { Livro } from './telas/Livro'
import { Materia } from './telas/Materia'
import { Montar } from './telas/Montar'
import { Perfil } from './telas/Perfil'
import { Pessoas } from './telas/Pessoas'
import { Assistentes } from './telas/Assistentes'
import { Cronograma } from './telas/Cronograma'
import { Conectar } from './telas/Conectar'
import { Responder } from './telas/Responder'
import { Prova, Resultado, Simulados } from './telas/Simulado'
import { Assuntos } from './telas/Assuntos'
import { EditarFicha, Erros, Revisao } from './telas/Revisao'
import { Trilha } from './telas/Trilha'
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

const auth = createAuthClient({ fetchOptions: { timeout: 15_000 }, plugins: [oauthProviderClient(), usernameClient(), inferAdditionalFields<Auth>()] })

function App() {
  const { pathname } = useLocation()
  const { data: sessao, isPending, error, refetch } = auth.useSession()
  const convite = useConvite()
  const vindo = useNavigationType()
  // tela nova começa do alto; na volta, o navegador devolve a posição
  useLayoutEffect(() => { if (vindo !== 'POP') scrollTo(0, 0) }, [pathname])
  useVersaoNova(pathname)
  const ultima = useRef<'dentro' | 'fora' | null>(null)
  const [erroAoSair, setErroAoSair] = useState('')
  // segura a entrada na tela até o ponto chegar ao topo da escada e a sessão existir; aí ele se abre no Kai
  const [chegando, setChegando] = useState(false)
  const [noTopo, setNoTopo] = useState(false)
  const ir = useNavigate()
  const [foto, setFoto] = useState<string | null>(null)
  const pessoa = sessao?.user.id
  useEffect(() => {
    let vivo = true
    // sem a foto, o topo mostra a inicial
    if (pessoa) api<{ imagem: string | null }>('/api/perfil/foto').then((r) => { if (vivo) setFoto(r.imagem) }, () => {})
    return () => { vivo = false }
  }, [pessoa])

  const tom = lerTom(sessao?.user.tom)
  useLayoutEffect(() => { if (tom) vestir(tom) }, [tom && escreverTom(tom)])

  // sem resposta, tenta de novo sozinho: a pessoa só vê o Kai abrindo
  if (sessao) ultima.current = 'dentro'
  else if (!isPending && !error) ultima.current = 'fora'
  const semResposta = !sessao && !!error && ultima.current !== 'fora'
  const tentativas = useRef(0)
  const [demorou, setDemorou] = useState(false)
  useEffect(() => {
    if (sessao || (!isPending && !error)) { tentativas.current = 0; setDemorou(false) }
    if (!semResposta || isPending) return
    if (tentativas.current > 3) setDemorou(true)
    const relogio = setTimeout(() => void refetch(), Math.min(400 * 2 ** tentativas.current++, 2500))
    return () => clearTimeout(relogio)
  }, [sessao, error, isPending])

  useEffect(() => {
    // com a lista já guardada, a porta abre com os estudos no lugar
    if (chegando && pessoa) api('/api/estudos').then((r) => guardado.set('estudos', r), () => {})
  }, [chegando, pessoa])
  useEffect(() => {
    if (!noTopo || !pessoa) return
    if (pathname === '/entrar') return void ir('/', { replace: true })
    void abrirPorta(document.querySelector('.ponto-gira'), () => flushSync(() => { setChegando(false); setNoTopo(false) }))
  }, [noTopo, pessoa, pathname])

  useAoVivo(pessoa)

  useEffect(() => { if (pessoa) porBase() }, [pessoa])

  // só o servidor diz que não há ninguém: falha ou nova consulta no meio não leva para a tela de entrar
  if (!sessao && ultima.current !== 'fora') return demorou && <p role="status" className="demora">Sem conexão. Tentando de novo…</p>

  if (!sessao || chegando) {
    const entrar = async (usuario: string, senha: string) => {
      setChegando(true)
      try {
        const { error: erro } = await auth.signIn.username({ username: usuario, password: senha })
        if (erro) setChegando(false)
        return erro ? erro.status : null
      } catch (falha) {
        setChegando(false)
        throw falha
      }
    }
    return (
      <main>
        {chegando || pathname === '/entrar' || pathname === '/conectar'
          ? <Entrar entrar={entrar} aoChegar={() => setNoTopo(true)} />
          : <Navigate to="/entrar" replace />}
      </main>
    )
  }

  async function sair() {
    setErroAoSair('')
    const falhou = await auth.signOut().then((r) => r.error, (e) => e)
    // recarregar apaga o que ficou na memória antes de outra pessoa entrar
    if (falhou) setErroAoSair('Não deu para sair. Tente de novo.')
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
  if (pathname === '/conectar') return <Conectar usuario={usuario} admin={sessao.user.admin === true} />
  if (convite.mostrar && pathname === '/') return <Convite {...convite} />
  const telaCheia = /\/(treino|revisao|prova)$/.test(pathname)
  return (
    <ComEstudos key={pessoa}>
    <div className={telaCheia ? undefined : 'casco'}>
      {!telaCheia && <Menu foto={foto} usuario={usuario} />}
      {/* remonta a tela ao trocar de endereço, para não sobrar dado do anterior; a troca é animada pelo navegador */}
      <ViewTransition key={pathname} enter="tela" exit="tela" default="none">
      <main className={telaCheia ? undefined : 'pagina'}>
        <Suspense fallback={<Esqueleto />}><Routes>
          <Route path="/entrar" element={<Navigate to="/" replace />} />
          <Route path="/" element={<Inicio usuario={usuario} />} />
          <Route path="/estudos/:id" element={<Estudo />} />
          <Route path="/estudos/:id/duvidas" element={<Duvidas />} />
          <Route path="/estudos/:id/simulados" element={<Simulados />} />
          <Route path="/simulados/:id" element={<Resultado />} />
          <Route path="/simulados/:id/prova" element={<Prova />} />
          <Route path="/estudos/:id/assuntos" element={<Assuntos />} />
          <Route path="/estudos/:id/fichas/nova" element={<EditarFicha key="nova" />} />
          <Route path="/estudos/:id/fichas/:ficha" element={<EditarFicha />} />
          <Route path="/estudos/:id/erros" element={<Erros />} />
          <Route path="/estudos/:id/revisao" element={<Revisao />} />
          <Route path="/estudos/:id/trilha" element={<Trilha />} />
          <Route path="/materiais/:id/edital" element={<Montar />} />
          <Route path="/materiais/:id" element={<LerMaterial />} />
          <Route path="/materias/:id/ler/:conteudo" element={<LerConteudo />} />
          <Route path="/materiais/:id/livro" element={<Livro />} />
          <Route path="/perfil" element={<Perfil usuario={usuario} admin={sessao.user.admin === true} foto={foto} trocarFoto={setFoto} tom={tom!} aoTrocarTom={refetch} sair={sair} erroAoSair={erroAoSair} />} />
          <Route path="/perfil/assistentes/:qual?" element={<Assistentes />} />
          <Route path="/perfil/cronograma" element={<Cronograma />} />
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

function Abertura() {
  const { data, isPending, error } = auth.useSession()
  return <Despertar pronto={!isPending && (!!data || !error)} dentro={!!data} />
}

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Roteador history={historico}>
      <App />
      <Abertura />
    </Roteador>
  </StrictMode>,
)
