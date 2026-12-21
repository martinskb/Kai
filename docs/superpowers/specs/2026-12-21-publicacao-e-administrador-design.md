# Etapa 2: publicação de teste e administrador

**Para quê:** o Kaio abrir o Kai no celular e chamar poucas pessoas para testar, com logins criados só por ele.

**Não entra:** Gemini, PDF, MCP, cadastro aberto, domínio próprio, nada pago.
**Seria um fracasso se:** alguém criasse conta sozinho, visse dados de outra pessoa, ou se uma cobrança aparecesse.

## Medição que decidiu o desenho (2026-12-21)

O hash da senha gasta cerca de 120 ms no PC; o plano grátis da Cloudflare dá 10 ms por pedido.
Teste com um Worker descartável, já apagado, rodando 5 hashes por pedido: direto no Worker, 22 de 40 pedidos
foram cortados; dentro de um Durable Object, 40 de 40 passaram. Com 1 hash por pedido nenhum foi cortado
(92 pedidos), mas a Cloudflare só tolera estouro ocasional.

## Caminhos

- **A. Hash num Durable Object (proposto).** Grátis e com o mesmo hash de hoje. Custo: uma peça a mais.
- **B. Hash direto no Worker.** Mais simples, mas o login pode falhar em horas de uso.
- **C. Plano pago.** Resolve sem peça extra, mas não foi autorizado.

## Publicação

- Um Worker `kai` serve as telas e a API em `kai.jeitinho.workers.dev`. R2 só na etapa 3.
- Projeto novo no Neon, em São Paulo se a região estiver disponível. O projeto que já existe não é tocado.
- O banco publicado começa vazio; o app local continua funcionando com o banco dele.
- Migrações e criação do administrador saem de comandos no PC.
- Segredos ficam nos segredos da Cloudflare e no `.env`. O Kaio cola o endereço do banco; o segredo do login é
  gerado e enviado sem aparecer na tela.
- Limite de tentativas de login guardado no banco: por conexão e por usuário, com espera curta, sem bloqueio definitivo.

## Administrador

- Só uma conta administradora, marcada por comando. A tela não permite promover ninguém.
- Tela **Pessoas**, aberta pelo perfil: criar login, gerar nova senha, bloquear e desbloquear. Não apaga contas.
- A senha inicial é gerada pelo app e mostrada uma vez. No primeiro acesso a pessoa é obrigada a trocá-la.
- Bloquear ou gerar nova senha encerra as sessões da pessoa. O administrador não pode bloquear a si mesmo.
- Ele vê: usuário, criação, último acesso, quantidade de matérias, questões e respostas, e % geral de acerto.
- Ele não vê: senha, conteúdo, foto nem desempenho por matéria. A pessoa lê isso no primeiro acesso.
- Rotas próprias, e não o plugin de administrador da biblioteca: ele permite entrar na conta dos outros e mostra o e-mail interno.

## Corrigir antes de publicar

- Reordenar ou trocar alternativas de questão já respondida deixa de ser permitido.
- Reenvio depois de queda de rede não grava a mesma resposta duas vezes.
- Erros 500 da biblioteca de login aparecem no log, sem senha nem dados.

## Pronto quando

- O Kaio entra pelo celular, cria um login, e essa pessoa troca a senha e não enxerga nada dele.
- 30 logins seguidos no ar passam sem corte, e o limite de tentativas segura senhas erradas.
- Quem não é administrador recebe "não encontrado" em todas as rotas de administração.
- Uma revisão de segurança foi feita antes de publicar.

## Resultado (2026-12-21)

- No ar em https://kai.jeitinho.workers.dev, banco no Neon em São Paulo.
- 30 logins seguidos passaram (mediana de 440 ms). O limite cortou na 10ª tentativa errada.
- Conferido no ar: primeiro acesso, isolamento entre pessoas, bloqueio, reenvio, foto e recusa de origem estranha.
- Risco aceito: quem souber um usuário pode errar a senha de propósito e atrasar o login dele em 5 minutos por vez.
- Não hospedar código de terceiros em outros Workers da conta: eles dividem o domínio `jeitinho.workers.dev`.
