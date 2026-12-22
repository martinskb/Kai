import { ehEdital } from '../../rascunho'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import type { buscarConteudo } from '../../server/regras/conteudos'
import type { lerPaginas } from '../../server/regras/materiais'
import { api } from '../api'
import { Erro, Esqueleto, useDados } from '../comum'
import { Veio } from '../conexoes'
import { useEstudos } from '../estudos'
import { doConteudo, Mais } from '../opcoes'
import { Espera } from '../espera'
import { Texto } from '../texto'
import { videoDe } from '../../youtube'

export const site = (endereco: string) => new URL(endereco).hostname.replace(/^www\./, '')

/** Guarda onde a leitura parou, para o Continuar voltar aqui. Se falhar, a leitura segue igual. */
const useLido = (rota: string | null | undefined, pagina?: number) => useEffect(() => {
  if (rota) void api(rota, { metodo: 'PUT', corpo: { pagina } }).catch(() => {})
}, [rota, pagina])

export function LerConteudo() {
  const { conteudo } = useParams()
  const irPara = useNavigate()
  const { dados, erro, recarregar } = useDados(() => api<NonNullable<Awaited<ReturnType<typeof buscarConteudo>>>>(`/api/conteudos/${conteudo}`), `conteudo ${conteudo}`)
  const { dados: estudos } = useEstudos()
  const [assistindo, setAssistindo] = useState(false)
  const [falha, setFalha] = useState('')
  useLido(dados && `/api/conteudos/${conteudo}/lido`)
  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  if (!dados) return <Esqueleto />
  const video = videoDe(dados.endereco)
  const resumir = () => {
    setFalha('')
    setAssistindo(true)
    api(`/api/conteudos/${conteudo}/resumo`, { metodo: 'POST' }).then(recarregar, (e: Error) => setFalha(e.message)).finally(() => setAssistindo(false))
  }
  const temQuestoes = estudos?.some((e) => e.materias.some((m) => m.id === dados.materiaId && m.totalQuestoes > 0))
  return (
    <article>
      <Link className="volta" to={`/materias/${dados.materiaId}`}>{dados.materia}</Link>
      <div className="titulo-e-selo">
        <h1 className="nome">{dados.titulo}</h1>
        <Mais {...doConteudo(dados, () => void irPara(`/materias/${dados.materiaId}`, { replace: true }))} />
      </div>
      {/* sem dizer de onde vem, o YouTube recusa tocar */}
      {video && <iframe className="video" src={`https://www.youtube-nocookie.com/embed/${video}?rel=0&playsinline=1`} title={dados.titulo} allow="fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />}
      {dados.origem ? <Veio origem={dados.origem} escrito /> : dados.texto && <p className="aviso">Escrito por IA. Vale conferir o que for importante.</p>}
      <Texto>{dados.texto}</Texto>
      {assistindo && <Espera texto="Assistindo à aula" />}
      {falha && <p role="alert" className="erro">{falha}</p>}
      <p className="acoes">
        {video && !dados.texto && !assistindo && <button type="button" className="principal" onClick={resumir}>Resumir a aula</button>}
        {dados.endereco && <a className={video ? 'botao' : 'botao principal'} href={dados.endereco} target="_blank" rel="noopener noreferrer">Abrir {video ? 'no YouTube' : site(dados.endereco)}</a>}
        {temQuestoes && <Link className="botao" to={`/materias/${dados.materiaId}/responder`}>Questões</Link>}
        {dados.texto && <Link className="botao" to={`/estudos/${dados.estudoId}/duvidas?materia=${dados.materiaId}`}>Tirar dúvida</Link>}
      </p>
    </article>
  )
}

export function LerMaterial() {
  const { id } = useParams()
  const [busca] = useSearchParams()
  const irPara = useNavigate()
  const pagina = Math.max(1, Math.trunc(Number(busca.get('pagina'))) || 1)
  const { dados: estudos, recarregar: atualizar } = useEstudos()
  const [falha, setFalha] = useState('')
  const { dados, erro, recarregar } = useDados(() => api<NonNullable<Awaited<ReturnType<typeof lerPaginas>>>>(`/api/materiais/${id}/paginas?de=${pagina}`), `material ${id} ${pagina}`, String(pagina))
  useLido(dados && `/api/materiais/${id}/lido`, pagina)
  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  if (!dados) return <Esqueleto />
  const estudo = estudos?.find((e) => e.id === dados.estudoId)
  const ligada = estudo?.materiais.find((m) => m.id === id)?.materiaId ?? ''
  const materia = estudo?.materias.find((m) => m.id === ligada)
  const ligar = (qual: string) => {
    setFalha('')
    api(`/api/materiais/${id}/materia`, { metodo: 'PUT', corpo: { materia: qual || null } }).then(atualizar, (e: Error) => setFalha(e.message))
  }
  const ir = (n: number, texto: string) => <Link className="botao" to={`?pagina=${n}`} replace>{texto}</Link>
  return (
    <article>
      {materia ? <Link className="volta" to={`/materias/${materia.id}`}>{materia.nome}</Link> : <Link className="volta" to={`/estudos/${dados.estudoId}`}>{estudo?.nome ?? 'Estudo'}</Link>}
      <h1 className="nome">{dados.titulo}</h1>
      <Veio origem={dados.origem} escrito />
      {ehEdital(dados.titulo) && <p className="acoes"><Link className="botao principal" to={`/materiais/${id}/edital`}>Montar o estudo</Link></p>}
      {dados.capitulos && <p className="acoes"><Link className="botao" to={`/materiais/${id}/livro`}>Capítulos</Link></p>}
      {!!estudo?.materias.length && !dados.capitulos && (
        <label className="da-materia">Matéria
          <select value={ligada} onChange={(e) => ligar(e.target.value)}>
            <option value="">Tudo</option>
            {estudo.materias.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </select>
        </label>
      )}
      {falha && <p role="alert" className="erro">{falha}</p>}
      {dados.capitulos && (
        <label className="da-materia">Capítulo
          <select value={dados.capitulos.findLast((c) => c.de <= pagina)?.de ?? ''} onChange={(e) => void irPara(`?pagina=${e.target.value}`, { replace: true })}>
            {pagina < dados.capitulos[0].de && <option value="">Início</option>}
            {dados.capitulos.map((c) => <option key={c.titulo} value={c.de}>{c.titulo}</option>)}
          </select>
        </label>
      )}
      <p className="aviso" aria-live="polite">Página {pagina} de {dados.total}</p>
      {/^#{1,4} /m.test(dados.paginas[0]?.texto ?? '') ? <Texto>{dados.paginas[0].texto}</Texto> : <div className="leitura crua">{dados.paginas[0]?.texto.trim() || 'Página em branco.'}</div>}
      <p className="acoes">
        {pagina > 1 && ir(pagina - 1, 'Anterior')}
        {pagina < dados.total && ir(pagina + 1, 'Próxima')}
      </p>
    </article>
  )
}
