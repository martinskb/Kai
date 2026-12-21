import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import type { NovaQuestao, Questao } from '../../server/regras/questoes'
import { api } from '../api'
import { Carregando, Erro, NaoEncontrado, useDados } from '../comum'

const LETRAS = ['A', 'B', 'C', 'D', 'E']

export function EditarQuestao() {
  const { id, questaoId } = useParams()
  const { dados, erro, recarregar } = useDados(() => api<Questao[]>(`/api/materias/${id}/questoes`))

  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  if (!dados) return <Carregando />
  const questao = dados.find((q) => q.id === questaoId)
  if (questaoId && !questao) return <NaoEncontrado texto="Questão não encontrada." />
  return <Formulario materiaId={id!} questao={questao} />
}

function Formulario({ materiaId, questao }: { materiaId: string; questao?: Questao }) {
  const navegar = useNavigate()
  const [tipo, setTipo] = useState<NovaQuestao['tipo']>(questao?.tipo ?? 'certo_errado')
  const [enunciado, setEnunciado] = useState(questao?.enunciado ?? '')
  const [alternativas, setAlternativas] = useState(() =>
    (questao?.alternativas ?? ['', '']).map((texto, chave) => ({ chave, texto })))
  const [certoErrado, setCertoErrado] = useState(questao?.tipo === 'certo_errado' ? questao.gabarito : '')
  // o gabarito segue a alternativa, não a letra, quando outra é removida
  const [correta, setCorreta] = useState<number | null>(() =>
    questao?.tipo === 'multipla' ? LETRAS.indexOf(questao.gabarito) : null)
  const [explicacao, setExplicacao] = useState(questao?.explicacao ?? '')
  const [fonte, setFonte] = useState(questao?.fonte ?? '')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const proximaChave = useRef(alternativas.length)
  const nova = useRef<number | null>(null)
  const botaoAdicionar = useRef<HTMLButtonElement>(null)

  function adicionar() {
    const chave = proximaChave.current++
    nova.current = chave
    setAlternativas([...alternativas, { chave, texto: '' }])
  }

  function remover(chave: number) {
    setAlternativas(alternativas.filter((a) => a.chave !== chave))
    if (correta === chave) setCorreta(null)
    // o botão focado some; com 5 alternativas o "adicionar" só volta depois de desenhar
    setTimeout(() => botaoAdicionar.current?.focus())
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault()
    setErro('')
    setEnviando(true)
    const comum = { enunciado, explicacao: explicacao.trim() || undefined, fonte: fonte.trim() || undefined }
    const corpo = tipo === 'certo_errado'
      ? { tipo, ...comum, gabarito: certoErrado }
      : {
        tipo, ...comum,
        alternativas: alternativas.map((a) => a.texto),
        gabarito: LETRAS[alternativas.findIndex((a) => a.chave === correta)],
      }
    try {
      if (questao) await api(`/api/questoes/${questao.id}`, { metodo: 'PUT', corpo })
      else await api(`/api/materias/${materiaId}/questoes`, { corpo })
      navegar(`/materias/${materiaId}`)
    } catch (e) {
      setErro((e as Error).message)
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={salvar}>
      <h1>{questao ? 'Editar questão' : 'Nova questão'}</h1>

      <label htmlFor="tipo">Tipo</label>
      <select id="tipo" disabled={!!questao} value={tipo} onChange={(e) => setTipo(e.target.value as NovaQuestao['tipo'])}>
        <option value="certo_errado">Certo ou errado</option>
        <option value="multipla">Múltipla escolha</option>
      </select>

      <label htmlFor="enunciado">Enunciado</label>
      <textarea id="enunciado" required rows={6} value={enunciado} onChange={(e) => setEnunciado(e.target.value)} />

      {questao && <p className="aviso">Mudar o gabarito{tipo === 'multipla' && ' ou a ordem das alternativas'} recalcula o histórico de acertos e erros.</p>}

      {tipo === 'certo_errado' ? (
        <fieldset>
          <legend>Gabarito</legend>
          {[['C', 'Certo'], ['E', 'Errado']].map(([letra, nome]) => (
            <label key={letra} className="opcao">
              <input type="radio" name="gabarito" required checked={certoErrado === letra} onChange={() => setCertoErrado(letra)} />
              {nome}
            </label>
          ))}
        </fieldset>
      ) : (
        <fieldset>
          <legend>Alternativas (marque a correta)</legend>
          {alternativas.map((a, i) => (
            <div key={a.chave} className="alternativa">
              <label className="opcao">
                <input type="radio" name="gabarito" required aria-label={`Alternativa ${LETRAS[i]} é a correta`}
                  checked={correta === a.chave} onChange={() => setCorreta(a.chave)} />
                {LETRAS[i]}
              </label>
              <textarea rows={2} required aria-label={`Texto da alternativa ${LETRAS[i]}`} autoFocus={nova.current === a.chave}
                value={a.texto} onChange={(e) => setAlternativas(alternativas.map((x) => x.chave === a.chave ? { ...x, texto: e.target.value } : x))} />
              {alternativas.length > 2 && (
                <button type="button" onClick={() => remover(a.chave)} aria-label={`Remover alternativa ${LETRAS[i]}`}>Remover</button>
              )}
            </div>
          ))}
          {alternativas.length < 5 && <button type="button" ref={botaoAdicionar} onClick={adicionar}>Adicionar alternativa</button>}
        </fieldset>
      )}

      <label htmlFor="explicacao">Explicação (opcional)</label>
      <textarea id="explicacao" rows={4} value={explicacao} onChange={(e) => setExplicacao(e.target.value)} />
      <label htmlFor="fonte">Fonte (opcional)</label>
      <input id="fonte" value={fonte} onChange={(e) => setFonte(e.target.value)} />

      {erro && <p role="alert" className="erro">{erro}</p>}
      <p className="acoes">
        <button className="principal" disabled={enviando}>Salvar</button>
        <Link className="botao" to={`/materias/${materiaId}`}>Cancelar</Link>
      </p>
    </form>
  )
}
