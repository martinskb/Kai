import type { ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { CapaMateria } from './capa'
import { Conectados } from './conexoes'
import { totais, useEstudos } from './estudos'
import { Avatar, Logo } from './marca'

const Icone = ({ d }: { d: string }) => <svg aria-hidden="true" viewBox="0 0 20 20"><path fill="currentColor" d={d} /></svg>

/** Coluna à esquerda no computador, barra embaixo no celular. */
export function Menu({ foto, usuario, relogio }: { foto: string | null; usuario: string; relogio: ReactNode }) {
  const { dados = [] } = useEstudos()
  const { pathname } = useLocation()
  const aqui = dados.find((e) => pathname === `/estudos/${e.id}` || e.materias.some((m) => pathname.startsWith(`/materias/${m.id}`)))
  return (
    <header className="menu">
      <Link className="marca" to="/" aria-label="Kai, ir para o início"><Logo /></Link>
      <Conectados />
      {relogio}
      <nav aria-label="Principal">
        <NavLink to="/" end className={/^\/(estudos|materias|importar)/.test(pathname) ? 'dentro' : undefined}><i /><Icone d="M1 9.500 10 2l9 7.500V18h-6v-6H7v6H1z" />Início</NavLink>
        <NavLink to="/estante"><i /><Icone d="M1 2h4v16H1zM7 2h4v16H7zM12.500 3l3.500-1 3.500 15-3.500 1z" />Estante</NavLink>
        <NavLink className="perfil" to="/perfil"><i /><Avatar foto={foto} usuario={usuario} />Perfil</NavLink>
      </nav>
      {dados.length > 0 && (
        <nav className="dos-estudos" aria-label="Estudos">
          <p>Estudos</p>
          {dados.map((e) => <Link key={e.id} to={`/estudos/${e.id}`} aria-current={e === aqui ? 'page' : undefined}><i /><CapaMateria materia={{ ...e, ...totais(e) }} /><span>{e.nome}</span></Link>)}
        </nav>
      )}
    </header>
  )
}
