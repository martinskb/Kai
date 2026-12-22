declare module 'cloudflare:workers' {
  export class DurableObject {
    ctx: { acceptWebSocket(fio: WebSocket): void; getWebSockets(): WebSocket[]; setWebSocketAutoResponse(par: WebSocketRequestResponsePair): void }
  }
  export const env: {
    DATABASE_URL: string
    BETTER_AUTH_SECRET: string
    BASE_URL: string
    GEMINI_API_KEY?: string
    SENHAS: { getByName(nome: string): import('./worker').Senhas }
    AVISOS: { getByName(nome: string): { fetch(pedido: Request): Promise<Response>; avisar(): Promise<void> } }
    LEITOR: { getByName(nome: string): import('./worker').Leitor }
  }
}
declare class WebSocketPair { 0: WebSocket; 1: WebSocket }
declare class WebSocketRequestResponsePair { constructor(pedido: string, resposta: string) }
