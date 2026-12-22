import type { Estudo } from './estudos'

export type Linha = { id: string; nome: string; para: string; total: number; certas: number; erradas: number }

/** As barras do desempenho: com um estudo só, as matérias dele; com vários, uma por estudo. */
export function linhasDe(estudos: Estudo[]): Linha[] {
  const linha = (id: string, nome: string, para: string, materias: Estudo['materias']): Linha => {
    const soma = (campo: 'totalQuestoes' | 'respondidas' | 'certas') => materias.reduce((n, m) => n + m[campo], 0)
    return { id, nome, para, total: soma('totalQuestoes'), certas: soma('certas'), erradas: soma('respondidas') - soma('certas') }
  }
  const linhas = estudos.length === 1
    ? estudos[0].materias.map((m) => linha(m.id, m.nome, `/materias/${m.id}`, [m]))
    : estudos.map((e) => linha(e.id, e.nome, `/estudos/${e.id}`, e.materias))
  return linhas.filter((l) => l.total > 0)
}
