import { useEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import type { Topico } from '../../rascunho'
import type { Questao } from '../../server/regras/questoes'
import type { registrarTentativa } from '../../server/regras/tentativas'
import { api } from '../api'
import { CapaMateria, Sinal, tomDaMateria } from '../capa'
import { Veio } from '../conexoes'
import { Erro, Esqueleto, useDados } from '../comum'
import { Totais, type Placar } from './Materia'
import type { ListaDeMaterias } from '../estudos'

type Correcao = Omit<NonNullable<Awaited<ReturnType<typeof registrarTentativa>>>, 'questao'> & { rever: Topico | null }

const opcoesDe = (q: Questao): [string, string][] =>
  q.tipo === 'certo_errado'
    ? [['C', 'Certo'], ['E', 'Errado']]
    : (q.alternativas ?? []).map((texto, i) => ['ABCDE'[i], texto])

/** O segundo clique de um clique duplo cairia no botão que apareceu no lugar do primeiro. */
export function ignorarRepetido(evento: MouseEvent) {
  if (evento.detail < 2) return
  evento.preventDefault()
  evento.stopPropagation()
}

const POR_TREINO = 10

function sortear(questoes: Questao[]): Questao[] {
  const resto = [...questoes]
  const sorteadas: Questao[] = []
  while (resto.length && sorteadas.length < POR_TREINO) sorteadas.push(...resto.splice(Math.floor(Math.random() * resto.length), 1))
  return sorteadas
}

/** `rapido`: até dez sorteadas, e o toque já responde. */
export function Responder({ rapido = false }) {
  const { id } = useParams()
  const [busca] = useSearchParams()
  const topico = busca.get('topico')
  const assunto = busca.get('assunto')
  const { dados, erro, recarregar } = useDados(async () => {
    const [todas, materias] = await Promise.all([api<Questao[]>(`/api/materias/${id}/questoes`), api<ListaDeMaterias>('/api/materias')])
    const questoes = topico ? todas.filter((q) => q.topico?.titulo === topico) : assunto ? todas.filter((q) => q.assunto === assunto) : todas
    return { questoes: rapido ? sortear(questoes) : questoes, materia: materias.find((m) => m.id === id)! }
  })

  // o treino ocupa a tela toda, sem o topo; as outras situações dele precisam da margem da página
  const moldura = rapido ? 'pagina' : undefined
  if (erro) return <div className={moldura}><Erro mensagem={erro} tentar={recarregar} /></div>
  if (!dados) return <div className={moldura}><Esqueleto /></div>
  if (dados.questoes.length === 0) {
    return (
      <div className={moldura}>
        <h1>Nada por aqui</h1>
        <p>Nenhuma questão ainda.</p>
        <p className="acoes">
          <Link className="botao principal" to={`/materias/${id}/questoes/nova`}>Nova questão</Link>
          <Link className="botao" to={`/materias/${id}`}>Voltar</Link>
        </p>
      </div>
    )
  }
  const rodada = <Rodada {...dados} rapido={rapido} daTrilha={topico !== null} />
  return rapido ? <div className="tela-treino" style={tomDaMateria(dados.materia)}>{rodada}</div> : rodada
}

function Rodada({ questoes, materia, rapido, daTrilha }: { questoes: Questao[]; materia: ListaDeMaterias[number]; rapido: boolean; daTrilha: boolean }) {
  const voltar = daTrilha ? `/estudos/${materia.estudoId}/trilha` : `/materias/${materia.id}`
  const [rever, setRever] = useState<Topico[]>([])
  const materiaId = materia.id
  const [indice, setIndice] = useState(0)
  const [escolha, setEscolha] = useState<string | null>(null)
  const [correcao, setCorrecao] = useState<Correcao>()
  const [placar, setPlacar] = useState<Placar>({ acertos: 0, erros: 0, emBranco: 0 })
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const ocupado = useRef(false)
  // o mesmo id no reenvio impede gravar a resposta duas vezes
  const idDaTentativa = useRef(crypto.randomUUID())
  const foco = useRef<HTMLHeadingElement>(null)
  const alerta = useRef<HTMLParagraphElement>(null)
  const questao = questoes[indice]

  // correção, próxima questão e placar recebem o foco; a primeira questão não
  useEffect(() => foco.current?.focus(), [indice, correcao])
  // os botões desativados perdem o foco; devolve ao erro para quem usa teclado
  useEffect(() => alerta.current?.focus(), [erro])

  async function gravar(resposta: string | null) {
    // o ref trava o segundo clique antes de o estado atualizar
    if (ocupado.current) return
    ocupado.current = true
    setEnviando(true)
    setErro('')
    try {
      const r = await api<Correcao>(`/api/questoes/${questao.id}/tentativas`, { corpo: { resposta, id: idDaTentativa.current } })
      const campo = r.acertou === null ? 'emBranco' : r.acertou ? 'acertos' : 'erros'
      setPlacar((p) => ({ ...p, [campo]: p[campo] + 1 }))
      setCorrecao(r)
      if (r.rever) setRever((l) => (l.some((t) => t.titulo === r.rever!.titulo) ? l : [...l, r.rever!]))
    } catch (e) {
      setErro((e as Error).message)
    }
    ocupado.current = false
    setEnviando(false)
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (escolha !== null) void gravar(escolha)
  }

  function proxima() {
    idDaTentativa.current = crypto.randomUUID()
    setIndice(indice + 1)
    setEscolha(null)
    setCorrecao(undefined)
    setErro('')
  }

  if (!questao) {
    return (
      <div className="rodada fim">
        <h1 ref={foco} tabIndex={-1}>Terminou</h1>
        <Totais {...placar} />
        {rever.length > 0 && (
          <section className="para-rever">
            <h2>Para rever</h2>
            <ul className="fichas">{rever.map((t) => <li key={t.titulo}><LinkDoTopico topico={t} materia={materiaId}><b>{t.titulo}</b></LinkDoTopico></li>)}</ul>
          </section>
        )}
        <Link className="botao principal" to={voltar}>{daTrilha ? 'Voltar à trilha' : 'Voltar à matéria'}</Link>
      </div>
    )
  }

  const opcoes = opcoesDe(questao)
  const varias = questao.tipo === 'multipla'
  const nomeDe = (letra: string) => questao.tipo === 'certo_errado' ? opcoes.find(([l]) => l === letra)![1] : letra

  return (
    <div className={rapido ? `rodada rapida${varias ? ' varias' : ''}` : 'rodada'} style={tomDaMateria(materia)} onClickCapture={ignorarRepetido}>
      <nav className="alto"><span>{materia.nome}</span><Link to={voltar}>Sair</Link></nav>
      <div className="trilha" aria-hidden="true">
        {questoes.map((q, i) => <span key={q.id} className={i < indice || (i === indice && correcao) ? 'feita' : i === indice ? 'atual' : ''} />)}
      </div>
      <h1 ref={indice > 0 && !correcao ? foco : undefined} tabIndex={-1}>Questão {indice + 1} de {questoes.length}</h1>
      <p className="enunciado" id="enunciado">{questao.enunciado}</p>
      {questao.fonte && <p><small>Fonte: {questao.fonte}</small></p>}
      <Veio origem={questao.origem} escrito />

      {rapido && !varias && <div className="fundo-da-materia" aria-hidden="true"><CapaMateria materia={{ ...materia, certas: 0 }} /></div>}
      {rapido && varias && (
        <div className="lista-de-opcoes">
          {opcoes.map(([letra, texto]) => (
            <button key={letra} type="button" disabled={enviando || !!correcao} onClick={() => void gravar(letra)}
              className={correcao?.gabarito === letra ? 'certa' : correcao?.resposta === letra ? 'errada' : undefined}>
              <strong>{letra}</strong><span>{texto}{correcao?.gabarito === letra && <span className="so-leitor"> (gabarito)</span>}{correcao?.resposta === letra && <span className="so-leitor"> (sua resposta)</span>}</span>
              {correcao?.gabarito === letra ? <Sinal certo /> : correcao?.resposta === letra && <Sinal certo={false} />}
            </button>
          ))}
          {!correcao && <button type="button" className="nao-sei" disabled={enviando} onClick={() => void gravar(null)}>Não sei</button>}
        </div>
      )}
      {rapido && !varias && !correcao && (
        <div className="duelo">
          {opcoes.map(([letra, texto]) => (
            <button key={letra} type="button" className={letra === 'C' ? 'azul' : 'vermelho'} disabled={enviando} onClick={() => void gravar(letra)}><Sinal certo={letra === 'C'} />{texto}</button>
          ))}
          <button type="button" className="nao-sei" disabled={enviando} onClick={() => void gravar(null)}>Não sei</button>
        </div>
      )}
      {!rapido && <form onSubmit={enviar} key={questao.id}>
        <fieldset aria-describedby="enunciado" disabled={enviando || !!correcao}>
          <legend>Sua resposta</legend>
          {opcoes.map(([letra, texto]) => (
            <label key={letra} className={`opcao cartao${correcao?.gabarito === letra ? ' certa' : correcao?.resposta === letra ? ' errada' : ''}`}>
              <input type="radio" name="resposta" required checked={escolha === letra} onChange={() => setEscolha(letra)} />
              <span>
                {questao.tipo === 'certo_errado' && <Sinal certo={letra === 'C'} />}
                {questao.tipo === 'multipla' && <strong>{letra}) </strong>}
                {texto}
                {correcao?.resposta === letra && <em> (sua resposta)</em>}
                {correcao?.gabarito === letra && <em> (gabarito)</em>}
              </span>
            </label>
          ))}
        </fieldset>
        {!correcao && (
          <p className="acoes">
            <button className="principal" disabled={enviando}>Responder</button>
            <button type="button" disabled={enviando} onClick={() => void gravar(null)}>Pular</button>
          </p>
        )}
      </form>}
      {erro && <p role="alert" className="erro" ref={alerta} tabIndex={-1}>{erro}</p>}

      {/* sempre no HTML para o leitor de tela anunciar o que entrar aqui */}
      <div role="status">
        {correcao && (
          <>
            <h2 ref={foco} tabIndex={-1} className={correcao.acertou ? 'certa' : correcao.acertou === false ? 'errada' : ''}>
              <strong>{correcao.acertou === null ? 'Em branco' : correcao.acertou ? 'Acertou' : 'Errou'}</strong> Gabarito: {questao.tipo === 'certo_errado' && <Sinal certo={correcao.gabarito === 'C'} />} {nomeDe(correcao.gabarito)}.
            </h2>
            {correcao.explicacao && <p className="enunciado">{correcao.explicacao}</p>}
            {/* em outra aba: sair daqui perderia a rodada */}
            {correcao.rever?.leitura && <p>Para rever: <LinkDoTopico topico={correcao.rever} materia={materiaId} fora>{correcao.rever.titulo}</LinkDoTopico></p>}
          </>
        )}
      </div>
      {correcao && (
        <button type="button" className="principal" onClick={proxima}>
          {indice + 1 === questoes.length ? 'Terminar' : 'Próxima'}
        </button>
      )}
    </div>
  )
}

function LinkDoTopico({ topico: { titulo, leitura }, materia, fora, children }: { topico: Topico; materia: string; fora?: boolean; children: ReactNode }) {
  const para = leitura?.tipo === 'material' ? `/materiais/${leitura.id}${leitura.pagina ? `?pagina=${leitura.pagina}` : ''}` : leitura ? `/materias/${materia}/ler/${leitura.id}` : `/materias/${materia}/responder?topico=${encodeURIComponent(titulo)}`
  return <Link to={para} target={fora ? '_blank' : undefined}>{children}</Link>
}
