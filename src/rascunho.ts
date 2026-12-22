/** Por que a pessoa precisa olhar a questão antes de aprovar. */
export const DUVIDAS = ['texto', 'escaneado', 'figura', 'trecho', 'resposta'] as const

export type QuestaoLida = {
  numero: number | null; pagina: number | null; materia: string; tipo: 'certo_errado' | 'multipla'
  enunciado: string; alternativas: string[]; gabarito: string | null; figura: boolean
}
/** `trecho`: a frase do PDF que sustenta a questão. `confere`: respondida de novo, às cegas, deu a mesma resposta. */
export type QuestaoCriada = Omit<QuestaoLida, 'numero' | 'figura'> & { explicacao: string; trecho: string; confere: boolean }
export const TIPOS_DE_PDF = ['edital', 'prova', 'gabarito', 'lei', 'livro', 'texto'] as const
/** O título diz que é o edital de um concurso ou o guia oficial de uma certificação. O banco usa a mesma expressão. */
export const EDITAL = 'edital|exam.?guide|guia.{1,8}(prova|exame|certifica)'
export const ehEdital = (titulo: string) => new RegExp(EDITAL, 'i').test(titulo)
export type TipoDePdf = (typeof TIPOS_DE_PDF)[number]

/** O assunto da questão e onde ele está explicado. No livro, é o capítulo. */
export type Topico = { titulo: string; leitura: { tipo: 'material' | 'conteudo'; id: string; pagina: number | null } | null }
export type Rascunho = Omit<QuestaoLida, 'figura'> & {
  id: string; duvida: (typeof DUVIDAS)[number] | null
  /** Só nas criadas por IA; as copiadas não têm. */
  explicacao?: string
  /** Título do material e página que sustentam a resposta, quando a questão veio separada dele. */
  fonte?: string
  topico?: Topico
}

export const QUANTAS = [5, 10, 20] as const
export const TIPOS = { misto: 'Tanto faz', certo_errado: 'Certo ou errado', multipla: 'Múltipla escolha' } as const
export type TipoPedido = keyof typeof TIPOS

export const letrasDe = (r: Pick<QuestaoLida, 'tipo' | 'alternativas'>) =>
  r.tipo === 'certo_errado' ? ['C', 'E'] : ['A', 'B', 'C', 'D', 'E'].slice(0, r.alternativas.length)

/** A pergunta em si, sem o texto de apoio que vem antes dela. */
export const perguntaDe = (enunciado: string) => enunciado.trim().split('\n\n').at(-1)!

export const semResposta = (r: Pick<QuestaoLida, 'tipo' | 'alternativas' | 'gabarito'>) => !r.gabarito || !letrasDe(r).includes(r.gabarito)
