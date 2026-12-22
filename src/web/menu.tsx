import { Link, NavLink, useLocation } from 'react-router'
import { Adicionar, EXEMPLO, useNovoEstudo } from './adicionar'
import { CapaMateria } from './capa'
import { Conectados } from './conexoes'
import { totais, useEstudos } from './estudos'
import { Avatar, Logo } from './marca'

export const Icone = ({ d }: { d: string }) => <svg aria-hidden="true" viewBox="0 0 20 20"><path fill="currentColor" d={d} /></svg>

/** Coluna à esquerda no computador; no celular, só a marca e o perfil no alto. */
export function Menu({ foto, usuario }: { foto: string | null; usuario: string }) {
  const { dados = [] } = useEstudos()
  const { pathname } = useLocation()
  const novo = useNovoEstudo()
  const aqui = dados.find((e) => pathname === `/estudos/${e.id}` || e.materias.some((m) => pathname.startsWith(`/materias/${m.id}`)))
  return (
    <header className="menu">
      <Link className="marca" to="/" aria-label="Kai, ir para o início"><Logo /></Link>
      <Conectados />
      <nav aria-label="Principal">
        <NavLink to="/" end className={/^\/(estudos|materias|importar)/.test(pathname) ? 'inicio dentro' : 'inicio'}><i /><Icone d="M1 9.500 10 2l9 7.500V18h-6v-6H7v6H1z" />Início</NavLink>
        <NavLink className="perfil" to="/perfil"><i /><Avatar foto={foto} usuario={usuario} /><span>Perfil</span></NavLink>
      </nav>
      {dados.length > 0 && (
        <nav className="dos-estudos" aria-label="Estudos">
          <div><p>Estudos</p><Adicionar className="mais-um" exemplo={EXEMPLO} maximo={120} {...novo}><span className="so-leitor">Novo estudo</span></Adicionar></div>
          {dados.map((e) => <Link key={e.id} to={`/estudos/${e.id}`} aria-current={e === aqui ? 'page' : undefined}><i /><CapaMateria materia={{ ...e, ...totais(e) }} /><span>{e.nome}</span></Link>)}
        </nav>
      )}
    </header>
  )
}
