import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Adicionar, Comeco, espera, EXEMPLO, novoEstudo } from '../adicionar'
import { CapaQueAnda } from '../capa'
import { Erro, Esqueleto } from '../comum'
import { Conectados } from '../conexoes'
import { doEstudo, Segurar } from '../opcoes'
import { cumprimento, fraseDoDia } from '../frases'
import { situacao, totais, useEstudos, type Estudo } from '../estudos'

const Capa = ({ estudo }: { estudo: Estudo }) => <CapaQueAnda materia={{ ...estudo, ...totais(estudo) }} />

export function Inicio({ usuario }: { usuario: string }) {
  const { dados, erro, recarregar } = useEstudos()
  const irPara = useNavigate()
  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  if (!dados) return <Esqueleto tipo="inicio" />
  const criar = async (nome: string) => irPara(`/estudos/${(await novoEstudo(nome)).id}`)
  const comPdf = async (nome: string, pdf: File) => {
    const { id } = await novoEstudo(nome)
    espera.pdf = pdf
    void irPara(`/importar?estudo=${id}`)
  }
  if (dados.length === 0) return <Comeco pergunta="O que você quer estudar?" criar={criar} comPdf={comPdf} />
  const [ultimo, ...outros] = dados
  const novo = <Adicionar className="estudo" pergunta="O que você quer estudar?" exemplo={EXEMPLO} maximo={120} criar={criar} comPdf={comPdf}><b>Novo estudo</b></Adicionar>
  return (
    <div className="estudos">
      <div className="titulo-e-selo"><div><h1>{cumprimento(new Date().getHours())}, <span className="nome">{usuario}</span></h1><p>{fraseDoDia(new Date())}</p></div><Conectados /></div>
      <div className={outros.length ? 'grade' : 'grade so-um'}>
        <Segurar como="article" className="estudo" opcoes={doEstudo(ultimo, { aoTrocar: recarregar })}>
          <Capa estudo={ultimo} />
          <div>
            <p><Link to={`/estudos/${ultimo.id}`}>{ultimo.nome}</Link><small>{situacao(ultimo)}</small></p>
            <Link className="botao principal" to={`/estudos/${ultimo.id}`}>Continuar</Link>
          </div>
        </Segurar>
        {outros.length > 0 ? <Cartoes estudos={outros.slice(0, 2)} aoTrocar={recarregar} /> : novo}
      </div>
      {outros.length > 0 && <Cartoes estudos={outros.slice(2)} aoTrocar={recarregar}><li>{novo}</li></Cartoes>}
    </div>
  )
}

const Cartoes = ({ estudos, aoTrocar, children }: { estudos: Estudo[]; aoTrocar: () => void; children?: ReactNode }) => (
  <ul className="outros">
    {estudos.map((e) => <Segurar key={e.id} opcoes={doEstudo(e, { aoTrocar })}><Link className="estudo" to={`/estudos/${e.id}`}><Capa estudo={e} /><p><b>{e.nome}</b><small>{situacao(e)}</small></p></Link></Segurar>)}
    {children}
  </ul>
)
