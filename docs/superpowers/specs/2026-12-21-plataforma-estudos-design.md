# Plataforma de estudos: desenho

Data: 2026-12-21. Situação: aguardando aprovação do Kaio.
Itens marcados com (proposta) são escolhas do Claude, abertas a correção.

## Para que serve

Plataforma pessoal para estudar **qualquer tema**: a pessoa manda PDFs e links, gera e responde
questões e acompanha os acertos. O concurso da ANPD é só o primeiro uso e não define o produto.
Uso próprio, talvez com mais uma ou duas pessoas, cada uma com seu login.

**Fora do escopo:** gamificação do Lume, cadastro aberto ao público, regras presas a um concurso ou banca.

**Seria um fracasso se:** só servisse para concurso, dependesse do PC ou do servidor de casa ligado,
ou se a IA respondesse sobre o tema em geral ignorando o material enviado.

## Caminhos considerados

- **A. Tudo em TypeScript na Cloudflare (escolhido).** Site, API e MCP num projeto só. O Kaio pediu
  o MCP na Cloudflare, no mesmo domínio, sem túnel nem Tailscale. Custo: reescrever o Python do Lume e
  do kaio_MCP, levando só as ideias.
- **B. Site na Cloudflare e API em Python.** Copia mais código, mas exige outro servidor e túnel. Descartado.

## Estrutura

- Um Worker serve o site, a API (`/api`) e o MCP (`/mcp`) no mesmo domínio. (proposta: caminho `/mcp`
  em vez de subdomínio, para login e OAuth ficarem num endereço só)
- React + Vite, Hono, Drizzle, Better Auth. (proposta)
- Neon (Postgres) para dados; R2 para PDFs e fotos.
- As regras ficam em funções únicas, usadas pela API e pelo MCP. Toda consulta filtra pela pessoa logada.

## Login

- A pessoa digita usuário e senha. Por trás, o e-mail é `usuario@estudos.invalid` (proposta: `.invalid`
  é reservado e nunca pertence a ninguém; `estudos.com.br` pode ter dono).
- Senha só como hash, pela biblioteca. Sem cadastro aberto: contas e novas senhas saem de um comando.
- O mesmo login autoriza o Claude e o ChatGPT no OAuth do MCP.

## Tabelas

Etapa 1:
- Tabelas de login do Better Auth.
- `materia`: id, user_id, nome, criada_em.
- `questao`: id, materia_id, tipo (`certo_errado` | `multipla`), enunciado, alternativas (JSON, só na
  múltipla), gabarito, explicacao, fonte, criada_em.
- `tentativa`: id, user_id, questao_id, resposta (vazia = em branco), respondida_em.

Acerto não é gravado: é calculado comparando resposta e gabarito, então corrigir um gabarito corrige o
histórico. O resumo mostra acertos, erros e em branco, sem desconto por erro.

Etapa 3:
- `material`: id, materia_id, tipo (`pdf` | `link`), titulo, url ou chave no R2, criado_em.
- `material_pagina`: material_id, numero, texto.
- `questao` ganha `material_id`, `pagina` e `situacao` (`rascunho` | `aprovada`).

## Gemini: um perfil por tarefa

Aproveita o que o Lume já faz: lista de modelos com troca quando a cota acaba, pausa de 15 minutos no
modelo que falhou, resposta em JSON com formato fixo e texto do material isolado como dado, nunca como instrução.

| Tarefa | Perfil |
|---|---|
| Tirar dúvida | modelos lite primeiro, raciocínio baixo, 20 s por modelo, resposta aparecendo aos poucos |
| Gerar questões do material | modelos na ordem normal, raciocínio baixo, até 60 s, saída em JSON |
| Ler PDF escaneado | modelos na ordem normal, até 90 s |

Os dois primeiros perfis são os do Lume; o terceiro é proposta, com base no tempo que ele usa para vídeo.
Os valores ficam num lugar só, para ajustar depois de medir.

Foco no material: cada pedido leva a matéria e os trechos das páginas escolhidas. A resposta cita a página
e avisa quando a informação não está no material.

## MCP e Gemini: quem faz o quê

- **Dentro do site**, os botões usam o Gemini. O site não consegue acionar o Claude ou o ChatGPT: no MCP,
  são eles que chamam a plataforma.
- **Dentro do Claude ou do ChatGPT**, o assistente lê o material e faz o trabalho ele mesmo, salvando o
  resultado na plataforma. Também pode pedir ao Gemini, e ele decide.

Ferramentas: `listar_materias`, `criar_materia`, `listar_materiais`, `ler_material` (por páginas),
`buscar_no_material`, `listar_questoes`, `salvar_questoes`, `registrar_tentativa`, `ver_desempenho`,
`gerar_questoes_com_gemini`. A descrição desta última orienta: use para lotes grandes ou quando a pessoa
pedir; no resto, faça você mesmo e chame `salvar_questoes`. Não há ferramenta de apagar. (proposta)

Questões criadas por qualquer IA entram como rascunho até a pessoa aprovar. (proposta)

## Importação

- PDF: o navegador extrai o texto por página e envia texto e arquivo (proposta: poupa o limite de
  processamento da Cloudflare). Página sem texto vai para o Gemini.
- Link: o Worker busca a página e guarda o texto. Só http/https, com limite de tamanho e de tempo.
- Falha na importação mostra o motivo e não deixa material pela metade.

## Etapas

1. **Base local:** tabelas, login, matérias, questões, responder, resumo e testes. Banco local, sem conta.
   Pronto quando duas contas usam o app e uma não enxerga nada da outra.
2. **Publicação:** Neon e Cloudflare. Primeiro teste: o login cabe no limite do plano.
3. **Materiais e Gemini:** importar PDF e link, dúvidas e geração de questões.
4. **MCP:** OAuth e ferramentas; Claude e ChatGPT primeiro, OpenCode e Muse depois.

Avisar o Kaio antes de criar conta, fazer login ou publicar.

## Riscos em aberto

- Plano grátis da Cloudflare: 10 ms de processamento por requisição. Hash de senha medido no PC: 35 a
  210 ms. Se o login falhar no teste da etapa 2, decidir com o Kaio (provável plano pago). Não enfraquecer o hash.
- O Gemini grátis pode usar o conteúdo enviado para melhorar produtos (visto em fórum, não confirmado
  na página oficial). Evitar PDFs pessoais.
- Limites atuais do R2 e do Gemini grátis: conferir antes das etapas 2 e 3.
- Prints da plataforma do X não encontrados. O visual definitivo espera por eles; a etapa 1 usa telas simples.

## A cargo de quem constrói

Organização de pastas, nomes internos, biblioteca de PDF no navegador e textos das telas (em português).
