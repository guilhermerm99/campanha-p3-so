# Melhorias do Campanha P3 SO: design

Data: 14/12/2026. Autor do pedido: Guilherme Ribeiro de Macedo.

## Intenção

O Campanha P3 SO é um site de estudo para a P3 de Sistemas Operacionais (CIC0108, UnB, profa. Alba). A professora gostou e vai divulgar o link (https://guilhermerm99.github.io/campanha-p3-so/) para as próximas turmas. Depois desta rodada de melhorias, o Guilherme vai mandar o site para a professora revisar as aulas e as cartas. Essa revisão está fora deste trabalho.

Objetivo: o site precisa continuar confiável sem o Guilherme olhando todo dia. Isso significa três coisas:

- quando um aluno achar um erro, o erro chega até ele;
- os testes impedem que uma mudança quebre um gabarito;
- o site funciona bem no celular, inclusive offline.

Também entram os treinos que faltam para os cálculos que a P3 cobra.

## Público

Alunos de SO do CIC/UnB. SO é a última matéria do curso, e todos têm conta no GitHub. Eles usam o site no celular e no computador. Os mantenedores futuros são o Guilherme e, talvez, um monitor.

## Metas

1. Reportar erro: um link em cada correção de exercício que abre uma issue no GitHub já com o enunciado e a resposta esperada.
2. Testes automáticos das funções que geram gabarito, rodando numa GitHub Action a cada push e em todo PR.
3. Exportar e importar o progresso (arquivo JSON).
4. PWA: o site pode ser instalado e funciona offline depois da primeira visita.
5. Prévia do link (Open Graph e Twitter card) com imagem.
6. Quatro treinos novos, cada um com aula antes, como os atuais:
   - a. tempo de seek;
   - b. tamanho máximo de arquivo com i-nodo;
   - c. mapa de bits versus lista de livres;
   - d. clock programável e quantum.
7. Licenças: MIT para o código e CC BY 4.0 para o conteúdo (aulas, perguntas, cartas).
8. Separar o conteúdo e as funções puras da interface, para que possam ser testados e editados sem mexer na lógica de tela.

## Não metas

- Revisão do conteúdo pela professora. Isso vem depois e é feito por ela.
- Contas de usuário, servidor, banco de dados, ranking entre alunos ou qualquer coleta de dados. O progresso continua só no navegador.
- Etapa de build (bundler, TypeScript, framework). O GitHub Pages serve os arquivos como estão.
- Treinos de P1 e P2.
- Mudar o visual atual (caderno quadriculado e quadro-negro) além do necessário para as telas novas.

## Antimetas (falha mesmo que funcione)

- Qualquer gabarito diferente do que a professora ensina. A notação dela vale mais que a do livro:
  - FIFO com coluna só nas faltas, página nova em cima;
  - LRU com coluna em toda referência;
  - ótimo com o conjunto entre parênteses;
  - P para falta;
  - C-SCAN e C-LOOK com a volta tracejada;
  - no tempo de seek, a retração somada em ms e sem contar cilindros.
- Perder o progresso de quem já usa o site. A chave do localStorage `campanha-p3-so-v1` e o formato do estado continuam valendo.
- O site parar de abrir com um duplo clique no `index.html` local. Hoje abre, e alguns alunos podem baixar o repositório. Ver Restrições: módulos ES não carregam em `file://`, então isso é uma troca consciente.
- Telemetria, rastreadores ou fontes externas.
- Citar provas antigas no site ou no README.

## Restrições

- Hospedagem: GitHub Pages, branch `main`, pasta raiz, sem build.
- Sem dependências em tempo de execução. Testes só com o que vem no Node 20 (`node:test`, `node:assert`).
- Português do Brasil, com o mesmo tom seco e direto dos textos atuais. Nenhum texto novo cita provas antigas.
- Fontes continuam locais (OFL). Elas saem do HTML em base64 e vão para arquivos `.woff2` em `fonts/`, que o service worker guarda em cache.
- Abrir o `index.html` direto do disco (`file://`):
  - Módulos ES não funcionam em `file://` no Chrome.
  - Decisão: usar scripts clássicos (`<script src>` sem `type=module`) que penduram as funções num objeto global (`window.P3`). Os mesmos arquivos também funcionam como CommonJS no Node, com um `if (typeof module !== "undefined") module.exports = ...` no fim.
  - Assim o duplo clique continua funcionando e os testes importam os arquivos.
  - O service worker simplesmente não registra em `file://`.

## Abordagens consideradas

1. **Manter um arquivo só e testar via navegador** (Playwright carregando o `index.html`).
   - A favor: nada muda na estrutura.
   - Contra: testes lentos e frágeis, uma dependência grande no CI, e o conteúdo continua difícil de editar.
   - Descartada.
2. **Dividir em scripts clássicos sem build** (escolhida).
   - Arquivos: `algos.js` (funções puras), `content.js` (dados), `lessons.js` (aulas), `app.js` (interface e estado), `styles.css`, `fonts/`.
   - A favor: testável com o Node puro, continua sem build e continua abrindo por `file://`.
   - Contra: mais arquivos para subir. O site deixa de ser um arquivo único.
3. **Vite ou outro bundler gerando um `index.html` único.**
   - A favor: módulos de verdade e um artefato único.
   - Contra: etapa de build, `node_modules`, e uma Action de deploy que futuros mantenedores teriam de entender.
   - Descartada por ir contra a manutenção simples.

O Guilherme deixou o "como" comigo. A escolha é a abordagem 2.

## Design

### Estrutura de arquivos

```
index.html          casca: head (meta, OG, manifest), header, main, footer, <script>s
styles.css          o CSS atual, sem as fontes em base64
fonts/*.woff2       Atkinson Hyperlegible Next (400/600/700), Mono (400/600), Kalam 700
algos.js            funções puras de cálculo (sem DOM)
content.js          QUIZ, CARDS, LV_TASKS e demais tabelas de dados
lessons.js          LESSONS (constroem DOM, usam helpers de app.js)
app.js              estado, rotas, telas, DRILLS (gen/render), conquistas
sw.js               service worker
manifest.webmanifest
icons/              ícones do PWA (192, 512, maskable) e og.png (1200×630)
test/*.test.js      testes node:test
.github/workflows/test.yml
.github/ISSUE_TEMPLATE/erro-no-conteudo.yml
LICENSE (MIT), LICENSE-CONTENT (CC BY 4.0), README.md
```

O que vai para `algos.js` (sem tocar em DOM, `Math.random` ou estado): `simulate`, `diskOrder`, a solução do "Quem sai?" (`vitima.solve` vira `victimSolve(p)`), as contas da tradução, das tabelas de 2 níveis, da FAT, do i-nodo e da posição corrente, e as funções dos treinos novos. Os geradores (`gen`) também vão para `algos.js` e recebem uma função `rand` (a interface passa `Math.random`, os testes passam uma semente fixa). A interface (`render`) fica em `app.js`.

### 1. Reportar erro

- Na caixa de resultado (`showResult`) de todo treino, aparece um link discreto: "Reportar erro neste exercício".
- O link abre `https://github.com/guilhermerm99/campanha-p3-so/issues/new` com:
  - `template=erro-no-conteudo.yml`;
  - `title=` "Erro em <nome do treino>";
  - um campo pré-preenchido com o treino, os parâmetros do exercício em JSON (o objeto `p` do `gen`), a resposta do aluno e a resposta esperada.
- Se a URL passar de 7.000 caracteres, os parâmetros são cortados e aparece "(cortado)".
- As aulas e as cartas também ganham o link, com o id da aula ou da carta.
- O template da issue tem os campos: onde (pré-preenchido), o que está errado, o que deveria ser (com fonte: slide, lista ou livro).
- Com os parâmetros, qualquer pessoa reproduz o exercício. Para isso, `app.js` ganha um jeito de abrir um exercício a partir de parâmetros: `#treino-<id>?p=<base64 do JSON>`.

### 2. Testes e CI

`test/algos.test.js` cobre pelo menos:

- `simulate`:
  - string 1,2,3,4,2,1,6,1,2,3 com 4 frames: FIFO 8, LRU 6, ótimo 5;
  - Belady: 1,2,3,4,1,2,5,1,2,3,4,5 com FIFO dá 9 com 3 frames e 10 com 4;
  - 0,5,7,0,5,2,0,1,5,1,3,2,1 com 3 frames: FIFO 10, LRU 8;
  - vítimas e colunas da memória conferidas num caso pequeno.
- `diskOrder`:
  - o exemplo dos slides (cabeça 53, fila 98, 183, 37, 122, 14, 124, 65, 67, subindo, 0 a 199), com caminho e distância de cada um dos 6 algoritmos;
  - o C-SCAN e o C-LOOK com o marcador de volta;
  - um pedido no próprio cilindro da cabeça (ver tempo de seek).
- Tempo de seek: a questão 2 da lista de E/S (6 ms por cilindro, retração de 18 ms, cabeça em 20, fila 10, 22, 20, 2, 40, 6, 38, cilindros 0 a 44). O resultado tem de ser FCFS 876 ms, SSTF 360 ms, LOOK subindo 348 ms e C-SCAN 222 ms.
- i-nodo: 10 diretos + indireto simples de 256 endereços com blocos de 1 KB dá 266 KB de máximo; e o byte → bloco nos casos de borda (último byte direto e primeiro byte do indireto).
- Mapa de bits e lista de livres: os números do livro (seção 4.4.1, disco de 1 TB com blocos de 1 KB) e um caso pequeno.
- Clock: 500 MHz com 500 oscilações dá 1 µs; o valor do registrador para um quantum pedido.
- "Quem sai?": um caso fixo por algoritmo, incluindo "todas com R = 1" na segunda chance e no relógio.
- Tradução, tabela de 2 níveis e FAT: um caso fixo de cada.
- Propriedade: para 500 instâncias geradas por cada `gen`, a solução existe e não lança erro. Os geradores vão para `algos.js` recebendo uma função `rand`; `app.js` passa `Math.random`.

`test/smoke.test.js` confere que `content.js` e `lessons.js` carregam e que todas as perguntas têm exatamente uma resposta certa válida e todas as cartas têm frente e verso.

`.github/workflows/test.yml` roda `node --test` com Node 20 em push e pull_request.

### 3. Exportar e importar

- Na aba Conquistas, ao lado de "Zerar", aparecem dois botões: "Exportar progresso", que baixa `campanha-p3-so-progresso-AAAA-MM-DD.json` com o estado inteiro, e "Importar progresso", que abre um seletor de arquivo.
- A importação valida o formato: é objeto, tem `xp` numérico e as chaves conhecidas.
- Antes de substituir o progresso, mostra "Isso substitui o progresso deste navegador" com confirmação em dois toques, como o Zerar.
- Arquivo inválido mostra uma mensagem dizendo o que está errado e não altera nada.

### 4. PWA

- `manifest.webmanifest` com: nome "Campanha P3 SO", nome curto "P3 SO", `display: standalone`, `start_url: "./"`, `scope: "./"`, cores do tema claro e ícones.
- `sw.js`:
  - pré-carrega todos os arquivos do site na instalação, com uma versão no nome do cache;
  - estratégia cache primeiro com atualização em segundo plano;
  - remove caches antigos na ativação.
- Quando há versão nova, um aviso discreto oferece "Atualizar" para recarregar.
- A versão do cache é um hash dos arquivos do site, escrito em `sw.js`. O script `node scripts/bump-sw.js` atualiza esse hash, e um teste falha se o hash em `sw.js` não bater com os arquivos. Assim um mantenedor não consegue subir uma correção de gabarito sem que os alunos recebam o aviso. (Decisão minha.)
- O registro do service worker só acontece em `http(s)`.

### 5. Prévia do link

- No `<head>`: `og:title`, `og:description`, `og:image` (URL absoluta do `icons/og.png`), `og:url`, `og:type=website`, `og:locale=pt_BR` e `twitter:card=summary_large_image`.
- A imagem é de 1200×630, no visual do site (papel quadriculado, título em Kalam azul, um gráfico do braço desenhado) e gerada uma vez como PNG.

### 6. Treinos novos

Cada um tem `name`, `area`, `xp`, `desc`, `gen`, `render`, aula em `lessons.js`, entrada no índice de treinos e lugar na missão do dia adequado. O simulado não muda nesta rodada.

**a) Tempo de seek** (área E/S, 25 XP)

