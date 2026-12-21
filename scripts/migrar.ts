import { migrate } from 'drizzle-orm/neon-http/migrator'
import { abrirNuvem } from '../src/server/db/nuvem'
import { textoDoErro } from '../src/server/log'

if (!process.env.DATABASE_URL) {
  console.error('Falta DATABASE_URL no arquivo .env.')
  process.exit(1)
}
await migrate(abrirNuvem(process.env.DATABASE_URL), { migrationsFolder: 'drizzle' }).then(
  () => console.log('Banco publicado atualizado.'),
  (erro) => {
    console.error(textoDoErro(erro))
    process.exitCode = 1
  },
)
