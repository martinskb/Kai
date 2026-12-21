// Provisório: só o bastante para gerar auth-schema.ts.
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { username } from 'better-auth/plugins'

export const auth = betterAuth({
  database: drizzleAdapter({}, { provider: 'pg' }),
  plugins: [username()],
})
