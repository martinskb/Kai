# Base local (etapa 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App local em que cada pessoa entra com seu usuário, cadastra matérias e questões, responde e vê acertos, erros e em branco.

**Architecture:** As regras ficam em funções que recebem o banco e a pessoa logada; a API Hono só valida e chama essas funções (na etapa 4 o MCP chamará as mesmas). Localmente a API roda em Node com PGlite (Postgres embutido, gravado em pasta) e o Vite repassa `/api` para ela. Na etapa 2 entram só uma conexão Neon e uma entrada de Worker.

**Tech Stack:** TypeScript 7.1, Hono 5.0, Better Auth 1.7.31, Drizzle ORM 0.45 + drizzle-kit 0.31, PGlite 0.6, Zod 4.6, React 19.3, React Router 8.5, Vite 8.4, Vitest 5.1.

**Spec:** `docs/superpowers/specs/2026-12-21-plataforma-estudos-design.md`

## Global Constraints

- Tudo local: não criar conta, não fazer login em serviço, não publicar.
- Telas e mensagens de erro em português.
- E-mail interno: `<usuario>@estudos.invalid`. Nunca aparece na tela.
- Sem cadastro aberto (`disableSignUp: true`). Senha com no mínimo 10 caracteres, guardada só como hash da biblioteca.
- Toda consulta filtra pela pessoa logada. Item de outra pessoa responde 404, igual a item inexistente.
- Acerto não é gravado, é calculado. Sem desconto por erro.
- `src/server/app.ts`, `auth.ts`, `contas.ts` e `regras/` não importam nada de Node nem de PGlite (vão rodar na Cloudflare).
- Mensagens de commit terminam com `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

## Review Focus

1. Id malformado na URL (`/api/materias/abc/questoes`): 404, não erro 500 do Postgres. (Task 4)
2. Gabarito inválido para o tipo (letra `D` com 3 alternativas, `X` em certo/errado): 400, nada gravado. (Task 3)
3. Trocar o tipo de uma questão já respondida faria a resposta `C` (certo) virar "alternativa C": o tipo não pode mudar. (Task 3)
4. Rodar o comando de conta com o app aberto: dois processos no mesmo banco PGlite podem corromper os dados. O comando recusa. (Task 2)
5. Clique duplo em Responder: grava uma tentativa só. (Task 5)

## Arquivos

| Arquivo | Papel |
|---|---|
| `src/server/db/auth-schema.ts` | tabelas de login, geradas pelo Better Auth |
| `src/server/db/schema.ts` | `materia`, `questao`, `tentativa`; reexporta as de login |
| `src/server/db/local.ts` | abre o PGlite e aplica as migrações (só Node) |
| `src/server/auth.ts` | configuração do login |
| `src/server/contas.ts` | criar conta e trocar senha |
| `src/server/regras/{materias,questoes,tentativas}.ts` | regras e consultas |
| `src/server/app.ts` | rotas HTTP |
| `src/server/dev.ts` | servidor local na porta 8787 |
| `scripts/conta.ts` | comando de contas |
| `src/web/` | telas React |
| `tests/ajuda.ts` | banco em memória e pessoas de teste |

---

### Task 1: Projeto e tabelas

**Files:**
- Create: `package.json`, `tsconfig.json`, `drizzle.config.ts`, `.gitignore`, `.env.example`, `src/server/db/{auth-schema,schema,local}.ts`, `src/server/auth.ts` (provisório), `drizzle/` (gerada), `tests/ajuda.ts`
- Test: `tests/schema.test.ts`

**Interfaces:**
- Produces:
  - `type Db = PgDatabase<any, typeof schema>` (em `schema.ts`; serve para PGlite e Neon)
  - `abrirBanco(pasta?: string): Promise<Db>` em `local.ts`; sem pasta, em memória; sempre aplica `drizzle/`
  - `criarPessoa(db: Db, usuario: string): Promise<string>` em `tests/ajuda.ts`; insere direto em `user` e devolve o id
  - tabelas `materia`, `questao`, `tentativa`

- [ ] **Step 1: Criar o repositório e instalar**

`git init -b main`. `package.json` com `"type": "module"`, `"private": true` e as versões da Tech Stack; mais `@hono/node-server`, `@hono/zod-validator`, `react-dom`, `@vitejs/plugin-react`, `tsx` e os tipos (`@types/node`, `@types/react`, `@types/react-dom`). Scripts:

```json
{
  "dev": "trap 'kill 0' EXIT; tsx watch --env-file=.env src/server/dev.ts & vite",
  "conta": "tsx --env-file=.env scripts/conta.ts",
  "db:gerar": "drizzle-kit generate",
  "test": "vitest run",
  "tipos": "tsc --noEmit"
}
```

`.gitignore`: `node_modules`, `dist`, `.env`, `.dados`. `.env.example`: `BETTER_AUTH_SECRET=` e `BASE_URL=http://localhost:5173`.

