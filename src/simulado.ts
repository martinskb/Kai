/** Como a prova é: quantas questões, quanto tempo e quantas erradas anulam uma certa (0: nenhuma). */
export type Regras = { questoes: number; minutos: number; anulam: number }

/** Reparte as questões conforme o peso. Sem peso, a matéria conta como a média das outras; a que não tem questões bastantes passa o resto adiante. */
export function dividir(quantas: number, materias: { id: string; peso: number | null; tem: number }[]): Map<string, number> {
  const pesos = materias.flatMap((m) => m.peso ?? [])
  const media = pesos.length ? pesos.reduce((n, p) => n + p, 0) / pesos.length : 1
  const parte = new Map(materias.map((m) => [m.id, 0]))
  const total = Math.min(quantas, materias.reduce((n, m) => n + m.tem, 0))
  for (let i = 0; i < total; i++) {
    // a próxima vai para quem está mais atrás do que deveria ter
    const [vez] = materias.filter((m) => parte.get(m.id)! < m.tem)
      .sort((a, b) => (parte.get(a.id)! + 0.5) / (a.peso ?? media) - (parte.get(b.id)! + 0.5) / (b.peso ?? media))
    parte.set(vez.id, parte.get(vez.id)! + 1)
  }
  return parte
}

/** De 0 a 100, com uma casa. */
export const notaDe = (certas: number, erradas: number, total: number, anulam: number): number =>
  total === 0 ? 0 : Math.round((Math.max(0, certas - (anulam ? erradas / anulam : 0)) / total) * 1000) / 10
