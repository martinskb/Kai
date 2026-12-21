# Estudos

Plataforma pessoal de estudos que roda no próprio computador: matérias, questões (certo/errado ou múltipla escolha) e resumo de acertos, erros e em branco.

## Instalar

Precisa do Node 22 ou mais novo.

```sh
npm install
cp .env.example .env
```

No `.env`, preencha `BETTER_AUTH_SECRET` com um valor longo e aleatório (por exemplo, a saída de `openssl rand -base64 32`).

## Criar conta

Não há cadastro pela tela. Com o app fechado:

```sh
npm run conta -- criar <usuario>
```

A senha precisa ter pelo menos 10 caracteres. Para trocar: `npm run conta -- senha <usuario>`.

## Abrir

```sh
npm run dev
```

Depois abra http://localhost:5173. Para encerrar, `Ctrl+C`.

## Testar

```sh
npm test
npm run tipos
```

## Onde ficam os dados

Na pasta `.dados/` (ou na pasta indicada em `PASTA_DADOS`). O backup é copiar essa pasta com o app fechado.
