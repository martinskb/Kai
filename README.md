# Kai

Plataforma pessoal de estudos que roda no próprio computador: matérias, questões (certo/errado ou múltipla escolha) e resumo de acertos, erros e em branco.

## Instalar

Precisa do Node 22.12 ou mais novo.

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

A senha precisa ter pelo menos 8 caracteres. Para trocar: `npm run conta -- senha <usuario>`. Para escolher quem administra: `npm run conta -- admin <usuario>`.

## Abrir

```sh
npm run dev
```

Depois abra http://localhost:5173. Para encerrar, `Ctrl+C`.

## Publicar

O app publicado usa a Cloudflare e um banco no Neon, separado do banco deste computador. Coloque o endereço do banco no `.env`, em `DATABASE_URL`.

```sh
npm run segredos                        # uma vez: envia os segredos (rodar de novo desconecta todo mundo)
npm run publicar                        # testa, atualiza o banco e publica
npm run conta -- nuvem criar <usuario>  # cria conta no app publicado
npm run conta -- nuvem admin <usuario>  # escolhe quem administra
```

## Testar

```sh
npm test
npm run tipos
```

## Onde ficam os dados

Na pasta `.dados/` (ou na pasta indicada em `PASTA_DADOS`).

- **Copiar:** com o app fechado, copie a pasta para fora do projeto, por exemplo `mkdir -p ~/copias && cp -r .dados ~/copias/estudos-$(date +%F)`.
- **Restaurar:** com o app fechado, tire a `.dados/` atual do caminho (renomeie ou mova para fora) e ponha a cópia de volta com o nome `.dados`.
- **Antes de atualizar o projeto,** faça uma cópia: a versão nova pode mudar o banco.

Para ligar a busca de livros no app publicado, coloque `GEMINI_API_KEY=` no `.env` e rode `npm run segredos -- gemini`. Isso não desconecta ninguém.
