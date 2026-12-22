# Vídeo de apresentação do Kai

Um minuto de vídeo feito em código: Python monta as cenas, o HyperFrames transforma em vídeo.

## Antes de gerar

Duas peças são de terceiros e não ficam aqui:

- **Música:** `video/assets/musica-pray-for-me.mp3`, com o trecho de 60,85 segundos usado no vídeo. Os tempos em `fonte/batidas.json` valem só para esse recorte.
- **GSAP 3.15.0:** rode `curl -L https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js -o video/fonte/gsap.min.js`.

Também é preciso ter as skills `hyperframes` e `media-use` em `~/.claude/skills/`. Os efeitos sonoros vêm da segunda.

## Gerar de novo

O vídeo é código: `fonte/` monta a pasta `pray-for-me/`, e o HyperFrames transforma essa pasta em vídeo.

```bash
cd fonte && python3 filmes.py pray-for-me
cd ../pray-for-me
HF=~/.claude/skills/hyperframes/scripts/plugin-cli.mjs
node $HF check
node $HF preview
node $HF render -o ../videos/kai-pray-for-me-pt.mp4 --fps 60 --quality delivery --workers 2
```

`filmes.py` reescreve `pray-for-me/` inteira: mude sempre em `fonte/`, nunca na pasta gerada.

## Versão em inglês

1. Copie `fonte/` para `fonte-en/` e troque os textos abaixo.
2. Em `fonte-en/filmes.py`, na linha `faz('pray-for-me', ...)`, mude o nome da pasta para `pray-for-me-en`.
3. Troque as duas telas reais (abaixo) e gere de novo.

A sincronia não muda, porque os tempos vêm da música e não do texto. Só mantenha o **mesmo número de palavras** (ou menos) nas frases que entram palavra por palavra, e confira se nada sai do quadro.

| Cena | Onde | Texto |
| --- | --- | --- |
| Abertura | `mundo.py`, `monte` | Faltam, dias., Sozinho?, Manda o PDF. |
| Matérias | `cenas.py`, `MATS` | nomes e "24 questões" |
| Questões | `mundo.py`, `QS` | as duas últimas aparecem no telefone |
| Telefone | `mundo.py`, `no_telefone` | Cabe na fila do pão. |
| Telefone, botões | `aparelhos.py`, `questao` | Certo, Errado, Sair, Questão 3 de 10 |
| Fichas | `mundo.py`, `ficha` | Errou? Ela volta., a pergunta, 1 dia, 3 dias, 9 dias |
| Trilha e semana | `mundo.py`, `AULAS` e `trilha` | aulas, dias da semana, Um passo de cada vez. |
| MCP | `mundo.py`, `mcp` | Conecta o seu assistente., o pedido (8 palavras, uma por golpe), os seis itens, Estatística, Ele monta, você estuda. |
| Simulado | `mundo.py`, `simulado` | Simulado com nota., min, 12,5 a mais que no último |
| Nota | `kai.js`, `conta` | vírgula do 78,3 (ponto em inglês) |
| Dúvidas | `mundo.py`, `duvidas` | Pergunta pro seu material., a pergunta, o trecho da lei, Um decide, o outro executa. |
| Cor | `mundo.py`, `cor` | Do seu jeito., Objetivo |
| Tela inicial | `cenas.py`, `mini` | Boa noite, Início, Continuar, Desempenho e os estudos |

Telas reais em português, em `assets/telas/video/`: `cel-estudo.webp` (780 de largura), `duvidas.webp` e `duvidas-vazia.webp` (1920 de largura). A vazia é a mesma tela sem o cartão da resposta.

## Peças

- `filmes.py`: ordem das cenas de cada filme. `mundo.py`: as cenas. `aparelhos.py`: telefone, computador, dedo e seta. `mundo.js`: a câmera.
- `batidas.json`: o tempo de cada batida, medido na gravação. Trocar a música pede medir de novo (`batidas.py`).
- `filmes.py` também monta duas outras versões, `full-moon` e `escreve-ai`, que pedem as próprias músicas. A segunda usa ainda um `estalo.mp3`.
