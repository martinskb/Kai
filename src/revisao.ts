export const COMO_FOI = ['errei', 'dificil', 'facil'] as const
export type ComoFoi = (typeof COMO_FOI)[number]

/** Em quantos dias a ficha volta: errar recomeça, difícil dobra, fácil triplica, até meio ano. */
export const proximoIntervalo = (como: ComoFoi, atual: number): number =>
  Math.min(180, como === 'errei' ? 1 : atual * (como === 'dificil' ? 2 : 3))

export const emDias = (n: number): string => (n <= 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`)