- [ ] **Step 2: Escrever o teste que falha**

```ts
test('apagar a matéria leva junto questões e tentativas', async () => {
  const db = await abrirBanco()
  const userId = await criarPessoa(db, 'kaio')
  const [m] = await db.insert(materia).values({ userId, nome: 'LGPD' }).returning()
  const [q] = await db.insert(questao).values({
    materiaId: m.id, tipo: 'certo_errado', enunciado: 'x', gabarito: 'C' }).returning()
  await db.insert(tentativa).values({ userId, questaoId: q.id, resposta: null })
  await db.delete(materia)
  expect(await db.select().from(tentativa)).toEqual([])
})
```

- [ ] **Step 3: Rodar e ver falhar**

Run: `npx vitest run tests/schema.test.ts`. Expected: FAIL, módulo `local` não encontrado.

- [ ] **Step 4: Criar as tabelas**

`auth-schema.ts`: escreva primeiro um `auth.ts` mínimo que exporta `auth` com o plugin `username()` (a Task 2 o substitui) e rode `npx auth@1.7.31 generate --config src/server/auth.ts --output src/server/db/auth-schema.ts -y`. Não editar o resultado.

| Tabela | Colunas |
|---|---|
| `materia` | `id` uuid pk `defaultRandom`; `userId` text → `user.id` cascade; `nome` text; `criadaEm` timestamptz `defaultNow` |
| `questao` | `id` uuid pk; `materiaId` uuid → `materia.id` cascade; `tipo` text enum `certo_errado`/`multipla`; `enunciado` text; `alternativas` jsonb `string[]` nula; `gabarito` text; `explicacao` text nula; `fonte` text nula; `criadaEm` |
| `tentativa` | `id` uuid pk; `userId` text → `user.id` cascade; `questaoId` uuid → `questao.id` cascade; `resposta` text nula (nula = em branco); `respondidaEm` |

Colunas obrigatórias salvo as marcadas nulas. Índices em `materia.userId`, `questao.materiaId`, `tentativa(userId, questaoId)`. Rode `npm run db:gerar`.

- [ ] **Step 5: Rodar e ver passar**

Run: `npx vitest run tests/schema.test.ts && npm run tipos`. Expected: 1 passed, sem erro de tipo.

- [ ] **Step 6: Commit**

`git add -A && git commit -m "feat: projeto e tabelas de estudo"` (inclui `docs/`; confira em `git status` que `.env` não entrou).

---

### Task 2: Login e contas

**Files:**
- Create: `src/server/contas.ts`, `scripts/conta.ts`
- Modify: `src/server/auth.ts`
- Test: `tests/contas.test.ts`

**Interfaces:**
- Consumes: `Db`, `abrirBanco`
- Produces:
  - `criarAuth(db: Db, opcoes: { segredo: string; baseURL: string })` e `type Auth = ReturnType<typeof criarAuth>`
  - `criarConta(auth: Auth, usuario: string, senha: string): Promise<string>` devolve o id
  - `trocarSenha(auth: Auth, usuario: string, senha: string): Promise<void>`

- [ ] **Step 1: Escrever os testes que falham**

