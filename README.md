# Campanha P3 SO

Treino gamificado para a P3 de Sistemas Operacionais (CIC0108, UnB), que cobre memória virtual, gerência de arquivos e gerência de E/S.

**Acesse:** https://guilhermerm99.github.io/campanha-p3-so/

## O que tem

- **Missões de 5 dias:** informe a data da prova e o plano se distribui pelos 4 dias anteriores e pelo dia da prova. Cada missão concluída vale XP.
- **Treinos com aula antes:** cada treino abre com a teoria, o passo a passo e um exemplo resolvido. Depois, cada rodada gera um exercício novo:
  - tradução de endereço virtual;
  - tabela de páginas de 2 níveis (x e y do desenho);
  - FIFO, LRU e ótimo, na notação de P e — usada em sala;
  - quem sai em NRU, FIFO, segunda chance, relógio, NFU e aging;
  - braço do disco: você liga os pontos do gráfico em FCFS, SSTF, SCAN, LOOK, C-SCAN e C-LOOK, com filtro por algoritmo;
  - níveis do software de E/S;
  - posição corrente, tabela de blocos e bloco via i-nodo;
  - perguntas de conceito por tema.
- **Cartas de resposta de prova:** 30 cartas com repetição espaçada.
- **Simulado:** 9 questões cobrindo os temas principais, nota de 0 a 10.
- **Conquistas, níveis e estatísticas** por treino.

O progresso fica salvo no navegador de cada aluno (localStorage). Trocar de navegador ou limpar os dados do site recomeça do zero.

## Como usar

Abra o link acima ou o arquivo `index.html` em qualquer navegador. Não precisa instalar nada nem criar conta.

## Data da prova padrão

Cada aluno pode informar a data da prova na tela de missões. Para já abrir com a data do semestre, edite esta linha no início do script em `index.html`:

```js
const DEFAULT_EXAM_DATE = "";   // ex.: "2027-05-14"
```

## Publicar no GitHub Pages

1. Em **Settings → Pages**, escolha **Deploy from a branch**.
2. Selecione a branch `main` e a pasta `/ (root)` e salve.
3. Em cerca de um minuto, o site fica em `https://<usuário>.github.io/<repositório>/`.

## Aviso

As resoluções e explicações foram feitas com base nos slides e listas da disciplina e em Tanenbaum, *Sistemas Operacionais Modernos*, 4ª ed. Elas não são gabaritos oficiais: confira sempre com o material da disciplina.

Fontes tipográficas embutidas: Atkinson Hyperlegible Next e Mono (Braille Institute) e Kalam (Indian Type Foundry), sob a SIL Open Font License.

Feito por [Guilherme Ribeiro de Macedo](https://github.com/guilhermerm99).
