# Etapa 1: decisões e pendências

## Decisões tomadas durante a construção

| Decisão | Motivo | Se estiver errada |
|---|---|---|
| Repositório e branch criados antes da primeira tarefa | as tarefas precisavam deles | nada a refazer |
| A tela de edição acha a questão na lista da matéria | evita uma rota a mais | criar uma rota de consulta |
| Conferência no navegador feita por quem coordenou | quem construiu podia não ter acesso ao navegador | repetir a conferência |
| Cada commit cita o modelo que escreveu o código | é o verdadeiro; o plano pedia outro | reescrever mensagens |
| Consulta de usuário disponível e edição de perfil desativadas | revelavam quem tem conta ou separavam usuário e e-mail interno | reativar uma linha |
| Cadastro aberto responde 404, e não 400 | o 400 revelava quem tem conta | trocar um teste |
| As regras validam os dados de novo por dentro | o MCP vai chamar as mesmas funções | validação repetida |
| Tempo limite dos testes ampliado (hoje 60 s) | o banco de teste demora a abrir com a máquina carregada | teste travado demora a acusar |
| Rota inexistente sem login responde 401 | não revela quais rotas existem | nada a refazer |
| Erros do login ficam no formato da biblioteca; a tela traduz | reescrever respostas da biblioteca é frágil | traduzir na API |
| Questão já respondida não pode perder alternativa (antes a decisão era deixar) | a revisão provou que invertia o histórico | a pessoa cria uma questão nova |
| `PASTA_DADOS` dentro do projeto precisa começar com `.dados` para ficar protegida | outro nome só é usado em teste | cópia exposta no próprio computador |

## Resolver na etapa 2, antes de publicar

- Limite de tentativas de login guardado no banco.
- Remover e acrescentar alternativa na mesma edição, ou reordenar os textos, ainda troca o sentido das respostas antigas.
- Reenviar uma resposta depois de queda de rede pode gravar duas tentativas.
- Erro 500 lançado pela própria biblioteca de login pode não aparecer no log.

## Pendências menores

- `scripts/conta.ts`: Ctrl+D e pasta de dados inválida mostram um erro técnico; a mensagem de erro de banco não tem teste.
- `scripts/dev.mjs`: processo encerrado por sinal pode contar como sucesso.
- Regras: ordem das questões sem teste e sem desempate; filtro de pessoa no resumo sem teste próprio; `criarMateria` com nome que não é texto dá erro em inglês; id que não é UUID vira erro do banco (tratar no MCP); `materias.ts` e `questoes.ts` se importam mutuamente.
- Reduzir alternativas no mesmo instante em que uma resposta é gravada em outra aba pode passar pela trava.
- API: caractere nulo no texto responde 500; 401 testado em duas rotas; objetos simples aparecem como `[object Object]` no log.
- Telas: salvar com atraso puxa a pessoa de volta; "Não encontrado" oferece tentar de novo; a correção pode ser lida duas vezes por leitor de tela; clique duplo e edição sem teste automático.
- Testes: `entrar()` ignora o parâmetro `auth`; apagar uma pessoa não tem teste de cascata.
- `npm audit`: 4 avisos moderados em ferramenta de desenvolvimento (drizzle-kit).