Um auxiliar `entrar(auth, usuario, senha)` faz `auth.handler(new Request(...))` em `POST /api/auth/sign-in/username`, com cabeçalho `origin` igual ao `baseURL`, e devolve a `Response`.

```ts
test('entra pelo usuário, sem diferenciar maiúsculas', async () => {
  await criarConta(auth, 'Kaio', 'senha-de-teste-1')
  expect((await entrar(auth, 'KAIO', 'senha-de-teste-1')).status).toBe(200)
})
test('senha errada e usuário inexistente dão a mesma resposta', async () => {
  const a = await entrar(auth, 'kaio', 'senha-errada-1'), b = await entrar(auth, 'ninguem', 'senha-errada-1')
  expect([a.status, await a.text()]).toEqual([b.status, await b.text()])
  expect(a.status).toBe(401)
})
test('cadastro aberto é recusado', async () => {
  // POST /api/auth/sign-up/email com name, email, password e username válidos
  expect(resposta.status).toBe(400)
})
test('banco guarda hash e e-mail .invalid', async () => {
  // lê account.password e user.email da conta kaio
  expect(password).not.toContain('senha-de-teste-1')
  expect(email).toBe('kaio@estudos.invalid')
})
test('trocar a senha derruba as sessões abertas e a senha antiga', async () => {
  await trocarSenha(auth, 'kaio', 'senha-nova-222')
  expect(await db.select().from(session)).toEqual([])
  expect((await entrar(auth, 'kaio', 'senha-de-teste-1')).status).toBe(401)
  expect((await entrar(auth, 'kaio', 'senha-nova-222')).status).toBe(200)
})
test.each([['kaio', 'senha-de-teste-1'], ['ab', 'senha-de-teste-1'], ['com espaço', 'senha-de-teste-1'], ['maria', 'curta']])(
  'recusa conta repetida, usuário inválido ou senha curta: %s', async (u, s) => {
    await expect(criarConta(auth, u, s)).rejects.toThrow()
  })
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run tests/contas.test.ts`. Expected: FAIL, `criarConta` não existe.

- [ ] **Step 3: Implementar `criarAuth`, `criarConta` e `trocarSenha`**

`criarAuth`: `drizzleAdapter(db, { provider: 'pg', schema })`, `emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 10 }`, `plugins: [username()]`.

Contas passam por fora do cadastro, usando `const ctx = await auth.$context` (testado com a 1.7.31):
- criar: `ctx.internalAdapter.createUser({ name, email, username, displayUsername, emailVerified: false })`, depois `ctx.internalAdapter.linkAccount({ userId, accountId: userId, providerId: 'credential', password: await ctx.password.hash(senha) })`
- trocar: `ctx.internalAdapter.updatePassword(userId, hash)`, depois `ctx.internalAdapter.deleteUserSessions(userId)`

Esse caminho não valida nada, então `criarConta` valida: usuário em minúsculas segundo `/^[a-z0-9_.]{3,30}$/`, senha com 10 a 128 caracteres. `displayUsername` guarda como a pessoa digitou. `trocarSenha` valida a senha do mesmo jeito e dá erro se o usuário não existe.

- [ ] **Step 4: Rodar e ver passar**

Run: `npx vitest run tests/contas.test.ts`. Expected: 9 passed.

- [ ] **Step 5: Criar `scripts/conta.ts`**

`npm run conta -- criar <usuario>` e `npm run conta -- senha <usuario>`. A senha é pedida no terminal sem aparecer, nunca como argumento (ficaria no histórico). Banco na pasta da variável `PASTA_DADOS`, padrão `.dados`. Antes de abrir o banco, tenta conectar em `localhost:8787`; se responder, sai com código 1 e a mensagem `Feche o app (npm run dev) antes de mexer nas contas.`

- [ ] **Step 6: Conferir o comando**

Gere o `.env` com `BETTER_AUTH_SECRET` de `openssl rand -base64 32`, sem mostrar o valor. Com um servidor qualquer na 8787 (`node -e "require('net').createServer().listen(8787)"`), rode o comando. Expected: a mensagem acima, código 1 e `.dados/` não criada.

