import type { App } from '../apps'
import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import { estudo, questao, simulado, tentativa, type Db } from './db/schema'
import { criarDoQueSabe } from './leitor'
import { estiloDoEstudo } from './regras/estudos'
import { listarMaterias } from './regras/materias'
import { colunas, RegraInvalida } from './regras/questoes'

const MINUTOS_POR_QUESTAO = 2

/** Poucas questões de cada matéria, para medir o que a pessoa já sabe. As que faltam, o Gemini cria sem passar pela conferência dela: ver antes estragaria a prova.
 * Nulo quando o estudo não é da pessoa. */
export async function criarDiagnostico(db: Db, chaveGemini: string | undefined, userId: string, estudoId: string, origem: App | null = null) {
  const [dono] = await db.select({ id: estudo.id }).from(estudo).where(and(eq(estudo.id, estudoId), eq(estudo.userId, userId)))
  if (!dono) return null
  const materias = (await listarMaterias(db, userId)).filter((m) => m.estudoId === estudoId)
  if (materias.length === 0) throw new RegraInvalida('Este estudo ainda não tem matérias.')
  const cada = Math.max(1, Math.min(4, Math.floor(30 / materias.length)))
  // só as nunca respondidas: as outras já contam no que ela sabe
  const novas = await db.select({ id: questao.id, materiaId: questao.materiaId }).from(questao)
    .where(and(inArray(questao.materiaId, materias.map((m) => m.id)), sql`not exists (select 1 from ${tentativa} where ${tentativa.questaoId} = ${questao.id})`)).orderBy(asc(questao.criadaEm))
  const tem = (id: string) => novas.filter((q) => q.materiaId === id)
  const faltas = materias.map((m) => ({ id: m.id, nome: m.nome, topicos: m.topicos ?? [], faltam: cada - tem(m.id).length - m.respondidas })).filter((m) => m.faltam > 0)
  if (faltas.length > 0) {
    const estilo = await estiloDoEstudo(db, userId, estudoId)
    const grupos = Array.from({ length: Math.ceil(faltas.length / 4) }, (_, i) => faltas.slice(i * 4, i * 4 + 4))
    // cada grupo guarda o seu: se o Gemini falhar em um, tentar de novo só cria o que faltou
    const feitos = await Promise.allSettled(grupos.map(async (grupo) => {
      const criadas = await criarDoQueSabe(chaveGemini, grupo, estilo)
      if (criadas.length > 0) {
        novas.push(...await db.insert(questao).values(criadas.map(({ materia, ...q }) => ({
          ...colunas({ tipo: q.tipo, enunciado: q.enunciado, alternativas: q.alternativas, gabarito: q.gabarito, explicacao: q.explicacao, fonte: 'Criada por IA: diagnóstico' }), materiaId: materia,
        }))).returning({ id: questao.id, materiaId: questao.materiaId }))
      }
    }))
    const falha = feitos.find((f) => f.status === 'rejected')
    if (falha) throw falha.reason
  }
  const questoes = materias.flatMap((m) => tem(m.id).slice(0, cada).map((q) => ({ id: q.id, tentativa: crypto.randomUUID() })))
  if (questoes.length === 0) throw new RegraInvalida('Não consegui montar a prova. Tente daqui a pouco.')
  const [novo] = await db.insert(simulado).values({ userId, estudoId, minutos: Math.max(10, questoes.length * MINUTOS_POR_QUESTAO), anulam: 0, diagnostico: true, origem, questoes }).returning({ id: simulado.id })
  return novo
}
