import { useState, type FormEvent } from 'react'
import { capaDaMateria, CORES, DESENHOS } from '../capas'
import { api } from './api'
import { Figura, tomDaCor } from './capa'

/** Nome, capa e apagar, iguais para estudo e matéria. `perde`: o que some junto, para a pessoa saber antes. */
export function Editar({ de, rota, oQue, perde, aoTrocar, aoApagar }: {
  de: Parameters<typeof capaDaMateria>[0]; rota: string; oQue: 'estudo' | 'matéria'; perde: string; aoTrocar: () => void; aoApagar: () => void
}) {
  const atual = capaDaMateria(de)
  const [nome, setNome] = useState(de.nome)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const mudou = nome.trim() !== '' && nome.trim() !== de.nome

  async function fazer(acao: () => Promise<unknown>, depois: () => void) {
    setErro('')
    setEnviando(true)
    try {
      await acao()
      depois()
    } catch (e) {
      setErro((e as Error).message)
    }
    setEnviando(false)
  }
  const trocar = (mudanca: Partial<typeof atual>) => void fazer(() => api(`${rota}/capa`, { metodo: 'PUT', corpo: { ...atual, ...mudanca } }), aoTrocar)
  function renomear(evento: FormEvent) {
    evento.preventDefault()
    if (mudou) void fazer(() => api(rota, { metodo: 'PUT', corpo: { nome: nome.trim() } }), aoTrocar)
  }

  return (
    <details className="editar">
      <summary>Editar {oQue}</summary>
      <form onSubmit={renomear}>
        <label htmlFor="novo-nome">Nome</label>
        <div className="linha acoes">
          <input id="novo-nome" required maxLength={120} autoComplete="off" value={nome} onChange={(e) => setNome(e.target.value)} />
          <button disabled={enviando || !mudou}>Guardar</button>
        </div>
      </form>
      <p className="rotulo">Capa</p>
      <div className="amostras cores" role="group" aria-label="Cor">
        {CORES.map((cor) => <button key={cor} type="button" disabled={enviando} aria-pressed={cor === atual.cor} aria-label={cor} style={tomDaCor(cor)} onClick={() => trocar({ cor })} />)}
      </div>
      <div className="amostras" role="group" aria-label="Desenho">
        {DESENHOS.map((desenho) => (
          <button key={desenho} type="button" disabled={enviando} aria-pressed={desenho === atual.desenho} aria-label={desenho} onClick={() => trocar({ desenho })}>
            <Figura desenho={desenho} cor={atual.cor} />
          </button>
        ))}
      </div>
      <Apagar nome={de.nome} rota={rota} oQue={oQue} perde={perde} aoApagar={aoApagar} />
      {erro && <p role="alert" className="erro">{erro}</p>}
    </details>
  )
}

export function Apagar({ nome, rota, oQue, perde, aoApagar }: { nome: string; rota: string; oQue: string; perde: string; aoApagar: () => void }) {
  const [apagando, setApagando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  async function apagar() {
    setErro('')
    setEnviando(true)
    try {
      await api(rota, { metodo: 'DELETE' })
      aoApagar()
    } catch (e) {
      setErro((e as Error).message)
    }
    setEnviando(false)
  }
  return (
    <div className="apagar">
      {apagando ? (
        <div role="group" aria-label={`Apagar ${oQue}`}>
          <p>Apagar “{nome}”{perde && ` e ${perde}`}? Não dá para desfazer.</p>
          <p className="acoes">
            <button type="button" disabled={enviando} onClick={() => void apagar()}>Apagar</button>
            <button type="button" autoFocus onClick={() => setApagando(false)}>Manter</button>
          </p>
        </div>
      ) : <button type="button" onClick={() => setApagando(true)}>Apagar {oQue}</button>}
      {erro && <p role="alert" className="erro">{erro}</p>}
    </div>
  )
}
