import { and, eq, inArray, sql } from 'drizzle-orm'
import { z } from 'zod'
import { distribuir, type Fila } from '../../cronograma'
import { conteudo, estudo, material, pagina, rotina, type Db, type Etapa } from '../db/schema'
import { listarMaterias } from './materias'
import { verTrilha } from './trilha'

export const novoCronograma = z.object({
  semana: z.array(z.number().int().min(0).max(720)).length(7).refine((s) => s.some((m) => m > 0), 'Escolha ao menos um dia.'),
  estudos: z.array(z.object({ id: z.guid(), dentro: z.boolean(), prova: z.iso.date('Confira a data da prova.').nullable() })).max(200),
}, 'Confira os dias e os estudos.')

const MOSTRAR = 14
const LETRAS_POR_MINUTO = 800
export const dataDe = (quando: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(quando)

/** Matéria que vale mais que a média do estudo ganha tempo; a que vale menos cede um pouco, sem deixar de caber a leitura. */
export function maisTempo(m: { peso: number | null }, doEstudo: { peso: number | null }[]): number {
  const pesos = doEstudo.flatMap((x) => x.peso ?? [])
  if (!m.peso || pesos.length < 2) return 1
  return Math.min(1.5, Math.max(0.75, m.peso / (pesos.reduce((n, p) => n + p, 0) / pesos.length)))
}

export async function guardarCronograma(db: Db, userId: string, { semana, estudos }: z.output<typeof novoCronograma>) {
  await db.insert(rotina).values({ userId, semana }).onConflictDoUpdate({ target: rotina.userId, set: { semana } })
  await Promise.all(estudos.map((e) => db.update(estudo).set({ prova: e.prova, foraDoCronograma: !e.dentro }).where(and(eq(estudo.id, e.id), eq(estudo.userId, userId)))))
}

/** Nada fica guardado além dos dias e das datas: o plano é refeito a cada vez, com o que ainda falta. */
export async function verCronograma(db: Db, userId: string, agora = new Date()) {
  const [[r], estudos, materias] = await Promise.all([
    db.select({ semana: rotina.semana }).from(rotina).where(eq(rotina.userId, userId)),
    db.select({ id: estudo.id, nome: estudo.nome, prova: estudo.prova, fora: estudo.foraDoCronograma, trilha: estudo.trilha }).from(estudo).where(eq(estudo.userId, userId)).orderBy(estudo.criadoEm),
    listarMaterias(db, userId),
  ])
  const lista = estudos.map((e) => ({ id: e.id, nome: e.nome, prova: e.prova, dentro: !e.fora, etapas: e.trilha?.etapas.filter((x) => materias.some((m) => m.id === x.materia)).length ?? 0 }))
  if (!r) return { semana: null, estudos: lista.map((e) => ({ ...e, fim: null, faltam: 0 })), feitas: [], dias: [] }

  const hoje = dataDe(agora)
  const dentro = estudos.filter((e) => !e.fora)
  const vistas = await Promise.all(dentro.map(async (e) => ({ ...e, vista: (await verTrilha(db, userId, e.id))! })))
  const medir = await medida(db, vistas.flatMap((v) => v.vista.etapas.map((e) => ({ ...e, leitura: e.leitura?.id ?? null }))))
  const minutos = (e: (typeof vistas)[number]['vista']['etapas'][number]) => {
    const m = materias.find((x) => x.id === e.materia.id)
    const estudar = medir(e) + Math.min(e.questoes.total, 20) * 1.5
    // quem já acerta quase tudo passa mais rápido
    const domina = m && m.respondidas >= 10 && m.certas / m.respondidas >= 0.8 ? 0.6 : 1
    const vale = m ? maisTempo(m, materias.filter((x) => x.estudoId === m.estudoId)) : 1
    return Math.round(Math.min(240, Math.max(15, (estudar || 30) * domina * vale)) / 5) * 5
  }
  const filas: Fila[] = vistas.map((v) => ({
    id: v.id, prova: v.prova,
    itens: [
      ...v.vista.rever.map((x) => ({ titulo: x.topico?.titulo ?? x.materia.nome, materia: x.materia.nome, minutos: Math.min(20, 5 + 5 * x.erros), rever: true })),
      ...v.vista.etapas.filter((e) => !e.feitaEm).map((e) => ({ titulo: e.titulo, materia: e.materia.nome, minutos: minutos(e), rever: false })),
    ],
  }))
  const feitas = vistas.flatMap((v) => v.vista.etapas.filter((e) => e.feitaEm && dataDe(new Date(e.feitaEm)) === hoje).map((e) => ({ estudo: v.id, titulo: e.titulo, materia: e.materia.nome, minutos: minutos(e) })))
  const plano = distribuir(hoje, r.semana, filas, feitas.reduce((n, f) => n + f.minutos, 0))
  return {
    semana: r.semana, feitas, dias: plano.dias.slice(0, MOSTRAR),
    estudos: lista.map((e) => ({ ...e, fim: null, faltam: 0, ...plano.estudos.find((p) => p.id === e.id) })),
  }
}

/** Minutos de leitura de cada etapa, pelo tamanho do texto: o capítulo, o material inteiro ou o resumo. */
async function medida(db: Db, etapas: Pick<Etapa, 'leitura' | 'pagina' | 'topico'>[]) {
  const ids = [...new Set(etapas.flatMap((e) => e.leitura ?? []))]
  if (ids.length === 0) return () => 0
  const [paginas, livros, textos] = await Promise.all([
    db.select({ id: pagina.materialId, numero: pagina.numero, letras: sql`length(${pagina.texto})`.mapWith(Number) }).from(pagina).where(inArray(pagina.materialId, ids)),
    db.select({ id: material.id, capitulos: material.capitulos }).from(material).where(inArray(material.id, ids)),
    db.select({ id: conteudo.id, letras: sql`length(${conteudo.texto})`.mapWith(Number) }).from(conteudo).where(inArray(conteudo.id, ids)),
  ])
  return (e: { leitura: { id: string } | null; topico: string | null }) => {
    const id = e.leitura?.id
    if (!id) return 0
    const texto = textos.find((t) => t.id === id)
    if (texto) return texto.letras / LETRAS_POR_MINUTO
    const cap = livros.find((l) => l.id === id)?.capitulos?.find((c) => c.titulo === e.topico)
    const letras = paginas.reduce((n, p) => (p.id === id && (!cap || (p.numero >= cap.de && p.numero <= cap.ate)) ? n + p.letras : n), 0)
    // a mesma lei lida em várias etapas: cada uma leva a sua parte
    return letras / LETRAS_POR_MINUTO / (cap ? 1 : etapas.filter((x) => x.leitura === id).length)
  }
}
