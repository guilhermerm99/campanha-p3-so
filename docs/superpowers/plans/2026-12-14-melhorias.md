# Melhorias do Campanha P3 SO: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dividir o site em arquivos testáveis e acrescentar testes com CI, quatro treinos novos, reportar erro, exportar e importar progresso, PWA, prévia do link e licenças, sem quebrar o progresso de quem já usa o site.

**Architecture:** O site é estático e não tem build. As funções puras (cálculos e geradores com `rand` injetado) ficam em `algos.js`. Os dados ficam em `content.js` e as aulas em `lessons.js`. A interface fica em `app.js`. São todos scripts clássicos: no navegador eles se penduram em `window.P3`; no Node, um `module.exports` no fim de cada um permite importar nos testes.

**Tech Stack:** HTML, CSS e JavaScript puros. Node 20 com `node:test` para os testes. GitHub Actions. Service worker. Playwright (só na verificação local, fora do repositório).

**Spec:** `docs/superpowers/specs/2026-12-14-melhorias-design.md`

## Global Constraints

- Sem build e sem dependências de runtime. Os testes usam só `node:test` e `node:assert/strict`. CI com Node 20.
- Scripts clássicos, sem `type=module`. O `index.html` precisa continuar abrindo por `file://`, sem o PWA.
- A chave do localStorage é `campanha-p3-so-v1`. O formato do estado não muda e só ganha campos opcionais.
- Gabaritos na notação da professora. Tempo de seek: retração em ms, sem contar cilindros. Pedido no cilindro da cabeça é atendido com distância 0.
- Textos em português do Brasil, secos e diretos, sem travessão em prosa e sem citar provas antigas.
- As fontes ficam em `fonts/` (OFL). Não carregar nada de fora do site.
- Repositório: `guilhermerm99/campanha-p3-so`. As issues usam o template `erro-no-conteudo.yml`.
- Commits com mensagens curtas, em português e sem atribuição ao Claude. O autor é `guilhermerm99 <guilhermerm99@users.noreply.github.com>`.

## Review Focus

1. **Estado antigo** (salvo antes desta mudança, sem `stats` dos treinos novos e sem `prefs`): o site abre, os treinos novos funcionam e nada some. Teste: `validateState` aceita um estado v1 mínimo (Task 9).
2. **JSON de importação inválido ou de outro app**: aparece uma mensagem clara e o estado atual não muda. Teste: `validateState` rejeita `null`, um array, `{xp:"10"}` e `{}` (Task 9).
3. **Link de reprodução com `?p=` corrompido**: o treino abre um exercício novo sem erro. Teste: `decodeParams("%%%")` e `decodeParams(btoa("x"))` retornam `null` (Task 8).
4. **Número digitado com vírgula decimal ("1,5") ou com unidade ("266 KB")** nos treinos novos: o valor é aceito. Teste: `parseNum` (Task 2).
5. **Primeira visita offline e atualização do service worker**: o site funciona offline depois da primeira visita, e uma versão nova mostra "Atualizar". Teste: o hash em `sw.js` bate com os arquivos (Task 10) e a verificação manual offline no Playwright (Task 12).

---

### Task 1: Separar index.html em casca, CSS, fontes e app.js

Refatoração sem mudar o comportamento.

**Files:**
- Create: `styles.css`, `fonts/atkinson-next-400.woff2`, `fonts/atkinson-next-600.woff2`, `fonts/atkinson-next-700.woff2`, `fonts/atkinson-mono-400.woff2`, `fonts/atkinson-mono-600.woff2`, `fonts/kalam-700.woff2`, `app.js`
- Modify: `index.html`

**Interfaces:**
- Produces: `index.html` carrega, nesta ordem, `algos.js`, `content.js`, `lessons.js` e `app.js` com `<script src defer>`. Na Task 1 os três primeiros ainda não existem, então só entra `app.js`. As tags dos outros entram nas tasks que criam os arquivos.

