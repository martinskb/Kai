export type Item = { titulo: string; materia: string; minutos: number; rever: boolean }
export type Fila = { id: string; prova: string | null; itens: Item[] }
export type Bloco = Item & { estudo: string; continua: boolean }

const MENOR = 10
const DIAS = 365
// sem data de prova, o estudo divide o tempo como se ela fosse daqui a quatro meses
const SEM_PROVA = 120

export const somarDias = (data: string, n: number) => {
  const d = new Date(`${data}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
const diaDaSemana = (data: string) => new Date(`${data}T12:00:00Z`).getUTCDay()

/**
 * Põe o que falta estudar nos dias que a pessoa tem, sempre a partir de hoje: o que atrasou se espalha sozinho.
 * A vez é de quem tem mais por fazer em relação ao tempo que resta até a prova. Dentro de um estudo, a ordem da trilha não muda.
 * `semana`: minutos por dia, de domingo a sábado. `usados`: o que já foi estudado hoje.
 */
export function distribuir(hoje: string, semana: number[], filas: Fila[], usados = 0) {
  const tempo = Array.from({ length: DIAS }, (_, i) => {
    const data = somarDias(hoje, i)
    return { data, minutos: Math.max(0, semana[diaDaSemana(data)] - (i === 0 ? usados : 0)) }
  })
  const abertas = filas.map((f) => ({ ...f, prova: f.prova && f.prova > hoje ? f.prova : null, itens: f.itens.map((x) => ({ ...x, comecou: false })), fim: null as string | null }))
  // tempo livre do dia i em diante, para saber quanto resta até uma data
  const depois = new Array<number>(DIAS + 1).fill(0)
  for (let i = DIAS - 1; i >= 0; i--) depois[i] = depois[i + 1] + tempo[i].minutos
  const limite = (f: (typeof abertas)[number]) => {
    const i = f.prova ? tempo.findIndex((d) => d.data >= f.prova!) : SEM_PROVA
    return i < 0 ? DIAS : i
  }
  const dias = tempo.map(({ data, minutos }, i) => {
    let livre = minutos
    const blocos: Bloco[] = []
    while (livre >= MENOR) {
      let vez: (typeof abertas)[number] | undefined
      let maior = 0
      for (const f of abertas) {
        if (f.itens.length === 0 || (f.prova && data >= f.prova)) continue
        const aperto = f.itens.reduce((n, x) => n + x.minutos, 0) / Math.max(1, depois[i] - depois[Math.max(i + 1, limite(f))])
        if (aperto > maior) { maior = aperto; vez = f }
      }
      if (!vez) break
      const [{ comecou, ...item }] = vez.itens
      // não deixa para o outro dia uma sobra que nem vale sentar para fazer
      const agora = item.minutos - livre < MENOR ? item.minutos : livre
      blocos.push({ ...item, minutos: agora, estudo: vez.id, continua: comecou })
      livre -= agora
      if (agora === item.minutos) vez.itens.shift()
      else vez.itens[0] = { ...item, minutos: item.minutos - agora, comecou: true }
      vez.fim = data
    }
    return { data, blocos }
  })
  return { dias, estudos: abertas.map((f) => ({ id: f.id, fim: f.itens.length === 0 ? f.fim : null, faltam: f.itens.reduce((n, x) => n + x.minutos, 0) })) }
}
