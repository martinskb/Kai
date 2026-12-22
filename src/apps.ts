export type App = 'claude' | 'chatgpt' | 'computador'

/** O nome que o aplicativo informa pode ser inventado; o endereço para onde o acesso volta, não. */
export function appDoEndereco(endereco: string): App | null {
  const url = URL.parse(endereco)
  if (!url || url.username || url.password) return null
  if (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return 'computador'
  if (url.protocol !== 'https:' || url.port) return null
  if (['claude.ai', 'claude.com'].includes(url.hostname)) return 'claude'
  return url.hostname === 'chatgpt.com' ? 'chatgpt' : null
}