- [ ] **Step 0:** Antes de mexer, salvar um estado de progresso real da versão atual (Playwright: fazer 2 treinos e 3 cartas, depois copiar `localStorage["campanha-p3-so-v1"]`) em `/home/claude/design/state-v1.json` e tirar o screenshot de referência de "Missões". Isso é usado na Task 12.
- [ ] **Step 1:** Extrair os base64 dos `@font-face` para arquivos `.woff2` em `fonts/`. O `@font-face` passa a usar `src:url(fonts/<nome>.woff2)`, mantendo o `unicode-range` e o `font-display:swap`.
- [ ] **Step 2:** Mover os dois blocos `<style>` para `styles.css`, primeiro o reset e depois o tema, e linkar com `<link rel="stylesheet" href="styles.css">`.
- [ ] **Step 3:** Mover o conteúdo do `<script>` inline para `app.js`, carregado no fim do body com `defer`.
- [ ] **Step 4:** Verificar. Rodar `/home/claude/campanha_build/t10.js` apontando para o arquivo servido por `python3 -m http.server` e também por `file://`. Esperado: `[]` de erros e o mesmo XP final de antes (`xp 3x`). Comparar o screenshot de "Missões" com o de antes da mudança: tem de ser visualmente idêntico.
- [ ] **Step 5:** Commit `Separa CSS, fontes e script do index.html`.

### Task 2: algos.js com as funções puras, testes e CI

**Files:**
- Create: `algos.js`, `test/algos.test.js`, `.github/workflows/test.yml`
- Modify: `app.js`, `index.html`

**Interfaces:**
- Produces, em `P3` (`window.P3` no navegador e `module.exports` no Node):
  - Sorteio:
    - `makeRng(seed:number) → () => number` (mulberry32);
    - `rndWith(rand)(a,b) → int`;
    - `pickWith(rand)(arr)`;
    - `shuffleWith(rand)(arr) → arr`.
  - Leitura de números:
    - `parseNum(s:string) → number|NaN`, que aceita "1,5", "2^22", "1K", "1 KB", "266 KB", "4 MB", "2 GB", "1.024" (ponto de milhar quando seguido de 3 dígitos), "20 ms" e "1 µs". Unidades binárias valem 1024^n, e unidades de tempo retornam o número sem converter.
  - Soluções:
    - `translate({ps,table,va}) → {page,off,pa|null}`;
    - `multi({a,b,d}) → {X,Y,pageSize,nExp}`;
    - `simulate(refs,nf,alg)`, igual ao atual, com `alg` em `"FIFO"|"LRU"|"OPT"`;
    - `victimSolve(p) → {ok:number[], why:string}`, igual ao `vitima.solve` atual;
    - `diskOrder(alg,head,dir,reqs,max) → {order,path,dist}`, igual ao atual, com uma correção: pedidos iguais a `head` entram primeiro em todos os algoritmos;
    - `posRun(p)`, igual ao `pos.run`;
    - `fatChain(p) → number[]`;
    - `inodeBlock(p) → {L, disk}`.
  - Geradores: `GEN = {trad, multi, subst, vitima, disco, pos, fat, inode, niveis}`, cada um `(rand, ...args) → p`, no mesmo formato de `p` que o `gen` atual. `disco(rand, sel:string[])` e `niveis(rand, tasks)`.
- Consumes: nada.

- [ ] **Step 1: Escrever `test/algos.test.js` com os casos fixos (o teste deve falhar)**

