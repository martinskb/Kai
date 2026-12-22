/** A cor do Kai para cada pessoa: a mesma força do vinho em outros matizes. As contas de cor ficam em estilo.css; aqui vai o que o CSS não alcança. */
export const TONS = {
  vinho: { nome: 'Vinho', alto: '#a02f42', baixo: '#7f132c', claro: '#f5eeee', escuro: '#110708' },
  azul: { nome: 'Azul', alto: '#2b5ca4', baixo: '#144384', claro: '#edf0f6', escuro: '#060a12' },
  verde: { nome: 'Verde', alto: '#286c4c', baixo: '#0c5235', claro: '#ecf2ee', escuro: '#040c08' },
  amarelo: { nome: 'Amarelo', alto: '#8b6918', baixo: '#6e4f00', claro: '#f3f0ea', escuro: '#0e0903' },
  laranja: { nome: 'Laranja', alto: '#a84e1c', baixo: '#883600', claro: '#f5efec', escuro: '#100805' },
  roxo: { nome: 'Roxo', alto: '#6646a9', baixo: '#4d2d89', claro: '#f0eff5', escuro: '#0b0911' },
} as const
export type Tom = keyof typeof TONS
export const NOMES_DOS_TONS = Object.keys(TONS) as [Tom, ...Tom[]]

export const ehTom = (nome: unknown): nome is Tom => typeof nome === 'string' && Object.hasOwn(TONS, nome)
