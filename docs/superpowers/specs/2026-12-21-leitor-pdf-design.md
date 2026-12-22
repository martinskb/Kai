# Leitor de PDF

Situação: aguardando aprovação do Kaio.

## Para quê

Encher o Kai de questões sem digitar uma por uma. A pessoa manda um PDF; o Kai descobre o que é e faz o que cabe.

## O que a pessoa vê

1. **Enviar PDF**, em Hoje e na tela da matéria. Na primeira vez, um aviso: o Gemini grátis pode usar o arquivo para melhorar os produtos
   do Google; não envie nada pessoal.
2. O Kai lê e diz o que achou. Se errou, a pessoa troca o tipo ali mesmo.
   - **Questões:** copia cada uma, une com o gabarito e separa por matéria.
   - **Assunto:** cria questões novas só com o que está no texto; cada explicação cita o trecho.
   - **Edital:** mostra pontuação, desconto por erro, nota mínima, redação, data e conteúdos, e cria as matérias escolhidas.
3. **Conferência:** nada entra no treino sem aprovação. As sem problema podem ser aprovadas de uma vez; as marcadas, uma a uma.
4. Em qualquer matéria, **Criar parecidas**: questões novas no estilo e nível das que já estão lá, também para conferir.

## Proteções

- **Cópia conferida:** o navegador extrai o texto do PDF e verifica se cada enunciado e alternativa está lá, palavra por palavra. O que não
  bater fica marcado, com a página do PDF ao lado.
- **Escaneado:** não há texto para comparar, então toda questão é marcada para conferir com a página.
- **Sem gabarito:** o Kai não resolve a questão. A pessoa marca a resposta ou envia o PDF do gabarito, que costuma vir separado.
- **Anulada:** fica de fora, com aviso.
- Questão criada (assunto, parecidas) leva "criada por IA" na fonte.
- O conteúdo do PDF é dado, nunca instrução; a saída passa pelas mesmas regras de uma questão digitada.

## Caminhos considerados

- **O Gemini lê o PDF inteiro (escolhido):** entende duas colunas, tabela de gabarito e página escaneada.
- **O navegador extrai o texto e o Gemini recebe só o texto:** mais leve, mas não lê escaneado e se perde em colunas e tabelas.
  Fica só como conferência.
- **Programa próprio que separa questões:** não inventa nada, mas cada banca tem um formato.

## Como funciona

- O Worker repassa o arquivo em fluxo para a área temporária do Gemini e manda apagar ao terminar. **O Kai não guarda o PDF**, só o resultado.
  Por isso não precisa do R2 agora.
- `material`: id, user_id, tipo, titulo, regras (json), rascunhos (json), criado_em. Rascunho aprovado vira `questao`; o treino e os
  números não mudam. O administrador não vê materiais de ninguém.
- `gemini-3.5-flash-lite`, com nova tentativa quando estiver lotado (503). Resposta sem sentido ou com acentos quebrados é refeita uma vez.
- Limites iniciais: 20 MB, 60 páginas, 10 arquivos por dia por pessoa. Prova maior é lida em partes.
- Biblioteca nova: `pdfjs-dist`, carregada só nesta tela, para extrair o texto e desenhar a página.

## Medido em 2026-12-21, com PDFs fictícios

| Teste | Resultado |
|---|---|
| Tipo do arquivo | certo nos três: prova, assunto e edital |
| Prova de 60 questões, PDF normal | 60 de 60 iguais, 60 de 60 gabaritos, 13 a 17 s |
| A mesma prova escaneada | 60 achadas, mas só 34 a 53 iguais; trocou "inclusive" por "salvo"; 58 gabaritos certos |
| Prova sem gabarito | não inventou nenhum, em 43 |
| Criar 8 questões de um texto | cerca de 3 s; acentos quebrados em 1 de 6 tentativas |

Não testado: prova real, duas colunas, figuras, textos de apoio longos, mais de 60 questões e o limite diário grátis.

## Entregas

1. Enviar, reconhecer, copiar questões, juntar gabarito e conferir.
2. Criar questões de um assunto e parecidas.
3. Edital, com as regras guardadas para os simulados e o cronograma.

## Fora desta etapa

Links, figuras dentro das questões (a questão fica marcada), correção de redação, simulado com desconto por erro e guardar o PDF.

## Como ficou a entrega 1

- Partes de 5 páginas. O Kai cobra do Gemini os números que faltarem na sequência e avisa os que não vierem.
- As respostas são lidas duas vezes; a que não bater fica em branco para a pessoa.
- Gabarito com vários cargos: a pessoa escolhe a prova dela.
- Limite de 6 arquivos a cada 5 minutos e 60 páginas por arquivo.
- `material` guarda só título e rascunhos; tipo e regras entram com o edital.
- A política de segurança do site libera WebAssembly, usado para abrir imagens de PDF escaneado.
- Medido só com PDFs fictícios: prova normal com 59 de 59 textos e gabaritos iguais; escaneada com 34 de 59 textos iguais (por isso todas pedem conferência) e nenhuma resposta errada.

## Organização por estudos

- `estudo` é o que a pessoa quer estudar; matérias e PDFs ficam dentro dele. A mesma matéria pode existir em dois estudos.
- `material` continua no estudo depois de conferido, só com o título e quantas questões entraram.
- Menu: coluna à esquerda no computador, barra embaixo no celular. A fonte do logo não é usada em textos.

## Como ficou a entrega 2

- PDF de assunto: 5, 10 ou 20 questões, espalhadas pelas páginas. Cada uma traz a frase do PDF que a sustenta, e a tela confere se a frase está lá.
- Parecidas: partem de até 15 questões sorteadas da matéria, sem fatos de fora. Não há texto para comparar, e a tela avisa.
- Toda questão criada é respondida de novo sem ver o gabarito; se der outra resposta, vai para a pessoa conferir.
- Medido com um texto fictício de 3 páginas: 30 de 30 com a frase achada e a resposta confirmada; 10 em 24 s, 20 em 37 s.