- [ ] **Step 7: Commit**

`git commit -m "feat: login por usuário e comando de contas"`

---

### Task 3: Regras de estudo

**Files:**
- Create: `src/server/regras/materias.ts`, `questoes.ts`, `tentativas.ts`
- Test: `tests/regras.test.ts`

**Interfaces:**
- Consumes: `Db`, tabelas, `abrirBanco`, `criarPessoa`
- Produces (sempre `db: Db, userId: string` primeiro; `null` = não existe ou é de outra pessoa):
  - `criarMateria(db, userId, nome: string): Promise<Materia>`
  - `listarMaterias(db, userId): Promise<{ id: string; nome: string; totalQuestoes: number }[]>` em ordem alfabética
  - `novaQuestao`: esquema Zod; `type NovaQuestao = z.infer<typeof novaQuestao>`
  - `criarQuestao(db, userId, materiaId: string, dados: NovaQuestao): Promise<Questao | null>`
  - `listarQuestoes(db, userId, materiaId: string): Promise<Questao[] | null>` da mais antiga para a mais nova
  - `atualizarQuestao(db, userId, questaoId: string, dados: NovaQuestao): Promise<Questao | null>`
  - `class RegraInvalida extends Error` (em `questoes.ts`)
  - `registrarTentativa(db, userId, questaoId: string, resposta: string | null): Promise<{ acertou: boolean | null; gabarito: string; explicacao: string | null } | null>`
  - `resumo(db, userId, materiaId: string): Promise<{ acertos: number; erros: number; emBranco: number } | null>`

- [ ] **Step 1: Escrever os testes que falham**

`ce` é `{ tipo: 'certo_errado', enunciado: 'x', gabarito: 'C' }`; `multi` é `{ tipo: 'multipla', enunciado: 'x', alternativas: ['a', 'b', 'c'], gabarito: 'B' }`. Cada teste cria a própria matéria `m`, da pessoa `kaio`.

```ts
test('corrige e resume, separando em branco', async () => {
  const q = (await criarQuestao(db, kaio, m.id, ce))!
  expect((await registrarTentativa(db, kaio, q.id, 'C'))!.acertou).toBe(true)
  expect((await registrarTentativa(db, kaio, q.id, 'E'))!.acertou).toBe(false)
  expect((await registrarTentativa(db, kaio, q.id, null))!.acertou).toBeNull()
  expect(await resumo(db, kaio, m.id)).toEqual({ acertos: 1, erros: 1, emBranco: 1 })
})
test('corrigir o gabarito corrige o histórico', async () => {
  const q = (await criarQuestao(db, kaio, m.id, ce))!
  await registrarTentativa(db, kaio, q.id, 'E')
  await atualizarQuestao(db, kaio, q.id, { ...ce, gabarito: 'E' })
  expect(await resumo(db, kaio, m.id)).toEqual({ acertos: 1, erros: 0, emBranco: 0 })
})
test('matéria sem tentativas resume em zeros', async () => {
  expect(await resumo(db, kaio, m.id)).toEqual({ acertos: 0, erros: 0, emBranco: 0 })
})
test('uma pessoa não enxerga nem altera nada da outra', async () => {
  const q = (await criarQuestao(db, kaio, m.id, ce))!
  expect(await listarMaterias(db, maria)).toEqual([])
  expect(await listarQuestoes(db, maria, m.id)).toBeNull()
  expect(await criarQuestao(db, maria, m.id, ce)).toBeNull()
  expect(await atualizarQuestao(db, maria, q.id, { ...ce, gabarito: 'E' })).toBeNull()
  expect(await registrarTentativa(db, maria, q.id, 'C')).toBeNull()
  expect(await resumo(db, maria, m.id)).toBeNull()
})
test('tipo da questão não muda', async () => {
  const q = (await criarQuestao(db, kaio, m.id, ce))!
  await expect(atualizarQuestao(db, kaio, q.id, multi)).rejects.toThrow(RegraInvalida)
})
test('resposta que não existe na questão é recusada e não é gravada', async () => {
  const q = (await criarQuestao(db, kaio, m.id, multi))!
  await expect(registrarTentativa(db, kaio, q.id, 'D')).rejects.toThrow(RegraInvalida)
  expect(await resumo(db, kaio, m.id)).toEqual({ acertos: 0, erros: 0, emBranco: 0 })
})
test.each([
  { ...ce, gabarito: 'X' }, { ...ce, enunciado: '  ' }, { ...multi, gabarito: 'D' },
  { ...multi, alternativas: ['a'] }, { ...multi, alternativas: ['a', ' '] },
])('novaQuestao recusa dados inválidos', (d) => expect(novaQuestao.safeParse(d).success).toBe(false))
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run tests/regras.test.ts`. Expected: FAIL, módulos não encontrados.