- Enunciado no formato da questão 2 da lista de E/S: cilindros 0 a N−1, ms por cilindro, tempo de retração, posição da cabeça, fila e um algoritmo (FCFS, SSTF, LOOK com sentido, C-SCAN com sentido, SCAN com sentido, C-LOOK com sentido).
- O aluno digita dois números: o total de cilindros percorridos e o tempo total em ms. Cada um vale metade. A ordem não é digitada, porque o treino do braço já cobra a ordem; a correção mostra a ordem completa. (Decisão minha.)
- Regras, iguais à resposta oficial da lista:
  - um pedido no cilindro da cabeça é atendido com distância 0;
  - no C-SCAN, o braço vai até a borda, a volta à outra borda custa só o tempo de retração (não conta cilindros), e depois o braço sobe atendendo;
  - no C-LOOK, o salto do último pedido para o primeiro do outro lado também custa o tempo de retração e não conta cilindros. Isto é decisão de projeto: a lista não traz C-LOOK com retração. A aula deixa isso explícito.
- A correção mostra a ordem, a soma das distâncias e a conta (cilindros × ms + retração).
- A aula usa o próprio exemplo da lista, sem dizer de onde veio.

**b) Tamanho máximo com i-nodo** (área Arquivos, 20 XP)

- Parâmetros sorteados entre valores redondos:
  - tamanho do bloco: 512 B, 1 KB, 2 KB, 4 KB;
  - tamanho do endereço: 2 ou 4 bytes. Endereços por bloco = bloco / endereço;
  - número de diretos: 8, 10 ou 12;
  - quais indiretos existem: só simples, simples + duplo, ou simples + duplo + triplo.
