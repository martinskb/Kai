import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { letrasDe, perguntaDe, semResposta, type Rascunho } from '../../rascunho'
import type { Gabaritos } from '../../server/leitor'
import type { App } from '../../apps'
import { api } from '../api'
import { Sinal } from '../capa'
import { Veio } from '../conexoes'
import { Erro, Esqueleto, useDados } from '../comum'
import { doMaterial, Mais } from '../opcoes'
import { abrirPdf, desenharPagina, type Pdf } from '../pdf'
import { abertos, enviarPdf } from './Importar'

type Material = { id: string; estudoId: string; titulo: string; rascunhos: Rascunho[]; origem: App | null }

const MOTIVOS = {
  texto: 'O texto não bate com o PDF. Compare com a página.',
  escaneado: 'Página escaneada: a leitura pode trocar palavras. Compare com a página.',
  figura: 'Depende de uma figura, que não foi copiada.',
  trecho: 'Não achei no PDF a frase que sustenta esta questão. Compare com a página.',
  resposta: 'Respondendo de novo, a IA chegou a outra resposta. Confira antes de aprovar.',
}
const pronta = (r: Rascunho) => !r.duvida && !semResposta(r) && (r.tipo === 'certo_errado' || (r.alternativas.length >= 2 && r.alternativas.length <= 5 && r.alternativas.every((a) => a.trim())))
const questoes = (n: number) => (n === 1 ? '1 questão' : `${n} questões`)

export function Conferir() {
  const { id } = useParams()
  const { dados, erro, recarregar } = useDados(() => api<Material>(`/api/materiais/${id}`))
  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  if (!dados) return <Esqueleto />
  return dados.rascunhos.length === 0 ? <Guardado material={dados} /> : <Lista material={dados} />
}

function Guardado({ material }: { material: Material }) {
  const irPara = useNavigate()
  return (
    <>
      <div className="titulo-e-selo">
        <h1 className="nome">{material.titulo}</h1>
        <Mais {...doMaterial({ ...material, faltam: 0 }, () => void irPara(`/estudos/${material.estudoId}`, { replace: true }))} />
      </div>
      <Veio origem={material.origem} escrito />
      <p>Nada para conferir. As questões aprovadas ficam nas matérias, mesmo se você apagar este material.</p>
      <p className="acoes"><Link className="botao principal" to={`/estudos/${material.estudoId}`}>Voltar ao estudo</Link></p>
    </>
  )
}

