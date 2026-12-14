"use strict";
(function(){
/* Aulas de teoria. Sem acesso ao DOM: tudo vem de ui, montado em app.js. */
function buildLessons(ui){
const {h,P_,STEPS,TBL,SUB,NOTE,diskChart,substLessonTable,diskOrder}=ui;
const LESSONS={
 trad:{t:"Como a MMU traduz um endereço", body:()=>[
   P_("O processo só enxerga <b>endereços virtuais</b>. A cada acesso, a <b>MMU</b> (hardware) troca o endereço virtual pelo <b>endereço físico</b> que vai para o barramento, usando a <b>tabela de páginas</b>. A memória virtual é dividida em <b>páginas</b> e a física em <b>frames</b> do mesmo tamanho."),
   SUB("Passo a passo"),
   STEPS(["<b>Página</b> = endereço ÷ tamanho da página (parte inteira).","<b>Deslocamento</b> = resto da divisão. Ele passa para o endereço físico sem mudar.","Procure a página na tabela. Se o bit presente/ausente for 0 (página não está na memória): <b>page fault</b>, o SO traz a página e a instrução é reexecutada.","Se estiver presente: <b>endereço físico = frame × tamanho da página + deslocamento</b>."]),
   SUB("Exemplo da aula da professora"),
   P_("Páginas de 1 KB (1024 bytes). A CPU gera o endereço <code>2253</code>."),
   TBL(["Página","0","1","2","3"],[["Frame","2","1","0","5"]]),
   STEPS(["2253 ÷ 1024 = <b>2</b>, resto <b>205</b>.","Página 2 está no frame <b>0</b>.","Endereço físico = 0 × 1024 + 205 = <b>205</b>."]),
   NOTE("Atalho em binário: com páginas de 2^d bytes, os d bits de baixo do endereço são o deslocamento e o resto é o número da página."),
 ]},
 multi:{t:"Tabela de páginas de 2 níveis (o desenho que cai na prova)", body:()=>[
   P_("Com endereços grandes, uma tabela com uma entrada por página ficaria enorme. A <b>tabela multinível</b> divide o número da página em campos: o 1º campo indexa a tabela de <b>1º nível</b>, que aponta para uma tabela de <b>2º nível</b>; o 2º campo indexa essa tabela, que dá o frame. Só as tabelas de 2º nível realmente usadas precisam existir."),
   TBL(["p1","p2","d"],[["índice no 1º nível","índice no 2º nível","deslocamento na página"]]),
   SUB("Receita para as 3 perguntas do desenho"),
   STEPS(["<b>(a) Organização:</b> tabela de páginas multinível (2 níveis).","<b>(b) Campos:</b> número da página = os dois primeiros campos juntos; deslocamento = o último.","<b>(c) x</b> = último índice do 1º nível = 2^p1 − 1. <b>y</b> = último índice de cada tabela de 2º nível = 2^p2 − 1.","Extras que costumam pedir: tamanho da página = 2^d; número de páginas = 2^(p1+p2)."]),
   SUB("Exemplo resolvido: 32 bits divididos em 09 | 13 | 10"),
   TBL(["Pergunta","Conta","Resposta"],[["x","2^9 − 1","<b>511</b> (512 entradas)"],["y","2^13 − 1","<b>8191</b> (8192 entradas)"],["Página","2^10","<b>1 KB</b>"],["Nº de páginas","2^(9+13)","<b>2^22</b>"]]),
   NOTE("Na prova escreva as duas formas: \"a tabela de 1º nível tem 2^9 = 512 entradas, de 0 a 511, então x = 511\". No livro (Figura 3.13) as tabelas são numeradas de 0 a 1023, o que favorece o último índice."),
 ]},
 subst:{t:"FIFO, LRU e Ótimo: como montar a tabela", body:()=>{
   const refs=[1,2,3,4,2,1,6,1,2,3];
   const f=substLessonTable(refs,4,"FIFO"), l=substLessonTable(refs,4,"LRU"), o=substLessonTable(refs,4,"Ótimo");
   return [
   P_("Quando a página referenciada não está na memória há <b>page fault</b>. Se ainda há frame livre, a página só entra. Se a memória está cheia, o algoritmo de substituição escolhe quem <b>sai</b>."),
   TBL(["Algoritmo","Quem sai","O acerto muda algo?"],[["<b>FIFO</b>","a que <b>entrou</b> há mais tempo","não"],["<b>LRU</b>","a que foi <b>usada</b> há mais tempo","sim: a página vai para o topo"],["<b>Ótimo</b>","a que vai demorar <b>mais</b> para ser usada de novo (ou nunca mais)","não"]]),
   SUB("Passo a passo, no jeito da professora"),
   STEPS(["Escreva a string de referência numa linha.","Embaixo, uma linha de faltas: <b>P</b> para page fault, <b>—</b> para acerto. As primeiras referências a páginas diferentes são sempre P (memória começa vazia).","<b>FIFO:</b> desenhe a coluna da memória <b>só nas faltas</b>, página mais nova em cima.","<b>LRU:</b> desenhe a coluna <b>em toda referência</b> (o acerto muda a ordem), usada mais recentemente em cima. Quem sai é a de baixo.","<b>Ótimo:</b> escreva só o conjunto entre parênteses nas faltas. Para decidir quem sai, olhe <b>para a frente</b> na string.","Conte os P."]),
   SUB("Exemplo resolvido: 1, 2, 3, 4, 2, 1, 6, 1, 2, 3 com 4 frames"),
   h("p",{class:"eyebrow",style:"margin:0"},`FIFO · ${f.faults} faltas`), f.el,
   P_("Na referência ao 6 sai o <b>1</b> (o mais antigo), mesmo tendo acabado de ser usado. Por isso 1, 2 e 3 viram falta em seguida."),
   h("p",{class:"eyebrow",style:"margin:0"},`LRU · ${l.faults} faltas`), l.el,
   P_("Na referência ao 6 sai o <b>3</b>, usado há mais tempo (fica embaixo na coluna)."),
   h("p",{class:"eyebrow",style:"margin:0"},`Ótimo · ${o.faults} faltas`), o.el,
   P_("Na referência ao 6, olhando para a frente: 1, 2 e 3 ainda vão ser usados; o <b>4</b> nunca mais. Sai o 4."),
   NOTE("Anomalia de Belady: só o FIFO pode ter mais faltas com mais frames (slide: 9 faltas com 3 frames, 10 com 4)."),
 ];}},
 vitima:{t:"Bits R e M e quem sai em cada algoritmo", body:()=>[
   P_("Cada entrada da tabela tem o bit <b>R</b> (referenciada: o hardware liga a cada acesso; o relógio zera periodicamente) e o bit <b>M</b> (modificada: se 1, a página precisa ser escrita no disco antes de sair)."),
   TBL(["Algoritmo","Regra"],[["<b>NRU</b>","classe = 2·R + M (0 a 3). Sai uma página <b>aleatória</b> da menor classe não vazia."],["<b>FIFO</b>","sai a carregada há mais tempo; ignora R e M."],["<b>Segunda chance</b>","olha a mais antiga: se R = 1, zera R e manda para o fim da fila; repete até achar R = 0. Se todas têm R = 1, vira FIFO."],["<b>Relógio</b>","mesma decisão, com lista circular: o ponteiro anda zerando R = 1 até achar R = 0; a nova entra no lugar e o ponteiro avança."],["<b>NFU</b>","sai a de <b>menor contador</b> (soma de R a cada tique). Defeito: nunca esquece."],["<b>Aging</b>","contador desloca 1 bit à direita e R entra pela esquerda; sai o menor. Uso recente pesa mais."]]),
   SUB("Exemplo da aula: a página 6 vai entrar"),
   TBL(["Frame","Página","R","M","Ordem de carga"],[["0","18","1","1","4º"],["1","3","1","0","3º"],["2","5","0","0","6º"],["3","0","0","1","2º"],["4","17","0","1","5º"],["5","2","1","0","1º (mais antiga)"]]),
   STEPS(["<b>NRU:</b> classe 0 = {5}; sai o 5. (Na aula, com outros bits, a classe 0 tinha 5 e 2: qualquer um dos dois.)","<b>FIFO:</b> sai o <b>2</b>, o mais antigo.","<b>Segunda chance:</b> o 2 tem R = 1 → zera e vai para o fim. O próximo, 0, tem R = 0 → sai o <b>0</b>.","<b>Relógio</b> (ponteiro no 2): mesma coisa; a página 6 entra no frame 3, no lugar do 0."]),
   NOTE("Classe 1 do NRU (R = 0, M = 1) existe porque o relógio zera R mas nunca zera M."),
 ]},
 disco:{t:"Escalonamento do braço e o gráfico da prova", body:()=>{
   const q=[98,183,37,122,14,124,65,67];
   const charts=["FCFS","SSTF","SCAN","LOOK","C-SCAN","C-LOOK"].map(a=>{ const s=diskOrder(a,53,"sobe",q,199); return h("div",{class:"stack",style:"gap:4px"},h("p",{class:"eyebrow",style:"margin:0"},`${a} · ${s.dist} cilindros`+(a.startsWith("C-")?" (sem a volta)":"")),h("p",{class:"mono",style:"margin:0;font-size:.85rem"},s.path.map(x=>x==="|"?"(volta)":x).join(" → ")),diskChart(s.path,199,q,null)); });
   return [
   P_("O tempo de acesso ao disco = <b>seek</b> (mover o braço até o cilindro) + <b>latência</b> (esperar o setor girar até a cabeça) + <b>transferência</b>. O seek domina, então o SO escolhe a <b>ordem</b> de atendimento dos pedidos para andar menos."),
   TBL(["Algoritmo","Regra","Observação"],[["<b>FCFS</b>","ordem de chegada","justo, pode andar muito"],["<b>SSTF</b>","sempre o pedido mais <b>próximo</b> da cabeça, ignorando o sentido","pode causar <b>starvation</b> nos extremos"],["<b>SCAN</b>","atende no sentido dado até o <b>fim do disco</b>, depois inverte","sem starvation"],["<b>LOOK</b>","igual ao SCAN, mas inverte no <b>último pedido</b>","o \"elevador\" do livro"],["<b>C-SCAN</b>","atende num sentido até o fim, volta à outra ponta sem atender e continua no mesmo sentido","tempo de resposta mais uniforme"],["<b>C-LOOK</b>","atende num sentido até o último pedido, salta para o pedido da outra ponta e continua","idem, sem ir às bordas"]]),
   SUB("Como desenhar o gráfico na prova"),
   STEPS(["Eixo horizontal no topo: 0, o máximo do disco, a posição inicial e cada pedido.","O tempo desce: cada atendimento é um ponto uma linha abaixo, na coluna do cilindro.","Ligue os pontos. Linha cheia = o braço anda atendendo. Linha tracejada = a <b>volta sem atender</b>, que só existe no <b>C-SCAN</b> e no <b>C-LOOK</b> (veja a tabela abaixo). Escreva \"volta\" ao lado do tracejado.","Escreva a ordem embaixo. Se pedirem tempo: some as distâncias × tempo por cilindro (+ retração, se o enunciado der)."]),
   SUB("Quando vai à borda e quando a volta é tracejada"),
   TBL(["Algoritmo","Vai até a borda (0 ou máx.)?","Inverte o sentido?","Volta tracejada (sem atender)?"],[["FCFS","não","pode ir e voltar várias vezes, na ordem de chegada","não"],["SSTF","não","sim, sempre que o mais próximo estiver do outro lado","não"],["<b>SCAN</b>","<b>sim</b>, mesmo sem pedido lá","sim, e <b>atende na volta</b>","<b>não</b>: a volta é linha cheia"],["LOOK","não, para no último pedido","sim, e atende na volta","não"],["<b>C-SCAN</b>","<b>sim</b>, as duas bordas","não: continua no mesmo sentido","<b>sim</b>: de uma borda à outra"],["<b>C-LOOK</b>","não","não: continua no mesmo sentido","<b>sim</b>: do último pedido ao pedido da outra ponta"]]),
   NOTE("Regra rápida: a letra <b>C</b> (circular) é que tem volta tracejada, porque o braço volta sem atender para recomeçar no mesmo sentido. O <b>S</b> de SCAN é que vai à borda. SCAN vai à borda e inverte atendendo; C-SCAN vai à borda e volta sem atender. O tracejado é uma convenção para mostrar \"sem atender\": se a professora desenhar a volta de outro jeito, use o desenho dela."),
   SUB("Exemplo dos slides: cabeça em 53, subindo, disco 0 a 199"),
   ...charts,
 ];}},
 seek:{t:"Tempo de seek", body:()=>{
   const L={head:20,dir:"sobe",reqs:[10,22,20,2,40,6,38],max:44,msPerCyl:6,retractMs:18};
   const rows=["FCFS","SSTF","LOOK","C-SCAN"].map(a=>{ const s=diskOrder(a,L.head,L.dir,L.reqs,L.max), jump=s.path.includes("|"), ms=s.dist*L.msPerCyl+(jump?L.retractMs:0); return [`<b>${a}</b>`,s.path.map(x=>x==="|"?"(volta)":x).join(" → "),String(s.dist),`${s.dist} × ${L.msPerCyl}${jump?" + "+L.retractMs:""} = <b>${ms} ms</b>`]; });
   return [
   P_("Tempo de seek = <b>cilindros percorridos × ms por cilindro</b>. Só o C-SCAN e o C-LOOK têm a volta sem atender: nesses, soma-se uma vez a <b>retração</b>, dada em ms. A volta não conta cilindros."),
   P_("Um pedido no cilindro onde a cabeça já está é atendido primeiro, com distância 0. No FCFS ele segue a posição na fila, como qualquer outro."),
   SUB("Exemplo resolvido: cabeça em 20, subindo, disco 0 a 44"),
   P_("Fila: 10, 22, 20, 2, 40, 6, 38. Cada cilindro leva 6 ms e a retração leva 18 ms."),
   TBL(["Algoritmo","Ordem do braço","Cilindros","Tempo"],rows),
   P_("C-LOOK, no mesmo exemplo: 20 → 22 → 38 → 40, depois a volta até o 2, e 2 → 6 → 10. Cilindros: (40 − 20) + (10 − 2) = 28. Tempo: 28 × 6 + 18 = <b>186 ms</b>."),
   NOTE("A lista de exercícios não traz o C-LOOK com retração. O site usa a mesma regra do C-SCAN: uma retração por volta, sem contar cilindros. Se o enunciado da prova disser outra coisa, vale o enunciado."),
 ];}},
 niveis:{t:"Os 4 níveis do software de E/S", body:()=>[
   P_("O software de E/S é organizado em camadas. Do mais alto (perto do programa) ao mais baixo (perto do hardware):"),
   TBL(["Nível","O que faz","Pergunta-chave"],[["<b>Software de usuário</b>","faz a chamada (read, write), <b>formata</b> a E/S (printf converte para ASCII), spooling","é algo que a biblioteca do programa faz antes de chamar o SO?"],["<b>E/S independente de dispositivo</b>","interface uniforme, nomes → driver, <b>proteção</b>, <b>buffer/cache</b>, tamanho de bloco único, alocação de dispositivos, erros","vale igual para qualquer dispositivo?"],["<b>Driver</b>","código que <b>depende do hardware</b>: traduz o pedido em comandos e escreve nos registradores da controladora; calcula cilindro/trilha/setor","precisa conhecer o dispositivo específico?"],["<b>Manipulador de interrupção</b>","trata a interrupção do fim da operação e <b>desbloqueia</b> o processo","acontece quando o dispositivo avisa que terminou?"]]),
   SUB("Exemplo: a questão 1 da lista"),
   TBL(["Tarefa","Nível"],[["calcular cilindro, trilha, setor e cabeça","driver"],["cache dos blocos mais usados","independente"],["escrever comandos nos registradores","driver"],["verificar permissão do usuário","independente"],["converter inteiro para ASCII para imprimir","usuário"]]),
   NOTE("O item do ASCII é o que mais engana: é software de usuário (Tanenbaum, Figura 5.17), não E/S independente."),
 ]},
 pos:{t:"Operações sobre arquivos e posição corrente", body:()=>[
   P_("Ao fazer <code>open</code>, o SO cria uma entrada na <b>tabela de descritores</b> do processo e retorna o <b>descritor</b> (fd). Cada descritor tem uma <b>posição corrente</b>: o ponto onde a próxima leitura ou escrita acontece."),
   TBL(["Operação","Efeito na posição"],[["<code>open</code>","começa em 0"],["<code>read(fd, buf, n)</code>","lê a partir da posição e avança o nº de bytes lidos (menos, se chegar ao fim)"],["<code>write(fd, buf, n)</code>","escreve a partir da posição (sobrescreve) e avança n"],["<code>seek(fd, p)</code>","a posição passa a ser p"],["<code>append</code>","escreve a partir do fim do arquivo"],["<code>close(fd)</code>","desfaz o mapeamento; o fd fica inválido"]]),
   SUB("Exemplo dos slides: arq1 = \"Abcdefg…\""),
   STEPS(["<code>fd = open(\"/aluno1/arq1\", …)</code> → fd = 3 (primeira entrada livre), posição 0.","<code>read(3, &buff, 4)</code> → buff = \"Abcd\", posição <b>4</b>.","<code>write(3, &buff, 1)</code> com buff = \"9\" → escreve na posição 4: \"Abcd<b>9</b>fg…\", posição <b>5</b>."]),
 ]},
 fat:{t:"Lista encadeada com tabela geral de blocos", body:()=>[
   P_("Cada arquivo é uma cadeia de blocos. O ponteiro para o próximo bloco não fica no bloco: fica numa <b>tabela geral de blocos</b>, com uma entrada por bloco do disco. O diretório guarda só o <b>bloco inicial</b>. (O livro chama isso de FAT.)"),
   SUB("Como seguir a cadeia"),
   STEPS(["Pegue o bloco inicial no diretório.","Olhe a entrada desse bloco na tabela: ela diz o próximo.","Repita até achar o marcador de fim (−1 ou --)."]),
   SUB("Exemplo dos slides"),
   TBL(["Bloco","2","3","5","9","10"],[["Próximo","5","fim","9","fim","3"]]),
   P_("arq1 começa no 10: <b>10 → 3</b>. arq2 começa no 2: <b>2 → 5 → 9</b>."),
   TBL(["","Vantagem","Desvantagem"],[["Tabela geral","acesso aleatório percorrendo a tabela em memória, sem ler os blocos anteriores","a tabela inteira fica em memória o tempo todo; é grande e costuma ser paginada"]]),
 ]},
 inode:{t:"I-nodos e blocos indiretos", body:()=>[
   P_("Cada arquivo tem um <b>i-nodo</b> com os atributos (modo, nº de ligações, uid/gid, tamanho, tempos) e os endereços dos blocos: <b>10 diretos</b>, depois um <b>indireto simples</b> (um bloco cheio de endereços), um <b>duplo</b> e um <b>triplo</b>. O diretório guarda só nome + nº do i-nodo."),
   SUB("Como achar o bloco de um byte"),
   STEPS(["<b>Bloco lógico</b> L = byte ÷ tamanho do bloco (parte inteira).","Se L &lt; 10: é o endereço direto número L do i-nodo.","Se L ≥ 10: leia o bloco indireto simples e pegue a entrada L − 10."]),
   SUB("Exemplo (blocos de 1 KB)"),
   TBL(["d0","d1","d2","…","d9","ind."],[["2","5","9","…","8","3"]]),
   STEPS(["Byte 2100 → L = 2100 ÷ 1024 = 2 → d2 = bloco <b>9</b>.","Byte 10300 → L = 10 → passou dos diretos → 1ª entrada do bloco 3 (que contém 12, 4, …) = bloco <b>12</b>."]),
   NOTE("Tamanho máximo com 10 diretos + indireto simples de 256 endereços e blocos de 1 KB: (10 + 256) × 1 KB = 266 KB."),
 ]},
 inodemax:{t:"Tamanho máximo de um arquivo (i-nodo)", body:()=>[
   P_("O tamanho máximo é o número de blocos que o i-nodo consegue endereçar vezes o tamanho do bloco. Um bloco indireto é um bloco cheio de endereços, então o primeiro passo é saber quantos cabem."),
   STEPS(["<b>n</b> = tamanho do bloco ÷ tamanho do endereço.","<b>Blocos</b> = diretos + n (indireto simples) + n² (duplo, se houver) + n³ (triplo, se houver).","<b>Tamanho</b> = blocos × tamanho do bloco."]),
   SUB("Exemplo: 10 diretos e indireto simples"),
   P_("Blocos de 1 KB e endereços de 4 bytes: n = 1024 ÷ 4 = 256. Blocos = 10 + 256 = 266. Tamanho = 266 × 1 KB = <b>266 KB</b>."),
   SUB("Exemplo com indireto duplo"),
   P_("Mesmo i-nodo, agora com indireto duplo: blocos = 10 + 256 + 256² = 10 + 256 + 65.536 = 65.802. Tamanho = 65.802 × 1 KB = 65.802 KB, que dá <b>64,26 MB</b> (1 MB = 1024 KB)."),
   NOTE("Quando há duplo ou triplo, só o último termo pesa: no exemplo, 65.536 dos 65.802 blocos. Com triplo, n³ domina, e o resultado passa de GB."),
 ]},
 "area-mem":{t:"Teoria de memória virtual", body:()=>[
   P_("Esta aula cobre o que as perguntas e as cartas de memória cobram. Os cálculos (tradução, tabela de 2 níveis, FIFO/LRU, quem sai) têm aula própria em cada treino."),
   SUB("Compactação, overlay e memória virtual"),
   TBL(["Conceito","O que é"],[["<b>Compactação</b>","mover os processos na memória para juntar os buracos livres num só. Resolve a fragmentação externa, mas é cara: durante a movimentação nenhum processo executa."],["<b>Overlay</b>","o <b>programador</b> divide o programa em módulos; o SO só carrega e libera os módulos."],["<b>Memória virtual</b>","o <b>SO</b> divide o processo em unidades menores (páginas ou segmentos) e carrega só o que é necessário. O processo usa endereços virtuais."]]),
   SUB("Paginação, MMU e tabelas"),
   P_("A memória virtual é dividida em <b>páginas</b> e a física em <b>frames</b> do mesmo tamanho. A <b>MMU</b> (hardware) traduz cada endereço virtual em físico usando a <b>tabela de páginas</b>. Na paginação pura só existe <b>fragmentação interna</b> (sobra média de meia página na última página); não há externa, porque qualquer frame livre serve."),
   TBL(["Tabela","Uma entrada por…","Exemplo: 48 bits virtuais, 32 reais, páginas de 8K"],[["Convencional","página virtual","2^48 / 2^13 = <b>2^35</b> entradas"],["Invertida","frame da memória física","2^32 / 2^13 = <b>2^19</b> entradas"],["Multinível","página, mas dividida em níveis; só as tabelas usadas existem","ver aula da tabela de 2 níveis"]]),
   P_("O <b>TLB</b> é uma memória associativa dentro da MMU com as entradas da tabela usadas recentemente. Sem ele, cada acesso à memória custaria dois (um à tabela, outro ao dado)."),
   SUB("Tratamento de page fault"),
   STEPS(["A MMU vê o bit presente/ausente = 0 e gera um <b>trap</b>; o hardware salva o PC.","Rotina em assembly salva os registradores e chama o SO.","O SO descobre qual página virtual é necessária.","Verifica se o endereço é válido; se não, envia sinal ao processo ou o mata.","Procura frame livre; se não há, roda o algoritmo de substituição. Se a vítima tem <b>M = 1</b>, ela é escrita no disco antes (outro processo roda).","Manda ler a página do disco (outro processo roda).","Interrupção de disco: atualiza a tabela de páginas.","O PC volta para a instrução que falhou.","O processo é escalonado de novo e <b>reexecuta</b> a instrução."]),
   SUB("Algoritmos de substituição em uma linha"),
   TBL(["Algoritmo","Ideia","Ponto que cai"],[["Ótimo","sai a que vai demorar mais a ser usada","impossível de implementar; serve de referência"],["FIFO","sai a mais antiga na memória","sofre a <b>anomalia de Belady</b>: mais frames podem dar mais faltas"],["LRU","sai a usada há mais tempo","ótimo na prática, mas precisa de hardware"],["NRU","classes por (R, M); sai uma aleatória da menor classe","a classe 1 (R=0, M=1) existe porque o relógio zera R e não M"],["Segunda chance","FIFO que poupa quem tem R = 1","com todas R = 1 vira FIFO"],["Relógio","segunda chance com lista circular e ponteiro","mesma decisão, sem mover páginas"],["NFU","sai o menor contador de referências","nunca esquece o uso antigo"],["Aging","contador desloca à direita, R entra à esquerda","dá peso ao uso recente"]]),
   SUB("Localidade, working set e trashing"),
   P_("<b>Localidade de referência:</b> em cada fase o processo usa poucas páginas. <b>Working set:</b> esse conjunto de páginas da fase atual. <b>Trashing</b> (ultrapaginação): a memória do processo é menor que o working set, então ele vive em page fault e quase não executa."),
   TBL(["Substituição","Candidatas","Consequência"],[["<b>Local</b>","só as páginas do processo que causou a falta","fração fixa por processo: se o working set cresce, há trashing mesmo com frames sobrando em outros"],["<b>Global</b>","qualquer página da memória","costuma funcionar melhor"]]),
   SUB("Tamanho de página e outros conceitos"),
   TBL(["","Páginas grandes","Páginas pequenas"],[["Tabela de páginas","menor","maior"],["Fragmentação interna","maior","menor"],["Área inútil carregada","mais","menos"]]),
   P_("Livro: custo ≈ s·e/p + p/2, com ótimo em p = √(2·s·e). <b>Lock</b> de página: impede que ela seja escolhida pela substituição (ex.: buffer de E/S em uso). <b>Compartilhamento:</b> processos dividem páginas, normalmente de código somente leitura. <b>Paging daemon:</b> processo de fundo que libera frames quando a memória livre fica baixa. <b>Swap:</b> área do disco que recebe as páginas que saem. <b>Prefetching:</b> trazer páginas antes de serem pedidas."),
   SUB("Segmentação"),
   P_("Segmentos são unidades <b>lógicas</b> de tamanho <b>variável</b> (código, pilha, dados). Com entradas e saídas sobram lacunas entre eles: <b>fragmentação externa</b>, resolvida com compactação. Na <b>segmentação paginada</b>, cada segmento é dividido em páginas: a tabela de segmentos aponta para uma tabela de páginas por segmento."),
   NOTE("Para lembrar: paginação → fragmentação interna; segmentação pura → fragmentação externa."),
 ]},
 "area-arq":{t:"Teoria de gerência de arquivos", body:()=>[
   P_("Um <b>arquivo</b> é uma coleção de dados relacionados, com nome, guardada de forma <b>persistente</b>. O <b>sistema de arquivos</b> é o módulo do SO que cria essa abstração e a gerencia."),
   SUB("Estrutura, tipos, acesso e atributos"),
   TBL(["Estrutura","Como é","Exemplo"],[["Sequência de bytes","o SO não conhece estrutura nenhuma; máxima flexibilidade","Unix, MS-DOS"],["Sequência de registros","registros de tamanho fixo; read e write devolvem um registro","CP/M, era dos cartões"],["Árvore de registros","registros de tamanho variável ordenados por chave; acesso aleatório otimizado","grande porte"]]),
   P_("Tipos no Unix: <b>regulares</b> (dados do usuário), <b>diretórios</b> e <b>especiais</b> (ligados a dispositivos de E/S). Acesso <b>sequencial</b> (read next, como na fita) e <b>direto</b> (read n, como no disco); os SOs modernos oferecem o direto. <b>Atributos</b> ficam na tabela de arquivos: proteção, password, criador, owner, flag de oculto, flag de temporário, tamanho, tamanho máximo e instantes."),
   SUB("Operações"),
   TBL(["Operação","O que faz"],[["CREATE","cria a entrada no diretório e na tabela de arquivos, sem dados"],["DELETE","libera o espaço e apaga as duas entradas"],["OPEN","mapeia o arquivo na tabela de descritores do processo e retorna o <b>descritor</b>"],["CLOSE","desfaz o mapeamento; o descritor fica inválido"],["READ / WRITE","a partir da posição corrente, que avança"],["APPEND","escreve no fim"],["SEEK","muda a posição corrente"],["RENAME","só troca o nome na tabela"]]),
   P_("<b>rename x cp + rm:</b> o rename mantém i-nodo, blocos e atributos; cp + rm cria outro arquivo, copia todos os dados e depois libera o original."),
   SUB("Diretórios e arquivos mapeados"),
   P_("Organizações: diretório único, um por usuário, árvore arbitrária. Nome <b>absoluto</b> parte da raiz (/usu1/b/d); <b>relativo</b> parte do diretório corrente (b/d, ../usu3/c). Operações: CREATEDIR, REMOVEDIR (só vazio), RENAMEDIR, LINK (novo caminho para o mesmo arquivo), UNLINK."),
   P_("<b>MAP</b> põe o arquivo no espaço de endereçamento e devolve um ponteiro; ler e escrever viram LOAD e STORE; <b>UNMAP</b> desfaz. Vantagem: programação uniforme. Desvantagens: marcar o fim do arquivo, inconsistência, arquivos maiores que o espaço de endereçamento."),
   SUB("Alocação de blocos"),
   TBL(["Método","Guarda","Vantagem","Desvantagem"],[["Contígua","bloco inicial + tamanho","leitura muito rápida","precisa do tamanho máximo; fragmentação <b>externa</b>"],["Lista encadeada com tabela","bloco inicial; a tabela (uma entrada por bloco) diz o próximo","acesso aleatório pela tabela em memória","tabela enorme, sempre em memória"],["I-nodos","nº do i-nodo; ele tem atributos + 10 diretos + indireto simples, duplo e triplo","só i-nodos de arquivos abertos ficam em memória","arquivos grandes exigem leituras de blocos indiretos"]]),
   P_("Entrada de diretório no Unix: 2 bytes de nº do i-nodo + 14 bytes de nome. Para achar /usr/aluno: raiz → usr é o i-nodo 6 → o i-nodo 6 diz que o diretório está no bloco 132 → ali, aluno é o i-nodo 27."),
   SUB("Tamanho do bloco e blocos livres"),
   P_("Bloco grande: tabela menor, mais fragmentação interna no último bloco. Bloco pequeno: o inverso. O usual é 512 bytes a 2K."),
   TBL(["","Lista encadeada","Mapa de bits"],[["Como é","lista com os números dos blocos livres, guardada em blocos","1 bit por bloco: <b>livre = 1</b>, alocado = 0 (convenção dos slides)"],["Vantagem","alocação rápida","pouco espaço, e fixo"],["Desvantagem","gasta muito espaço; operações de lista","busca de livres pode demorar"]]),
   SUB("Confiabilidade"),
   P_("<b>Blocos ruins:</b> por hardware, a controladora troca blocos ruins por reservas; por software, um arquivo contém todos os blocos ruins para que nunca sejam usados. <b>Backup total</b> copia tudo; <b>incremental</b> copia só o que mudou desde o último backup. Para restaurar: total + cada incremental em ordem."),
   TBL(["Consistência (contador em uso / livre)","Correção"],[["1 / 0 ou 0 / 1","consistente"],["0 / 0: bloco perdido","vai para a lista de livres"],["duplicado na lista de livres","retira a duplicata"],["em uso em dois arquivos","copia para um bloco livre e dá a cópia a um deles; avisa o erro"],["em uso e livre","tira da lista de livres"]]),
   SUB("Buffer cache"),
   P_("Área da memória principal com os blocos de disco mais usados. <b>Leitura:</b> procura na cache; se não está, lê do disco e guarda (substituição por LRU). <b>Escrita:</b> vai para a cache, então o sucesso do write não garante que está no disco. <b>Blocos críticos</b> (i-nodos, diretórios) vão também para o disco na hora; <b>blocos de dados</b> são gravados por um daemon periódico ou pelo <code>sync</code>. Escrever tudo direto no disco é o <b>write-through</b>."),
 ]},
 "area-es":{t:"Teoria de gerência de E/S", body:()=>[
   SUB("Dispositivos e controladoras"),
   TBL(["Dispositivo","Como trabalha","Exemplos"],[["De bloco","blocos de tamanho fixo, acesso direto","disco"],["De caractere","unidades de tamanho variável, sem acesso direto","terminal, impressora, mouse"],["Nenhum dos dois","só gera interrupções","clock"]]),
   P_("Uma unidade de E/S tem a parte mecânica (o dispositivo) e a parte eletrônica (a <b>controladora</b>). <b>O SO programa a controladora, não o dispositivo.</b> A comunicação é por <b>registradores</b> mapeados em posições fixas de memória (E/S mapeada em memória). A controladora trabalha em paralelo com a CPU e interrompe ao terminar."),
   SUB("Três formas de fazer E/S"),
   TBL(["Forma","Quem trabalha","Como a CPU espera"],[["Programada","a CPU, byte a byte","espera ocupada (polling)"],["Por interrupção","a CPU entrega um dado e roda outro processo","o dispositivo interrompe a cada dado"],["DMA","a controladora transfere o bloco todo para a memória","uma interrupção só, no fim"]]),
   STEPS(["DMA: o SO informa o endereço de memória e o nº de bytes.","Os valores vão para os registradores de <b>endereço</b> e <b>contador</b>.","A controladora lê o bloco do dispositivo para o seu buffer.","Copia para a memória, incrementando o endereço e decrementando o contador.","Contador = 0 → <b>interrupção</b>; o SO segue sabendo que o bloco já está na memória."]),
   SUB("Software de E/S"),
   P_("<b>Independência de dispositivo:</b> o mesmo programa funciona com dispositivos físicos diferentes, e o nome do dispositivo lógico não depende do físico. A E/S tradicional é <b>síncrona</b>: o processo fica bloqueado até a operação terminar; a interrupção do fim coloca o processo de volta na fila ready."),
   TBL(["Nível (do alto para o baixo)","Faz"],[["Software de usuário","chamadas read/write, formatação (printf), spooling"],["E/S independente de dispositivo","interface uniforme, nome → driver, proteção, buffer/cache, tamanho de bloco único, alocação de dispositivos, erros"],["Driver","código dependente do hardware: traduz o pedido em comandos e escreve nos registradores; calcula cilindro, trilha e setor"],["Manipulador de interrupção","trata o fim da operação e desbloqueia o processo"]]),
   SUB("Disco"),
   P_("Superfície em <b>trilhas</b>, trilhas em <b>setores</b>; o conjunto de trilhas na mesma posição em todas as superfícies é o <b>cilindro</b>. Tempo de acesso = <b>seek</b> (mover o braço, o maior) + <b>latência</b> (o setor girar até a cabeça) + <b>transferência</b>."),
   TBL(["Algoritmo","Regra","Starvation?"],[["FCFS","ordem de chegada","não"],["SSTF","o pedido mais próximo","<b>sim</b>: extremos podem esperar para sempre"],["SCAN / LOOK","varre num sentido e volta (SCAN vai à borda; LOOK inverte no último pedido)","não"],["C-SCAN / C-LOOK","atende sempre no mesmo sentido; volta sem atender","não, e com tempo de resposta mais uniforme"]]),
   SUB("Clock"),
   P_("Clock programável = <b>oscilador</b> de cristal + <b>contador</b> + <b>registrador</b>. A cada oscilação o contador decrementa; em 0, interrompe a CPU. No modo <b>disparo único</b> o software recarrega o contador; no modo <b>onda quadrada</b> o registrador é copiado para o contador automaticamente, gerando tiques periódicos."),
   STEPS(["Quantum de 500 oscilações: carregue 500 no registrador.","Ao colocar o processo para rodar, copie o registrador para o contador.","A cada oscilação o contador decrementa.","Em 0: interrupção, o escalonador faz a preempção; o contador é recarregado para o próximo quantum."]),
   P_("Funções do <b>driver do clock</b>: manter o tempo real, implementar o quantum, contabilizar o uso de CPU, gerenciar a chamada alarm, fornecer watch-dogs e monitorar o sistema (profiling). Exemplo de conta: 500 MHz → 2 ns por oscilação; 500 oscilações = 1 µs."),
   SUB("Terminais"),
   P_("Tipos RS232: hardcopy, TTY de vidro, terminal inteligente (entende sequências de escape), Blit. Mapeado em memória: a tela vem da <b>RAM de vídeo</b>, controlada pelo controlador de vídeo. O driver de teclado coleta o que é digitado em modo <b>raw</b> (repassa como chega) ou <b>cooked</b> (trata a edição da linha antes), e faz ou não o <b>eco</b> na tela."),
 ]},
};
return LESSONS;
}

const API={buildLessons};
(typeof window!=="undefined"?window:globalThis).P3=Object.assign((typeof window!=="undefined"&&window.P3)||{},API);
if(typeof module!=="undefined") module.exports=API;
})();