```js
const P3 = require("../algos.js");
const faults = (r,n,a) => P3.simulate(r,n,a).filter(s=>s.fault).length;
test("FIFO/LRU/ótimo do exemplo da aula", () => {
  const r=[1,2,3,4,2,1,6,1,2,3];
  assert.equal(faults(r,4,"FIFO"),8); assert.equal(faults(r,4,"LRU"),6); assert.equal(faults(r,4,"OPT"),5);
});
test("Belady", () => { const r=[1,2,3,4,1,2,5,1,2,3,4,5]; assert.equal(faults(r,3,"FIFO"),9); assert.equal(faults(r,4,"FIFO"),10); });
test("string 0570520151321", () => { const r=[0,5,7,0,5,2,0,1,5,1,3,2,1]; assert.equal(faults(r,3,"FIFO"),10); assert.equal(faults(r,3,"LRU"),8); });
test("braço, exemplo dos slides subindo", () => {
  const q=[98,183,37,122,14,124,65,67], d=a=>P3.diskOrder(a,53,"sobe",q,199).dist;
  assert.equal(d("FCFS"),640); assert.equal(d("SSTF"),236); assert.equal(d("SCAN"),331);
  assert.equal(d("LOOK"),299); assert.equal(d("C-SCAN"),183); assert.equal(d("C-LOOK"),153);
  assert.ok(P3.diskOrder("C-LOOK",53,"sobe",q,199).path.includes("|"));
});
test("pedido no cilindro da cabeça", () => {
  assert.deepEqual(P3.diskOrder("LOOK",20,"sobe",[10,22,20,2,40,6,38],44).order,[20,22,38,40,10,6,2]);
});
test("tradução", () => { assert.deepEqual(P3.translate({ps:1024,table:[2,null,5],va:2253}),{page:2,off:205,pa:5325}); });
test("2 níveis", () => { assert.deepEqual(P3.multi({a:9,b:13,d:10}),{X:512,Y:8192,pageSize:1024,nExp:22}); });
test("i-nodo byte→bloco nas bordas", () => {
  const p={direct:[10,11,12,13,14,15,16,17,18,19],ind:50,indList:[60,61]};
  assert.deepEqual(P3.inodeBlock({...p,off:10239}),{L:9,disk:19});
  assert.deepEqual(P3.inodeBlock({...p,off:10240}),{L:10,disk:60});
});
test("parseNum", () => {
  for (const [s,v] of [["1,5",1.5],["2^22",4194304],["1K",1024],["266 KB",266*1024],["1.024",1024],["20 ms",20],[" 7 ",7]]) assert.equal(P3.parseNum(s),v);
  assert.ok(Number.isNaN(P3.parseNum("")));
});
test("geradores sempre têm solução", () => {
  const rand=P3.makeRng(42);
  for (const [k,g] of Object.entries(P3.GEN)) for (let i=0;i<500;i++) { const p=g(rand, k==="disco"?[]:undefined); assert.ok(p, k); }
});
```

Acrescentar também um caso fixo de `victimSolve` por algoritmo, incluindo "todas com R = 1" no relógio, onde sai a página do ponteiro, e na segunda chance, onde sai a mais antiga. Acrescentar um caso de `posRun`, com a sequência open, read 4, write "9" resultando em `pos 5`, e um de `fatChain`.

- [ ] **Step 2:** Rodar `node --test test/`. Esperado: FAIL, porque `algos.js` não existe.
- [ ] **Step 3:** Criar `algos.js` movendo para lá as funções citadas. Os geradores trocam `Math.random`, `rnd`, `pick` e `shuffle` pelas versões `With(rand)`. O arquivo termina com:

  ```js
  (typeof window!=="undefined"?window:globalThis).P3=Object.assign((typeof window!=="undefined"&&window.P3)||{},API);
  if(typeof module!=="undefined") module.exports=API;
  ```

- [ ] **Step 4:** Em `app.js`:
  - cada `DRILLS.x.gen(...a)` passa a ser `P3.GEN.x(Math.random,...a)`;
  - as soluções passam a chamar `P3.*`;
  - o `num()` local do `multi` vira `P3.parseNum`.
  
  Adicionar `<script src="algos.js" defer>` antes de `app.js`.
- [ ] **Step 5:** Rodar `node --test test/` (PASS) e o `t10.js` (`[]`).
- [ ] **Step 6:** Criar `.github/workflows/test.yml`:
  - `on: [push, pull_request]`;
  - `ubuntu-latest`;
  - `actions/checkout@v4`;
  - `actions/setup-node@v4` com `node-version: 20`;
  - `run: node --test test/`.
- [ ] **Step 7:** Commit `Move os cálculos para algos.js e adiciona testes`.

### Task 3: content.js e lessons.js

**Files:**
- Create: `content.js`, `lessons.js`, `test/content.test.js`
- Modify: `app.js`, `index.html`

**Interfaces:**
- Produces:
  - `P3.QUIZ` (array de `{a,q,o,c,e}`), `P3.CARDS` (array de `{id,a,f,b}`, com os campos atuais), `P3.LV`, `P3.LV_FULL`, `P3.LV_TASKS` e `P3.MISSIONS`, todos em `content.js`;
  - `P3.buildLessons(ui) → LESSONS`, em `lessons.js`, onde `ui = {h, P_, STEPS, TBL, SUB, NOTE, diskChart, substLessonTable, diskOrder: P3.diskOrder}`. Assim `lessons.js` não depende de globais de `app.js`.
- Consumes: `P3.simulate` e `P3.diskOrder` (Task 2).

- [ ] **Step 1:** Escrever `test/content.test.js`:
  - cada `QUIZ[i]` tem `0 <= c < o.length` e `q`, `e` não vazios;
  - os ids de `CARDS` são únicos e `f`, `b` não vazios;
  - toda chave de tarefa em `MISSIONS` (sem o sufixo `:área`) existe em `P3.GEN` ou está em `["quiz","cartas","simulado"]`;
  - nenhum texto contém `/prova (de )?20\d\d|provas antigas/i`.