function Lista({ material }: { material: Material }) {
  const { anuladas = 0, faltando = [] }: { anuladas?: number; faltando?: number[] } = useLocation().state ?? {}
  const [rascunhos, setRascunhos] = useState(material.rascunhos)
  const [aprovadas, setAprovadas] = useState(0)
  const [pdf, setPdf] = useState<Pdf | undefined>(abertos.get(material.id))
  const [provas, setProvas] = useState<Gabaritos>([])
  const [aberta, setAberta] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState('')
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')

  /** Só muda a tela depois que o servidor aceitou. */
  async function fazer(passo: string, acao: () => Promise<void>) {
    setErro('')
    setAviso('')
    setOcupado(passo)
    try { await acao() } catch (e) { setErro((e as Error).message) }
    setOcupado('')
  }
  const gravar = async (novos: Rascunho[]) => {
    await api(`/api/materiais/${material.id}`, { metodo: 'PUT', corpo: { rascunhos: novos } })
    setRascunhos(novos)
  }
  const aprovar = async (ids: string[]) => {
    const r = await api<{ rascunhos: Rascunho[] }>(`/api/materiais/${material.id}/aprovar`, { corpo: { ids } })
    setRascunhos(r.rascunhos)
    setAprovadas((n) => n + ids.length)
  }
  /** Depois de resolver uma, abre a próxima da lista. */
  const seguinte = (r: Rascunho) => {
    const lista = ordenadas.filter((x) => !pronta(x) || x.id === r.id)
    setAberta(lista[lista.findIndex((x) => x.id === r.id) + 1]?.id ?? null)
  }

  function juntar(prova: Gabaritos[number]) {
    const respostas = new Map(prova.respostas.map((x) => [x.numero, x.resposta]))
    const anuladasAgora = rascunhos.filter((r) => r.numero !== null && respostas.get(r.numero) === 'ANULADA').length
    let achadas = 0
    const novos = rascunhos.flatMap((r) => {
      const resposta = r.numero === null ? undefined : respostas.get(r.numero)
      if (resposta === 'ANULADA') return []
      if (!resposta || !letrasDe(r).includes(resposta)) return [r]
      achadas++
      return [{ ...r, gabarito: resposta }]
    })
    void fazer('Juntando o gabarito…', async () => {
      if (achadas + anuladasAgora === 0) throw new Error('Nenhuma resposta deste gabarito combina com as questões.')
      await gravar(novos)
      setProvas([])
      setAviso(`Gabarito em ${questoes(achadas)}.${anuladasAgora ? ` ${questoes(anuladasAgora)} de fora por anulação.` : ''}`)
    })
  }

  function lerGabarito(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    evento.target.value = ''
    if (!arquivo) return
    void fazer('Lendo o gabarito…', async () => {
      const lidas = await enviarPdf<Gabaritos>(arquivo, await abrirPdf(arquivo), 'gabarito')
      if (lidas.length === 0) throw new Error('Não achei respostas neste PDF.')
      setProvas(lidas)
    })
  }

  function reabrir(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    evento.target.value = ''
    if (arquivo) void fazer('Abrindo o PDF…', async () => { const p = await abrirPdf(arquivo); abertos.set(material.id, p); setPdf(p) })
  }

  if (rascunhos.length === 0) {
    return (
      <>
        <h1>Tudo conferido</h1>
        <p>{aprovadas === 0 ? 'Nenhuma questão foi aprovada.' : `${questoes(aprovadas)} já ${aprovadas === 1 ? 'está' : 'estão'} nas suas matérias.`}</p>
        <p className="acoes"><Link className="botao principal" to={`/estudos/${material.estudoId}`}>Ir estudar</Link><Link className="botao" to={`/importar?estudo=${material.estudoId}`}>Enviar outro PDF</Link></p>
      </>
    )
  }

  const criadas = rascunhos.some((r) => r.explicacao !== undefined)
  const prontas = rascunhos.filter(pronta)
  const ordenadas = [...rascunhos.filter((r) => !pronta(r)), ...prontas]
  const semGabarito = rascunhos.filter(semResposta).length
  const materias = [...new Set(rascunhos.map((r) => r.materia))]
  return (
    <>
      <h1 className="nome">{material.titulo}</h1>
      <Veio origem={material.origem} escrito />
      <p>
        {questoes(rascunhos.length)} para conferir.
        {semGabarito > 0 && ` ${semGabarito} sem resposta.`}
        {anuladas > 0 && ` ${questoes(anuladas)} de fora por anulação.`}
      </p>
      {criadas && <p className="aviso">{rascunhos.some((r) => r.pagina) ? 'Criadas por IA a partir do PDF.' : 'Criadas por IA a partir das suas questões, sem um texto para comparar.'} Leia antes de aprovar: ela pode errar.</p>}
      {faltando.length > 0 && <p className="motivo">Não consegui copiar {faltando.length === 1 ? 'a questão' : 'as questões'} {faltando.join(', ')}. Se {faltando.length === 1 ? 'ela existir' : 'existirem'} na prova, crie à mão.</p>}
      <p className="acoes">
        {prontas.length > 0 && <button type="button" className="principal" disabled={!!ocupado} onClick={() => void fazer('Aprovando…', () => aprovar(prontas.map((r) => r.id)))}>Aprovar {prontas.length === 1 ? 'a pronta' : `as ${prontas.length} prontas`}</button>}
        {semGabarito > 0 && !criadas && <label className="botao arquivo" aria-disabled={!!ocupado}>Enviar gabarito<input type="file" accept="application/pdf" className="so-leitor" disabled={!!ocupado} onChange={lerGabarito} /></label>}
        {!pdf && rascunhos.some((r) => r.pagina) && <label className="botao arquivo" aria-disabled={!!ocupado}>Abrir o PDF para comparar<input type="file" accept="application/pdf" className="so-leitor" disabled={!!ocupado} onChange={reabrir} /></label>}
      </p>
      <p role="status" className={ocupado ? 'lendo-pdf' : undefined}>{ocupado || aviso}</p>
      {erro && <p role="alert" className="erro">{erro}</p>}

      {provas.length > 0 && (
        <section className="achado">
          <h2>{provas.length === 1 ? 'Este é o gabarito?' : 'Qual é a sua prova?'}</h2>
          <ul className="lista">
            {provas.map((p, i) => (
              <li key={i}>
                <span className="resumida">{p.nome || 'Gabarito'}<br /><small>{p.respostas.slice(0, 5).map((r) => `${r.numero} ${r.resposta === 'ANULADA' ? 'anulada' : r.resposta === 'SEM' ? '?' : r.resposta}`).join(', ')}…</small></span>
                <button type="button" disabled={!!ocupado} onClick={() => juntar(p)}>Usar</button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setProvas([])}>Cancelar</button>
        </section>
      )}

      <h2>Matérias</h2>
      {materias.map((nome) => (
        <NomeDaMateria key={nome} nome={nome} quantas={rascunhos.filter((r) => r.materia === nome).length} ocupado={!!ocupado}
          trocar={(novo) => void fazer('Guardando…', () => gravar(rascunhos.map((r) => (r.materia === nome ? { ...r, materia: novo } : r))))} />
      ))}

      <h2>Questões</h2>
      <ul className="lista conferir">
        {ordenadas.map((r, i) => (
          <li key={r.id}>
            <details open={aberta === r.id}>
              <summary onClick={(e) => { e.preventDefault(); setAberta(aberta === r.id ? null : r.id) }}>
                <b>{r.numero ?? i + 1}</b>
                <span className="resumida">{perguntaDe(r.enunciado)}</span>
                <small className={pronta(r) ? undefined : 'pendente'}>{pronta(r) ? 'pronta' : r.duvida ? 'conferir' : semResposta(r) ? 'sem resposta' : 'conferir'}</small>
              </summary>
              {aberta === r.id && (
                <Cartao rascunho={r} pdf={pdf} ocupado={!!ocupado}
                  aprovar={(novo) => void fazer('Aprovando…', async () => {
                    await gravar(rascunhos.map((x) => (x.id === r.id ? novo : x)))
                    seguinte(r)
                    await aprovar([r.id])
                  })}
                  descartar={() => void fazer('Descartando…', async () => { seguinte(r); await gravar(rascunhos.filter((x) => x.id !== r.id)) })} />
              )}
            </details>
          </li>
        ))}
      </ul>
    </>
  )
}

function NomeDaMateria({ nome, quantas, ocupado, trocar }: { nome: string; quantas: number; ocupado: boolean; trocar: (nome: string) => void }) {
  const [texto, setTexto] = useState(nome)
  const mudou = texto.trim() !== '' && texto.trim() !== nome
  return (
    <form className="linha acoes materia-lida" onSubmit={(e) => { e.preventDefault(); if (mudou) trocar(texto.trim()) }}>
      <input aria-label={`Matéria de ${questoes(quantas)}`} maxLength={80} value={texto} onChange={(e) => setTexto(e.target.value)} />
      {mudou ? <button disabled={ocupado}>Trocar</button> : <small>{questoes(quantas)}</small>}
    </form>
  )
}

function Cartao({ rascunho: r, pdf, ocupado, aprovar, descartar }: {
  rascunho: Rascunho; pdf?: Pdf; ocupado: boolean; aprovar: (r: Rascunho) => void; descartar: () => void
}) {
  const [enunciado, setEnunciado] = useState(r.enunciado)
  const [alternativas, setAlternativas] = useState(r.alternativas)
  const [gabarito, setGabarito] = useState(semResposta(r) ? null : r.gabarito)
  const [explicacao, setExplicacao] = useState(r.explicacao)
  return (
    <form className="cartao-lido" onSubmit={(e) => { e.preventDefault(); aprovar({ ...r, enunciado, alternativas, gabarito, explicacao, duvida: null }) }}>
      {r.duvida && <p className="motivo">{MOTIVOS[r.duvida]}</p>}
      {pdf && r.pagina && <Pagina pdf={pdf} numero={r.pagina} aberta={!!r.duvida} />}
      <textarea aria-label="Enunciado" required rows={Math.min(14, Math.ceil(enunciado.length / 42) + 1)} value={enunciado} onChange={(e) => setEnunciado(e.target.value)} />
      {alternativas.map((a, i) => (
        <label key={i} className="alternativa-lida">
          <b>{'ABCDEFGHIJ'[i]}</b>
          <textarea required rows={Math.ceil(a.length / 40) || 1} value={a} onChange={(e) => setAlternativas(alternativas.map((x, j) => (j === i ? e.target.value : x)))} />
        </label>
      ))}
      <fieldset className="respostas">
        <legend>Resposta certa</legend>
        {letrasDe({ ...r, alternativas }).map((letra) => (
          <label key={letra} className="cartao opcao">
            <input type="radio" name={`gabarito-${r.id}`} required checked={gabarito === letra} onChange={() => setGabarito(letra)} />
            {r.tipo === 'certo_errado' ? <><Sinal certo={letra === 'C'} />{letra === 'C' ? 'Certo' : 'Errado'}</> : letra}
          </label>
        ))}
      </fieldset>
      {r.fonte && <p className="aviso">Fonte: {r.fonte}</p>}
      {explicacao !== undefined && <label>Explicação<textarea rows={Math.min(10, Math.ceil(explicacao.length / 42) + 2)} maxLength={5000} value={explicacao} onChange={(e) => setExplicacao(e.target.value)} /></label>}
      <p className="acoes">
        <button className="principal" disabled={ocupado}>Aprovar</button>
        <button type="button" disabled={ocupado} onClick={descartar}>Descartar</button>
      </p>
    </form>
  )
}

function Pagina({ pdf, numero, aberta }: { pdf: Pdf; numero: number; aberta: boolean }) {
  const [vendo, setVendo] = useState(aberta)
  const [falhou, setFalhou] = useState(false)
  const tela = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!vendo) return
    const parar = new AbortController()
    desenharPagina(pdf, numero, tela.current!, parar.signal).catch(() => { if (!parar.signal.aborted) setFalhou(true) })
    return () => parar.abort()
  }, [vendo])
  return (
    <div className="pagina-do-pdf">
      <button type="button" aria-expanded={vendo} onClick={() => setVendo(!vendo)}>{vendo ? 'Esconder' : 'Ver'} a página {numero}</button>
      {vendo && (falhou ? <p>Não consegui desenhar esta página.</p> : <div className="folha"><canvas ref={tela} role="img" aria-label={`Página ${numero} do PDF`} /></div>)}
    </div>
  )
}
