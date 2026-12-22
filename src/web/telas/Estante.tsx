import { Link, useNavigate } from 'react-router'
import { Adicionar } from '../adicionar'
import { api } from '../api'
import { Erro, Esqueleto, useDados } from '../comum'
import { Veio } from '../conexoes'
import { Capa, Destaque, progresso, type Livro } from '../livro'
import { doLivro, Segurar } from '../opcoes'

export function Estante() {
  const { dados, erro, recarregar } = useDados(() => api<Livro[]>('/api/livros'), 'livros')
  const irPara = useNavigate()
  if (erro) return <div className="pagina"><Erro mensagem={erro} tentar={recarregar} /></div>
  if (!dados) return <Esqueleto tipo="estante" />
  const lendo = dados.find((l) => l.situacao === 'lendo')
  return (
    <>
      {lendo && (
        <Destaque livro={lendo} titulo={<Link to={`/estante/${lendo.id}`}>{lendo.nome}</Link>}>
          <div className="fim"><Link className="continuar" to={`/estante/${lendo.id}/ler`}>Ler agora</Link></div>
        </Destaque>
      )}
      <section className="materias">
        {lendo ? <h2>Estante</h2> : <h1>Estante</h1>}
        <ul className="quadro">
          {dados.map((l) => (
            <Segurar key={l.id} opcoes={doLivro(l, recarregar)}>
              <Link to={`/estante/${l.id}`}>
                <Capa livro={l} />
                <b>{l.nome}</b>
                <small><Veio origem={l.origem} /> {progresso(l)}</small>
              </Link>
            </Segurar>
          ))}
          <li>
            <Adicionar className="livro" pergunta="Qual é o livro?" exemplo="Nome do livro" maximo={200}
              criar={async (nome) => irPara(`/estante/${(await api<{ id: string }>('/api/livros', { corpo: { nome } })).id}`, { state: { buscar: true } })}><b>Adicionar livro</b></Adicionar>
          </li>
        </ul>
      </section>
    </>
  )
}
