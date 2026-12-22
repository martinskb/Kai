import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { z } from 'zod'
import { estudo, materia, questao, type Db } from './db/schema'
import { perguntarComAcento } from './gemini'
import { DADO, lista, objeto, S, tentar } from './leitor'

const POR_VEZ = 40
const OUTROS = 'Outros'

/** Só as copiadas de prova: as que a IA criou têm sempre explicação, e mostrariam o que ela gosta de perguntar. */
const deProva = (userId: string, estudoId: string) => and(eq(materia.userId, userId), eq(materia.estudoId, estudoId), isNull(questao.explicacao))

/** Quantas questões de prova cada assunto teve, do que mais caiu ao que menos. Nulo quando o estudo não é da pessoa. */
export async function oQueMaisCai(db: Db, userId: string, estudoId: string) {
  const [[e], linhas] = await Promise.all([
    db.select({ nome: estudo.nome }).from(estudo).where(and(eq(estudo.id, estudoId), eq(estudo.userId, userId))),
    db.select({ id: materia.id, nome: materia.nome, assunto: questao.assunto, n: sql`count(*)`.mapWith(Number) })
      .from(questao).innerJoin(materia, eq(materia.id, questao.materiaId)).where(deProva(userId, estudoId)).groupBy(materia.id, questao.assunto),
  ])
  if (!e) return null
  const materias = new Map<string, { id: string; nome: string; total: number; assuntos: { nome: string; n: number }[] }>()
  for (const { id, nome, assunto, n } of linhas) {
    if (!assunto) continue
    const m = materias.get(id) ?? { id, nome, total: 0, assuntos: [] }
    materias.set(id, m)
    m.total += n
    m.assuntos.push({ nome: assunto, n })
  }
  for (const m of materias.values()) m.assuntos.sort((a, b) => Number(a.nome === OUTROS) - Number(b.nome === OUTROS) || b.n - a.n || a.nome.localeCompare(b.nome))
  return {
    nome: e.nome, faltam: linhas.filter((l) => !l.assunto).reduce((n, l) => n + l.n, 0),
    materias: [...materias.values()].sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome)),
  }
}

/** Uma leva por vez, de uma matéria só: parar no meio não perde o que já foi separado. */
export async function separarPorAssunto(db: Db, chaveGemini: string | undefined, userId: string, estudoId: string): Promise<void> {
  const [vez] = await db.select({ id: materia.id, nome: materia.nome, topicos: materia.topicos }).from(questao).innerJoin(materia, eq(materia.id, questao.materiaId))
    .where(and(deProva(userId, estudoId), isNull(questao.assunto))).orderBy(asc(materia.id)).limit(1)
  if (!vez) return
  const [questoes, usados] = await Promise.all([
    db.select({ id: questao.id, enunciado: questao.enunciado, alternativas: questao.alternativas }).from(questao)
      .where(and(eq(questao.materiaId, vez.id), isNull(questao.explicacao), isNull(questao.assunto))).orderBy(asc(questao.criadaEm)).limit(POR_VEZ),
    db.selectDistinct({ assunto: questao.assunto }).from(questao).where(and(eq(questao.materiaId, vez.id), isNull(questao.explicacao))),
  ])
  const jaUsados = usados.flatMap((u) => u.assunto ?? []).filter((a) => a !== OUTROS)
  const { itens } = await tentar(chaveGemini, async (chave) => z.object({ itens: z.array(z.object({ numero: z.number(), assunto: z.string().trim() })) }).parse(await perguntarComAcento(chave, {
    partes: [{ text: `${DADO}
Diga o assunto de cada questão de prova da matéria ${JSON.stringify(vez.nome)}, para contar quais caem mais.
itens: um por questão. assunto: de 1 a 6 palavras, no tamanho de uma aula: "Crase", "Atos administrativos". Nem a matéria inteira, nem o detalhe da questão.
Questões do mesmo assunto levam o nome escrito igual.${jaUsados.length ? ` Use um destes sempre que couber: ${JSON.stringify(jaUsados)}.` : ''}
Escreva em português do Brasil, com acentos e cedilha.
${vez.topicos?.length ? `\nO que o edital cobra nela, para se guiar:\n${vez.topicos.join('\n').slice(0, 6000)}\n` : ''}
QUESTÕES:
${questoes.map((q, i) => `${i + 1}. ${q.enunciado.slice(-900)}${q.alternativas ? `\n${q.alternativas.join(' | ').slice(0, 500)}` : ''}`).join('\n\n')}` }],
    schema: objeto({ itens: lista(objeto({ numero: { type: 'INTEGER' }, assunto: S })) }), limiteMs: 60_000, esperas: [3000, 10_000], maximo: 6000,
  })), 'Não consegui separar as questões. Tente daqui a pouco.')
  // maiúscula ou espaço a mais não cria outro assunto; a que ele pulou não volta para sempre
  const nomes = new Map(jaUsados.map((a) => [a.toLowerCase(), a]))
  const grupos = new Map<string, string[]>()
  questoes.forEach((q, i) => {
    const dito = itens.find((x) => x.numero === i + 1)?.assunto.replace(/\s+/g, ' ').slice(0, 80) || OUTROS
    const nome = nomes.get(dito.toLowerCase()) ?? dito
    nomes.set(dito.toLowerCase(), nome)
    grupos.set(nome, [...(grupos.get(nome) ?? []), q.id])
  })
  await Promise.all([...grupos].map(([assunto, ids]) => db.update(questao).set({ assunto }).where(inArray(questao.id, ids))))
}
