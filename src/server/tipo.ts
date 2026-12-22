import { z } from 'zod'
import { TIPOS_DE_PDF } from '../rascunho'
import { perguntar } from './gemini'
import { DADO, objeto, S, tentar } from './leitor'

export const comecoDoPdf = z.object({
  nome: z.string().max(300), total: z.number().int().min(1), indice: z.array(z.string().max(300)).max(40).default([]),
  paginas: z.array(z.string().max(4000)).min(1).max(8).refine((p) => p.join('').trim().length > 40, 'Este PDF não tem texto nas primeiras páginas.'),
}, 'Não consegui ver o começo deste PDF.')

/** O que é o PDF, pelas primeiras páginas: só o texto delas vai, nunca o arquivo. */
export const descobrirTipo = (chaveGemini: string | undefined, { nome, total, indice, paginas }: z.output<typeof comecoDoPdf>, materias: string[]) =>
  tentar(chaveGemini, async (chave) => {
    const lido = z.object({ tipo: z.enum(TIPOS_DE_PDF), titulo: z.string().trim(), materia: z.string().trim() }).parse(await perguntar(chave, {
      partes: [{ text: `${DADO}
Diga o que é este arquivo, pelas primeiras páginas dele.
tipo: edital (de concurso ou seleção, ou o guia oficial de uma certificação); prova (prova ou lista com questões para responder); gabarito (só as respostas); lei (lei, decreto, resolução, súmula); livro (livro ou apostila com capítulos); texto (artigo, resumo, aula ou outro texto para estudar).
titulo: como a pessoa chamaria o arquivo, até 80 letras. Lei com número e ano; livro sem o autor; edital começa com "Edital", ou "Guia da prova" se for de certificação.
materia: a matéria a que ele pertence, só se for uma desta lista, igual ao que está nela; senão, vazio: ${JSON.stringify(materias.slice(0, 60))}

Arquivo ${JSON.stringify(nome)}, ${total} páginas.${indice.length ? `\nÍndice: ${JSON.stringify(indice)}` : ''}
${paginas.map((p, i) => `[Página ${i + 1}] ${p.replace(/\s+/g, ' ')}`).join('\n')}` }],
      schema: objeto({ tipo: { type: 'STRING', enum: [...TIPOS_DE_PDF] }, titulo: S, materia: S }), limiteMs: 15_000, esperas: [1500], maximo: 500,
    }))
    return { tipo: lido.tipo, titulo: lido.titulo.slice(0, 200), materia: materias.find((m) => m.toLowerCase() === lido.materia.toLowerCase()) ?? null }
  }, 'Não consegui ver o que é este PDF.')
