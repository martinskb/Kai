import { useState, type FormEvent } from 'react'
import { capaDaMateria, CORES, DESENHOS } from '../capas'
import { api } from './api'
import { Figura, tomDaCor } from './capa'

/** Nome e capa, iguais para estudo e matéria; a banca, só no estudo; o peso, só na matéria. A capa troca na hora; o nome, ao guardar. */
export function Editar({ de, rota, oQue, aoTrocar, fechar }: {
  de: Parameters<typeof capaDaMateria>[0] & { banca?: string | null; peso?: number | null }; rota: string; oQue: string; aoTrocar: () => void; fechar: () => void
}) {
  const atual = capaDaMateria(de)
  const [nome, setNome] = useState(de.nome)
  const [banca, setBanca] = useState(de.banca ?? '')
  const [peso, setPeso] = useState(String(de.peso ?? ''))
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const mudou = nome.trim() !== '' && (nome.trim() !== de.nome || banca.trim() !== (de.banca ?? '') || peso !== String(de.peso ?? ''))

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
    if (mudou) void fazer(() => api(rota, { metodo: 'PUT', corpo: { nome: nome.trim(), ...(de.banca !== undefined && { banca }), ...(de.peso !== undefined && { peso: peso === '' ? null : Number(peso) }) } }), () => { aoTrocar(); fechar() })
    else fechar()
  }

  return (
    <form onSubmit={renomear}>
      <h1>Editar {oQue}</h1>
      <input aria-label="Nome" required maxLength={120} autoComplete="off" value={nome} onChange={(e) => setNome(e.target.value)} />
      {de.banca !== undefined && <input aria-label="Banca da prova" placeholder="Banca da prova, se tiver" maxLength={60} autoComplete="off" value={banca} onChange={(e) => setBanca(e.target.value)} />}
      {de.peso !== undefined && <label className="peso"><span>Vale quanto da prova?</span><input type="number" inputMode="numeric" min={1} max={100} value={peso} onChange={(e) => setPeso(e.target.value)} />%</label>}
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
      {erro && <p role="alert" className="erro">{erro}</p>}
      <p className="acoes"><button className="principal" disabled={enviando}>{mudou ? 'Guardar' : 'Pronto'}</button></p>
    </form>
  )
}

/** `perde`: o que some junto, para a pessoa saber antes. */
export function Apagar({ nome, rota, oQue, perde, aoApagar, manter }: { nome: string; rota: string; oQue: string; perde: string; aoApagar: () => void; manter: () => void }) {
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
    <div role="group" aria-label={`Apagar ${oQue}`}>
      <p>Apagar “{nome}”{perde && ` e ${perde}`}? Não dá para desfazer.</p>
      {erro && <p role="alert" className="erro">{erro}</p>}
      <p className="acoes">
        <button type="button" className="principal" disabled={enviando} onClick={() => void apagar()}>Apagar</button>
        <button type="button" autoFocus onClick={manter}>Manter</button>
      </p>
    </div>
  )
}
