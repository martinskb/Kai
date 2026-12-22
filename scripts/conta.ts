import { createServer } from 'node:net'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { DrizzleQueryError } from 'drizzle-orm'
import { criarAuth } from '../src/server/auth'
import { criarConta, trocarSenha, validarSenha } from '../src/server/contas'
import { abrirBanco } from '../src/server/db/local'
import { abrirNuvem } from '../src/server/db/nuvem'
import type { Db } from '../src/server/db/schema'
import { tornarAdmin } from '../src/server/regras/pessoas'

function sair(mensagem: string, codigo = 1): never {
  console.error(mensagem)
  process.exit(codigo)
}

// dois processos no mesmo banco PGlite perdem gravações: a porta do app fica ocupada até este processo sair
async function ocuparPortaDoApp() {
  const porta = createServer((conexao) => conexao.destroy())
  await new Promise<void>((resolver) => {
    porta.once('error', (erro: NodeJS.ErrnoException) => sair(erro.code === 'EADDRINUSE'
      ? 'Feche o app (npm run dev) antes de mexer nas contas.'
      : `Não foi possível abrir a porta 8787: ${erro.message}`))
    porta.listen(8787, '127.0.0.1', resolver)
  })
  porta.unref() // não impede o comando de terminar; o sistema solta a porta na saída
}

async function pedirSenha(): Promise<string> {
  const mudo = new Writable({ write: (_parte, _codificacao, pronto) => pronto() })
  // sem histórico: a seta para cima repetiria a primeira senha na confirmação
  const terminal = createInterface({ input: process.stdin, output: mudo, terminal: true, historySize: 0 })
  const cancelar = () => {
    terminal.close() // devolve o terminal ao modo normal
    sair('\nCancelado.', 130)
  }
  terminal.on('SIGINT', cancelar)
  const perguntar = async (rotulo: string) => {
    process.stdout.write(rotulo)
    const resposta = await terminal.question('')
    process.stdout.write('\n')
    return resposta
  }
  let senha = ''
  for (;;) {
    senha = await perguntar('Senha (mínimo de 8 caracteres): ')
    try {
      validarSenha(senha) // avisa antes de pedir a confirmação
    } catch (erro) {
      console.error((erro as Error).message)
      continue
    }
    if (senha === await perguntar('Repita a senha: ')) break
    console.error('As senhas não conferem. Digite as duas de novo.')
  }
  terminal.close()
  return senha
}

const argumentos = process.argv.slice(2)
const nuvem = argumentos[0] === 'nuvem' // o banco publicado, em vez do deste computador
const [acao, usuario, ...resto] = nuvem ? argumentos.slice(1) : argumentos
if (!['criar', 'senha', 'admin'].includes(acao) || !usuario || resto.length) {
  sair('Uso: npm run conta -- criar|senha|admin <usuario>\nNo banco publicado: npm run conta -- nuvem criar|senha|admin <usuario>')
}
const segredo = process.env.BETTER_AUTH_SECRET
if (!segredo) sair('Falta BETTER_AUTH_SECRET no arquivo .env.')
const url = process.env.DATABASE_URL
if (nuvem && !url) sair('Falta DATABASE_URL no arquivo .env.')

if (!nuvem) await ocuparPortaDoApp()
if (acao !== 'admin' && !process.stdin.isTTY) sair('Rode este comando em um terminal interativo: a senha é digitada nele.')
const senha = acao === 'admin' ? '' : await pedirSenha()

const local = nuvem ? undefined : await abrirBanco(process.env.PASTA_DADOS || '.dados')
const db: Db = local ?? abrirNuvem(url!)
try {
  const auth = criarAuth(db, { segredo, baseURL: 'http://localhost:8787' })
  if (acao === 'admin') await tornarAdmin(db, usuario)
  else if (acao === 'criar') await criarConta(auth, usuario, senha)
  else await trocarSenha(db, auth, usuario, senha)
  console.log({ criar: 'Conta criada.', senha: 'Senha trocada.', admin: 'Esta conta agora administra o Kai.' }[acao])
} catch (erro) {
  // a mensagem do Drizzle traz os parâmetros da consulta, inclusive o hash da senha
  console.error(erro instanceof DrizzleQueryError
    ? `Erro no banco de dados: ${erro.cause?.message ?? 'causa desconhecida'}`
    : (erro as Error).message)
  process.exitCode = 1
} finally {
  await (local as unknown as { $client: { close(): Promise<void> } } | undefined)?.$client.close()
}
