# Estante de livros

**Para quê:** guardar o repertório de leitura no Kai, ver o progresso e, depois, treinar com o que está lendo.
Serve para livro de estudo e para novel ou ficção. O arquivo do livro nunca é obrigatório.

**Seria um fracasso se:** cadastrar um livro desse trabalho, ou se o Kai mostrasse autor ou resumo inventado.

## Ordem

1. **Estante (esta entrega):** livro, capa, progresso, foco e resumo no perfil. Sem serviço externo.
2. **Dados do livro:** autor, editora e resumo curto.
3. **Arquivo e exercícios:** junto com o leitor de PDF inteligente.

## Entrega 1

- **Cadastro:** só o nome é obrigatório. Capa do aparelho, reduzida no navegador (até 400×600, JPEG) e guardada no banco,
  como a foto de perfil. Sem capa, o Kai desenha uma com o nome.
- **Progresso:** em páginas ou capítulos, total opcional. Situações: quero ler, lendo, terminado.
- **Visual:** a capa começa em preto e branco e ganha cor de baixo para cima conforme a leitura. Sem total, fica
  colorida e mostra só onde parou. O número está sempre escrito, para não depender da cor.
- **Foco:** 15, 30, 45 minutos ou livre. A moldura ao redor da capa mostra o tempo. Recarregar a página não perde a
  sessão. No fim, a pessoa diz onde parou; dá para descartar. A tela do celular fica acesa quando o aparelho permite.
- **Histórico:** cada sessão guarda dia, minutos e onde parou. Com ele, a tela mostra o tempo lido e uma estimativa do que falta.
- **Menu:** Hoje e Estante no topo. **Perfil:** livros lendo e terminados, e tempo de leitura.
- Editar e apagar livro. Apagar pede confirmação na própria tela e leva junto as sessões.
- Cada pessoa vê só os seus livros. A tela Pessoas do administrador não muda.

## Entrega 2 (caminhos, medidos em 2026-12-21)

- **Open Library (proposto):** grátis e sem chave. Achou o autor em 3 de 4 livros testados, um deles com o título mal escrito.
  Raramente traz resumo em português.
- **Google Books:** sem chave, recusou todas as consultas por cota esgotada. Só com chave própria.
- **Gemini com busca:** para o resumo e para o que o catálogo não achar. Limite grátis a conferir antes.
- O Kai mostra o que achou e a pessoa confirma. Sem confirmação ou sem certeza, fica em branco.

## Entrega 3 (a detalhar)

- PDF e EPUB; outros formatos não são prometidos. Arquivo visível só para quem enviou.
- Questões só do trecho já lido, marcadas como rascunho até a pessoa aceitar. Nunca só pelo título.
- Novel não recebe exercício, a não ser que a pessoa peça.
- Onde guardar: R2, se a conta permitir ativar sem cobrança. Conferir antes.

## Pronto quando (entrega 1)

- Cadastrar um livro com capa pelo celular, ler no foco, dizer onde parou e ver a capa ganhar cor.
- Outra pessoa não vê nem abre esse livro nem a capa.
- Está publicado e testado no ar.

## O que mudou ao construir (2026-12-21)

- A busca de dados entrou já na entrega 1, a pedido do Kaio. O Gemini (`gemini-3.5-flash-lite`) responde de memória, porque a
  busca na web dele não é grátis (429 com a chave atual). O que ele não reconhece é descartado. A editora pode vir errada, e a tela avisa.
- A capa sugerida vem do Open Library, que pode trazer outro volume da mesma série. Por isso dados e capa pedem confirmação separada.
- Foco: livro deitado no meio dos anéis, visto em ângulo (ideia do Lume), relógio no topo ao sair da tela e aviso ao bater a meta.
- Cache só na memória da página; gravar qualquer coisa o limpa. Formulários não usam cache.
- App instalável sem service worker, de propósito: cópia guardada no aparelho é o que atrasa atualizações. Ao voltar ao app ou trocar
  de tela, ele confere a versão publicada e recarrega quando não há nada digitado. Em troca, o app não abre sem internet.

## Visual "Capas" (2026-12-21, escolhido pelo Kaio)

- Cada matéria tem capa em blocos que acende de baixo para cima com os acertos, a mesma regra dos livros. O nome sugere desenho e cor
  (`src/capas.ts`); a pessoa troca na tela da matéria.
- Botão principal em vinho (`--vinho`); o vermelho vivo ficou só no logo e no X de "errado". Fonte do Kai só em títulos e números.
- Certo é círculo azul, errado é X vermelho, com a palavra pequena embaixo. O treino ocupa a tela toda na cor da matéria.
