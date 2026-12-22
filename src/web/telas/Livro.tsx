import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import type { Sugestao } from '../../server/sugestoes'
import { api } from '../api'
import { Erro, Esqueleto, NaoEncontrado, useDados } from '../comum'
import { reduzir } from '../imagem'
import { Destaque, type Livro as DadosDoLivro } from '../livro'

type Achado<T> = 'procurando' | 'nada' | { erro: string } | { valor: T } | null

export function Livro() {
  const { id } = useParams()
  const { dados, erro, recarregar } = useDados(() => api<DadosDoLivro[]>('/api/livros'), 'livros')
  if (erro) return <div className="pagina"><Erro mensagem={erro} tentar={recarregar} /></div>
  if (!dados) return <Esqueleto tipo="livro" />
  const livro = dados.find((l) => l.id === id)
  if (!livro) return <div className="pagina"><NaoEncontrado texto="Livro não encontrado." /></div>
  return <Aberto livro={livro} recarregar={recarregar} />
}

function Aberto({ livro: l, recarregar }: { livro: DadosDoLivro; recarregar: () => void }) {
  const rota = `/api/livros/${l.id}`
  const irPara = useNavigate()
  const { state } = useLocation()
  const [texto, setTexto] = useState<Achado<Sugestao>>(null)
  const [capa, setCapa] = useState<Achado<string>>(null)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [apagando, setApagando] = useState(false)
  const seletor = useRef<HTMLInputElement>(null)
  const buscou = useRef(false)

  function buscar() {
    setTexto('procurando')
    api<{ sugestao: Sugestao | null }>('/api/sugestoes/livro', { corpo: { nome: l.nome } })
      .then(({ sugestao }) => setTexto(sugestao ? { valor: sugestao } : 'nada'), (e: Error) => setTexto({ erro: e.message }))
    if (l.capa) return
    setCapa('procurando')
    api<{ imagem: string | null }>('/api/sugestoes/capa', { corpo: { nome: l.nome } })
      .then(({ imagem }) => setCapa(imagem ? { valor: imagem } : 'nada'), () => setCapa('nada'))
  }
  useEffect(() => {
    if (!state?.buscar || buscou.current) return
    buscou.current = true
    buscar()
    // sem isto, recarregar a página buscaria outra vez
    void irPara('.', { replace: true, state: null })
  }, [])

  async function gravar(pedido: () => Promise<unknown>, depois?: () => void) {
    setErro('')
    setEnviando(true)
    try {
      await pedido()
      depois?.()
      recarregar()
    } catch (e) {
      setErro((e as Error).message)
    }
    setEnviando(false)
  }
  const { nome, autor, editora, resumo, situacao, unidade, atual, total } = l
  const editar = (mudanca: object) => api(rota, { metodo: 'PUT', corpo: { nome, autor, editora, resumo, situacao, unidade, atual, total, ...mudanca } })
  const porCapa = (imagem: string) => api(`${rota}/capa`, { metodo: 'PUT', corpo: { imagem } })

  function escolher(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    evento.target.value = '' // permite escolher o mesmo arquivo de novo
    if (arquivo) void gravar(async () => porCapa(await reduzir(arquivo, 400, 600)), () => setCapa(null))
  }

  function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const campos = Object.fromEntries(new FormData(evento.currentTarget)) as Record<string, string>
    void gravar(() => editar({ ...campos, atual: Number(campos.atual), total: campos.total ? Number(campos.total) : null }))
  }

  const procurando = texto === 'procurando' || capa === 'procurando'
  return (
    <>
      <Destaque livro={l} titulo={l.nome}>
        {l.situacao !== 'terminado' && <Link className="continuar" to={`/estante/${l.id}/ler`}>Ler agora</Link>}
      </Destaque>
      <div className="pagina">
        {erro && <p role="alert" className="erro">{erro}</p>}
        <div aria-live="polite">
          {texto === 'procurando' && <p>Procurando o livro…</p>}
          {texto === 'nada' && <p>Não reconheci este livro. Você pode preencher os dados abaixo.</p>}
          {texto && typeof texto === 'object' && 'erro' in texto && <p className="erro">{texto.erro}</p>}
          {texto && typeof texto === 'object' && 'valor' in texto && (
            <section className="achado">
              <h2>É este?</h2>
              <p>
                {texto.valor.autor && <><b>{texto.valor.autor}</b><br /></>}
                {texto.valor.editora && <>{texto.valor.editora} <small>(confira a editora)</small></>}
              </p>
              {texto.valor.resumo && <p>{texto.valor.resumo}</p>}
              <p className="acoes">
                <button type="button" className="principal" disabled={enviando} onClick={() => void gravar(() => editar(texto.valor), () => setTexto(null))}>É este</button>
                <button type="button" onClick={() => setTexto(null)}>Não é</button>
              </p>
            </section>
          )}
          {capa === 'procurando' && texto !== 'procurando' && <p>Procurando a capa…</p>}
          {capa && typeof capa === 'object' && 'valor' in capa && (
            <section className="achado com-capa">
              <img src={capa.valor} alt={`Capa encontrada para ${l.nome}`} />
              <div>
                <h2>Usar esta capa?</h2>
                <p className="acoes">
                  <button type="button" className="principal" disabled={enviando} onClick={() => void gravar(() => porCapa(capa.valor), () => setCapa(null))}>Usar</button>
                  <button type="button" onClick={() => setCapa(null)}>Não é</button>
                </p>
              </div>
            </section>
          )}
        </div>

        <input ref={seletor} type="file" accept="image/*" hidden onChange={escolher} />
        <p className="acoes">
          <button type="button" disabled={enviando} onClick={() => seletor.current?.click()}>{l.capa ? 'Trocar capa' : 'Colocar capa'}</button>
          {l.capa && <button type="button" disabled={enviando} onClick={() => void gravar(() => api(`${rota}/capa`, { metodo: 'DELETE' }))}>Tirar capa</button>}
          <button type="button" disabled={procurando} onClick={buscar}>Buscar dados</button>
        </p>

        {/* a chave refaz o formulário quando os dados mudam por fora dele */}
        <form onSubmit={salvar} key={JSON.stringify([nome, autor, editora, resumo, situacao, unidade, atual, total])}>
          <h2>Dados do livro</h2>
          <label htmlFor="nome">Nome</label>
          <input id="nome" name="nome" required maxLength={200} defaultValue={nome} />
          <label htmlFor="situacao">Situação</label>
          <select id="situacao" name="situacao" defaultValue={situacao}>
            <option value="quero">Quero ler</option>
            <option value="lendo">Lendo</option>
            <option value="terminado">Terminado</option>
          </select>
          <div className="trio">
            <div><label htmlFor="atual">Parei em</label><input id="atual" name="atual" type="number" inputMode="numeric" min={0} max={100000} required defaultValue={atual} /></div>
            <div><label htmlFor="total">Total</label><input id="total" name="total" type="number" inputMode="numeric" min={1} max={100000} defaultValue={total ?? ''} /></div>
            <div>
              <label htmlFor="unidade">Contar em</label>
              <select id="unidade" name="unidade" defaultValue={unidade}><option value="paginas">Páginas</option><option value="capitulos">Capítulos</option></select>
            </div>
          </div>
          <label htmlFor="autor">Autor</label>
          <input id="autor" name="autor" maxLength={200} defaultValue={autor ?? ''} />
          <label htmlFor="editora">Editora</label>
          <input id="editora" name="editora" maxLength={120} defaultValue={editora ?? ''} />
          <label htmlFor="resumo">Resumo</label>
          <textarea id="resumo" name="resumo" rows={4} maxLength={1000} defaultValue={resumo ?? ''} />
          <button className="principal" disabled={enviando}>Salvar</button>
        </form>

        {apagando ? (
          <div role="group" aria-label="Apagar livro">
            <p>Apagar este livro e o tempo de leitura dele? Não dá para desfazer.</p>
            <p className="acoes">
              <button type="button" disabled={enviando} onClick={() => {
                setErro('')
                setEnviando(true)
                api(rota, { metodo: 'DELETE' }).then(() => irPara('/estante'), (e: Error) => { setErro(e.message); setEnviando(false) })
              }}>Apagar</button>
              <button type="button" autoFocus onClick={() => setApagando(false)}>Manter</button>
            </p>
          </div>
        ) : <button type="button" onClick={() => setApagando(true)}>Apagar livro</button>}
      </div>
    </>
  )
}
