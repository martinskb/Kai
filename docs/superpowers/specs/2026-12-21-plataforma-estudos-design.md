# Plataforma de estudos: desenho

Data: 2026-12-21. Aprovado pelo Kaio.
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

Primeira entrega (aprovada e construída em 2026-12-21):

- **Conectar:** a pessoa cola `https://kai.jeitinho.workers.dev/mcp` no Claude ou no ChatGPT, entra com usuário e senha na tela
  do Kai e confirma numa tela de permissão. No Perfil aparece o que está conectado, com um botão para desconectar; os símbolos do
  Claude e do ChatGPT aparecem no Início (celular) e no menu (computador) enquanto estiverem conectados.
- **OAuth:** `@better-auth/oauth-provider`, mesma versão do Better Auth. O registro automático de aplicativos fica aberto porque
  os assistentes precisam dele, mas só aceita retorno para endereços do Claude, do ChatGPT e do próprio computador, com limite
  de tentativas. Registrar um aplicativo não cria conta nem dá acesso a nada.
- **Servidor:** `@modelcontextprotocol/server`, sem sessão, um pedido por vez, no mesmo Worker.
- **Texto dos PDFs:** nova tabela `pagina` (material, número, texto). Passa a guardar também o PDF que não virou questões. PDFs
  já enviados não têm texto guardado: é preciso enviar de novo.
- **Ler:** `listar_estudos` (com matérias e materiais), `ler_material` (até 10 páginas por vez), `buscar_no_material`,
  `listar_questoes`, `ver_desempenho`.
- **Escrever:** `criar_estudo` e `salvar_questoes`, que vai para a conferência como rascunho.
- **Fora desta entrega:** livros, `registrar_tentativa` (a resposta é da pessoa, no Kai) e gerar com o Gemini pelo MCP (o
  assistente cria as questões ele mesmo).
- O assistente cria, renomeia, apaga e envia material (PDF ou página pública pelo endereço, ou texto); decisão do Kaio depois do primeiro teste.
  Apagar algo que não está vazio pede confirmação antes. O que ele manda leva o símbolo dele, também depois de aprovado.
- Nenhuma ferramenta aprova questões ou mexe em contas. Toda consulta filtra pela pessoa conectada.
- Texto de PDF pode trazer ordens escondidas para o assistente. Por isso o pior caso é um rascunho ruim ou um estudo a mais.
- **Ordem:** guardar o texto; ferramentas testadas localmente; OAuth e tela de permissão; revisão de segurança; publicar e
  conectar o Claude; depois o ChatGPT.

## Importação

- PDF: o navegador extrai o texto por página e envia texto e arquivo (proposta: poupa o limite de
  processamento da Cloudflare). Página sem texto vai para o Gemini.
- Link: o Worker busca a página e guarda o texto. Só http/https, com limite de tamanho e de tempo.
- Falha na importação mostra o motivo e não deixa material pela metade.

## Situação em 2026-12-21

No ar e na `main`: login e pessoas (só o administrador cria contas), estudos com matérias e PDFs dentro, questões, treino rápido,
perfil, leitor de provas com gabarito, questões criadas de um texto e parecidas.

### Acrescentado em 2026-12-22

- **Ao vivo:** um Durable Object por pessoa (`Avisos`) avisa as telas abertas quando o assistente muda algo.
- **Leitura na matéria:** `conteudo` guarda resumos, explicações e links; `material.materia_id` liga uma lei ou resumo a uma matéria, e ele sai da lista do estudo.
- **Dúvidas:** o banco acha as páginas pela busca em português, o Kai corta por tópico e manda ao Gemini só os melhores trechos (até uns 5 mil caracteres). A resposta cita a fonte; sem trecho, nenhum pedido é gasto; pergunta igual reaproveita a resposta.
- **Edital com o Gemini:** lê o texto guardado, pergunta o cargo, cria as matérias com os tópicos e escreve resumos e questões, uma matéria por vez. As questões entram como rascunho. Regras de nota e data da prova ainda não são guardadas.
- **MCP:** estante, leitura, ligar material, rascunhos (ver e editar), fonte por questão e `descartadas` com o motivo.
- **Administrador** exclui usuários e vê a foto de cada um. O assistente dele, e só o dele, lê e muda as outras contas pelo campo `pessoa` das ferramentas; os demais ficam presos à própria conta.
- **MCP** também faz simulados, diagnóstico, fichas, vídeos e cronograma.
- **Trilha:** `estudo.trilha` guarda as etapas na ordem. O Gemini ou o assistente montam, a pessoa reordena, tira e acrescenta.
- **Rever:** cada questão tem um tópico com a página que o explica. Errou, o tópico aparece antes da etapa da vez; acertou, some. É calculado das respostas, sem mexer na ordem da pessoa.
- **Livro dentro do estudo:** capítulos pelo índice do PDF ou, sem ele, pelo Gemini. Vira uma matéria, uma etapa por capítulo e 10 exercícios de cada um, como rascunho. Até 1500 páginas; o arquivo não é guardado.
- **Tipo do PDF:** o Gemini vê as primeiras páginas e sugere; a pessoa confirma.
- **Cronograma:** minutos por dia da semana e data da prova. O plano é refeito a partir de hoje a cada visita (`src/cronograma.ts`), então o atraso se espalha sozinho.
- **Saíram** a estante e a barra de baixo. As tabelas dela foram apagadas com o sim do Kaio.
- **Continuar** abre a trilha ou, sem ela, a última leitura na página em que parou (`lido_em`); sem o que ler, as questões.
- **Visual** de vidro cor de vinho, com cantos redondos (referência: umbrelOS). Desfoque só no que flutua, para não pesar no celular.
- **Cor** escolhida por pessoa no perfil, entre seis tons com a força do vinho; muda site e logo. O ícone do app é preto e branco, igual para todos.
- **Textos** curtos, como alguém falaria, sem narrar o que o app faz.

