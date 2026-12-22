import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import type { criarPessoa, listarPessoas } from '../../server/regras/pessoas'
import { api } from '../api'
import { Erro, Esqueleto, useDados } from '../comum'
import { Avatar } from '../marca'

// as datas chegam em texto pelo JSON
type Pessoa = Omit<Awaited<ReturnType<typeof listarPessoas>>[number], 'criadaEm' | 'ultimoAcesso'> & { criadaEm: string; ultimoAcesso: string | null }
type Acesso = Awaited<ReturnType<typeof criarPessoa>>

const dia = (data: string) => new Date(data).toLocaleDateString('pt-BR')
const quantos = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

export function Pessoas() {
  const { dados, erro, recarregar } = useDados(() => api<Pessoa[]>('/api/pessoas'), 'pessoas')
  const [usuario, setUsuario] = useState('')
  const [acesso, setAcesso] = useState<Acesso>()
  const [falha, setFalha] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function fazer(acao: () => Promise<Acesso | void>) {
    setFalha('')
    setEnviando(true)
    try {
      const novo = await acao()
      if (novo) setAcesso(novo)
      recarregar()
      return true
    } catch (e) {
      setFalha((e as Error).message)
      return false
    } finally {
      setEnviando(false)
    }
  }

  async function criar(evento: FormEvent) {
    evento.preventDefault()
    if (await fazer(() => api<Acesso>('/api/pessoas', { corpo: { usuario } }))) setUsuario('')
  }

  return (
    <>
      <Link className="volta" to="/perfil">Perfil</Link>
      <h1>Pessoas</h1>
      <form onSubmit={criar}>
        <label htmlFor="usuario">Novo login</label>
        <div className="acoes linha">
          <input id="usuario" required minLength={3} maxLength={30} autoComplete="off" autoCapitalize="none" spellCheck={false}
            value={usuario} onChange={(e) => setUsuario(e.target.value)} />
          <button className="principal" disabled={enviando}>Criar</button>
        </div>
      </form>
      {falha && <p role="alert" className="erro">{falha}</p>}
      {acesso && <NovoAcesso key={acesso.senha} acesso={acesso} fechar={() => setAcesso(undefined)} />}
      {erro ? <Erro mensagem={erro} tentar={recarregar} /> : !dados ? <Esqueleto /> : (
        <ul className="lista pessoas">
          {dados.map((p) => <Linha key={p.id} pessoa={p} enviando={enviando} fazer={fazer} />)}
        </ul>
      )}
    </>
  )
}

function NovoAcesso({ acesso, fechar }: { acesso: Acesso; fechar: () => void }) {
  const [copiado, setCopiado] = useState('')
  const titulo = useRef<HTMLHeadingElement>(null)
  useEffect(() => titulo.current?.focus(), [])
  const copiar = () => navigator.clipboard.writeText(`Kai: ${location.origin}\nUsuário: ${acesso.usuario}\nSenha inicial: ${acesso.senha}`)
    .then(() => setCopiado('Copiado.'), () => setCopiado('Não copiou. Selecione a senha e copie.'))
  return (
    <section className="acesso">
      <h2 ref={titulo} tabIndex={-1}>Senha de {acesso.usuario}</h2>
      <p className="senha">{acesso.senha}</p>
      <p>Anote agora, porque ela some daqui. A pessoa troca quando entrar.</p>
      <p className="acoes">
        <button type="button" onClick={() => void copiar()}>Copiar acesso</button>
        <button type="button" onClick={fechar}>Já anotei</button>
        <span role="status">{copiado}</span>
      </p>
    </section>
  )
}

function Linha({ pessoa: p, enviando, fazer }: {
  pessoa: Pessoa; enviando: boolean; fazer: (acao: () => Promise<Acesso | void>) => Promise<boolean>
}) {
  const [confirmando, setConfirmando] = useState<'senha' | 'excluir' | null>(null)
  const situacao = p.admin ? 'administra' : p.bloqueado ? 'bloqueada' : p.trocarSenha ? 'ainda não criou a senha' : ''
  const bloqueio = () => void fazer(async () => { await api(`/api/pessoas/${p.id}/bloqueio`, { metodo: 'PUT', corpo: { bloqueado: !p.bloqueado } }) })
  const novaSenha = () => {
    setConfirmando(null)
    void fazer(() => api<Acesso>(`/api/pessoas/${p.id}/senha`, { metodo: 'PUT', corpo: {} }))
  }
  const excluir = () => {
    setConfirmando(null)
    void fazer(async () => { await api(`/api/pessoas/${p.id}`, { metodo: 'DELETE' }) })
  }
  return (
    <li>
      <Avatar foto={p.temFoto ? `/api/pessoas/${p.id}/foto` : null} usuario={p.usuario ?? ''} />
      <div>
        <strong className="nome">{p.usuario}</strong>{situacao && <span> ({situacao})</span>}
        <p>
          <small>
            Criada em {dia(p.criadaEm)}. {p.ultimoAcesso ? `Último acesso em ${dia(p.ultimoAcesso)}.` : 'Ainda não entrou.'}<br />
            {quantos(p.materias, 'matéria', 'matérias')}, {quantos(p.questoes, 'questão', 'questões')}, {quantos(p.respostas, 'resposta', 'respostas')}
            {p.respostas > 0 && `, ${Math.round((p.acertos / p.respostas) * 100)}% de acerto`}
          </small>
        </p>
      </div>
      {!p.admin && (
        <div className="acoes">
          {confirmando ? (
            <>
              <span>{confirmando === 'senha' ? 'A senha atual deixa de valer.' : `Tudo de ${p.usuario} some junto, e não tem volta.`}</span>
              {confirmando === 'senha'
                ? <button key="gerar" type="button" autoFocus disabled={enviando} onClick={novaSenha}>Gerar mesmo assim</button>
                : <button key="excluir" type="button" className="principal" disabled={enviando} onClick={excluir}>Excluir</button>}
              <button key="cancelar" type="button" autoFocus={confirmando === 'excluir'} onClick={() => setConfirmando(null)}>Cancelar</button>
            </>
          ) : (
            <>
              <button type="button" disabled={enviando} aria-label={`Gerar nova senha para ${p.usuario}`} onClick={() => setConfirmando('senha')}>Nova senha</button>
              <button type="button" disabled={enviando} aria-label={`${p.bloqueado ? 'Desbloquear' : 'Bloquear'} ${p.usuario}`} onClick={bloqueio}>
                {p.bloqueado ? 'Desbloquear' : 'Bloquear'}
              </button>
              <button type="button" disabled={enviando} aria-label={`Excluir ${p.usuario}`} onClick={() => setConfirmando('excluir')}>Excluir</button>
            </>
          )}
        </div>
      )}
    </li>
  )
}
