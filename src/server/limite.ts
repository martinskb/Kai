import { eq, lt, sql } from 'drizzle-orm'
import { limite, type Db } from './db/schema'

const JANELA = sql`interval '5 minutes'`

// em IPv6 cada casa recebe um bloco /64 inteiro: contar por endereço deixaria trocar a cada pedido
export const chaveDaConexao = (ip = 'local') =>
  `conexao:${ip.includes(':') ? ip.split('::')[0].split(':').slice(0, 4).join(':') : ip}`

/** Conta a tentativa e devolve false quando a chave passou do máximo nos últimos 5 minutos. */
export async function podeTentar(db: Db, chave: string, maximo: number): Promise<boolean> {
  const venceu = sql`${limite.inicio} < now() - ${JANELA}`
  // uma instrução só: pedidos ao mesmo tempo não escapam da conta
  const [linha] = await db.insert(limite).values({ chave, tentativas: 1 }).onConflictDoUpdate({
    target: limite.chave,
    set: {
      tentativas: sql`case when ${venceu} then 1 else ${limite.tentativas} + 1 end`,
      inicio: sql`case when ${venceu} then now() else ${limite.inicio} end`,
    },
  }).returning({ tentativas: limite.tentativas })
  // limpa a cada janela nova, para chaves inventadas não encherem o banco
  if (linha.tentativas === 1) await db.delete(limite).where(lt(limite.inicio, sql`now() - ${JANELA}`))
  return linha.tentativas <= maximo
}

export async function zerarTentativas(db: Db, chave: string): Promise<void> {
  await db.delete(limite).where(eq(limite.chave, chave))
}