## O que falta

O Kaio pediu o MCP primeiro: os itens 2 e 5 já estão prontos, faltando testar com o Claude e o ChatGPT de verdade. O resto segue a ordem abaixo.

1. **Edital:** ler regras, pontuação, desconto por erro, nota mínima, data da prova e conteúdos por área; criar as matérias escolhidas.
   Vem primeiro porque o simulado e o cronograma dependem dele.
   Vira também uma lista de tópicos por matéria (ideia do vídeo do Provy), que avança pelos acertos e mostra só o que estudar agora.
2. **Guardar o texto dos PDFs:** hoje só ficam as questões. É a base das dúvidas e do MCP.
3. (feito) **Tirar dúvidas** com o Gemini usando só o material da pessoa, com a página citada.
4. **Importar por link:** só http/https, com limite de tamanho e de tempo.
5. **MCP em `/mcp`, com OAuth:** Claude e ChatGPT primeiro, OpenCode e Muse depois. As questões que a IA cria são rascunho.
6. **Provas em cada estudo**, no lugar do banco próprio: a pessoa envia as provas dela. (feito) As questões criadas copiam o jeito delas e da banca do estudo. (feito) Edital de concurso ou guia de certificação dá o peso de cada matéria, que a pessoa pode mudar, e o cronograma dá de 0,75 a 1,5 vez o tempo conforme ele. (feito) Vídeo do YouTube por link, sem a API: toca dentro da matéria e o Gemini assiste e resume. (feito) "O que mais cai" conta os assuntos das questões copiadas de prova, por matéria.
7. (feito) **Simulados** com tempo, divisão pelo peso das matérias e desconto por errada, com as regras lidas do edital. Faltam nota mínima e a nota do Enem por TRI, que precisa de estudo antes.
8. (feito) **Fichas e caderno de erros:** questão errada ou em branco vira ficha, volta no dia seguinte e depois em 2x (difícil) ou 3x (fácil) os dias, até 180. A pessoa também escreve as dela, com pergunta e resposta, na mesma revisão.
9. **Redação:** guardar temas, sugerir os prováveis conforme o edital e corrigir textos.
10. (feito) **Cronograma** pelos dias e horas livres até a prova. (feito) O diagnóstico, uma prova curta com questões de cada matéria, dá mais tempo ao que a pessoa sabe menos; as que faltam o Gemini cria sem rascunho, porque conferir antes mostraria as respostas.
11. (feito) **Livros:** PDF dentro do estudo, com exercícios por capítulo. Falta EPUB.

Pontas soltas:
- Copiar as figuras das questões; hoje a questão só fica marcada.
- Imagem própria como capa de estudo e matéria.
- Testar com prova e apostila reais, e no Safari.

Avisar o Kaio antes de criar conta, fazer login ou contratar algo pago.

## Riscos em aberto

- Plano grátis da Cloudflare: 10 ms de processamento por requisição. O login está no ar dentro dele. Não enfraquecer o hash.
- O Gemini grátis pode usar o conteúdo enviado para melhorar produtos (visto em fórum, não confirmado
  na página oficial). Evitar PDFs pessoais.
- Limites atuais do R2 e do Gemini grátis: conferir antes das etapas 2 e 3.

## A cargo de quem constrói

Organização de pastas, nomes internos, biblioteca de PDF no navegador e textos das telas (em português).
