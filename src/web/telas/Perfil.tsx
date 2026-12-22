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
import { Icone } from '../menu'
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

  const [paleta, setPaleta] = useState(() => matchMedia('(min-width: 56rem)').matches)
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
        <section>
          <h2>Estudo</h2>
          <ul className="fichas">
            <li><Link to="/perfil/cronograma"><Icone d="M3 3h3V1h2v2h4V1h2v2h3v15H3zM5 8v8h10V8z" /><b>Cronograma</b></Link></li>
            <li><Link to="/perfil/assistentes"><Icone d="M9 1h2v3h5v12H4V4h5zM7 8v3h2V8zm4 0v3h2V8zM1 8h2v5H1zm16 0h2v5h-2z" /><b>Assistentes</b>{conectados.map((c) => <Simbolo key={c.app} app={c.app} />)}</Link></li>
          </ul>
        </section>
        <section>
          <h2>Aparência</h2>
          <ul className="fichas">
            <li className="cor">
              <button type="button" aria-expanded={paleta} onClick={() => setPaleta(!paleta)}><Icone d="M2 2h7v7H2zm9 0h7v7h-7zM2 11h7v7H2zm9 0h7v7h-7z" /><b>Cor</b><i className="amostra" /></button>
              {paleta && <div className="paleta"><Roda tom={guardada.current} aoEscolher={pintar} />{erroDaCor && <p role="alert" className="erro">{erroDaCor}</p>}</div>}
            </li>
            {modo !== 'nada' && <li><button type="button" onClick={() => modo === 'botao' ? void instalar() : setAjuda(true)}><Icone d="M9 2h2v8h4l-5 5-5-5h4zM3 16h14v2H3z" /><b>Instalar o app</b></button></li>}
          </ul>
        </section>
        <section>
          <h2>Conta</h2>
          <ul className="fichas">
            {admin && <li><Link to="/pessoas"><Icone d="M4 3h6v6H4zM1 11h12v6H1zM12 4h5v5h-5zM15 11h4v6h-4z" /><b>Pessoas</b></Link></li>}
            <li><Link to="/senha"><Icone d="M5 9V2h10v7h2v9H3V9zm2 0h6V4H7z" /><b>Trocar senha</b></Link></li>
            <li><button type="button" onClick={sair}><Icone d="M2 2h9v4H9V4H4v12h5v-2h2v4H2zM13 5l5 5-5 5v-4H7V9h6z" /><b>Sair</b></button></li>
          </ul>
        </section>
        {estudando.length > 0 && (
          <section className="em-andamento">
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