- Pergunta 1: número máximo de blocos do arquivo, como inteiro exato.
- Pergunta 2: tamanho máximo em KB, como inteiro exato (1 KB = 1024 bytes, como no exemplo de 266 KB). A correção também mostra o valor convertido para MB ou GB, com o termo dominante (por exemplo, n³ × bloco ≈ 8 GB) e a explicação de por que ele domina. Pedir só KB mantém a resposta exata sem precisar de tolerância. (Decisão minha.)
- A correção mostra (diretos + n + n² + n³) × bloco.
- Esse treino é separado do "bloco via i-nodo" que já existe.

**c) Mapa de bits versus lista de livres** (área Arquivos, 20 XP)

- Dado um disco (tamanho), um bloco (tamanho), um endereço de bloco (bytes) e quantos blocos estão livres, o aluno calcula:
  - o tamanho do mapa de bits em blocos: ⌈total de blocos / (8 × bytes do bloco)⌉ (não depende de quantos estão livres);
  - quantos endereços livres cabem por bloco da lista: bloco/endereço − 1;
  - quantos blocos a lista ocupa: ⌈livres / (bloco/endereço − 1)⌉.
- As contas são exatas, com teto. Os blocos que guardam a lista não são descontados dos livres; a aula comenta que, segundo o livro, eles saem do próprio espaço livre. Os números arredondados do livro (cerca de 130 mil e cerca de 4 milhões) aparecem só na aula, como ordem de grandeza. (Decisão minha.)
- A ocupação do disco é sorteada (de quase vazio a quase cheio), então a resposta de "qual ocupa menos" varia.
- Segue a seção 4.4.1 do livro: cada bloco da lista guarda (bloco/endereço − 1) endereços livres e um ponteiro para o próximo bloco da lista. A aula mostra essa conta.
- A pergunta "qual ocupa menos" é de múltipla escolha. A explicação diz que a lista só ganha com o disco quase cheio.
- A aula diz a convenção dos slides para blocos livres no disco (livre = 1, alocado = 0) e avisa que, na memória, o slide usa o contrário (livre = 0).

