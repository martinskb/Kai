import { useState } from 'react'
import { useNavigate } from 'react-router'
import { QUANTAS, TIPOS, type TipoPedido } from '../rascunho'
import { api } from './api'
import { Espera } from './espera'
import { Escolha } from './escolha'

export function Pedido({ comTipo = false, ocupado, pedir }: { comTipo?: boolean; ocupado: boolean; pedir: (quantas: number, tipo: TipoPedido) => void }) {
  return (
    <form className="criar" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); pedir(Number(f.get('quantas')), (f.get('tipo') ?? 'misto') as TipoPedido) }}>
      <Escolha nome="quantas" rotulo="Quantas questões" inicial="10" opcoes={Object.fromEntries(QUANTAS.map((n) => [n, String(n)]))} disabled={ocupado} />
      {comTipo && <Escolha nome="tipo" rotulo="Tipo" inicial="misto" opcoes={TIPOS} disabled={ocupado} />}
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
      <p className="aviso">Quem cria é o Gemini, do Google, e no plano grátis ele pode aproveitar suas questões.</p>
      {ocupado ? <Espera texto="Criando as questões" /> : <Pedido ocupado={false} pedir={(n) => void pedir(n)} />}
      {erro && <p role="alert" className="erro">{erro}</p>}
    </details>
  )
}
