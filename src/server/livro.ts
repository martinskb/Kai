import { and, asc, between, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import type { Rascunho } from '../rascunho'
import { conferirCriadas } from '../web/conferir'
import { estudo, material, materia, pagina, questao, type Capitulo, type Db } from './db/schema'
import { perguntar } from './gemini'
import { criarDoTexto, DADO, lista, objeto, S, tentar } from './leitor'
import { criarMateria, listarMaterias } from './regras/materias'
import { estiloDoEstudo } from './regras/estudos'
import { RegraInvalida } from './regras/questoes'
import { definirTrilha, verTrilha } from './regras/trilha'

const POR_CAPITULO = 10
export const capitulosEscolhidos = z.object({ capitulos: z.array(z.number().int().min(0)).min(1, 'Escolha ao menos um capítulo.').max(200) }, 'Escolha os capítulos.')
/** Começos em ordem viram intervalos: cada capítulo vai até a página antes do próximo. */
export const comFim = (comecos: { titulo: string; pagina: number }[], total: number): Capitulo[] => {
  const certos = comecos.map((c) => ({ titulo: c.titulo.trim().replace(/\s+/g, ' ').slice(0, 200), de: c.pagina })).filter((c) => c.titulo && c.de >= 1 && c.de <= total).sort((a, b) => a.de - b.de)
  // o capítulo é achado pelo nome: dois iguais ganham número
  const vistos = new Map<string, number>()
  return certos.map((c, i) => {
    const vez = (vistos.get(c.titulo) ?? 0) + 1
    vistos.set(c.titulo, vez)
    return { titulo: vez > 1 ? `${c.titulo} (${vez})` : c.titulo, de: c.de, ate: Math.max(c.de, (certos[i + 1]?.de ?? total + 1) - 1) }
  })
}

const daPessoa = (userId: string, id: string) => and(eq(material.id, id), eq(material.userId, userId))
async function buscar(db: Db, userId: string, id: string) {
  const [m] = await db.select({ id: material.id, estudoId: material.estudoId, titulo: material.titulo, materiaId: material.materiaId, materia: materia.nome, capitulos: material.capitulos, rascunhos: material.rascunhos, trilha: estudo.trilha })
    .from(material).innerJoin(estudo, eq(estudo.id, material.estudoId)).leftJoin(materia, eq(materia.id, material.materiaId)).where(daPessoa(userId, id))
  return m
}

/** O livro com seus capítulos e o que já há de cada um. Nulo quando não é da pessoa. */
export async function verLivro(db: Db, userId: string, id: string) {
  const m = await buscar(db, userId, id)
  if (!m) return null
  const prontas = m.materiaId ? await db.select({ topico: sql<string>`${questao.topico}->>'titulo'` }).from(questao).where(and(eq(questao.materiaId, m.materiaId), sql`${questao.topico} is not null`)) : []
  const topicos = [...prontas.map((q) => q.topico), ...m.rascunhos.map((r) => r.topico?.titulo)]
  return {
    titulo: m.titulo, estudoId: m.estudoId, materiaId: m.materiaId, faltam: m.rascunhos.length,
    capitulos: m.capitulos?.map((c) => ({ ...c, questoes: topicos.filter((t) => t === c.titulo).length, naTrilha: m.trilha?.etapas.some((e) => e.leitura === id && e.topico === c.titulo) ?? false })) ?? null,
  }
}

/** Para o livro sem índice no arquivo: o sumário e o começo de cada página bastam, sem mandar o texto todo. */
export async function acharCapitulos(db: Db, chaveGemini: string | undefined, userId: string, id: string) {
  const paginas = await db.select({ numero: pagina.numero, texto: sql<string>`left(${pagina.texto}, case when ${pagina.numero} <= 20 then 4000 else 160 end)` })
    .from(pagina).innerJoin(material, eq(material.id, pagina.materialId)).where(daPessoa(userId, id)).orderBy(asc(pagina.numero))
  if (paginas.length === 0) return null
  const total = paginas.at(-1)!.numero
  const { capitulos } = await tentar(chaveGemini, async (chave) => z.object({ capitulos: z.array(z.object({ titulo: z.string(), pagina: z.number().int() })) }).parse(await perguntar(chave, {
    partes: [{ text: `${DADO}
Abaixo estão as primeiras páginas de um livro e o começo de cada uma das outras. O número entre colchetes é a posição da página no arquivo.
capitulos: os capítulos do livro, na ordem, sem capa, sumário, prefácio, agradecimentos, índice remissivo e referências.
- titulo: como está no livro, com o número se houver.
- pagina: a posição no arquivo em que o capítulo começa, dos colchetes. O número impresso no sumário costuma ser outro: confira pelo começo das páginas.
Se não houver capítulos, separe pelas grandes partes do texto.

${paginas.map((p) => `[${p.numero}] ${p.texto.replace(/\s+/g, ' ')}`).join('\n')}` }],
    schema: objeto({ capitulos: lista(objeto({ titulo: S, pagina: { type: 'INTEGER' } })) }), limiteMs: 60_000, esperas: [3000, 12_000], insistir: true, maximo: 12_000,
  })), 'Não consegui achar os capítulos. Tente daqui a pouco.')
  const certos = comFim(capitulos.slice(0, 200), total)
  if (certos.length === 0) throw new RegraInvalida('Não achei os capítulos deste livro.')
  await db.update(material).set({ capitulos: certos }).where(daPessoa(userId, id))
  return certos
}

/** O livro vira uma matéria, e cada capítulo escolhido uma etapa no fim da trilha. Repetir não duplica. */
export async function montarLivro(db: Db, userId: string, id: string, escolhidos: number[]) {
  const m = await buscar(db, userId, id)
  if (!m?.capitulos) return null
  const nome = m.titulo.slice(0, 80)
  const materiaId = m.materiaId
    ?? (await listarMaterias(db, userId)).find((x) => x.estudoId === m.estudoId && x.nome.toLowerCase() === nome.toLowerCase())?.id
    ?? (await criarMateria(db, userId, m.estudoId, nome))!.id
  await db.update(material).set({ materiaId }).where(daPessoa(userId, id))
  const antes = m.trilha?.etapas ?? []
  const novas = m.capitulos.filter((c, i) => escolhidos.includes(i) && !antes.some((e) => e.leitura === id && e.topico === c.titulo))
    .map((c) => ({ titulo: c.titulo, materia: materiaId, orientacao: '', leitura: id, pagina: c.de, topico: c.titulo }))
  // uma etapa antiga pode apontar para algo apagado, e isso não impede o livro de entrar
  if (novas.length > 0) await definirTrilha(db, userId, m.estudoId, [...await validas(db, userId, m.estudoId, antes), ...novas])
  return { materia: materiaId, etapas: novas.length }
}

async function validas(db: Db, userId: string, estudoId: string, etapas: NonNullable<Awaited<ReturnType<typeof buscar>>['trilha']>['etapas']) {
  const vistas = (await verTrilha(db, userId, estudoId))!.etapas
  return etapas.flatMap((e) => {
    const v = vistas.find((x) => x.id === e.id)
    return v ? [{ ...e, leitura: v.leitura?.id ?? null }] : []
  })
}

/** Exercícios de um capítulo, tirados só do texto dele. Entram no próprio livro como rascunho. */
export async function exercitarCapitulo(db: Db, chaveGemini: string | undefined, userId: string, id: string, qual: number) {
  const m = await buscar(db, userId, id)
  const cap = m?.capitulos?.[qual]
  if (!m || !cap) return null
  if (!m.materia) throw new RegraInvalida('Escolha os capítulos primeiro.')
  if (m.rascunhos.length + POR_CAPITULO > 400) throw new RegraInvalida('Confira as que já estão prontas antes de criar mais.')
  const paginas = await db.select({ texto: pagina.texto }).from(pagina).where(and(eq(pagina.materialId, id), between(pagina.numero, cap.de, cap.ate))).orderBy(asc(pagina.numero))
  // shortcut: capítulo com mais de 120 mil letras (umas 60 páginas) só vale até ali; dividir em partes se aparecer um assim
  const texto = paginas.map((p) => p.texto).join('\n').slice(0, 120_000)
  if (texto.trim().length < 300) throw new RegraInvalida('Este capítulo quase não tem texto.')
  const novas = await criarDoTexto(chaveGemini, `${m.titulo}: ${cap.titulo}`, texto, POR_CAPITULO, 'misto', await estiloDoEstudo(db, userId, m.estudoId))
  const rascunhos: Rascunho[] = conferirCriadas(novas.map((q) => ({ ...q, pagina: null, materia: m.materia!.slice(0, 80) })), paginas.map((p) => p.texto)).map((r) => {
    const onde = cap.de + (r.pagina ?? 1) - 1
    return { ...r, id: crypto.randomUUID(), pagina: onde, fonte: `${m.titulo}, página ${onde}`.slice(0, 300), topico: { titulo: cap.titulo, leitura: { tipo: 'material', id, pagina: onde } } }
  })
  await db.update(material).set({ rascunhos: sql`${material.rascunhos} || ${JSON.stringify(rascunhos)}::jsonb` }).where(daPessoa(userId, id))
  return { feitas: rascunhos.length }
}
