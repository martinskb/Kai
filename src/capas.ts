/** Nomes usados pela API e pela tela; o desenho de cada um está em web/capa.tsx. */
export const DESENHOS = ['aspas', 'templo', 'cadeado', 'escada', 'baloes', 'livro', 'grafico', 'contas', 'frasco', 'globo', 'codigo', 'relogio'] as const
export const CORES = ['azul', 'verde', 'laranja', 'amarelo', 'roxo', 'rosa'] as const
export type Desenho = (typeof DESENHOS)[number]
export type Cor = (typeof CORES)[number]

const PISTAS: [RegExp, Desenho, Cor][] = [
  [/lgpd|protecao|privacidade|seguranca/, 'cadeado', 'verde'],
  [/program|informatica|computa|algoritmo|codigo|software|python|javascript|dados|sql/, 'codigo', 'azul'],
  [/concurso|direito|constitu|lei\b|legisla|penal|civil|etica|politic|administrativ/, 'templo', 'azul'],
  [/logic/, 'escada', 'amarelo'],
  [/matemat|calculo|algebra|geometria/, 'contas', 'amarelo'],
  [/estatist|econom|financ|contab|administra/, 'grafico', 'verde'],
  [/portugues|redacao|gramatica|literatura/, 'aspas', 'laranja'],
  [/ingles|espanhol|frances|japones|idioma|lingua/, 'baloes', 'roxo'],
  [/quimic|fisic|biolog|ciencia|medicin|saude/, 'frasco', 'rosa'],
  [/geograf|atualidade|mundo|ambient/, 'globo', 'verde'],
  [/histor/, 'relogio', 'laranja'],
]
const GERAIS: Desenho[] = ['livro', 'escada', 'relogio', 'globo']

/** A escolha da pessoa vale; sem ela, o nome sugere, e no resto o `id` decide sempre igual. */
export function capaDaMateria(m: { id: string; nome: string; desenho: Desenho | null; cor: Cor | null }): { desenho: Desenho; cor: Cor } {
  const nome = m.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const pista = PISTAS.find(([regra]) => regra.test(nome))
  const sorte = [...m.id].reduce((n, letra) => n + letra.charCodeAt(0), 0)
  return {
    desenho: m.desenho ?? pista?.[1] ?? GERAIS[sorte % GERAIS.length],
    cor: m.cor ?? pista?.[2] ?? CORES[sorte % CORES.length],
  }
}
