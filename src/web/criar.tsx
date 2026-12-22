import { useState } from 'react'
import { useNavigate } from 'react-router'
import { QUANTAS, TIPOS, type TipoPedido } from '../rascunho'
import { api } from './api'

export function Pedido({ comTipo = false, ocupado, pedir }: { comTipo?: boolean; ocupado: boolean; pedir: (quantas: number, tipo: TipoPedido) => void }) {
  return (
    <form className="criar" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); pedir(Number(f.get('quantas')), (f.get('tipo') ?? 'misto') as TipoPedido) }}>
      <label>Quantas<select name="quantas" defaultValue={10} disabled={ocupado}>{QUANTAS.map((n) => <option key={n} value={n}>{n} questões</option>)}</select></label>
      {comTipo && <label>Tipo<select name="tipo" disabled={ocupado}>{Object.entries(TIPOS).map(([t, nome]) => <option key={t} value={t}>{nome}</option>)}</select></label>}
      <button className="principal" disabled={ocupado}>Criar questões</button>
    </form>
  )
}

/** Vai para a conferência: nada entra na matéria sem a pessoa aprovar. */
export function CriarParecidas({ materia }: { materia: string }) {
  const irPara = useNavigate()
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  async function pedir(quantas: number) {
    setErro('')
    setOcupado(true)
    try {
      const { id } = await api<{ id: string }>(`/api/materias/${materia}/parecidas`, { corpo: { quantas } })
      void irPara(`/importar/${id}`)
    } catch (e) {
      setErro((e as Error).message)
      setOcupado(false)
    }
  }
  return (
    <details className="a-mao">
      <summary>Criar parecidas</summary>
      <p className="aviso">Questões novas no estilo das que já estão aqui. As suas vão para o Gemini, do Google, que no plano grátis pode usá-las para melhorar os produtos dele.</p>
      <Pedido ocupado={ocupado} pedir={(n) => void pedir(n)} />
      {ocupado && <p role="status" className="lendo-pdf">Criando… Pode levar um minuto. Deixe esta tela aberta.</p>}
      {erro && <p role="alert" className="erro">{erro}</p>}
    </details>
  )
}