- [ ] **Step 2:** Rodar o teste. Esperado: FAIL.
- [ ] **Step 3:** Mover os dados e as aulas (ver Interfaces). Ajustar os campos das cartas se os nomes reais forem outros e manter os nomes atuais. Em `app.js`: `const LESSONS = P3.buildLessons({...})` e as referências passam a `P3.QUIZ` etc. Adicionar as duas tags de script.
- [ ] **Step 4:** Rodar `node --test test/` (PASS) e o `t10.js`. Abrir uma aula de cada área no Playwright: o conteúdo tem de ser igual ao de antes.
- [ ] **Step 5:** Commit `Separa conteúdo e aulas do código da interface`.

### Task 4: Treino de tempo de seek

**Files:**
- Modify: `algos.js`, `app.js`, `lessons.js`, `content.js`, `test/algos.test.js`

**Interfaces:**
- Produces:
  - `P3.seekTime({alg, head, dir, reqs, max, msPerCyl, retractMs}) → {path, cyl, ms}`. O `cyl` é a soma das distâncias sem o salto. `ms = cyl*msPerCyl + (path.includes("|") ? retractMs : 0)`. Usa `diskOrder`;
  - `P3.GEN.seek(rand) → {alg, head, dir, reqs, max, msPerCyl, retractMs}`, com:
    - `max` em {44, 99, 199};
    - `msPerCyl` em {1, 2, 3, 5, 6};
    - `retractMs` em {10, 18, 20};
    - de 5 a 7 pedidos, podendo incluir a própria cabeça;
    - `alg` em FCFS, SSTF, SCAN, LOOK, C-SCAN, C-LOOK;
    - sem empates no SSTF.
  - `DRILLS.seek`: `name` "Tempo de seek", `area` "es", `xp` 25.
- Consumes: `P3.diskOrder` com a correção da cabeça (Task 2) e `P3.parseNum`.

- [ ] **Step 1:** Escrever o teste da questão da lista:

  ```js
  const L={head:20,dir:"sobe",reqs:[10,22,20,2,40,6,38],max:44,msPerCyl:6,retractMs:18};
  assert.equal(P3.seekTime({...L,alg:"FCFS"}).ms,876);
  assert.equal(P3.seekTime({...L,alg:"SSTF"}).ms,360);
  assert.equal(P3.seekTime({...L,alg:"LOOK"}).ms,348);
  assert.equal(P3.seekTime({...L,alg:"C-SCAN"}).ms,222);
  assert.equal(P3.seekTime({...L,alg:"C-SCAN"}).cyl,34);
  ```

  Acrescentar o C-LOOK com o mesmo `L`: `cyl` = (40−20) + (10−2) = 28 e `ms` = 28×6 + 18 = 186.
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar `seekTime` e `GEN.seek`.
- [ ] **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** Escrever `DRILLS.seek.render`:
  - enunciado no formato da lista: cilindros 0 a max, ms por cilindro, retração, cabeça, fila e, para os algoritmos com sentido, o sentido;
  - dois `field`: "Cilindros percorridos" e "Tempo total (ms)", lidos com `parseNum`, cada um valendo metade;
  - a correção mostra a ordem (`"(volta)"` no lugar de `"|"`), a soma das parcelas e `cyl × ms + retração`, além do `diskChart` do caminho.
- [ ] **Step 6:** Escrever a aula `LESSONS.seek`:
  - fórmula: tempo de seek = cilindros × ms por cilindro, mais a retração só no C-SCAN e no C-LOOK;
  - regra do pedido na própria cabeça;
  - o exemplo da lista resolvido nos quatro algoritmos, sem dizer de onde veio;
  - nota de que a lista não traz C-LOOK com retração e o site usa a mesma regra do C-SCAN.
- [ ] **Step 7:** Na missão Dia 4 (`qui`), acrescentar `["seek",2,"Calcular 2 tempos de seek"]`.
- [ ] **Step 8:** Verificar no Playwright: abrir `#treino-seek`, ler a aula, responder certo e confirmar "Certo", sem erros no console.
- [ ] **Step 9:** Commit `Adiciona treino de tempo de seek`.

### Task 5: Treino de tamanho máximo com i-nodo

