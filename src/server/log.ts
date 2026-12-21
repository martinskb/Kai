import { DrizzleQueryError } from 'drizzle-orm'

// a mensagem do Drizzle traz os parâmetros (hash de senha, token): do erro do banco só sai a causa
export function textoDoErro(erro: unknown): string {
  if (erro instanceof DrizzleQueryError) return `Erro no banco de dados: ${textoDoErro(erro.cause ?? 'causa desconhecida')}`
  const texto = erro instanceof Error ? erro.stack || `${erro.name}: ${erro.message}` : String(erro)
  // há quem registre só a message, já sem o tipo do erro
  return texto.replace(/Failed query:[\s\S]*/, 'Failed query (consulta e parâmetros omitidos)')
}

// para quem imprime o objeto do erro em vez de pedir o texto: limpa o próprio objeto
export function limparErro(erro: unknown): void {
  if (!(erro instanceof DrizzleQueryError)) return
  erro.message = erro.stack = textoDoErro(erro)
  const campos: Partial<DrizzleQueryError> = erro
  delete campos.query
  delete campos.params
  delete campos.cause
}
