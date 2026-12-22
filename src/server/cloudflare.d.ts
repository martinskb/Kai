declare module 'cloudflare:workers' {
  export class DurableObject {}
  export const env: {
    DATABASE_URL: string
    BETTER_AUTH_SECRET: string
    BASE_URL: string
    GEMINI_API_KEY?: string
    SENHAS: { getByName(nome: string): import('./worker').Senhas }
    LEITOR: { getByName(nome: string): import('./worker').Leitor }
  }
}
