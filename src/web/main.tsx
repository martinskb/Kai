/// <reference types="vite/client" />
import { usernameClient } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'
import { StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { Carregando, Erro, NaoEncontrado } from './comum'
import './estilo.css'
import { EditarQuestao } from './telas/EditarQuestao'
import { Entrar } from './telas/Entrar'
import { Materia } from './telas/Materia'
import { Materias } from './telas/Materias'
import { Responder } from './telas/Responder'

const auth = createAuthClient({ plugins: [usernameClient()] })

function App() {
  const { pathname } = useLocation()
  const { data: sessao, isPending, error, refetch } = auth.useSession()
  const carregou = useRef(false)
  const [erroAoSair, setErroAoSair] = useState('')

  // sem sessão a biblioteca volta a "pendente" a cada nova consulta; só a primeira troca a tela
  if (!isPending) carregou.current = true
  if (!carregou.current) return <Carregando />
  if (!sessao && error) return <Erro mensagem="Não foi possível falar com o servidor." tentar={() => void refetch()} />

  if (!sessao) {
    return (
      <Routes>
        <Route path="/entrar" element={<Entrar entrar={async (usuario, senha) => {
          const { error: erro } = await auth.signIn.username({ username: usuario, password: senha })
          return erro ? erro.status : null
        }} />} />
        <Route path="*" element={<Navigate to="/entrar" replace />} />
      </Routes>
    )
  }

  async function sair() {
    setErroAoSair('')
    const falhou = await auth.signOut().then((r) => r.error, (e) => e)
    // recarregar apaga o que ficou na memória antes de outra pessoa entrar
    if (falhou) setErroAoSair('Não foi possível sair. Tente de novo.')
    else location.assign('/entrar')
  }

  return (
    // remonta a tela ao trocar de endereço ou de conta, para não sobrar dado do anterior
    <Routes key={`${sessao.user.id} ${pathname}`}>
      <Route path="/entrar" element={<Navigate to="/" replace />} />
      <Route path="/" element={<Materias usuario={sessao.user.username ?? ''} sair={sair} erroAoSair={erroAoSair} />} />
      <Route path="/materias/:id" element={<Materia />} />
      <Route path="/materias/:id/questoes/nova" element={<EditarQuestao />} />
      <Route path="/materias/:id/questoes/:questaoId" element={<EditarQuestao />} />
      <Route path="/materias/:id/responder" element={<Responder />} />
      <Route path="*" element={<NaoEncontrado />} />
    </Routes>
  )
}

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <BrowserRouter>
      <main>
        <App />
      </main>
    </BrowserRouter>
  </StrictMode>,
)
