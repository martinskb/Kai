import { useRef, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router'
import type { resumoDaPessoa } from '../../server/regras/perfil'
import { api } from '../api'
import { Erro, Esqueleto, useDados } from '../comum'
import { Assistentes } from '../conexoes'
import { reduzir } from '../imagem'
import { ComoInstalar, useInstalar } from '../instalar'
import { Capa, progresso, tempo, type Livro } from '../livro'
import { CapaMateria } from '../capa'
import { Avatar } from '../marca'
import type { ListaDeMaterias } from '../estudos'

export function Perfil({ usuario, admin, foto, trocarFoto, sair, erroAoSair }: {
  usuario: string; admin: boolean; foto: string | null; trocarFoto: (foto: string | null) => void; sair: () => void; erroAoSair: string
}) {
  const { dados, erro, recarregar } = useDados(() => Promise.all([
    api<Awaited<ReturnType<typeof resumoDaPessoa>>>('/api/perfil'),
    api<ListaDeMaterias>('/api/materias'),
    api<Livro[]>('/api/livros'),
  ]), 'perfil')
  const [erroDaFoto, setErroDaFoto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const { modo, instalar } = useInstalar()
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

  return (
    <>
      <section className="pessoa">
        <Avatar foto={foto} usuario={usuario} />
        <div>
          <h1 className="nome">{usuario}</h1>
          <input ref={seletor} type="file" accept="image/*" hidden onChange={escolher} />
          <p className="acoes">
            <button type="button" disabled={enviando} onClick={() => seletor.current?.click()}>{foto ? 'Trocar foto' : 'Adicionar foto'}</button>
            {foto && <button type="button" disabled={enviando} onClick={() => void gravar(() => api('/api/perfil/foto', { metodo: 'DELETE' }))}>Remover foto</button>}
          </p>
          {erroDaFoto && <p role="alert" className="erro">{erroDaFoto}</p>}
        </div>
      </section>

      {erro ? <Erro mensagem={erro} tentar={recarregar} /> : !dados ? <Esqueleto /> : <><Progresso resumo={dados[0]} materias={dados[1]} /><Leituras livros={dados[2]} /></>}

      <Assistentes />
      {erroAoSair && <p role="alert" className="erro">{erroAoSair}</p>}
      <p className="acoes">
        {admin && <Link className="botao" to="/pessoas">Pessoas</Link>}
        <Link className="botao" to="/senha">Trocar senha</Link>
        {modo !== 'nada' && <button type="button" onClick={() => modo === 'botao' ? void instalar() : setAjuda(true)}>Instalar o app</button>}
        <button type="button" onClick={sair}>Sair da conta</button>
      </p>
      {ajuda && <ComoInstalar modo={modo} />}
    </>
  )
}

function Progresso({ resumo, materias }: { resumo: Awaited<ReturnType<typeof resumoDaPessoa>>; materias: ListaDeMaterias }) {
  const estudadas = materias.filter((m) => m.respondidas > 0)
  const terminou = (m: ListaDeMaterias[number]) => m.respondidas === m.totalQuestoes
  const grupos = [['Estudando', estudadas.filter((m) => !terminou(m))], ['Terminadas', estudadas.filter(terminou)]] as const
  return (
    <>
      <dl className="totais">
        <div><dt>{resumo.dias === 1 ? 'dia de estudo' : 'dias de estudo'}</dt><dd>{resumo.dias}</dd></div>
        <div><dt>{resumo.respostas === 1 ? 'resposta' : 'respostas'}</dt><dd>{resumo.respostas}</dd></div>
        <div><dt>de acerto</dt><dd>{resumo.respostas ? `${Math.round((resumo.acertos / resumo.respostas) * 100)}%` : '-'}</dd></div>
      </dl>
      {estudadas.length === 0 && <p>Seu progresso aparece aqui.</p>}
      {grupos.map(([titulo, lista]) => lista.length > 0 && (
        <section key={titulo}>
          <h2>{titulo}</h2>
          <ul className="lista">
            {lista.map((m) => (
              <li key={m.id}>
                <CapaMateria materia={m} />
                <span>{m.nome}<br /><small>{m.respondidas} de {m.totalQuestoes} respondidas</small></span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

function Leituras({ livros }: { livros: Livro[] }) {
  const minutos = livros.reduce((n, l) => n + l.minutos, 0)
  const grupos = [['Lendo', livros.filter((l) => l.situacao === 'lendo')], ['Livros terminados', livros.filter((l) => l.situacao === 'terminado')]] as const
  return grupos.map(([titulo, lista], i) => lista.length > 0 && (
    <section key={titulo}>
      <h2>{titulo}</h2>
      {minutos > 0 && (i === 0 || grupos[0][1].length === 0) && <p>{tempo(minutos)} de leitura no total</p>}
      <ul className="lista">
        {lista.map((l) => (
          <li key={l.id}>
            <Capa livro={l} />
            <span><Link to={`/estante/${l.id}`}>{l.nome}</Link><br /><small>{l.situacao === 'lendo' ? progresso(l) : l.minutos > 0 ? tempo(l.minutos) : ''}</small></span>
          </li>
        ))}
      </ul>
    </section>
  ))
}