**Files:**
- Modify: `algos.js`, `app.js`, `lessons.js`, `content.js`, `test/algos.test.js`

**Interfaces:**
- Produces:
  - `P3.inodeMax({block, addr, direct, levels}) → {n, blocks, kb}`, com:
    - `n = block/addr`;
    - `levels` em `1|2|3`;
    - `blocks = direct + n + (levels>=2? n² :0) + (levels>=3? n³:0)`;
    - `kb = blocks*block/1024`.
  - `P3.GEN.inodemax(rand)`, com `block` em {512, 1024, 2048, 4096}, `addr` em {2, 4}, `direct` em {8, 10, 12} e `levels` em {1, 2, 3};
  - `DRILLS.inodemax`: `name` "Tamanho máximo (i-nodo)", `area` "arq", `xp` 20.
- Consumes: `P3.parseNum`.

- [ ] **Step 1:** Testes:
  - `inodeMax({block:1024,addr:4,direct:10,levels:1})` é igual a `{n:256,blocks:266,kb:266}`;
  - `inodeMax({block:512,addr:2,direct:10,levels:1}).kb` é 133;
  - `inodeMax({block:1024,addr:4,direct:10,levels:3}).blocks` é `10+256+65536+16777216`;
  - em 500 instâncias de `GEN.inodemax`, `kb` é sempre inteiro.
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** `render`:
  - campos "Nº máximo de blocos" e "Tamanho máximo (KB)", inteiros exatos lidos com `parseNum`, metade cada;
  - a correção mostra a soma termo a termo e a conversão para MB ou GB com 2 casas;
  - quando `levels >= 2`, a correção diz qual termo domina.
- [ ] **Step 6:** Aula `LESSONS.inodemax`:
  - n = bloco/endereço;
  - a soma dos termos;
  - o exemplo de 266 KB;
  - um exemplo com indireto duplo.
- [ ] **Step 7:** Na missão Dia 3 (`qua`), acrescentar `["inodemax",2,"Calcular 2 tamanhos máximos"]`.
- [ ] **Step 8:** Verificar no Playwright como na Task 4.
- [ ] **Step 9:** Commit `Adiciona treino de tamanho máximo com i-nodo`.

### Task 6: Treino de mapa de bits e lista de livres

**Files:**
- Modify: `algos.js`, `app.js`, `lessons.js`, `content.js`, `test/algos.test.js`

**Interfaces:**
- Produces:
  - `P3.freeSpace({diskBytes, block, addr, free}) → {total, bitmapBlocks, perBlock, listBlocks, smaller}`, com:
    - `total = diskBytes/block`;
    - `bitmapBlocks = ceil(total/(8*block))`;
    - `perBlock = block/addr − 1`;
    - `listBlocks = ceil(free/perBlock)`;
    - `smaller` em `"bitmap"|"lista"|"empate"`.
  - `P3.GEN.livres(rand)`, com:
    - disco em {1 GB, 16 GB, 256 GB, 1 TB} (potências de 2);
    - `block` em {512, 1024, 4096};
    - `addr` em {4};
    - `free` = `total` × fração sorteada em {1, 0.5, 0.1, 0.01, 0.001}, arredondado.
  - `DRILLS.livres`: `name` "Mapa de bits x lista de livres", `area` "arq", `xp` 20.
- Consumes: `P3.parseNum`.

- [ ] **Step 1:** Testes:
  - livro, disco vazio: `freeSpace({diskBytes:2**40, block:1024, addr:4, free:2**30})` dá `bitmapBlocks` 131072, `perBlock` 255, `listBlocks` 4210753 e `smaller` "bitmap";
  - com `free:1000` no mesmo disco, `smaller` é "lista".
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** `render`:
  - três campos: blocos do mapa, endereços por bloco da lista e blocos da lista;
  - mais três botões "Mapa de bits", "Lista de livres" e "Empate" para "qual ocupa menos agora?";
  - cada item vale 1/4.
- [ ] **Step 6:** Aula `LESSONS.livres`:
  - as duas contas;
  - o (bloco/endereço − 1);
  - os números do livro como ordem de grandeza;
  - "nos slides, para os blocos livres do disco, livre = 1 e alocado = 0; no gerenciamento de memória o slide usa o contrário".