- [ ] **Step 3: Implementar as três regras**

- `novaQuestao`: `z.discriminatedUnion('tipo', ...)`. Certo/errado: gabarito `C` ou `E`. Múltipla: 2 a 5 alternativas e gabarito de `A` até a letra da última. Textos com `trim` e mínimo 1; `explicacao` e `fonte` opcionais.
- Dono da questão: sempre por `join` com `materia.userId`.
- `resumo`: contagem no banco com `count(*) filter (where ...)`, comparando `tentativa.resposta` com `questao.gabarito`; converter para número.

- [ ] **Step 4: Rodar e ver passar**

Run: `npx vitest run tests/regras.test.ts && npm run tipos`. Expected: 11 passed.

- [ ] **Step 5: Commit**

`git commit -m "feat: regras de matérias, questões e tentativas"`

---

### Task 4: API

**Files:**
- Create: `src/server/app.ts`, `src/server/dev.ts`
- Test: `tests/api.test.ts`

**Interfaces:**
- Consumes: `criarAuth`, `criarConta`, funções da Task 3
- Produces: `criarApp(db: Db, auth: Auth): Hono` e as rotas:

| Rota | Corpo | Sucesso |
|---|---|---|
| `GET/POST /api/auth/*` | | Better Auth |
| `GET /api/materias` | | 200, lista |
| `POST /api/materias` | `{ nome }` (1 a 120) | 201, matéria |
| `GET /api/materias/:id/questoes` | | 200, lista |
| `POST /api/materias/:id/questoes` | `NovaQuestao` | 201, questão |
| `GET /api/materias/:id/resumo` | | 200, resumo |
| `PUT /api/questoes/:id` | `NovaQuestao` | 200, questão |
| `POST /api/questoes/:id/tentativas` | `{ resposta: string \| null }` | 201, correção |

Erros: `{ erro: string }`. Sem sessão 401; `null` das regras ou id que não é UUID 404; dados inválidos e `RegraInvalida` 400; inesperado 500 com `Algo deu errado. Tente de novo.`, detalhe só no log.

- [ ] **Step 1: Escrever os testes que falham**

Os testes chamam `app.request` com o cookie obtido no login de duas contas.

```ts
test.each(['/api/materias', `/api/materias/${uuid}/resumo`])('sem login: 401 em %s', async (rota) => {
  expect((await app.request(rota)).status).toBe(401)
})
test('fluxo completo', async () => {
  // cria matéria (201), cria questão ce (201), responde 'C' (201, acertou true)
  expect(await (await get(`/api/materias/${m.id}/resumo`, kaio)).json()).toEqual({ acertos: 1, erros: 0, emBranco: 0 })
})
test('id malformado e item de outra pessoa dão o mesmo 404', async () => {
  const a = await get('/api/materias/abc/questoes', kaio), b = await get(`/api/materias/${m.id}/questoes`, maria)
  expect([a.status, await a.json()]).toEqual([404, await b.json()])
  expect(b.status).toBe(404)
})
test('campo resposta ausente é 400, não em branco', async () => {
  expect((await post(`/api/questoes/${q.id}/tentativas`, {}, kaio)).status).toBe(400)
})
test('gabarito inválido é 400 com mensagem', async () => {
  const r = await post(`/api/materias/${m.id}/questoes`, { ...ce, gabarito: 'X' }, kaio)
  expect(r.status).toBe(400)
  expect((await r.json()).erro).toEqual(expect.any(String))
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run tests/api.test.ts`. Expected: FAIL, `criarApp` não existe.

