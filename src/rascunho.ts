/** Por que a pessoa precisa olhar a questão antes de aprovar. */
export const DUVIDAS = ['texto', 'escaneado', 'figura'] as const

export type QuestaoLida = {
  numero: number | null; pagina: number | null; materia: string; tipo: 'certo_errado' | 'multipla'
  enunciado: string; alternativas: string[]; gabarito: string | null; figura: boolean
}
export type Rascunho = Omit<QuestaoLida, 'figura'> & { id: string; duvida: (typeof DUVIDAS)[number] | null }

export const letrasDe = (r: Pick<QuestaoLida, 'tipo' | 'alternativas'>) =>
  r.tipo === 'certo_errado' ? ['C', 'E'] : ['A', 'B', 'C', 'D', 'E'].slice(0, r.alternativas.length)

/** A pergunta em si, sem o texto de apoio que vem antes dela. */
export const perguntaDe = (enunciado: string) => enunciado.trim().split('\n\n').at(-1)!

export const semResposta = (r: Pick<QuestaoLida, 'tipo' | 'alternativas' | 'gabarito'>) => !r.gabarito || !letrasDe(r).includes(r.gabarito)
