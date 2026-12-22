import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import type { buscarConteudo } from '../../server/regras/conteudos'
import type { lerPaginas } from '../../server/regras/materiais'
import { api } from '../api'
import { Erro, Esqueleto, useDados } from '../comum'
import { Veio } from '../conexoes'
import { doConteudo, Mais } from '../opcoes'
import { Texto } from '../texto'

export const site = (endereco: string) => new URL(endereco).hostname.replace(/^www\./, '')

export function LerConteudo() {
  const { conteudo } = useParams()
  const irPara = useNavigate()
  const { dados, erro, recarregar } = useDados(() => api<NonNullable<Awaited<ReturnType<typeof buscarConteudo>>>>(`/api/conteudos/${conteudo}`), `conteudo ${conteudo}`)
  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  if (!dados) return <Esqueleto />
  return (
    <article>
      <Link className="volta" to={`/materias/${dados.materiaId}`}>{dados.materia}</Link>
      <div className="titulo-e-selo">
        <h1 className="nome">{dados.titulo}</h1>
        <Mais {...doConteudo(dados, () => void irPara(`/materias/${dados.materiaId}`, { replace: true }))} />
      </div>
      <Veio origem={dados.origem} escrito />
      <Texto>{dados.texto}</Texto>
      <p className="acoes">
        {dados.endereco && <a className="botao principal" href={dados.endereco} target="_blank" rel="noopener noreferrer">Abrir {site(dados.endereco)}</a>}
        <Link className="botao" to={`/estudos/${dados.estudoId}/duvidas?materia=${dados.materiaId}`}>Tirar dúvida</Link>
      </p>
    </article>
  )
}

export function LerMaterial() {
  const { id } = useParams()
  const [busca] = useSearchParams()
  const pagina = Math.max(1, Math.trunc(Number(busca.get('pagina'))) || 1)
  const { dados, erro, recarregar } = useDados(() => api<NonNullable<Awaited<ReturnType<typeof lerPaginas>>>>(`/api/materiais/${id}/paginas?de=${pagina}`), `material ${id} ${pagina}`, String(pagina))
  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  if (!dados) return <Esqueleto />
  const ir = (n: number, texto: string) => <Link className="botao" to={`?pagina=${n}`} replace>{texto}</Link>
  return (
    <article>
      <Link className="volta" to={`/estudos/${dados.estudoId}`}>Estudo</Link>
      <h1 className="nome">{dados.titulo}</h1>
      <Veio origem={dados.origem} escrito />
      <p className="aviso" aria-live="polite">Página {pagina} de {dados.total}</p>
      <div className="leitura crua">{dados.paginas[0]?.texto.trim() || 'Esta página não tem texto.'}</div>
      <p className="acoes">
        {pagina > 1 && ir(pagina - 1, 'Anterior')}
        {pagina < dados.total && ir(pagina + 1, 'Próxima')}
      </p>
    </article>
  )
}