- [ ] **Step 3: Implementar `criarApp` e `dev.ts`**

Sessão por `auth.api.getSession({ headers: c.req.raw.headers })` num middleware de `/api/*`, registrado depois de `/api/auth/*`. `dev.ts`: `abrirBanco(process.env.PASTA_DADOS ?? '.dados')`, porta 8787, só em `127.0.0.1`; para com erro claro se faltar `BETTER_AUTH_SECRET`.

- [ ] **Step 4: Rodar e ver passar**

Run: `npm test && npm run tipos`. Expected: tudo passa.

- [ ] **Step 5: Commit**

`git commit -m "feat: API de estudos"`

---

### Task 5: Telas

**Files:**
- Create: `index.html`, `vite.config.ts` (React e proxy de `/api` para `http://127.0.0.1:8787`), `src/web/main.tsx`, `src/web/api.ts`, `src/web/estilo.css`, `src/web/telas/{Entrar,Materias,Materia,EditarQuestao,Responder}.tsx`, `README.md`

**Interfaces:**
- Consumes: rotas da Task 4; `createAuthClient` de `better-auth/react` com `usernameClient()` de `better-auth/client/plugins`
- Produces: `api<T>(rota: string, opcoes?: { metodo?: string; corpo?: unknown }): Promise<T>`; em erro lança `Error` com o texto de `erro`; em 401 volta para `/entrar`

- [ ] **Step 1: Criar as telas**

| Rota | O que a pessoa vê |
|---|---|
| `/entrar` | usuário, senha, Entrar. Erro: `Usuário ou senha incorretos.` Sem link de cadastro. |
| `/` | matérias com total de questões, campo para criar, Sair. Vazio: `Crie sua primeira matéria para começar.` |
| `/materias/:id` | resumo (acertos, erros, em branco), Responder, Nova questão, lista com Editar |
| `/materias/:id/questoes/nova` e `/materias/:id/questoes/:questaoId` | formulário; na edição o tipo aparece travado |
| `/materias/:id/responder` | uma questão por vez: opções, Responder, Deixar em branco; depois a correção, a explicação e Próxima; no fim, o placar da rodada e voltar |

Regras de uso: `label` em todo campo, tudo por teclado, foco visível, acerto e erro indicados por texto além da cor, largura de celular sem rolagem lateral, estado de carregando e erro com Tentar de novo. Botões de envio ficam desativados enquanto o pedido está em curso. Visual simples, em CSS puro: o definitivo espera os prints.

- [ ] **Step 2: Conferir tipos e build**

Run: `npm run tipos && npx vite build`. Expected: sem erros.

- [ ] **Step 3: Conferir no navegador**

Rode com `PASTA_DADOS` apontando para uma pasta temporária e com duas contas de teste. Confira:
1. Senha errada mostra a mensagem; a certa entra.
2. Criar matéria, uma questão de cada tipo, responder certo, errado e em branco: resumo 1/1/1.
3. Clique duplo em Responder: o resumo sobe só 1.
4. Editar o gabarito muda o resumo.
5. Sair e entrar com a segunda conta: lista vazia; abrir a URL da matéria da primeira mostra não encontrado.
6. Reiniciar o app: os dados continuam.
7. Largura de 375 px sem rolagem lateral e console sem erros.

- [ ] **Step 4: Escrever o README**

Instalar, criar o `.env`, criar conta, abrir o app, testar, e onde ficam os dados (`.dados/`, copiar a pasta com o app fechado é o backup).

- [ ] **Step 5: Commit**

`git commit -m "feat: telas de estudo"`

---

## Para a etapa 2

O limite de tentativas de login do Better Auth guarda a contagem em memória e só liga em produção. Na Cloudflare isso precisa ir para o banco antes de publicar.