- [ ] **Step 7:** Na missão Dia 3, acrescentar `["livres",2,"Comparar 2 vezes mapa de bits e lista"]`.
- [ ] **Step 8:** Verificar no Playwright.
- [ ] **Step 9:** Commit `Adiciona treino de mapa de bits e lista de livres`.

### Task 7: Treino de clock e quantum

**Files:**
- Modify: `algos.js`, `app.js`, `lessons.js`, `content.js`, `test/algos.test.js`

**Interfaces:**
- Produces:
  - `P3.clockQuantum({mhz, osc}) → {ns, us, ms}`, em que `ns = osc*1000/mhz`;
  - `P3.clockRegister({mhz, quantumUs}) → number`, igual a `quantumUs*mhz`, sempre inteiro pelos sorteios;
  - `P3.GEN.clock(rand) → {kind:"quantum"|"registro", mhz, osc?, quantumUs?, mode:"disparo único"|"onda quadrada"}`, com `mhz` em {1, 2, 50, 100, 500, 1000};
  - `DRILLS.clock`: `name` "Clock e quantum", `area` "es", `xp` 15.

- [ ] **Step 1:** Testes:
  - `clockQuantum({mhz:500,osc:500}).us` é 1;
  - `clockRegister({mhz:100,quantumUs:20000})` é 2000000;
  - em 500 instâncias de `GEN.clock`, o resultado é inteiro na unidade pedida.
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** `render`:
  - um campo numérico com a unidade escrita no rótulo;
  - mais uma múltipla escolha sobre o modo descrito ("o software recarrega o contador a cada quantum" e "o registrador é copiado automaticamente para o contador");
  - metade cada.
- [ ] **Step 6:** Aula `LESSONS.clock`:
  - desenho em texto `oscilador → contador ← registrador`;
  - período = 1/frequência;
  - quantum = oscilações × período;
  - os dois modos;
  - o exemplo de 500 MHz com 500 oscilações = 1 µs.
- [ ] **Step 7:** Na missão Dia 4, acrescentar `["clock",2,"Resolver 2 contas de clock"]`.
- [ ] **Step 8:** Verificar no Playwright.
- [ ] **Step 9:** Commit `Adiciona treino de clock e quantum`.

### Task 8: Reportar erro e abrir exercício por link

**Files:**
- Create: `.github/ISSUE_TEMPLATE/erro-no-conteudo.yml`, `.github/ISSUE_TEMPLATE/config.yml`
- Modify: `algos.js`, `app.js`, `test/algos.test.js`

**Interfaces:**
- Produces:
  - `P3.encodeParams(obj) → string`, base64 url-safe do JSON em UTF-8;
  - `P3.decodeParams(s) → object|null`, que retorna `null` em qualquer erro ou se o resultado não for objeto;
  - `P3.issueUrl({where, params, answer, expected}) → string`, a URL `https://github.com/guilhermerm99/campanha-p3-so/issues/new` com:
    - `template=erro-no-conteudo.yml`;
    - `title=Erro em <where>`;
    - `onde=<where>`;
    - `detalhes=` com os parâmetros, a resposta do aluno e a esperada;
    - se a URL passar de 7000 caracteres, os parâmetros são cortados e aparece "(cortado)".
  - Rota `#treino-<id>?p=<encodeParams(p)>`: o `viewDrill` usa esse `p` na primeira rodada.
- Consumes: os `p` dos geradores e `showResult(box,r,done)`, que passa a aceitar `r.report = {where, params, answer, expected}`.

- [ ] **Step 1:** Testes:
  - `decodeParams(encodeParams({a:"ação",n:[1,2]}))` faz a volta completa;
  - `decodeParams("%%%")` e `decodeParams(btoa("x"))` são `null`;
  - `issueUrl(...)` começa com o prefixo do repositório, contém `template=erro-no-conteudo.yml` e tem tamanho ≤ 7000 mesmo com `params` de 20 mil caracteres.
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** Em `app.js`:
  - `showResult` acrescenta o link "Reportar erro neste exercício" (`target=_blank`, `rel=noopener`) quando `r.report` existe;
  - cada `render` passa `report` com `where` = nome do treino, os parâmetros (`p` mais o link de reprodução), a resposta do aluno e a esperada (texto curto);
  - aulas e cartas ganham o link com `where` "Aula: <título>" ou "Carta <id>";
  - `route()` lê o `?p=` do hash.
