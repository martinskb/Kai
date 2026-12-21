declare module 'cloudflare:workers' {
  export class DurableObject {}
  export const env: {
    DATABASE_URL: string
    BETTER_AUTH_SECRET: string
    BASE_URL: string
    SENHAS: { getByName(nome: string): import('./worker').Senhas }
  }
}
