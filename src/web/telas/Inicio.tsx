import { Fragment, useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { Adicionar, Comeco, EXEMPLO, useNovoEstudo } from '../adicionar'
import { CapaQueAnda } from '../capa'
import { Erro, Esqueleto } from '../comum'
import { Conectados } from '../conexoes'
import { Desempenho } from '../desempenho'
import { Objetivos, Provas } from '../objetivos'
import { doEstudo, Segurar } from '../opcoes'
import { cumprimento, sortearFrase } from '../frases'
import { situacao, totais, useEstudos, type Estudo } from '../estudos'

const Capa = ({ estudo }: { estudo: Estudo }) => <CapaQueAnda materia={{ ...estudo, ...totais(estudo) }} />

/** As palavras chegam uma a uma; o espaço delas já está guardado, então nada pula. */
function Frase() {
  const [{ texto, de }] = useState(sortearFrase)
  return (
    <p className="frase" style={{ '--letras': texto.length } as CSSProperties}>
      {texto.split(' ').map((palavra, i) => <Fragment key={i}><span style={{ '--i': i } as CSSProperties}>{palavra}</span> </Fragment>)}
      {de && <small style={{ '--i': texto.split(' ').length + 3 } as CSSProperties}>{de}</small>}
    </p>
  )
}

export function Inicio({ usuario }: { usuario: string }) {
  const { dados, erro, recarregar } = useEstudos()
  const novo = useNovoEstudo()
  if (erro) return <Erro mensagem={erro} tentar={recarregar} />
  if (!dados) return <Esqueleto tipo="inicio" />
  if (dados.length === 0) return <Comeco {...novo} />
  const [ultimo, ...outros] = dados
  return (
    <div className="estudos">
      <div className="titulo-e-selo"><div><h1>{cumprimento(new Date().getHours())}, <span className="nome">{usuario}</span></h1><Frase /></div><Conectados /></div>
      <ul className="trilho">
        <Segurar className="estudo destaque" opcoes={doEstudo(ultimo, { aoTrocar: recarregar })}>
          <Capa estudo={ultimo} />
          <div>
            <p><Link to={`/estudos/${ultimo.id}`}>{ultimo.nome}</Link><small>{situacao(ultimo)}</small></p>
            <Link className="botao principal" to={`/estudos/${ultimo.id}`}>Continuar</Link>
          </div>
        </Segurar>
        {outros.map((e) => <Segurar key={e.id} opcoes={doEstudo(e, { aoTrocar: recarregar })}><Link className="estudo" to={`/estudos/${e.id}`}><Capa estudo={e} /><p><b>{e.nome}</b><small>{situacao(e)}</small></p></Link></Segurar>)}
        <li><Adicionar className="estudo" exemplo={EXEMPLO} maximo={120} {...novo}><b>Novo estudo</b></Adicionar></li>
      </ul>
      <div className="resumo-geral">
        <Desempenho estudos={dados} />
        <Objetivos />
        <Provas estudos={dados} aoTrocar={recarregar} />
      </div>
    </div>
  )
}