- [ ] **Step 6:** Criar o template de issue (formulário YAML):
  - campos `onde` (input, obrigatório), `detalhes` (textarea), `o-que-esta-errado` (textarea, obrigatório) e `o-que-deveria-ser` (textarea, obrigatório, com placeholder pedindo a fonte: slide, lista ou livro);
  - `config.yml` com `blank_issues_enabled: true`.
- [ ] **Step 7:** Verificar no Playwright:
  - responder um exercício e conferir o `href` do link;
  - abrir o link de reprodução e ver o mesmo enunciado;
  - abrir `#treino-trad?p=%%%` e ver um exercício novo, sem erro.
- [ ] **Step 8:** Commit `Adiciona reportar erro e link para reabrir o exercício`.

### Task 9: Exportar e importar progresso

**Files:**
- Modify: `algos.js`, `app.js`, `test/algos.test.js`

**Interfaces:**
- Produces: `P3.validateState(obj) → {ok:true, state}|{ok:false, error:string}`.
  - Aceita objeto com `xp` numérico ≥ 0.
  - Os campos conhecidos (`log`, `days`: arrays; `cards`, `badges`, `mprog`, `mdone`, `best`, `stats`, `prefs`, `lessons`: objetos) têm de ter o tipo certo, se existirem.
  - Campos desconhecidos são descartados.
  - Os erros vêm em português: "O arquivo não é um progresso da Campanha P3 SO." ou "Campo <x> com formato inválido."
- Consumes: `blank()` e `save()` de `app.js`.

- [ ] **Step 1:** Testes:
  - aceita `{v:1,xp:0}`;
  - aceita um estado v1 completo sem `prefs` e sem `lessons`;
  - rejeita `null`, `[]`, `{xp:"10"}`, `{}` e `{xp:5,stats:[]}`.
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** Em `viewConquistas`, no painel do Zerar:
  - "Exportar progresso" gera um `Blob` JSON e baixa `campanha-p3-so-progresso-AAAA-MM-DD.json`;
  - "Importar progresso" usa um `input type=file accept=application/json` oculto, depois `validateState`, depois confirmação em dois toques (o `armBtn` existente, com o texto "Isso substitui o progresso deste navegador"), e então `S = Object.assign(blank(), state); save(); render()`;
  - se der erro, `toast(error)` e o estado não muda.
- [ ] **Step 6:** Verificar no Playwright:
  - exportar, zerar, importar o arquivo e conferir que o XP volta;
  - importar `{"foo":1}` e ver a mensagem de erro com o XP intacto.
- [ ] **Step 7:** Commit `Adiciona exportar e importar progresso`.

### Task 10: PWA, ícones e prévia do link

**Files:**
- Create: `manifest.webmanifest`, `sw.js`, `scripts/bump-sw.js`, `icons/icon-192.png`, `icons/icon-512.png`, `icons/maskable-512.png`, `icons/og.png`, `test/sw.test.js`
- Modify: `index.html`, `app.js`

**Interfaces:**
- Produces:
  - `sw.js` começa com `const VERSION="<12 hex>";` e `const ASSETS=[...]`, com todos os arquivos servidos: `./`, `index.html`, css, js, fonts e ícones;
  - `scripts/bump-sw.js` exporta `computeVersion(root) → string`, os 12 primeiros hex do sha256 dos ASSETS concatenados em ordem, excluindo `./` e o próprio `sw.js`. Quando executado direto, reescreve `VERSION`.

- [ ] **Step 1:** Teste `test/sw.test.js`:
  - `computeVersion(".")` é igual ao `VERSION` lido de `sw.js` com regex;
  - todo item de `ASSETS` (exceto `./`) existe no disco;
  - todo arquivo em `fonts/`, `icons/` e todo `.js`/`.css` da raiz (exceto `sw.js`) está em `ASSETS`.
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Escrever `sw.js`:
  - `install`: `cache.addAll(ASSETS)`, sem `skipWaiting` automático;
  - `activate`: apaga os caches `!== "p3-"+VERSION` e chama `clients.claim()`;
  - `fetch` em GET da mesma origem: cache primeiro e atualização em segundo plano;
  - `message` com `"skipWaiting"`: chama `self.skipWaiting()`.
- [ ] **Step 4:** Escrever `scripts/bump-sw.js` e rodá-lo.
- [ ] **Step 5:** Rodar o teste. Esperado: PASS.
- [ ] **Step 6:** Em `app.js`:
  - registrar `sw.js` só se `location.protocol` começar com `http`;
  - quando houver um worker `waiting`, mostrar um toast persistente "Versão nova disponível" com o botão "Atualizar", que envia `skipWaiting`;
  - no `controllerchange`, recarregar a página uma vez.
