import { useRef, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router'
import type { resumoDaPessoa } from '../../server/regras/perfil'
import { api } from '../api'
import { Erro, useDados } from '../comum'
import { Simbolo, useConexoes } from '../conexoes'
import { reduzir } from '../imagem'
import { ComoInstalar, useInstalar } from '../instalar'
import { CapaMateria } from '../capa'
import { Avatar } from '../marca'
import { escreverTom, type Tom } from '../../tons'
import { refazerAnterior } from '../historico'
import { Roda } from '../roda'
import { vestir } from '../tom'
import type { ListaDeMaterias } from '../estudos'

export function Perfil({ usuario, admin, foto, trocarFoto, tom, aoTrocarTom, sair, erroAoSair }: {
  usuario: string; admin: boolean; foto: string | null; trocarFoto: (foto: string | null) => void; tom: Tom; aoTrocarTom: () => void; sair: () => void; erroAoSair: string
}) {
  const { dados, erro, recarregar } = useDados(() => Promise.all([
    api<Awaited<ReturnType<typeof resumoDaPessoa>>>('/api/perfil'),
    api<ListaDeMaterias>('/api/materias'),
  ]), 'perfil')
  const [erroDaFoto, setErroDaFoto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const { modo, instalar } = useInstalar()
  const { dados: conectados = [] } = useConexoes()
  const [ajuda, setAjuda] = useState(false)
  const seletor = useRef<HTMLInputElement>(null)

  async function gravar(pedido: () => Promise<{ imagem: string | null }>) {
    setErroDaFoto('')
    setEnviando(true)
    try {
      trocarFoto((await pedido()).imagem)
    } catch (e) {
      setErroDaFoto((e as Error).message)
    }
    setEnviando(false)
  }

  function escolher(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    evento.target.value = '' // permite escolher o mesmo arquivo de novo
    if (!arquivo) return
    void gravar(async () => {
      const imagem = await reduzir(arquivo, 256, 256)
      return api('/api/perfil/foto', { metodo: 'PUT', corpo: { imagem } })
    })
  }

  const [paleta, setPaleta] = useState(false)
  const [erroDaCor, setErroDaCor] = useState('')
  const guardada = useRef(tom)
  // um pedido por vez, na ordem: a última cor escolhida é a que fica
  const fila = useRef(Promise.resolve())
  function pintar(nova: Tom) {
    setErroDaCor('')
    fila.current = fila.current.then(async () => {
      try {
        await api('/api/perfil/tom', { metodo: 'PUT', corpo: { tom: escreverTom(nova) } })
        guardada.current = nova
        await refazerAnterior()
        aoTrocarTom()
      } catch (e) {
        vestir(guardada.current)
        setErroDaCor((e as Error).message)
      }
    })
  }

  const resumo = dados?.[0]
  const estudando = (dados?.[1] ?? []).filter((m) => m.respondidas > 0 && m.respondidas < m.totalQuestoes)
  return (
    <>
      <section className="pessoa">
        <input ref={seletor} type="file" accept="image/*" hidden onChange={escolher} />
        <button type="button" className="trocar-foto" disabled={enviando} aria-label={foto ? 'Trocar foto' : 'Adicionar foto'} onClick={() => seletor.current?.click()}><Avatar foto={foto} usuario={usuario} /></button>
        <div>
          <h1 className="nome">{usuario}</h1>
          {resumo && <p className="aviso">{resumo.respostas === 0 ? 'Ainda sem respostas' : `${resumo.dias === 1 ? '1 dia' : `${resumo.dias} dias`} de estudo, ${Math.round((resumo.acertos / resumo.respostas) * 100)}% de acerto`}</p>}
          {foto && <button type="button" className="discreto" disabled={enviando} onClick={() => void gravar(() => api('/api/perfil/foto', { metodo: 'DELETE' }))}>Tirar foto</button>}
          {erroDaFoto && <p role="alert" className="erro">{erroDaFoto}</p>}
        </div>
      </section>
      {erro && <Erro mensagem={erro} tentar={recarregar} />}
      <div className="ajustes">
        <ul className="fichas">
          <li className="cor">
            <button type="button" aria-expanded={paleta} onClick={() => setPaleta(!paleta)}><b>Cor</b><i className="amostra" /></button>
            {paleta && <div className="paleta"><Roda tom={guardada.current} aoEscolher={pintar} />{erroDaCor && <p role="alert" className="erro">{erroDaCor}</p>}</div>}
          </li>
          <li><Link to="/perfil/cronograma"><b>Cronograma</b></Link></li>
          <li><Link to="/perfil/assistentes"><b>Assistentes</b>{conectados.map((c) => <Simbolo key={c.app} app={c.app} />)}</Link></li>
        </ul>
        <ul className="fichas">
          {admin && <li><Link to="/pessoas"><b>Pessoas</b></Link></li>}
          <li><Link to="/senha"><b>Trocar senha</b></Link></li>
          {modo !== 'nada' && <li><button type="button" onClick={() => modo === 'botao' ? void instalar() : setAjuda(true)}><b>Instalar o app</b></button></li>}
          <li><button type="button" onClick={sair}><b>Sair</b></button></li>
        </ul>
        {estudando.length > 0 && (
          <section>
            <h2>Em andamento</h2>
            <ul className="fichas">
              {estudando.slice(0, 5).map((m) => <li key={m.id}><Link to={`/materias/${m.id}`}><CapaMateria materia={m} /><b>{m.nome}</b><small>{m.respondidas} de {m.totalQuestoes}</small></Link></li>)}
            </ul>
          </section>
        )}
      </div>
      {erroAoSair && <p role="alert" className="erro">{erroAoSair}</p>}
      {ajuda && <ComoInstalar modo={modo} />}
    </>
  )
}