**d) Clock e quantum** (área E/S, 15 XP)

- Dois tipos, sorteados:
  1. Dada a frequência (MHz) e o número de oscilações, achar o quantum em µs ou ms.
  2. Dada a frequência e o quantum desejado, achar o valor a carregar no registrador.
- Mais uma pergunta de múltipla escolha sobre o modo: disparo único (o software recarrega) ou onda quadrada (copia o registrador automaticamente).
- A aula mostra o clock (oscilador → contador ← registrador) e o exemplo de 500 MHz com 500 oscilações = 1 µs.

### 7. Licenças

- `LICENSE` com MIT para o código, em nome de Guilherme Ribeiro de Macedo, 2026.
- `LICENSE-CONTENT` com CC BY 4.0 para o texto original do site (explicações, perguntas, cartas). O arquivo diz que os exemplos e exercícios tirados dos slides e listas da disciplina pertencem à professora e que o livro é citado, não reproduzido; esses ficam fora da licença. Isso vai para a revisão da professora como ponto a confirmar. (Decisão minha.)
- O README diz o que cada licença cobre e que as fontes têm a OFL própria.
- O rodapé do site ganha uma linha: "Código MIT, conteúdo CC BY 4.0".

### 8. README

O README é atualizado com:
- os treinos novos;
- o PWA ("dá para instalar no celular");
- exportar e importar;
- como reportar erro;
- como rodar os testes (`node --test`);
- a estrutura de arquivos em poucas linhas, para quem for editar o conteúdo.

O tom segue o README atual, já revisado contra texto de IA.

## Decisões deixadas para quem implementa

- Nomes internos, organização das funções dentro de `algos.js` e dos helpers.
- O layout exato dos botões de exportar e importar, do aviso de atualização e do link de reportar erro, dentro do visual atual.
- A arte da imagem de prévia, dentro do visual descrito.
- Quais missões recebem tarefas dos treinos novos e quantas.
- O XP exato dos treinos novos (os valores acima são uma sugestão).

## Verificação ao final

- `node --test` passa localmente e na Action.
- O Playwright abre o site servido por HTTP:
  - todas as abas e todos os treinos, sem erro no console;
  - claro e escuro;
  - 1200 px e 400 px de largura;
  - funciona offline depois da primeira visita, com a rede cortada;
  - exportar e importar fazem a volta completa;
  - o link de reportar erro gera uma URL válida.
- Abrir o `index.html` por `file://` mostra o site funcionando, sem PWA.
- Um progresso salvo com a versão atual (chave `campanha-p3-so-v1`) continua aparecendo depois da atualização.