- [ ] **Step 7:** Criar o `manifest.webmanifest` com os valores da spec e `theme_color` `#2340b8`, `background_color` `#f6f8fb`.
- [ ] **Step 8:** Gerar os PNGs com Playwright a partir de um HTML temporário fora do repositório:
  - ícones: quadrado azul `#2340b8` com "P3" em Kalam branco; a versão maskable com 20% de margem segura;
  - `og.png` de 1200×630: papel quadriculado, "Campanha P3 SO" em Kalam azul, subtítulo "Memória, arquivos e E/S para a P3 de Sistemas Operacionais (UnB)" e um gráfico do braço desenhado com `diskChart`.
- [ ] **Step 9:** No `<head>` do `index.html`:
  - `<link rel="manifest">`;
  - `<meta name="theme-color">`;
  - `apple-touch-icon`;
  - as metas OG e Twitter da spec, com `og:image` = `https://guilhermerm99.github.io/campanha-p3-so/icons/og.png` e `og:url` = `https://guilhermerm99.github.io/campanha-p3-so/`.

  Depois, rodar `node scripts/bump-sw.js` de novo.
- [ ] **Step 10:** Verificar com `python3 -m http.server` e Playwright:
  - primeira visita, depois `context.setOffline(true)` e reload: o site abre;
  - mudar um byte do `app.js`, rodar o bump e recarregar: aparece "Atualizar".

  Rodar `node --test test/`. Esperado: PASS.
- [ ] **Step 11:** Commit `Adiciona PWA e prévia do link`.

### Task 11: Licenças, rodapé e README

**Files:**
- Create: `LICENSE`, `LICENSE-CONTENT`
- Modify: `index.html`, `README.md`, `sw.js` (bump)

- [ ] **Step 1:** `LICENSE` com o texto MIT padrão, "Copyright (c) 2026 Guilherme Ribeiro de Macedo".
- [ ] **Step 2:** `LICENSE-CONTENT` com:
  - um parágrafo em português: o texto original do site (explicações, perguntas, cartas) está sob CC BY 4.0;
  - os exemplos e exercícios tirados dos slides e das listas da disciplina pertencem à professora e ficam fora desta licença;
  - o livro de Tanenbaum é citado como referência;
  - o link https://creativecommons.org/licenses/by/4.0/deed.pt-br.
- [ ] **Step 3:** No rodapé, acrescentar o parágrafo "Código sob licença MIT e texto sob CC BY 4.0. Achou um erro? Use o link "Reportar erro" no exercício." O "Reportar erro" leva às issues do repositório.
- [ ] **Step 4:** README, no tom atual, sem travessão em prosa e sem listas com rótulo em negrito. Acrescentar:
  - os 4 treinos novos na lista;
  - um parágrafo sobre instalar no celular e usar offline;
  - um parágrafo sobre exportar e importar;
  - a seção "Achou um erro?";
  - a seção "Para quem for editar", com a estrutura de arquivos em 5 linhas, `node --test test/` e "depois de mudar qualquer arquivo, rode `node scripts/bump-sw.js`";
  - a seção "Licenças".
- [ ] **Step 5:** Rodar `node scripts/bump-sw.js` e `node --test test/`. Esperado: PASS.
- [ ] **Step 6:** Commit `Adiciona licenças e atualiza o README`.

### Task 12: Verificação final e publicação

- [ ] **Step 1:** Rodar `node --test test/`. Esperado: todos PASS.
- [ ] **Step 2:** Verificação no Playwright com HTTP:
  - todas as abas e os 13 treinos;
  - uma aula de cada treino;
  - claro e escuro;
  - 1200 px e 400 px;
  - sem erros no console e sem overflow horizontal.
- [ ] **Step 3:** Abrir por `file://`: o site funciona e o console não mostra erro de service worker.
- [ ] **Step 4:** Compatibilidade: carregar no localStorage um estado salvo pela versão atual (pegar do Playwright antes da Task 1, em `/home/claude/design/state-v1.json`) e conferir que o XP, as missões e as cartas aparecem iguais.
- [ ] **Step 5:** Fazer `git push` para `origin main` e conferir a Action verde com `git ls-remote` e a página de Actions. Se não houver acesso à API, avisar o Guilherme para olhar.
