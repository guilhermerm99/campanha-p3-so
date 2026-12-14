# Campanha P3 SO

Site de estudo para a P3 de Sistemas Operacionais (CIC0108, UnB). A prova cobre memória virtual, sistemas de arquivos e entrada e saída, e o site treina essas três partes com exercícios que mudam a cada rodada.

Link: https://guilhermerm99.github.io/campanha-p3-so/

## O que dá para fazer

Na aba Missões você informa a data da prova e o site monta um plano de cinco dias: os quatro dias anteriores e o próprio dia da prova. Cada dia tem uma missão curta, e concluir a missão dá XP.

Os treinos começam com uma aula curta, com a teoria, o passo a passo e um exemplo resolvido. Depois de ler, você resolve um exercício gerado na hora e recebe a correção completa. Há treinos de:

- tradução de endereço virtual;
- tabela de páginas de 2 níveis;
- FIFO, LRU e ótimo, marcando as faltas com P como em sala;
- qual página sai em NRU, FIFO, segunda chance, relógio, NFU e aging;
- braço do disco, em que você monta o gráfico ponto a ponto (FCFS, SSTF, SCAN, LOOK, C-SCAN e C-LOOK, com filtro por algoritmo);
- níveis do software de E/S;
- posição corrente, tabela de blocos e bloco via i-nodo;
- tempo de seek, com a retração em ms;
- tamanho máximo de arquivo com i-nodo;
- mapa de bits contra lista de livres;
- clock e quantum;
- perguntas de conceito por tema.

Também tem 30 cartas de revisão com repetição espaçada e um simulado de 9 questões com nota de 0 a 10. As conquistas e as estatísticas por treino mostram em que parte você ainda erra mais.

O progresso fica só no navegador de quem está usando (localStorage). Trocar de navegador ou limpar os dados do site apaga tudo. Para levar o progresso a outro aparelho, use Exportar progresso, que baixa um arquivo, e Importar progresso no outro navegador. Os dois ficam na aba Conquistas. A importação substitui o progresso que já estava lá.

Dá para instalar o site no celular pelo menu do navegador ("Adicionar à tela inicial" ou "Instalar app"). Depois da primeira visita ele abre também sem internet. Quando sai uma versão nova, o site mostra o aviso "Atualizar".

## Como usar

Abra o link ou o arquivo `index.html` em qualquer navegador. Não precisa instalar nada nem criar conta.

## Data da prova padrão

Cada aluno pode colocar a data da prova na tela de missões. Se quiser que o site já abra com a data do semestre, edite esta linha no início de `app.js`:

```js
const DEFAULT_EXAM_DATE = "";   // ex.: "2027-05-14"
```

## Publicar no GitHub Pages

1. Em Settings > Pages, escolha "Deploy from a branch".
2. Selecione a branch `main` e a pasta `/ (root)` e salve.
3. Em mais ou menos um minuto o site fica em `https://<usuário>.github.io/<repositório>/`.

## Achou um erro?

Cada exercício, aula e carta tem um link "Reportar erro". Ele abre uma issue em https://github.com/guilhermerm99/campanha-p3-so/issues com o exercício e os parâmetros já preenchidos, o que permite reproduzir o caso.

## Para quem for editar

- `index.html` e `styles.css`: a página e o visual;
- `algos.js`: os cálculos e geradores de exercício, sem acesso à página;
- `content.js` e `lessons.js`: perguntas, cartas e aulas;
- `app.js` e `sw.js`: a interface e o service worker;
- `test/` e `scripts/`: os testes e o script que atualiza o cache.

Para rodar os testes, use `node --test test/*.test.js`. Depois de mudar qualquer arquivo servido pelo site, rode `node scripts/bump-sw.js`, senão o service worker continua entregando a versão antiga.

## Licenças

O código está sob a licença MIT (`LICENSE`). O texto original do site, ou seja, as explicações, as perguntas e as cartas, está sob CC BY 4.0 (`LICENSE-CONTENT`). Os exemplos e exercícios tirados dos slides e das listas da disciplina pertencem à professora e ficam fora dessa licença. As fontes mantêm a SIL Open Font License.

## Aviso

As resoluções e explicações seguem os slides e as listas da disciplina e o Tanenbaum (*Sistemas Operacionais Modernos*, 4ª ed.). Não são gabarito oficial, então confira com o material da disciplina quando tiver dúvida.

As fontes Atkinson Hyperlegible Next e Mono (Braille Institute) e Kalam (Indian Type Foundry) ficam na pasta `fonts/`, sob a SIL Open Font License (`fonts/OFL.txt`).

Feito por [Guilherme Ribeiro de Macedo](https://github.com/guilhermerm99).
