import { useRef, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router'
import type { resumoDaPessoa } from '../../server/regras/perfil'
import { api } from '../api'
import { Carregando, Erro, useDados } from '../comum'
import { Avatar, Quadrado } from '../marca'
import type { ListaDeMaterias } from './Materias'

/** Recorta o centro e reduz: a foto ocupa poucos KB e perde dados embutidos, como o local em que foi tirada. */
async function reduzir(arquivo: File): Promise<string> {
  const imagem = await createImageBitmap(arquivo)
  const lado = Math.min(imagem.width, imagem.height)
  const tela = document.createElement('canvas')
  tela.width = tela.height = 256
  const pincel = tela.getContext('2d')!
  pincel.fillStyle = '#fff' // o JPEG não tem transparência
  pincel.fillRect(0, 0, 256, 256)
  pincel.drawImage(imagem, (imagem.width - lado) / 2, (imagem.height - lado) / 2, lado, lado, 0, 0, 256, 256)
  imagem.close()
  return tela.toDataURL('image/jpeg', 0.85)
}

export function Perfil({ usuario, admin, foto, trocarFoto, sair, erroAoSair }: {
  usuario: string; admin: boolean; foto: string | null; trocarFoto: (foto: string | null) => void; sair: () => void; erroAoSair: string
}) {
  const { dados, erro, recarregar } = useDados(() => Promise.all([
    api<Awaited<ReturnType<typeof resumoDaPessoa>>>('/api/perfil'),
    api<ListaDeMaterias>('/api/materias'),
  ]))
  const [erroDaFoto, setErroDaFoto] = useState('')
  const [enviando, setEnviando] = useState(false)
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
      const imagem = await reduzir(arquivo).catch(() => { throw new Error('Não foi possível abrir essa imagem. Tente uma foto JPG ou PNG.') })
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
            <button type="button" disabled={enviando} onClick={() => seletor.current?.click()}>{foto ? 'Trocar foto' : 'Colocar foto'}</button>
            {foto && <button type="button" disabled={enviando} onClick={() => void gravar(() => api('/api/perfil/foto', { metodo: 'DELETE' }))}>Remover foto</button>}
          </p>
          {erroDaFoto && <p role="alert" className="erro">{erroDaFoto}</p>}
        </div>
      </section>

      {erro ? <Erro mensagem={erro} tentar={recarregar} /> : !dados ? <Carregando /> : <Progresso resumo={dados[0]} materias={dados[1]} />}

      {erroAoSair && <p role="alert" className="erro">{erroAoSair}</p>}
      <p className="acoes">
        {admin && <Link className="botao" to="/pessoas">Pessoas</Link>}
        <Link className="botao" to="/senha">Trocar senha</Link>
        <button type="button" onClick={sair}>Sair da conta</button>
      </p>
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
      {estudadas.length === 0 && <p>Responda sua primeira questão para ver seu progresso aqui.</p>}
      {grupos.map(([titulo, lista]) => lista.length > 0 && (
        <section key={titulo}>
          <h2>{titulo}</h2>
          <ul className="lista">
            {lista.map((m) => (
              <li key={m.id}>
                <Quadrado certas={m.certas} total={m.totalQuestoes} />
                <span>{m.nome}<br /><small>{m.respondidas} de {m.totalQuestoes} respondidas</small></span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
