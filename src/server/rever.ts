import { and, eq } from 'drizzle-orm'
import { perguntaDe, type Topico } from '../rascunho'
import { material, materia, questao, type Db } from './db/schema'
import { procurar } from './duvidas'
import type { Questao } from './regras/questoes'
import { semAcento } from './trechos'

/** O tópico que explica uma questão errada: o que ela já traz, a página que ela cita, ou o trecho do estudo que mais fala dela. Não gasta Gemini. */
export async function apontar(db: Db, userId: string, q: Questao): Promise<Topico | null> {
  if (q.topico?.leitura) return q.topico
  const [dona] = await db.select({ estudoId: materia.estudoId }).from(materia).where(eq(materia.id, q.materiaId))
  const achado = await pelaFonte(db, userId, dona.estudoId, q.fonte) ?? await peloTexto(db, userId, dona.estudoId, q)
  if (!achado) return q.topico
  const topico = { titulo: q.topico?.titulo ?? achado.titulo.slice(0, 200), leitura: achado.leitura }
  await db.update(questao).set({ topico }).where(eq(questao.id, q.id))
  return topico
}

async function pelaFonte(db: Db, userId: string, estudoId: string, fonte: string | null): Promise<Topico | null> {
  const [, titulo, pagina] = /^(.+), página (\d+)$/.exec(fonte ?? '') ?? []
  if (!titulo) return null
  const [m] = await db.select({ id: material.id }).from(material).where(and(eq(material.userId, userId), eq(material.estudoId, estudoId), eq(material.titulo, titulo))).limit(1)
  return m ? { titulo: fonte!, leitura: { tipo: 'material', id: m.id, pagina: Number(pagina) } } : null
}

async function peloTexto(db: Db, userId: string, estudoId: string, q: Questao): Promise<Topico | null> {
  const letras = (t: string) => semAcento(t).replace(/[^a-z0-9]/g, '')
  const pergunta = perguntaDe(q.enunciado)
  const comeco = letras(pergunta).slice(0, 50)
  // a prova de onde ela saiu também está guardada, e repetir a questão não ensina
  const trecho = (await procurar(db, userId, estudoId, `${pergunta} ${q.explicacao ?? ''}`.slice(0, 1200), q.materiaId, true)).find((t) => !letras(t.texto).includes(comeco))
  if (!trecho) return null
  const { titulo, conteudo, material: id, pagina } = trecho.fonte
  return {
    titulo: trecho.topico ? `${titulo}, ${trecho.topico}` : titulo,
    leitura: conteudo ? { tipo: 'conteudo', id: conteudo, pagina: null } : { tipo: 'material', id: id!, pagina },
  }
}
