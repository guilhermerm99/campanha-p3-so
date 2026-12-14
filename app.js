"use strict";
/* ============================================================ utilidades */
const $ = (s, el=document) => el.querySelector(s);
const h = (tag, attrs={}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k,v] of Object.entries(attrs||{})) {
    if (v===false || v==null) continue;
    if (k==="class") e.className=v;
    else if (k==="html") e.innerHTML=v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v===true?"":v);
  }
  for (const k of kids.flat()) { if (k==null||k===false) continue; e.append(k.nodeType?k:document.createTextNode(String(k))); }
  return e;
};
const rnd = (a,b) => a + Math.floor(Math.random()*(b-a+1));
const pick = arr => arr[Math.floor(Math.random()*arr.length)];
const shuffle = arr => { const a=arr.slice(); for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };
const todayISO = () => { const d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); };
const norm = s => String(s).trim().replace(/\s+/g,"").toLowerCase();

/* ============================================================ estado */
const KEY="campanha-p3-so-v1";
const blank = () => ({v:1, xp:0, log:[], days:[], cards:{}, badges:{}, mprog:{}, mdone:{}, best:{}, stats:{}, streakRun:0, updatedAt:0});
let S = blank();
try { const raw=localStorage.getItem(KEY); if(raw){ S=Object.assign(blank(), JSON.parse(raw)); } } catch(e){}

function save(){
  S.updatedAt = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){}
}
/* ============================================================ níveis e XP */
const LEVELS=["Processo novo","Página carregada","Bit R aceso","MMU afinada","Working set estável","Elevador calibrado","Driver de prova","Kernel da P3"];
const PER=250;
function lvl(){ return Math.min(LEVELS.length-1, Math.floor(S.xp/PER)); }
function toast(msg){ const t=$("#toast"); t.innerHTML=msg; t.hidden=false; clearTimeout(toast._t); toast._t=setTimeout(()=>t.hidden=true, 2600); }
function markDay(){
  const d=todayISO();
  if(!S.days.includes(d)){ S.days.push(d); S.days.sort(); }
}
function streak(){
  const set=new Set(S.days); let n=0; const d=new Date();
  for(;;){ const iso=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
    if(set.has(iso)){n++; d.setDate(d.getDate()-1);} else break; }
  return n;
}
function addXP(n, why){
  const before=lvl(); S.xp+=n; markDay();
  const after=lvl();
  if(after>before) toast(`Subiu de nível: <b>${LEVELS[after]}</b>`);
  else if(n>0) toast(`<span class="xp-pop">+${n} XP</span> ${why||""}`);
  checkBadges(); save(); renderStatus();
}
function renderStatus(){
  const L=lvl(); $("#lvlName").textContent=`nível ${L} · ${LEVELS[L]}`;
  $("#xpNum").textContent=S.xp;
  const into=S.xp - L*PER, pct = L===LEVELS.length-1 ? 100 : Math.round(into/PER*100);
  $("#xpFill").style.width=pct+"%";
  $("#xpNext").textContent = L===LEVELS.length-1 ? "nível máximo" : `${PER-into} XP p/ nível ${L+1}`;
  const s=streak(); $("#streak").textContent = s+(s===1?" dia":" dias");
}
function record(kind, ok, frac){
  S.log.push({d:todayISO(), k:kind, ok:!!ok, f:Math.round((frac??(ok?1:0))*100)/100, t:Date.now()});
  if(S.log.length>800) S.log=S.log.slice(-800);
  const st=S.stats[kind]||(S.stats[kind]={n:0,ok:0,run:0,bestRun:0});
  st.n++; if(ok){st.ok++; st.run++; st.bestRun=Math.max(st.bestRun,st.run);} else st.run=0;
  if(ok) S.streakRun=(S.streakRun||0)+1; else S.streakRun=0;
}

/* ============================================================ missões */
/* Data da prova padrão (AAAA-MM-DD). Deixe "" para cada aluno informar a sua. */
const DEFAULT_EXAM_DATE = "";
const DOW=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
function examDate(){ const d=(S.prefs&&S.prefs.examDate)||DEFAULT_EXAM_DATE; return /^\d{4}-\d{2}-\d{2}$/.test(d)?d:""; }
function isoAdd(iso,n){ const d=new Date(iso+"T12:00:00"); d.setDate(d.getDate()+n); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
function fmtDay(iso){ const d=new Date(iso+"T12:00:00"); return DOW[d.getDay()]+" "+String(d.getDate()).padStart(2,"0")+"/"+String(d.getMonth()+1).padStart(2,"0"); }
function missionDate(m){ const e=examDate(); return e? isoAdd(e,m.off) : ""; }
const MISSIONS=[
 {id:"seg", off:-4, label:"Dia 1", title:"Paginação e tabelas", tag:"mem",
  tasks:[["trad",3,"Traduzir 3 endereços virtuais"],["multi",3,"Ler 3 tabelas de 2 níveis (x e y)"],["quiz:mem",5,"Acertar 5 perguntas de memória"],["cartas:mem",6,"Revisar 6 cartas de memória"]]},
 {id:"ter", off:-3, label:"Dia 2", title:"Substituição de páginas", tag:"mem",
  tasks:[["subst",4,"Simular 4 strings de referência"],["vitima",4,"Escolher a vítima em 4 tabelas"],["quiz:mem",5,"Acertar 5 perguntas de memória"],["cartas:mem",6,"Revisar 6 cartas de memória"]]},
 {id:"qua", off:-2, label:"Dia 3", title:"Arquivos", tag:"arq",
  tasks:[["pos",3,"Acompanhar 3 posições correntes"],["fat",2,"Seguir 2 cadeias na tabela de blocos"],["inode",3,"Achar 3 blocos via i-nodo"],["quiz:arq",5,"Acertar 5 perguntas de arquivos"],["cartas:arq",6,"Revisar 6 cartas de arquivos"]]},
 {id:"qui", off:-1, label:"Dia 4", title:"E/S, disco e clock", tag:"es",
  tasks:[["disco",4,"Ordenar 4 filas do braço do disco"],["niveis",2,"Classificar 2 rodadas de níveis de E/S"],["quiz:es",5,"Acertar 5 perguntas de E/S"],["cartas:es",6,"Revisar 6 cartas de E/S"]]},
 {id:"sex", off:0, label:"Dia da prova", title:"Dia da prova", tag:"all",
  tasks:[["simulado",1,"Fazer 1 simulado de aquecimento"],["cartas:any",8,"Revisar 8 cartas de qualquer tema"]]},
];
function todayMission(){
  if(!examDate()) return MISSIONS[0];
  const t=todayISO(); const m=MISSIONS.find(x=>missionDate(x)===t);
  if(m) return m; if(t<missionDate(MISSIONS[0])) return MISSIONS[0]; return MISSIONS[MISSIONS.length-1];
}
function prog(mid,key){ return ((S.mprog[mid]||{})[key])||0; }
function missionComplete(m){ return m.tasks.every(([k,n])=>prog(m.id,k)>=n); }
function credit(keys){
  // keys: lista de chaves que esta atividade satisfaz, ex. ["quiz:mem","quiz:any"]
  const order=[todayMission(), ...MISSIONS.filter(m=>m!==todayMission())];
  for(const m of order){
    for(const [k,n] of m.tasks){
      if(keys.includes(k) && prog(m.id,k)<n){
        S.mprog[m.id]=S.mprog[m.id]||{}; S.mprog[m.id][k]=prog(m.id,k)+1;
        if(missionComplete(m) && !S.mdone[m.id]){ S.mdone[m.id]=todayISO(); setTimeout(()=>{ addXP(100,""); toast(`Missão cumprida: <b>${m.title}</b> · <span class="xp-pop">+100 XP</span>`); },700); }
        return;
      }
    }
  }
}

/* ============================================================ banco de perguntas */
const QUIZ=[
 // memória
 {a:"mem",q:"Quem traduz o endereço virtual em endereço físico durante a execução?",o:["O compilador","A MMU, usando a tabela de páginas","O escalonador","O driver de disco"],c:1,e:"A MMU (Memory Management Unit) é o hardware que faz a tradução a cada acesso, consultando a tabela de páginas."},
 {a:"mem",q:"Na paginação pura, que tipo de fragmentação existe?",o:["Só externa","Só interna, na última página","Interna e externa","Nenhuma"],c:1,e:"Qualquer frame livre serve para qualquer página, então não há externa. Sobra em média meia página na última página: fragmentação interna."},
 {a:"mem",q:"Uma tabela de páginas invertida tem uma entrada para cada…",o:["página virtual do processo","frame da memória física","segmento","processo do sistema"],c:1,e:"Por isso ela cresce com a memória física, não com o espaço virtual. Ex.: 32 bits reais e páginas de 8K → 2^19 entradas."},
 {a:"mem",q:"Endereço virtual de 48 bits, páginas de 8K. Quantas entradas tem a tabela convencional?",o:["2^13","2^19","2^35","2^48"],c:2,e:"8K = 2^13 de deslocamento. Sobram 48 − 13 = 35 bits de página → 2^35 entradas (questão 4 da lista)."},
 {a:"mem",q:"O que o TLB guarda?",o:["Páginas modificadas à espera do disco","Entradas da tabela de páginas usadas recentemente, numa memória associativa da MMU","A lista de frames livres","O working set de cada processo"],c:1,e:"Com a tabela em memória, cada acesso custaria dois acessos. O TLB guarda os mapeamentos recentes para traduzir direto."},
 {a:"mem",q:"No NRU, uma página com R = 0 e M = 1 está em qual classe?",o:["Classe 0","Classe 1","Classe 2","Classe 3"],c:1,e:"Classe = 2·R + M. R=0, M=1 → classe 1. Ela existe porque o relógio zera R periodicamente, mas nunca zera M."},
 {a:"mem",q:"Qual algoritmo sofre da anomalia de Belady?",o:["LRU","Ótimo","FIFO","NFU com aging"],c:2,e:"No FIFO, aumentar o número de frames pode aumentar as faltas (exemplo do slide: 9 faltas com 3 frames, 10 com 4). LRU e ótimo são algoritmos de pilha e não sofrem disso."},
 {a:"mem",q:"Na segunda chance, o que acontece com a página mais antiga se R = 1?",o:["É retirada mesmo assim","R é zerado e ela vai para o fim da fila, como se tivesse acabado de chegar","Ela é travada (lock) na memória","Ela vai para a classe 0 do NRU"],c:1,e:"Se todas tiverem R = 1, o algoritmo dá a volta zerando os bits e acaba tirando a primeira: vira FIFO puro."},
 {a:"mem",q:"Qual a diferença entre segunda chance e relógio?",o:["O relógio usa o bit M e a segunda chance não","A decisão é a mesma; o relógio usa uma lista circular com ponteiro em vez de mover páginas na fila","O relógio é o LRU exato","A segunda chance é global e o relógio é local"],c:1,e:"Mesmo resultado, implementação mais barata: só o ponteiro anda."},
 {a:"mem",q:"Qual o principal defeito do NFU?",o:["Precisa de hardware especial","Nunca esquece: páginas muito usadas no passado ficam, mesmo sem uso recente","Sofre da anomalia de Belady","Ignora o bit R"],c:1,e:"O aging corrige isso deslocando o contador para a direita e colocando R à esquerda, dando peso ao uso recente."},
 {a:"mem",q:"Trashing (ultrapaginação) acontece quando…",o:["a tabela de páginas não cabe no TLB","a memória dada ao processo é menor que o working set dele","o disco está fragmentado","um processo usa páginas compartilhadas"],c:1,e:"O processo passa mais tempo trazendo páginas do disco do que executando."},
 {a:"mem",q:"Com substituição local, o que pode acontecer se o working set de um processo crescer?",o:["Nada, ele pega frames de outros processos","Trashing, mesmo havendo frames sobrando em outros processos","A MMU aumenta o tamanho da página","O SO troca para segmentação"],c:1,e:"Local = fração fixa de memória por processo. Por isso, em geral, os algoritmos globais funcionam melhor."},
 {a:"mem",q:"Páginas pequenas, em relação a páginas grandes, têm…",o:["tabela menor e mais fragmentação interna","tabela maior e menos fragmentação interna","tabela menor e menos fragmentação interna","o mesmo custo"],c:1,e:"Custo ≈ s·e/p (tabela) + p/2 (fragmentação). O ótimo do livro é p = √(2·s·e)."},
 {a:"mem",q:"No tratamento de page fault, o que acontece se a página escolhida para sair tem M = 1?",o:["É descartada","É escrita no disco antes de o frame ser reutilizado","O processo é morto","A falta é ignorada"],c:1,e:"M = 1 significa que a cópia em memória é diferente da do disco. Enquanto ela é escrita, outro processo roda."},
 {a:"mem",q:"Depois que a página chega do disco, qual instrução o processo executa?",o:["A seguinte à que causou a falta","A mesma instrução que causou a falta, reexecutada","A primeira do programa","A rotina de tratamento de sinais"],c:1,e:"O PC volta para a instrução que falhou (backup de instrução) e ela é reexecutada, agora sem falta."},
 {a:"mem",q:"O que é compactação de memória?",o:["Comprimir páginas com zip","Mover os processos para juntar os buracos livres num só","Reduzir o tamanho da tabela de páginas","Trocar páginas para o swap"],c:1,e:"Resolve a fragmentação externa, mas custa caro: durante a movimentação nenhum processo executa."},
 {a:"mem",q:"Na segmentação pura, que fragmentação aparece?",o:["Interna","Externa (checkerboarding)","Nenhuma","Só no swap"],c:1,e:"Segmentos têm tamanho variável; com entradas e saídas sobram lacunas entre eles. Resolve-se com compactação."},
 // arquivos
 {a:"arq",q:"Na alocação contígua, o que o diretório precisa guardar para achar todos os blocos?",o:["A lista de todos os blocos","O bloco inicial e o tamanho","O número do i-nodo","Só o primeiro bloco"],c:1,e:"Como os blocos são consecutivos, o bloco k é início + k."},
 {a:"arq",q:"Que fragmentação a alocação contígua causa no disco?",o:["Interna","Externa","Nenhuma","Só de diretórios"],c:1,e:"Ao remover arquivos ficam buracos entre os outros, onde um arquivo novo pode não caber."},
 {a:"arq",q:"Qual a principal desvantagem da lista encadeada com tabela geral de blocos (FAT)?",o:["Acesso aleatório lento","A tabela inteira precisa ficar em memória o tempo todo","Fragmentação externa","Só serve para CD-ROM"],c:1,e:"Uma entrada por bloco do disco. Disco de 1 TB com blocos de 1 KB → cerca de 1 bilhão de entradas."},
 {a:"arq",q:"Vantagem dos i-nodos sobre a tabela geral de blocos:",o:["Não precisam de blocos indiretos","Só os i-nodos dos arquivos abertos precisam estar em memória","Eliminam a fragmentação interna","São mais simples que a contígua"],c:1,e:"A memória gasta é proporcional ao número de arquivos abertos, não ao tamanho do disco."},
 {a:"arq",q:"No Unix, uma entrada de diretório guarda…",o:["nome e lista de blocos","nome e número do i-nodo","nome, atributos e tamanho","só o i-nodo"],c:1,e:"2 bytes de i-nodo + 14 bytes de nome (slide do Unix). Atributos e blocos ficam no i-nodo."},
 {a:"arq",q:"No mapa de bits dos slides, um bloco livre é marcado com…",o:["0","1","−1","o número do próximo bloco"],c:1,e:"Slide: livre = 1, alocado = 0. (O livro diz que pode ser o contrário; na prova use a convenção do slide.)"},
 {a:"arq",q:"Na verificação de consistência por blocos, um bloco com 0 em uso e 0 em livres é…",o:["bloco duplicado","bloco perdido: vai para a lista de livres","bloco usado e livre","consistente"],c:1,e:"Consistente = 1 em um contador e 0 no outro. Perdido: os dois zerados → adiciona à lista de livres."},
 {a:"arq",q:"Por que blocos críticos (i-nodos, diretórios) são escritos no disco imediatamente?",o:["Para liberar a cache","Porque uma queda com eles só na cache deixaria o sistema de arquivos inconsistente","Porque são maiores","Porque o LRU os ignora"],c:1,e:"Blocos de dados podem esperar o daemon ou o sync; estruturas de controle não."},
 {a:"arq",q:"Depois de open, read(fd,buf,4) e write(fd,buf,1), a posição corrente é…",o:["1","4","5","0"],c:2,e:"open começa em 0; o read avança 4; o write avança 1. Total 5."},
 {a:"arq",q:"O que a operação OPEN retorna?",o:["O conteúdo do arquivo","Um descritor de arquivo, usado nas operações seguintes","O número do primeiro bloco","O caminho absoluto"],c:1,e:"Ela mapeia a entrada da tabela de arquivos na tabela de descritores do processo."},
 {a:"arq",q:"Na operação MAP (arquivo mapeado na memória), leitura e escrita são feitas…",o:["com read e write","por acessos normais à memória (LOAD e STORE) a partir do ponteiro retornado","pelo driver de disco diretamente","só por append"],c:1,e:"MAP equivale ao OPEN, mas retorna um ponteiro para o início do arquivo."},
 {a:"arq",q:"I-nodo com 10 endereços diretos e um indireto simples com 256 endereços, blocos de 1 KB. Tamanho máximo do arquivo?",o:["10 KB","256 KB","266 KB","2560 KB"],c:2,e:"(10 + 256) blocos × 1 KB = 266 KB."},
 {a:"arq",q:"Backup incremental copia…",o:["todos os arquivos","só os arquivos alterados desde o último backup","só os diretórios","os blocos ruins"],c:1,e:"Comum: total por semana e incrementais diários. Para restaurar: total + cada incremental na ordem."},
 {a:"arq",q:"Blocos de alocação muito grandes (ex.: um cilindro) causam…",o:["tabela de blocos maior","mais fragmentação interna no último bloco","fragmentação externa","perda de consistência"],c:1,e:"Grande: tabela pequena, muita perda no último bloco. Pequeno: o inverso. O usual é 512 bytes a 2K."},
 // e/s
 {a:"es",q:"O SO programa…",o:["o dispositivo (parte mecânica)","a controladora (parte eletrônica)","o barramento","o oscilador"],c:1,e:"A controladora recebe os comandos nos seus registradores e interrompe a CPU ao final."},
 {a:"es",q:"Com DMA, quando a CPU é interrompida?",o:["A cada byte","Quando o contador de bytes chega a zero","Nunca","A cada setor lido do disco"],c:1,e:"A controladora copia o buffer para a memória, incrementando o endereço e decrementando o contador. Contador = 0 → interrupção."},
 {a:"es",q:"E/S programada usa…",o:["DMA","espera ocupada (polling) da CPU","interrupção por caractere","buffer cache"],c:1,e:"A CPU fica testando o registrador de estado até o dispositivo aceitar o próximo dado."},
 {a:"es",q:"Converter um inteiro binário para ASCII antes de imprimir é feito em qual nível?",o:["Driver","E/S independente de dispositivo","Software de usuário (ex.: printf)","Manipulador de interrupção"],c:2,e:"Exercício 14 do cap. 5 do Tanenbaum; a Figura 5.17 põe 'formatar E/S' nos processos do usuário."},
 {a:"es",q:"Calcular cilindro, trilha, setor e cabeça para ler um bloco é tarefa do…",o:["software de usuário","software independente de dispositivo","driver de dispositivo","manipulador de interrupção"],c:2,e:"Depende da geometria do disco, logo é código dependente do hardware: driver."},
 {a:"es",q:"Qual dos três tempos de acesso ao disco costuma dominar?",o:["Transferência","Latência rotacional","Seek","Interrupção"],c:2,e:"Por isso os algoritmos de escalonamento do braço tentam reduzir o seek."},
 {a:"es",q:"Qual algoritmo do braço pode causar starvation?",o:["FCFS","SSTF","SCAN","C-LOOK"],c:1,e:"Ele sempre escolhe o mais próximo; com o disco carregado, pedidos nos extremos esperam indefinidamente."},
 {a:"es",q:"Diferença entre SCAN e LOOK:",o:["O LOOK não muda de direção","O SCAN vai até o fim do disco antes de voltar; o LOOK volta no último pedido","O LOOK atende o mais próximo","O SCAN só atende numa direção"],c:1,e:"O 'elevador' do Tanenbaum é o LOOK da professora."},
 {a:"es",q:"No C-SCAN, depois de chegar ao fim do disco o braço…",o:["volta atendendo pedidos","volta ao início sem atender e continua no mesmo sentido","para","escolhe o pedido mais próximo"],c:1,e:"Atende sempre no mesmo sentido: menos variação no tempo de resposta."},
 {a:"es",q:"Clock programável: o que acontece quando o contador chega a 0?",o:["O oscilador para","O clock interrompe a CPU","O registrador é zerado","O processo termina"],c:1,e:"No modo onda quadrada, o registrador é copiado de novo para o contador automaticamente (tiques periódicos)."},
 {a:"es",q:"Como o SO sabe que uma operação de E/S terminou?",o:["Pergunta ao usuário","Por uma interrupção da controladora; o processo bloqueado volta para ready","Pelo bit M","Pelo TLB"],c:1,e:"O manipulador de interrupção trata o fim da operação e desbloqueia o processo."},
 {a:"es",q:"Dispositivo de bloco é aquele que…",o:["trabalha com unidades de tamanho variável","guarda informação em blocos de tamanho fixo, com acesso direto","só faz saída","não usa controladora"],c:1,e:"Disco é de bloco; terminal, impressora e mouse são de caractere. O clock não é nenhum dos dois."},
 {a:"es",q:"Quantum de 500 oscilações num clock de 500 MHz dura…",o:["1 ns","1 µs","1 ms","500 ms"],c:1,e:"500 MHz → cada oscilação dura 2 ns. 500 × 2 ns = 1000 ns = 1 µs."},
];

/* ============================================================ cartas (respostas de prova) */
const CARDS=[
 {id:"c1",a:"mem",q:"Diferença entre overlay e memória virtual",r:"No overlay, o programador divide o programa em módulos e o SO carrega e libera esses módulos. Na memória virtual, a divisão em unidades menores e o gerenciamento ficam por conta do SO, que carrega só o que é necessário."},
 {id:"c2",a:"mem",q:"Função da MMU",r:"Hardware que traduz endereços virtuais em físicos a cada acesso, usando a tabela de páginas. Se a página não está presente, gera um trap (page fault) para o SO."},
 {id:"c3",a:"mem",q:"Tratamento de page fault (do trap até voltar a executar)",r:"1. A MMU vê o bit de presença = 0 e gera trap; o hardware salva o PC.\n2. Rotina em assembly salva os registradores e chama o SO.\n3. SO descobre qual página virtual é necessária.\n4. Verifica se o endereço é válido; se não, sinal ou morte do processo.\n5. Procura frame livre; se não há, roda o algoritmo de substituição. Se a vítima tem M = 1, escreve no disco (outro processo roda).\n6. Manda ler a página do disco (outro processo roda).\n7. Interrupção de disco: atualiza a tabela de páginas.\n8. PC volta para a instrução que falhou.\n9. Processo é escalonado, registradores restaurados, instrução reexecutada."},
 {id:"c4",a:"mem",q:"Tabela de páginas convencional x invertida",r:"Convencional: uma entrada por página virtual (cresce com o espaço virtual). Invertida: uma entrada por frame da memória física (cresce com a RAM); a busca é feita pelo par (processo, página), geralmente com hash."},
 {id:"c5",a:"mem",q:"Algoritmo do relógio",r:"Páginas numa lista circular com ponteiro na mais antiga. Na falta: se R = 0, a página sai, a nova entra no lugar e o ponteiro avança; se R = 1, zera R e avança. Repete até achar R = 0. Mesma decisão da segunda chance, sem mover páginas."},
 {id:"c6",a:"mem",q:"NRU: classes e escolha",r:"Classe = (R, M): 0 = (0,0), 1 = (0,1), 2 = (1,0), 3 = (1,1). Sai uma página aleatória da menor classe não vazia. A classe 1 existe porque o relógio zera R, mas não M."},
 {id:"c7",a:"mem",q:"NFU x aging",r:"NFU: a cada tique soma R ao contador; sai o menor. Defeito: nunca esquece. Aging: desloca o contador 1 bit à direita e põe R no bit mais à esquerda; uso recente pesa mais. Sai o menor contador."},
 {id:"c8",a:"mem",q:"Working set, localidade e trashing",r:"Localidade: em cada fase o processo usa poucas páginas. Working set: o conjunto de páginas que ele usa na fase atual. Trashing: quando a memória do processo é menor que o working set, ele vive em page fault e quase não executa."},
 {id:"c9",a:"mem",q:"Substituição local x global",r:"Local: só páginas do processo que causou a falta são candidatas (fração fixa de memória). Global: qualquer página da memória. Global costuma ser melhor; com local, um working set que cresce causa trashing mesmo com frames sobrando em outros processos."},
 {id:"c10",a:"mem",q:"Páginas grandes x pequenas",r:"Grandes: tabela menor, mais fragmentação interna, podem trazer área que não será usada. Pequenas: menos fragmentação, tabela maior. Livro: ótimo p = √(2·s·e)."},
 {id:"c11",a:"mem",q:"Anomalia de Belady",r:"No FIFO, aumentar o número de frames pode aumentar o número de faltas. Exemplo dos slides: 9 faltas com 3 frames e 10 com 4. Algoritmos de pilha (LRU, ótimo) não têm a anomalia."},
 {id:"c12",a:"mem",q:"Lock de páginas e compartilhamento",r:"Lock: impede que uma página (ex.: buffer de E/S em uso por DMA) seja escolhida pela substituição. Compartilhamento: processos dividem páginas, normalmente de código somente leitura."},
 {id:"c13",a:"mem",q:"Tabela de 2 níveis: como achar x e y no desenho",r:"Campos p1 | p2 | d. Página = 2^d bytes. Tabela de 1º nível: 2^p1 entradas, de 0 a 2^p1 − 1 (x). Cada tabela de 2º nível: 2^p2 entradas, de 0 a 2^p2 − 1 (y). Nº de páginas = 2^(p1+p2). Na prova escreva as duas formas."},
 {id:"c14",a:"arq",q:"Alocação contígua",r:"O arquivo ocupa blocos consecutivos; o diretório guarda bloco inicial e tamanho. Vantagem: leitura muito rápida (pouco movimento do braço). Desvantagens: precisa saber o tamanho máximo na criação; fragmentação externa."},
 {id:"c15",a:"arq",q:"Lista encadeada com tabela geral de blocos",r:"Cada entrada da tabela (uma por bloco do disco) aponta o próximo bloco do arquivo; o diretório guarda o bloco inicial. Vantagem: acesso aleatório percorrendo a tabela em memória. Desvantagem: a tabela inteira fica em memória; é grande e geralmente paginada."},
 {id:"c16",a:"arq",q:"I-nodos",r:"Cada arquivo tem um i-nodo com atributos (modo, ligações, uid/gid, tamanho, tempos) e endereços dos blocos: 10 diretos, depois indireto simples, duplo e triplo. O diretório guarda nome + nº do i-nodo. Só i-nodos de arquivos abertos ficam em memória."},
 {id:"c17",a:"arq",q:"Gerência de blocos livres: lista x mapa de bits",r:"Lista encadeada: guarda os números dos blocos livres; alocação rápida, mas gasta muito espaço e exige operações de lista. Mapa de bits: 1 bit por bloco (livre = 1, alocado = 0); pouco espaço e fixo, mas a alocação pode exigir buscas demoradas."},
 {id:"c18",a:"arq",q:"Buffer cache: leitura e escrita",r:"Área da memória com os blocos de disco mais usados. Leitura: procura na cache; se não está, lê do disco e guarda. Escrita: vai para a cache (o sucesso não garante disco). Blocos críticos vão também para o disco na hora; blocos de dados são gravados por um daemon periódico ou pelo sync. Substituição com LRU."},
 {id:"c19",a:"arq",q:"Verificação de consistência em blocos (4 casos)",r:"Dois contadores por bloco: em uso e livres. Consistente: 1 e 0. Perdido (0,0): vai para a lista de livres. Duplicado na lista de livres: retira a duplicata. Duplicado em arquivos: copia para um bloco livre e dá a cópia a um dos arquivos, avisando o erro. Usado e livre: tira da lista de livres."},
 {id:"c20",a:"arq",q:"Operações open, read, write, close",r:"open: busca o arquivo, verifica permissão, cria entrada na tabela de descritores (posição 0) e retorna fd. read(fd,buf,n): lê n bytes da posição corrente e avança. write(fd,buf,n): escreve na posição corrente e avança. close(fd): desfaz o mapeamento; o fd fica inválido."},
 {id:"c21",a:"arq",q:"rename x cp seguido de rm",r:"rename só troca o nome na entrada do diretório: mesmo i-nodo, blocos e atributos. cp + rm cria arquivo novo (i-nodo, blocos, cópia dos dados, novos atributos) e depois libera o original: lento, precisa de espaço livre."},
 {id:"c22",a:"arq",q:"Arquivos mapeados na memória",r:"MAP coloca o arquivo no espaço de endereçamento e retorna um ponteiro; leitura e escrita viram LOAD e STORE. UNMAP desfaz. Vantagem: programação simples e uniforme. Desvantagens: marcar fim de arquivo, inconsistência, arquivos maiores que o espaço de endereçamento."},
 {id:"c23",a:"es",q:"Níveis do software de E/S",r:"Do mais alto ao mais baixo: software de usuário (chamadas, formatação, ex. printf) → E/S independente de dispositivo (interface uniforme, nomes, proteção, buffer, tamanho de bloco, alocação, erros) → drivers (código dependente do hardware, comandos à controladora) → manipuladores de interrupção (acordam o processo ao fim da E/S) → hardware."},
 {id:"c24",a:"es",q:"DMA passo a passo",r:"1. SO informa endereço de memória e nº de bytes.\n2. Valores vão para os registradores de endereço e contador.\n3. Controladora lê o bloco do dispositivo para seu buffer.\n4. Copia byte a byte para a memória, incrementando o endereço e decrementando o contador.\n5. Contador = 0 → interrupção.\n6. SO continua sabendo que o bloco já está na memória."},
 {id:"c25",a:"es",q:"E/S programada x interrupção x DMA",r:"Programada: CPU faz tudo com espera ocupada (polling). Interrupção: CPU entrega um dado e roda outro processo; o dispositivo interrompe quando quer o próximo. DMA: a controladora transfere o bloco inteiro e interrompe só no fim."},
 {id:"c26",a:"es",q:"Os 4 algoritmos de braço que mais caem",r:"FCFS: ordem de chegada; justo, pode andar muito. SSTF: o mais próximo da cabeça; reduz seek, causa starvation. SCAN: vai até o fim do disco atendendo e volta. C-LOOK: atende num só sentido até o último pedido e volta ao mais baixo."},
 {id:"c27",a:"es",q:"Clock: quantum de 500 oscilações",r:"Carrega 500 no registrador. Ao colocar o processo em execução, copia o registrador para o contador. A cada oscilação o contador decrementa. Em 0, o clock interrompe a CPU: quantum acabou, o escalonador faz a preempção. O contador é recarregado com o registrador para o próximo quantum."},
 {id:"c28",a:"es",q:"Funções do driver do clock",r:"Manter o tempo real; implementar o quantum; contabilizar o uso de CPU; gerenciar a chamada alarm; fornecer watch-dogs; monitorar o sistema (profiling do PC)."},
 {id:"c29",a:"es",q:"Tempo de acesso ao disco",r:"Seek (mover o braço até o cilindro, o maior), latência rotacional (esperar o setor passar sob a cabeça) e transferência. Os algoritmos de braço reduzem o seek."},
 {id:"c30",a:"es",q:"Controladora e E/S mapeada em memória",r:"Controladora = parte eletrônica do dispositivo. O SO (o driver) escreve comandos nos registradores dela, mapeados em posições fixas de memória. Ela trabalha em paralelo com a CPU e interrompe ao terminar."},
];

/* ============================================================ geradores de exercício */
const AREA_LABEL={mem:"Memória",arq:"Arquivos",es:"E/S"};
const DRILLS={};

/* ---- tradução de endereço */
DRILLS.trad={name:"Tradução de endereço",area:"mem",xp:20,desc:"Endereço virtual → página, deslocamento e endereço físico.",
 gen(){
   const ps=pick([1024,2048,4096]); const frames=shuffle([...Array(16).keys()]);
   const table=[]; const absent=new Set(shuffle([0,1,2,3,4,5]).slice(0,rnd(1,2)));
   for(let i=0;i<6;i++) table.push(absent.has(i)?null:frames[i]);
   const page = Math.random()<0.22 ? [...absent][0] : pick([0,1,2,3,4,5].filter(i=>!absent.has(i)));
   const off=rnd(1,ps-1); const va=page*ps+off;
   return {ps,table,page,off,va,pa: table[page]==null?null:table[page]*ps+off};
 },
 render(p,box,done){
   box.append(h("p",{class:"prompt"},`Páginas de ${p.ps/1024} KB (${p.ps} bytes). A CPU gera o endereço virtual `,h("code",{},p.va),". Que endereço a MMU coloca no barramento?"));
   const tb=h("table",{class:"t"},h("tr",{},h("th",{},"Página"),...p.table.map((_,i)=>h("th",{},i))),h("tr",{},h("th",{},"Frame"),...p.table.map(f=>h("td",{},f==null?"—":f))));
   box.append(h("div",{class:"tblwrap"},tb), h("p",{class:"muted"},"— = página ausente (bit presente/ausente = 0)."));
   const pf=h("input",{type:"checkbox",id:"pfchk"});
   const fP=field("Página","t-p"), fD=field("Deslocamento","t-d"), fA=field("Endereço físico","t-a");
   box.append(h("div",{class:"fields"},fP.el,fD.el,fA.el), h("label",{class:"row"},pf,"Dá page fault (sem endereço físico)"));
   pf.addEventListener("change",()=>{fA.input.disabled=pf.checked;});
   checkBtn(box,()=>{
     const okP=+fP.input.value===p.page, okD=+fD.input.value===p.off;
     const isPF=p.pa==null; const okA = isPF ? pf.checked : (!pf.checked && +fA.input.value===p.pa);
     mark(fP.input,okP); mark(fD.input,okD); if(!isPF) mark(fA.input,okA);
     const n=[okP,okD,okA].filter(Boolean).length;
     const frame=p.table[p.page];
     const exp = `${p.va} ÷ ${p.ps} = <b>${p.page}</b>, resto <b>${p.off}</b>. ` + (isPF ? `A página ${p.page} está ausente: <b>page fault</b>. O SO carrega a página e a instrução é reexecutada.` : `A página ${p.page} está no frame ${frame}: ${frame} × ${p.ps} + ${p.off} = <b>${p.pa}</b>.`);
     return {frac:n/3, exp};
   },done);
 }};

/* ---- tabela de 2 níveis */
DRILLS.multi={name:"Tabela de 2 níveis",area:"mem",xp:20,desc:"Desenho da prova: campos p1 | p2 | d, achar x, y e o tamanho da página.",
 gen(){ const d=pick([10,11,12,13]); const a=rnd(6,10); const b=32-a-d; return {a,b,d}; },
 render(p,box,done){
   box.append(h("p",{class:"prompt"},"Endereço virtual de 32 bits dividido como no desenho usado em sala. A tabela de 1º nível vai de 0 a ",h("b",{},"x"),"; cada tabela de 2º nível vai de 0 a ",h("b",{},"y"),"."));
   box.append(h("div",{class:"tblwrap"},h("table",{class:"t"},h("tr",{},h("th",{},"p1"),h("th",{},"p2"),h("th",{},"d")),h("tr",{},h("td",{},p.a+" bits"),h("td",{},p.b+" bits"),h("td",{},p.d+" bits")))));
   const fx=field("x (último índice do 1º nível)","m-x"), fy=field("y (último índice do 2º nível)","m-y"), fs=field("Tamanho da página (bytes)","m-s"), fn=field("Nº de páginas = 2^…","m-n");
   box.append(h("div",{class:"fields"},fx.el,fy.el,fs.el,fn.el));
   checkBtn(box,()=>{
     const X=2**p.a, Y=2**p.b;
     const vx=+fx.input.value, vy=+fy.input.value;
     const okx = vx===X-1 || vx===X, oky = vy===Y-1 || vy===Y;
     const num=s=>{ s=String(s).trim().toLowerCase().replace(/\s+/g,"").replace(/bytes?$/,"").replace(/b$/,""); let m; if((m=s.match(/^2\^(\d+)$/))) return 2**+m[1]; if((m=s.match(/^(\d+)k$/))) return +m[1]*1024; return s===""?NaN:+s; };
     const rawN=fn.input.value.trim();
     const oks = num(fs.input.value)===2**p.d, okn = (/^\d+$/.test(rawN) && +rawN===p.a+p.b) || num(rawN)===2**(p.a+p.b);
     [[fx.input,okx],[fy.input,oky],[fs.input,oks],[fn.input,okn]].forEach(([i,o])=>mark(i,o));
     const n=[okx,oky,oks,okn].filter(Boolean).length;
     let exp=`Organização: tabela multinível (2 níveis). Página: campos de ${p.a} e ${p.b} bits; deslocamento: ${p.d} bits.<br>x = 2^${p.a} − 1 = <b>${X-1}</b> (a tabela tem ${X} entradas). y = 2^${p.b} − 1 = <b>${Y-1}</b> (${Y} entradas). Página = 2^${p.d} = <b>${2**p.d}</b> bytes. Nº de páginas = 2^${p.a+p.b}.`;
     if((vx===X && okx)||(vy===Y && oky)) exp+=`<br>Você deu o número de entradas em vez do último índice. Aceito, mas na prova escreva "tem 2^${p.a} entradas, de 0 a ${X-1}".`;
     return {frac:n/4,exp};
   },done);
 }};

/* ---- substituição de páginas */
function simulate(refs,nf,alg){
  const steps=[]; let mem=[]; // FIFO: ordem de chegada; LRU: ordem de uso; OPT: slots
  for(let i=0;i<refs.length;i++){
    const p=refs[i]; let fault=false, victim=null;
    if(mem.includes(p)){
      if(alg==="LRU"){ mem=mem.filter(x=>x!==p); mem.push(p); }
    } else {
      fault=true;
      if(mem.length<nf){ mem.push(p); }
      else if(alg==="FIFO"||alg==="LRU"){ victim=mem.shift(); mem.push(p); }
      else { // ótimo
        let best=-1, idx=0;
        mem.forEach((q,j)=>{ let nx=refs.indexOf(q,i+1); if(nx<0) nx=Infinity; if(nx>best){best=nx; idx=j;} });
        victim=mem[idx]; mem[idx]=p;
      }
    }
    steps.push({p,fault,victim,mem:mem.slice()});
  }
  return steps;
}
DRILLS.subst={name:"FIFO · LRU · Ótimo",area:"mem",xp:30,desc:"Marque onde ocorrem os page faults numa string de referência.",
 gen(){
   const nf=pick([3,3,4]); const alg=pick(["FIFO","FIFO","LRU","LRU","Ótimo"]);
   const n=rnd(10,12); const pages=shuffle([0,1,2,3,4,5,6,7]).slice(0,nf+2); const refs=[];
   for(let i=0;i<n;i++){ refs.push(i>0 && Math.random()<0.35 ? pick(refs.slice(-3)) : pick(pages)); }
   return {nf,alg,refs};
 },
 render(p,box,done){
   const algKey=p.alg==="Ótimo"?"OPT":p.alg;
   box.append(h("p",{class:"prompt"},`${p.nf} frames, inicialmente vazios. Algoritmo `,h("b",{},p.alg),". Toque nas referências que causam ",h("b",{},"page fault"),"."));
   const refs=h("div",{class:"refs"}); const btns=p.refs.map((r,i)=>{ const b=h("button",{class:"ref","aria-pressed":"false",title:"referência "+(i+1)},String(r),h("small",{},i+1)); b.addEventListener("click",()=>{ if(b.dataset.lock) return; b.setAttribute("aria-pressed", b.getAttribute("aria-pressed")==="true"?"false":"true"); upd(); }); refs.append(b); return b;});
   const cnt=h("span",{class:"mono muted"},"0 faltas marcadas");
   const upd=()=>cnt.textContent=btns.filter(b=>b.getAttribute("aria-pressed")==="true").length+" faltas marcadas";
   box.append(refs,cnt);
   checkBtn(box,()=>{
     const st=simulate(p.refs,p.nf,algKey); let right=0;
     btns.forEach((b,i)=>{ b.dataset.lock=1; const mine=b.getAttribute("aria-pressed")==="true"; const ok=mine===st[i].fault; if(ok) right++; b.classList.add(ok?"right":"wrong"); });
     const total=st.filter(s=>s.fault).length;
     const order = p.alg==="FIFO"?"como a professora escreve: coluna só nas faltas, página mais nova em cima":p.alg==="LRU"?"como a professora escreve: coluna em toda referência, inclusive acertos, porque a ordem muda; usada mais recentemente em cima":"como a professora escreve: só o conjunto de páginas, entre parênteses, nas faltas; a ordem não importa";
     const rows=[];
     if(p.alg==="Ótimo"){ rows.push(h("tr",{},h("th",{},"memória"),...st.map(s=>h("td",{},s.fault?"("+s.mem.slice().sort((a,b)=>a-b).join(",")+")":"")))); }
     else for(let r=0;r<p.nf;r++){ rows.push(h("tr",{},h("th",{},""),...st.map(s=>{ if(p.alg==="FIFO" && !s.fault) return h("td",{},""); const arr=s.mem.slice().reverse(); return h("td",{},arr[r]??""); }))); }
     const tbl=h("table",{class:"t"},h("tr",{},h("th",{},"ref"),...st.map(s=>h("th",{},s.p))),h("tr",{},h("th",{},"falta"),...st.map(s=>h("td",{class:s.fault?"f":""},s.fault?"p":"–"))),...rows,h("tr",{},h("th",{},"sai"),...st.map(s=>h("td",{},s.victim??""))));
     const wrap=h("div",{class:"tblwrap"},tbl);
     const rule = p.alg==="FIFO"?"Sai a que <b>entrou</b> há mais tempo; um acerto não muda a ordem.":p.alg==="LRU"?"Sai a <b>usada</b> há mais tempo; um acerto leva a página para o topo.":"Sai a página que vai demorar <b>mais</b> para ser usada de novo (ou nunca mais).";
     return {frac:right/p.refs.length, exp:`Total: <b>${total} page faults</b>. ${rule} (${order}.)`, extra:wrap};
   },done);
 }};

/* ---- escolha da vítima */
DRILLS.vitima={name:"Quem sai?",area:"mem",xp:20,desc:"NRU, FIFO, segunda chance, relógio, NFU e aging sobre a mesma tabela.",
 gen(){
   const alg=pick(["NRU","FIFO","Segunda chance","Relógio","NFU","Aging"]);
   const pages=shuffle([...Array(30).keys()]).slice(0,5);
   const load=shuffle([1,2,3,4,5]).map(x=>x*5+rnd(0,3));
   const rows=pages.map((pg,i)=>({pg,fr:i,R:rnd(0,1),M:rnd(0,1),t:load[i]}));
   // garantir pelo menos um R=0 na maioria das vezes, e unicidade onde importa
   if(Math.random()<0.85 && rows.every(r=>r.R)) rows[rnd(0,4)].R=0;
   const cnts=shuffle([3,12,47,150,980,2310,64,7,511,88]).slice(0,5); rows.forEach((r,i)=>r.c=cnts[i]);
   const ages=shuffle(["00010000","10000000","01100000","00100110","11000001","00000101","01010101","10110000"]).slice(0,5); rows.forEach((r,i)=>r.ag=ages[i]);
   const ptr=rnd(0,4); const circle=shuffle(rows.map(r=>r.pg));
   return {alg,rows,ptr,circle};
 },
 solve(p){
   const R=p.rows;
   if(p.alg==="NRU"){ const cls=r=>2*r.R+r.M; const m=Math.min(...R.map(cls)); return {ok:R.filter(r=>cls(r)===m).map(r=>r.pg), why:`Menor classe não vazia: ${m} (R=${m>>1}, M=${m&1}). Qualquer página dessa classe pode sair (escolha aleatória).`}; }
   if(p.alg==="FIFO"){ const v=R.slice().sort((a,b)=>a.t-b.t)[0]; return {ok:[v.pg], why:`A página ${v.pg} foi carregada primeiro (t = ${v.t}). O FIFO ignora R e M.`}; }
   if(p.alg==="Segunda chance"){ const q=R.slice().sort((a,b)=>a.t-b.t); const passed=[]; for(const r of q){ if(r.R===0) return {ok:[r.pg], why:(passed.length?`${passed.join(", ")} têm R = 1: zera R e vai para o fim da fila. `:"")+`A página ${r.pg} é a mais antiga com R = 0.`}; passed.push(r.pg);} return {ok:[q[0].pg], why:"Todas têm R = 1: o algoritmo zera tudo, dá a volta e tira a mais antiga (vira FIFO)."}; }
   if(p.alg==="Relógio"){ const byPg=Object.fromEntries(R.map(r=>[r.pg,r])); const n=p.circle.length; const passed=[]; for(let k=0;k<n;k++){ const pg=p.circle[(p.ptr+k)%n]; if(byPg[pg].R===0) return {ok:[pg], why:(passed.length?`Ponteiro passa por ${passed.join(", ")} (R = 1 → zera). `:"")+`Página ${pg} tem R = 0: sai, e a nova entra no lugar dela.`}; passed.push(pg);} const pg=p.circle[p.ptr]; return {ok:[pg], why:"Todas têm R = 1: o ponteiro dá a volta zerando e tira a página onde começou."}; }
   if(p.alg==="NFU"){ const v=R.slice().sort((a,b)=>a.c-b.c)[0]; return {ok:[v.pg], why:`Menor contador: ${v.c} (página ${v.pg}).`}; }
   const v=R.slice().sort((a,b)=>a.ag.localeCompare(b.ag))[0]; return {ok:[v.pg], why:`Menor contador de aging (lido como binário): ${v.ag} (página ${v.pg}). Os bits da esquerda são os tiques mais recentes.`};
 },
 render(p,box,done){
   const desc={NRU:"Classes por (R, M).",FIFO:"t = instante de carga.","Segunda chance":"Fila em ordem de carga (t). R = bit de referência.","Relógio":"Lista circular na ordem mostrada; o ponteiro está na posição marcada.",NFU:"Contador acumulado de referências.",Aging:"Contador de 8 bits, R entra pela esquerda."}[p.alg];
   box.append(h("p",{class:"prompt"},"Page fault com a memória cheia. Algoritmo ",h("b",{},p.alg),". Qual página sai? ",h("span",{class:"muted"},desc)));
   const cols=["Frame","Página"]; const show={R:["NRU","Segunda chance","Relógio"].includes(p.alg),M:p.alg==="NRU",t:["FIFO","Segunda chance"].includes(p.alg),c:p.alg==="NFU",ag:p.alg==="Aging"};
   if(show.R) cols.push("R"); if(show.M) cols.push("M"); if(show.t) cols.push("t carga"); if(show.c) cols.push("contador"); if(show.ag) cols.push("aging");
   let rows=p.rows;
   const tbl=h("table",{class:"t"},h("tr",{},...cols.map(c=>h("th",{},c))),...rows.map(r=>h("tr",{},h("td",{},r.fr),h("td",{},r.pg),show.R&&h("td",{},r.R),show.M&&h("td",{},r.M),show.t&&h("td",{},r.t),show.c&&h("td",{},r.c),show.ag&&h("td",{},r.ag))));
   box.append(h("div",{class:"tblwrap"},tbl));
   if(p.alg==="Relógio") box.append(h("p",{class:"mono"},"Círculo: ",...p.circle.map((pg,i)=>h("span",{class:i===p.ptr?"ptr":""},(i===p.ptr?"▶":"")+pg+(i<p.circle.length-1?" → ":" ↺")))));
   const pickRow=h("div",{class:"row"},h("span",{class:"muted"},"Sai a página:"));
   const sol=DRILLS.vitima.solve(p); let answered=false;
   for(const r of p.rows.slice().sort((a,b)=>a.pg-b.pg)){
     const b=h("button",{class:"victim-pick"},r.pg);
     b.addEventListener("click",()=>{ if(answered) return; answered=true; const ok=sol.ok.includes(r.pg); b.classList.add(ok?"right":"wrong"); pickRow.querySelectorAll(".victim-pick").forEach(x=>{ if(sol.ok.includes(+x.textContent)) x.classList.add("right"); }); showResult(box,{frac:ok?1:0,exp:sol.why},done); });
     pickRow.append(b);
   }
   box.append(pickRow);
 }};

/* ---- disco */
function diskOrder(alg,head,dir,reqs,max){
  const up=reqs.filter(r=>r>head).sort((a,b)=>a-b), down=reqs.filter(r=>r<head).sort((a,b)=>b-a);
  let order, path;
  if(alg==="FCFS"){ order=reqs.slice(); path=[head,...order]; }
  else if(alg==="SSTF"){ order=[]; let pos=head, left=reqs.slice(); while(left.length){ left.sort((a,b)=>Math.abs(a-pos)-Math.abs(b-pos)); const n=left.shift(); order.push(n); pos=n; } path=[head,...order]; }
  else {
    const first = dir==="sobe"?up:down, second = dir==="sobe"?down:up;
    const end = dir==="sobe"?max:0, otherEnd = dir==="sobe"?0:max;
    if(alg==="LOOK"){ order=[...first,...second]; path=[head,...order]; }
    else if(alg==="SCAN"){ order=[...first,...second]; path=[head,...first, ...(second.length?[end]:[]), ...second]; }
    else if(alg==="C-LOOK"){ const s2=second.slice().reverse(); order=[...first,...s2]; path=[head,...first,"|",...s2]; }
    else { const s2=second.slice().reverse(); order=[...first,...s2]; path=[head,...first,...(s2.length?[end,"|",otherEnd]:[]),...s2]; }
  }
  let dist=0, prev=null;
  for(const x of path){ if(x==="|"){ prev=null; continue; } if(prev!=null) dist+=Math.abs(x-prev); prev=x; }
  return {order,path,dist};
}
function diskChart(path,max,reqs,user,Wpx){
  const W=Math.round(Wpx||Math.min(640,Math.max(300,(window.innerWidth||640)-70))), M=22, top=46, RH=28;
  const pts=[]; let jumpNext=false;
  for(const v of path){ if(v==="|"){ jumpNext=true; continue; } pts.push({v,jump:jumpNext}); jumpNext=false; }
  const H=top+pts.length*RH+14;
  const X=v=>M+v/max*(W-2*M);
  const head=path[0];
  const labels=[...new Set([0,max,head,...reqs])].sort((a,b)=>a-b);
  let svg=`<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;display:block" role="img" aria-label="Gráfico do movimento do braço">`;
  svg+=`<line x1="${M}" y1="${top-8}" x2="${W-M}" y2="${top-8}" style="stroke:var(--muted);stroke-width:1"/>`;
  // Rótulos numa linha só: quando dois cilindros estão perto, os números se afastam
  // para os lados e uma linha fina liga cada número à sua coluna.
  const LW=24, xs=labels.map(X), lx=xs.slice();
  for(let i=1;i<lx.length;i++) lx[i]=Math.max(lx[i],lx[i-1]+LW);
  const right=W-LW/2; if(lx.length) lx[lx.length-1]=Math.min(lx[lx.length-1],right);
  for(let i=lx.length-2;i>=0;i--) lx[i]=Math.min(lx[i],lx[i+1]-LW);
  const left=LW/2; if(lx.length && lx[0]<left){ const s=left-lx[0]; for(let i=0;i<lx.length;i++) lx[i]+=s; }
  labels.forEach((v,i)=>{ const x=xs[i], tx=lx[i];
    const isReq=reqs.includes(v), isHead=v===head;
    svg+=`<line x1="${x}" y1="${top-8}" x2="${x}" y2="${H-8}" style="stroke:var(--line);stroke-width:1;stroke-dasharray:${isReq?"0":"2 4"}"/>`;
    if(Math.abs(tx-x)>1) svg+=`<line x1="${tx}" y1="21" x2="${x}" y2="${top-10}" style="stroke:var(--muted);stroke-width:.8;opacity:.7"/>`;
    svg+=`<text x="${tx}" y="16" text-anchor="middle" style="fill:${isHead?"var(--fault)":isReq?"var(--ink)":"var(--muted)"};font:${isHead?600:400} 11px var(--f-mono)">${v}</text>`; });
  const pathD=(list,dashedJumps)=>{ let d=""; list.forEach((p,i)=>{ const x=X(p.v), y=top+i*RH; d+=(i===0?"M":"L")+x+" "+y+" "; }); return d; };
  if(user && user.length){ const up=user.map((v,i)=>({v})); let d=""; up.forEach((p,i)=>{ d+=(i?"L":"M")+X(p.v)+" "+(top+i*RH)+" "; }); svg+=`<path d="${d}" style="fill:none;stroke:var(--bad);stroke-width:1.5;stroke-dasharray:5 4;opacity:.8"/>`; }
  for(let i=1;i<pts.length;i++){ const a=pts[i-1], b=pts[i]; svg+=`<line x1="${X(a.v)}" y1="${top+(i-1)*RH}" x2="${X(b.v)}" y2="${top+i*RH}" style="stroke:var(--accent);stroke-width:2.2;${b.jump?"stroke-dasharray:6 5;opacity:.6":""}"/>`; }
  pts.forEach((p,i)=>{ const isReq=reqs.includes(p.v)&&i>0; svg+=`<circle cx="${X(p.v)}" cy="${top+i*RH}" r="${isReq?4.5:3}" style="fill:${i===0?"var(--fault)":isReq?"var(--accent)":"var(--surface)"};stroke:var(--accent);stroke-width:1.5"/>`; });
  svg+=`</svg>`;
  const legend = h("p",{class:"muted",style:"margin:0;font-size:.82rem"},"Eixo horizontal: cilindros. Tempo descendo. Ponto vermelho: posição inicial. Tracejado azul: volta sem atender."+(user&&user.length?" Tracejado vermelho: a sua ordem.":""));
  return h("div",{class:"stack",style:"gap:6px"},h("div",{class:"tblwrap",html:svg}),legend);
}
const DISK_ALGS=["FCFS","SSTF","SCAN","LOOK","C-SCAN","C-LOOK"];
function diskFilter(){ const f=(S.prefs&&S.prefs.disco)||[]; return f.filter(a=>DISK_ALGS.includes(a)); }
DRILLS.disco={name:"Braço do disco",area:"es",xp:30,desc:"FCFS, SSTF, SCAN, C-LOOK (e LOOK, C-SCAN): ligue os pontos do gráfico do braço, como na prova.",
 gen(mode){
   const sel = mode==="filtro" ? diskFilter() : [];
   for(;;){
     const alg = sel.length ? pick(sel) : pick(["FCFS","FCFS","SSTF","SSTF","SSTF","SCAN","SCAN","SCAN","C-LOOK","C-LOOK","C-LOOK","LOOK","C-SCAN"]);
     const head=rnd(30,170); const n=rnd(6,8); const set=new Set(); while(set.size<n){ const r=rnd(1,198); if(r!==head) set.add(r); }
     const reqs=[...set]; const dir=pick(["sobe","desce"]);
     if(alg==="SSTF"){ // evitar empates
       let pos=head, left=reqs.slice(), tie=false; while(left.length){ left.sort((a,b)=>Math.abs(a-pos)-Math.abs(b-pos)); if(left.length>1 && Math.abs(left[0]-pos)===Math.abs(left[1]-pos)) tie=true; pos=left.shift(); } if(tie) continue; }
     if(alg!=="FCFS"&&alg!=="SSTF"){ if(!reqs.some(r=>r>head)||!reqs.some(r=>r<head)) continue; }
     return {alg,head,reqs,dir,max:199};
   }
 },
 render(p,box,done){
   const dirTxt = (p.alg==="FCFS"||p.alg==="SSTF") ? "" : ` Sentido inicial: ${p.dir==="sobe"?"para os maiores cilindros":"para os menores cilindros"}.`;
   box.append(h("p",{class:"prompt"},`Disco com cilindros 0 a ${p.max}. Cabeça no cilindro `,h("b",{},p.head),`. Algoritmo `,h("b",{},p.alg),"."+dirTxt+" Monte o gráfico do braço: toque nos cilindros na ordem em que ele passa por eles (no gráfico ou nos botões). Cada toque liga o próximo ponto."));
   box.append(h("p",{class:"mono muted",style:"margin:0"},"Fila (ordem de chegada): "+p.reqs.join(", ")));
   box.append(h("p",{class:"muted",style:"margin:0;font-size:.88rem"},"Use as bordas (0 e "+p.max+") só se o braço for até lá. Use \"volta\" antes do ponto que vem depois de um salto sem atendimento."));
   const tokens=[]; const holder=h("div",{});
   const sorted=p.reqs.slice().sort((a,b)=>a-b);
   const used=()=>new Set(tokens.filter(t=>t!=="|"));
   const pool=h("div",{class:"pool"});
   const btnFor=new Map();
   const add=(t)=>{ if(locked) return; if(t!=="|" && used().has(t)) return; if(t==="|" && (tokens.length===0 || tokens[tokens.length-1]==="|")) return; tokens.push(t); draw(); };
   const mk=(v,label)=>{ const b=h("button",{},label); b.addEventListener("click",()=>add(v)); btnFor.set(v,b); pool.append(b); };
   mk(0,"0 (borda)"); sorted.forEach(r=>mk(r,String(r))); mk(p.max,p.max+" (borda)");
   const volta=h("button",{class:"btn"},"↩ volta (sem atender)"); volta.addEventListener("click",()=>add("|"));
   const undo=h("button",{class:"btn ghost"},"Desfazer"); undo.addEventListener("click",()=>{ if(locked) return; tokens.pop(); draw(); });
   const clear=h("button",{class:"btn ghost"},"Limpar"); clear.addEventListener("click",()=>{ if(locked) return; tokens.length=0; draw(); });
   const seq=h("div",{class:"seq","aria-live":"polite"});
   let locked=false;
   const cand=[0,...sorted,p.max];
   function draw(){
     const u=used(); btnFor.forEach((b,v)=>b.disabled=locked||u.has(v));
     seq.replaceChildren(h("span",{},p.head),...tokens.map(t=>h("span",{},t==="|"?"↩ volta":"→ "+t)));
     const cw=holder.clientWidth||box.clientWidth; const Wn=Math.min(640,Math.max(300,cw||((window.innerWidth||640)-70))); const chart=diskChart([p.head,...tokens],p.max,p.reqs,null,Wn);
     const svg=chart.querySelector("svg");
     if(svg && !locked){ svg.style.cursor="pointer"; svg.addEventListener("click",ev=>{ const r=svg.getBoundingClientRect(); const x=(ev.clientX-r.left)/r.width*Wn; const v=(x-22)/(Wn-44)*p.max; const free=cand.filter(c=>!used().has(c)); if(!free.length) return; const near=free.reduce((a,c)=>Math.abs(c-v)<Math.abs(a-v)?c:a); const px=Math.abs(near-v)/p.max*(Wn-44)*(r.width/Wn); if(px<=12) add(near); else toast("Toque mais perto de uma coluna, ou use os botões"); }); }
     holder.replaceChildren(chart);
   }
   box.append(holder,seq,pool,h("div",{class:"row"},volta,undo,clear));
   requestAnimationFrame(draw); draw();
   checkBtn(box,()=>{
     locked=true; draw(); volta.disabled=undo.disabled=clear.disabled=true;
     const sol=diskOrder(p.alg,p.head,p.dir,p.reqs,p.max);
     const exp=sol.path.slice(1); let right=0;
     for(let i=0;i<exp.length;i++) if(tokens[i]===exp[i]) right++;
     const n=Math.max(exp.length,tokens.length); const frac=n?right/n:0;
     const ok=frac>=1;
     const pathTxt=sol.path.map(x=>x==="|"?"↩ volta":x).join(" → ");
     const tip={FCFS:"Ordem de chegada, sem otimizar nada. Não vai às bordas.",SSTF:"Sempre o pedido mais próximo da posição atual, ignorando o sentido. Não vai às bordas.",SCAN:"Atende no sentido dado até a <b>borda</b> do disco e só então inverte (sem volta tracejada: na volta ele atende).",LOOK:"Atende no sentido dado e inverte no último pedido. Não vai às bordas.","C-SCAN":"Atende no sentido dado até a <b>borda</b>, faz a <b>volta</b> até a outra borda sem atender e continua no <b>mesmo sentido</b>: se estava descendo, recomeça do topo e continua descendo; se estava subindo, recomeça do 0 e continua subindo.","C-LOOK":"Atende no sentido dado até o último pedido, faz a <b>volta</b> sem atender até o pedido da outra ponta e continua no <b>mesmo sentido</b>. Não vai às bordas."}[p.alg];
     const jump = (p.alg.startsWith("C-")) ? " (sem contar a volta)" : "";
     const mine=[p.head,...tokens.filter(t=>t!=="|")];
     return {frac, exp:`${tip}<br>Gráfico correto: <span class="mono">${pathTxt}</span><br>Cilindros percorridos: <b>${sol.dist}</b>${jump}.`, extra: diskChart(sol.path,p.max,p.reqs, ok?null:mine, Math.min(640,Math.max(300,box.clientWidth-20)))};
   },done);
 }};

/* ---- níveis de E/S */
const LV=["Usuário","Independente","Driver","Interrupção"];
const LV_FULL={"Usuário":"software de usuário","Independente":"E/S independente de dispositivo","Driver":"driver de dispositivo","Interrupção":"manipulador de interrupção"};
const LV_TASKS=[
 ["Converter um inteiro binário para ASCII antes de imprimir (printf)","Usuário"],
 ["Fazer a chamada de sistema read ou write","Usuário"],
 ["Spooling de impressão (daemon e diretório de spool)","Usuário"],
 ["Calcular cilindro, trilha, setor e cabeça para ler um bloco","Driver"],
 ["Escrever comandos nos registradores da controladora","Driver"],
 ["Traduzir um pedido abstrato em comandos específicos do dispositivo","Driver"],
 ["Verificar se o usuário tem permissão para usar o dispositivo","Independente"],
 ["Manter uma cache dos blocos usados mais recentemente","Independente"],
 ["Mapear o nome simbólico do dispositivo para o seu driver","Independente"],
 ["Fornecer um tamanho de bloco independente do dispositivo","Independente"],
 ["Alocar e liberar um dispositivo de uso exclusivo","Independente"],
 ["Oferecer uma interface uniforme a todos os dispositivos","Independente"],
 ["Desbloquear o processo quando a controladora avisa que terminou","Interrupção"],
 ["Tratar o sinal da controladora no fim da transferência e acordar o driver","Interrupção"],
];
DRILLS.niveis={name:"Níveis do software de E/S",area:"es",xp:15,desc:"Classifique cada tarefa no nível certo (questão da lista).",
 gen(){ return {items:shuffle(LV_TASKS).slice(0,5)}; },
 render(p,box,done){
   box.append(h("p",{class:"prompt"},"Em qual dos 4 níveis do software de E/S cada tarefa é realizada?"));
   const list=h("div",{}); const choices=p.items.map(()=>null); const segs=[];
   p.items.forEach(([t],i)=>{ const seg=h("div",{class:"seg"}); LV.forEach(l=>{ const b=h("button",{"aria-pressed":"false"},l); b.addEventListener("click",()=>{ if(seg.dataset.lock) return; choices[i]=l; seg.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===b?"true":"false")); }); seg.append(b); }); segs.push(seg); list.append(h("div",{class:"lvl-task"},h("span",{},t),seg)); });
   box.append(list);
   checkBtn(box,()=>{ let right=0; const lines=[];
     p.items.forEach(([t,a],i)=>{ const seg=segs[i]; seg.dataset.lock=1; seg.querySelectorAll("button").forEach(b=>{ if(b.textContent===a) b.classList.add("right"); else if(b.textContent===choices[i]) b.classList.add("wrong"); }); if(choices[i]===a) right++; else lines.push(`${t}: <b>${LV_FULL[a]}</b>`); });
     return {frac:right/p.items.length, exp: lines.length? "Correções:<br>"+lines.join("<br>") : "Todas certas. Do mais alto ao mais baixo: usuário → independente → driver → interrupção → hardware."};
   },done);
 }};

/* ---- posição corrente */
DRILLS.pos={name:"Posição corrente",area:"arq",xp:15,desc:"Siga open, read, write e seek e diga onde o ponteiro termina.",
 gen(){
   const content="AbcdefghijKLMNOPQRST"; const ops=[["open"]]; let n=rnd(3,4);
   for(let i=0;i<n;i++){ const t=pick(["read","read","write","seek"]); if(t==="read") ops.push(["read",rnd(2,6)]); else if(t==="write") ops.push(["write",pick(["9","XY","7"])]); else ops.push(["seek",rnd(0,15)]); }
   if(!ops.some(o=>o[0]==="read")) ops.push(["read",rnd(2,5)]);
   return {content,ops};
 },
 run(p){ let f=p.content.split(""), pos=0, lastRead="", trace=[];
   for(const o of p.ops){
     if(o[0]==="open"){ pos=0; trace.push("open → posição 0"); }
     else if(o[0]==="read"){ const s=f.slice(pos,pos+o[1]).join(""); lastRead=s; pos+=s.length; trace.push(`read ${o[1]} → buff = "${s}", posição ${pos}`); }
     else if(o[0]==="write"){ for(let k=0;k<o[1].length;k++){ f[pos+k]=o[1][k]; } pos+=o[1].length; trace.push(`write "${o[1]}" → posição ${pos}`); }
     else { pos=o[1]; trace.push(`seek ${o[1]} → posição ${pos}`); }
   }
   return {pos,lastRead,file:f.join(""),trace};
 },
 render(p,box,done){
   const code=p.ops.map(o=> o[0]==="open"?'fd = open("arq1", ...);': o[0]==="read"?`read(fd, &buff, ${o[1]});`: o[0]==="write"?`strcpy(buff, "${o[1]}"); write(fd, &buff, ${o[1].length});`:`seek(fd, ${o[1]});`).join("\n");
   box.append(h("p",{class:"prompt"},"Conteúdo inicial de ",h("code",{},"arq1"),": ",h("code",{},p.content)," (posição 0 = 'A'). O processo executa:"));
   box.append(h("pre",{class:"mono",style:"margin:0;padding:10px;background:var(--sunken);border-radius:8px;overflow-x:auto"},code));
   const f1=field("Posição corrente final","p-pos"), f2=field("Conteúdo do buff após o último read","p-buf");
   box.append(h("div",{class:"fields"},f1.el,f2.el));
   checkBtn(box,()=>{ const r=DRILLS.pos.run(p); const o1=+f1.input.value===r.pos, o2=norm(f2.input.value).replace(/"/g,"")===norm(r.lastRead); mark(f1.input,o1); mark(f2.input,o2);
     return {frac:([o1,o2].filter(Boolean).length)/2, exp:r.trace.join("<br>")+`<br>Arquivo final: <code>${r.file}</code>. Cada read e write avança a posição do número de bytes lidos ou escritos; o seek apenas reposiciona.`}; },done);
 }};

/* ---- cadeia na tabela de blocos */
DRILLS.fat={name:"Tabela geral de blocos",area:"arq",xp:15,desc:"Lista encadeada com tabela (FAT): siga a cadeia de um arquivo.",
 gen(){
   const blocks=shuffle([...Array(16).keys()].slice(2)); const la=rnd(3,5), lb=rnd(2,4);
   const A=blocks.slice(0,la), B=blocks.slice(la,la+lb); const next={};
   [A,B].forEach(ch=>ch.forEach((b,i)=>next[b]= i<ch.length-1? ch[i+1] : -1));
   const ask=pick(["arq1","arq2"]);
   return {A,B,next,ask};
 },
 render(p,box,done){
   box.append(h("p",{class:"prompt"},"Diretório: ",h("code",{},"arq1"),` começa no bloco ${p.A[0]}; `,h("code",{},"arq2"),` começa no bloco ${p.B[0]}. Na tabela, −1 marca o fim. Quais blocos formam `,h("b",{},p.ask),", em ordem?"));
   const keys=Object.keys(p.next).map(Number).sort((a,b)=>a-b);
   box.append(h("div",{class:"tblwrap"},h("table",{class:"t"},h("tr",{},h("th",{},"Bloco"),...keys.map(k=>h("th",{},k))),h("tr",{},h("th",{},"Próximo"),...keys.map(k=>h("td",{},p.next[k]))))));
   const f=field("Blocos separados por vírgula","f-ch"); box.append(f.el);
   checkBtn(box,()=>{ const ch=p.ask==="arq1"?p.A:p.B; const got=f.input.value.split(/[^0-9]+/).filter(Boolean).map(Number); const ok=got.join(",")===ch.join(","); mark(f.input,ok);
     return {frac:ok?1:0, exp:`${p.ask}: <b>${ch.join(" → ")}</b> → fim. A entrada do diretório guarda só o primeiro bloco; o resto vem da tabela, que fica toda em memória (por isso o acesso aleatório não precisa ler os blocos anteriores no disco).`}; },done);
 }};

/* ---- i-nodo */
DRILLS.inode={name:"Bloco via i-nodo",area:"arq",xp:20,desc:"Byte do arquivo → bloco de disco, com diretos e indireto simples.",
 gen(){
   const used=shuffle([...Array(90).keys()].map(x=>x+10)); const direct=used.slice(0,10); const ind=used[10]; const indList=used.slice(11,17);
   const L=pick([rnd(0,9),rnd(0,9),rnd(10,15)]); const off=L*1024+rnd(0,1023);
   return {direct,ind,indList,L,off};
 },
 render(p,box,done){
   box.append(h("p",{class:"prompt"},"Blocos de 1 KB (1024 bytes). O i-nodo tem 10 endereços diretos e um indireto simples. Em qual bloco do disco está o byte ",h("b",{},p.off)," do arquivo?"));
   box.append(h("div",{class:"tblwrap"},h("table",{class:"t"},h("tr",{},h("th",{},"i-nodo"),...p.direct.map((_,i)=>h("th",{},"d"+i)),h("th",{},"ind. simples")),h("tr",{},h("td",{},"blocos"),...p.direct.map(b=>h("td",{},b)),h("td",{},p.ind)))));
   box.append(h("p",{class:"mono muted"},`Bloco ${p.ind} (indireto) contém: ${p.indList.join(", ")}, …`));
   const fL=field("Bloco lógico do arquivo (byte ÷ 1024)","i-l"), fB=field("Bloco do disco","i-b");
   box.append(h("div",{class:"fields"},fL.el,fB.el));
   checkBtn(box,()=>{ const disk = p.L<10? p.direct[p.L] : p.indList[p.L-10]; const o1=+fL.input.value===p.L, o2=+fB.input.value===disk; mark(fL.input,o1); mark(fB.input,o2);
     const exp = `${p.off} ÷ 1024 = bloco lógico <b>${p.L}</b>. ` + (p.L<10 ? `É um dos 10 diretos: posição d${p.L} do i-nodo → bloco <b>${disk}</b>.` : `Passou dos 10 diretos: entrada ${p.L-10} do bloco indireto ${p.ind} → bloco <b>${disk}</b>. Esse acesso custa uma leitura a mais (o bloco indireto).`);
     return {frac:([o1,o2].filter(Boolean).length)/2, exp}; },done);
 }};

/* ---- perguntas de conceito */
DRILLS.quiz={name:"Perguntas de conceito",area:"all",xp:10,desc:"Múltipla escolha com o vocabulário dos slides.",
 gen(area){ const pool=QUIZ.filter(q=>!area||area==="all"||q.a===area); const q=pick(pool); return {q, order:shuffle(q.o.map((_,i)=>i))}; },
 render(p,box,done){
   box.append(h("div",{class:"row"},h("span",{class:"chip "+p.q.a},AREA_LABEL[p.q.a])), h("p",{class:"prompt"},p.q.q));
   const opts=h("div",{class:"opts"}); let ans=false;
   p.order.forEach(i=>{ const b=h("button",{class:"opt"},p.q.o[i]); b.addEventListener("click",()=>{ if(ans) return; ans=true; const ok=i===p.q.c; b.classList.add(ok?"right":"wrong"); opts.querySelectorAll(".opt").forEach((x,k)=>{ if(p.order[k]===p.q.c) x.classList.add("right"); x.disabled=true; }); showResult(box,{frac:ok?1:0,exp:p.q.e},done); }); opts.append(b); });
   box.append(opts);
 }};

/* ============================================================ aulas (teoria antes do exercício) */
const P_=(html)=>h("p",{class:"explain",style:"margin:0",html});
const STEPS=(arr)=>h("ol",{class:"steps"},...arr.map(s=>h("li",{html:s})));
const TBL=(head,rows)=>h("div",{class:"tblwrap"},h("table",{class:"t"},h("tr",{},...head.map(x=>h("th",{},x))),...rows.map(r=>h("tr",{},...r.map(c=>h("td",{html:String(c)}))))));
const SUB=(t)=>h("h3",{class:"lsub"},t);
const NOTE=(html)=>h("div",{class:"lnote",html});
function substLessonTable(refs,nf,alg){
  const key=alg==="Ótimo"?"OPT":alg; const st=simulate(refs,nf,key);
  const rows=[h("tr",{},h("th",{},"ref"),...st.map(s=>h("th",{},s.p))),h("tr",{},h("th",{},"falta"),...st.map(s=>h("td",{class:s.fault?"f":""},s.fault?"P":"—")))];
  if(alg==="Ótimo") rows.push(h("tr",{},h("th",{},""),...st.map(s=>h("td",{},s.fault?"("+s.mem.slice().sort((a,b)=>a-b).join(",")+")":""))));
  else for(let r=0;r<nf;r++) rows.push(h("tr",{},h("th",{},""),...st.map(s=>{ if(alg==="FIFO"&&!s.fault) return h("td",{},""); return h("td",{},s.mem.slice().reverse()[r]??""); })));
  return {el:h("div",{class:"tblwrap"},h("table",{class:"t"},...rows)), faults:st.filter(s=>s.fault).length};
}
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
let forceLesson=null;
function mountLesson(lid,target,force){
  const seen=!!(S.lessons&&S.lessons[lid]);
  const lp=lessonPanel(lid,()=>{ lp.hidden=true; target.hidden=false; toggle.hidden=false; target.scrollIntoView({block:"start"}); });
  const toggle=h("button",{class:"btn ghost"},"Rever a aula");
  toggle.addEventListener("click",()=>{ lp.hidden=false; target.hidden=true; toggle.hidden=true; lp.scrollIntoView({block:"start"}); });
  if(seen && !force){ lp.hidden=true; } else { target.hidden=true; toggle.hidden=true; }
  return [h("div",{class:"row"},toggle), lp];
}
function areaLessonRow(kind){
  const row=h("div",{class:"row"},h("span",{class:"muted"},"Aulas de teoria:"));
  ["mem","arq","es"].forEach(a=>{ const b=h("button",{class:"btn ghost"},"Aula de "+AREA_LABEL[a]+(S.lessons&&S.lessons["area-"+a]?" ✓":"")); b.addEventListener("click",()=>{ if(kind==="cards") cardArea=a; else quizArea=a; forceLesson="area-"+a; render(); }); row.append(b); });
  return row;
}
function lessonPanel(id,onStart){
  const L=LESSONS[id]; if(!L) return null;
  const seen=!!(S.lessons&&S.lessons[id]);
  const content=h("div",{class:"stack"},...L.body());
  const panel=h("section",{class:"lesson"},h("div",{class:"row",style:"justify-content:space-between"},h("div",{class:"stack",style:"gap:2px"},h("span",{class:"eyebrow"},"Aula"),h("h2",{},L.t)),seen?h("span",{class:"chip arq"},"vista"):h("span",{class:"chip"},"+15 XP ao terminar")),content);
  const go=h("button",{class:"btn primary"},seen?"Fechar aula":"Entendi, ir para o exercício");
  go.addEventListener("click",()=>{ if(!S.lessons) S.lessons={}; if(!S.lessons[id]){ S.lessons[id]=todayISO(); if(!(S.lessonsXP&&S.lessonsXP[id])) addXP(15,"aula concluída"); else save(); } onStart(); });
  panel.append(h("div",{class:"row"},go));
  return panel;
}

/* ============================================================ helpers de UI de exercício */
function field(label,id){ const input=h("input",{id,inputmode:"text",autocomplete:"off"}); return {input, el:h("div",{class:"field"},h("label",{for:id},label),input)}; }
function mark(input,ok){ input.classList.remove("okf","badf"); input.classList.add(ok?"okf":"badf"); input.readOnly=true; }
function checkBtn(box,fn,done){ const b=h("button",{class:"btn primary"},"Conferir"); b.addEventListener("click",()=>{ b.remove(); const r=fn(); showResult(box,r,done); }); box.append(h("div",{class:"row"},b)); }
function showResult(box,r,done){
  const cls = r.frac>=1?"ok": r.frac>0?"part":"bad";
  const title = r.frac>=1?"Certo":r.frac>0?`Parcial · ${Math.round(r.frac*100)}%`:"Errado";
  const fb=h("div",{class:"feedback "+cls,role:"status"},h("h3",{},title),h("div",{class:"explain",html:r.exp}));
  if(r.extra) fb.append(r.extra);
  box.append(fb); done(r.frac);
}

/* ============================================================ roteamento */
const view=$("#view");
let current=null;
function route(){
  const r=(location.hash||"#hoje").slice(1);
  document.querySelectorAll("nav.tabs a").forEach(a=>a.setAttribute("aria-current", (r===a.dataset.r || (r.startsWith("treino-")&&a.dataset.r==="treinos"))?"page":"false"));
  current=r; render();
}
window.addEventListener("hashchange",route);
function render(){
  renderStatus(); view.replaceChildren();
  const r=current||"hoje";
  if(r==="hoje") viewHoje();
  else if(r==="treinos") viewTreinos();
  else if(r.startsWith("treino-")) viewDrill(r.slice(7));
  else if(r==="cartas") viewCartas();
  else if(r==="simulado") viewSimulado();
  else if(r==="conquistas") viewConquistas();
  else viewHoje();
  window.scrollTo({top:0});
}

/* ---- Missões */
let selDay=null;
function daysLeft(){ const e=examDate(); if(!e) return null; const t=new Date(todayISO()+"T12:00:00"), p=new Date(e+"T12:00:00"); return Math.round((p-t)/86400000); }
function dateField(){
  const inp=h("input",{type:"date",id:"examDate",value:examDate()||""});
  inp.addEventListener("change",()=>{ S.prefs=S.prefs||{}; S.prefs.examDate=inp.value; selDay=null; save(); render(); });
  return h("label",{class:"row",style:"gap:8px;font-size:.9rem"},h("span",{class:"muted"},"Data da prova:"),inp);
}
function viewHoje(){
  const tm=todayMission(); const m=MISSIONS.find(x=>x.id===selDay)||tm;
  const dl=daysLeft();
  const head=h("section",{class:"panel"},h("div",{class:"hero-line"},
    h("div",{class:"stack",style:"gap:6px"},h("span",{class:"eyebrow"},examDate()?"P3 · "+fmtDay(examDate()):"P3 · defina a data da prova"),h("h2",{},dl==null?"Plano de 5 dias até a prova":dl>0?"Plano até a prova":dl===0?"É hoje. Aquecimento e revisão.":"Prova feita"),dateField(),h("p",{class:"muted",style:"margin:0;max-width:60ch"},"Uma missão por dia. Cada tarefa conta quando você acerta ou revisa, e a missão completa vale 100 XP. Dá para adiantar ou recuperar dias.")),
    dl==null?null:h("div",{class:"count"},dl>0?String(dl):"0",h("small",{},dl===1?"dia para a prova":"dias para a prova"))));
  const days=h("div",{class:"days",role:"group","aria-label":"Dias"});
  MISSIONS.forEach(x=>{ const b=h("button",{class:"day"+(S.mdone[x.id]?" done":""),"aria-pressed":x===m?"true":"false"},h("small",{},x.label+(missionDate(x)?" · "+fmtDay(missionDate(x)).slice(4):"")+(missionDate(x)===todayISO()?" · hoje":"")),h("b",{},x.title)); b.addEventListener("click",()=>{selDay=x.id; render();}); days.append(b); });
  const tasks=h("div",{});
  m.tasks.forEach(([k,n,label])=>{
    const v=Math.min(prog(m.id,k),n); const done=v>=n;
    const go=h("button",{class:"btn"+(done?" ghost":" primary")},done?"Repetir":"Jogar");
    go.addEventListener("click",()=>startTask(k));
    tasks.append(h("div",{class:"task"+(done?" done":"")},h("span",{class:"box","aria-hidden":"true"},done?"✓":""),
      h("div",{},h("div",{class:"t-name"},label),h("div",{class:"mini"},h("i",{style:`width:${v/n*100}%`}))),
      h("div",{class:"row",style:"gap:10px"},h("span",{class:"meter"},`${v}/${n}`),go)));
  });
  const mp=h("section",{class:"panel stack"},h("div",{class:"row",style:"justify-content:space-between"},h("h2",{},m.title),S.mdone[m.id]?h("span",{class:"chip arq"},"missão cumprida"):h("span",{class:"chip"},"+100 XP ao concluir")),tasks);
  view.append(head, h("section",{class:"stack"},h("span",{class:"eyebrow"},"Missões"),days), mp, weakPanel(), h("p",{class:"muted",style:"margin:0;font-size:.88rem"},"Quer recomeçar algo? ",h("a",{href:"#conquistas",style:"color:var(--accent)",onclick:()=>setTimeout(()=>document.getElementById("recomecar")?.scrollIntoView({block:"start"}),60)},"Opções de recomeçar")," ficam no fim da aba Conquistas."));
}
function startTask(k){
  if(k.startsWith("quiz:")){ quizArea=k.slice(5); location.hash="#treino-quiz"; return; }
  if(k.startsWith("cartas:")){ cardArea=k.slice(7)==="any"?"all":k.slice(7); location.hash="#cartas"; return; }
  if(k==="simulado"){ location.hash="#simulado"; return; }
  location.hash="#treino-"+k;
}
function weakPanel(){
  const items=Object.entries(DRILLS).filter(([id])=>id!=="quiz").map(([id,d])=>{ const st=S.stats[id]; return {id,d,acc: st&&st.n? st.ok/st.n : null, n: st?st.n:0}; });
  const tried=items.filter(x=>x.n>0).sort((a,b)=>a.acc-b.acc);
  const body = tried.length ? tried.slice(0,3).map(x=>h("button",{class:"drill",onclick:()=>location.hash="#treino-"+x.id},h("div",{class:"top"},h("b",{},x.d.name),h("span",{class:"acc"},`${Math.round(x.acc*100)}% em ${x.n}`)),h("span",{class:"muted"},"Treinar de novo"))) : [h("p",{class:"muted",style:"margin:0"},"Quando você fizer alguns treinos, os três com menor acerto aparecem aqui.")];
  return h("section",{class:"stack"},h("span",{class:"eyebrow"},"Pontos fracos"),h("div",{class:"grid2"},...body));
}

/* ---- Treinos */
let quizArea="all";
function viewTreinos(){
  const groups={mem:[],arq:[],es:[],all:[]};
  Object.entries(DRILLS).forEach(([id,d])=>groups[d.area].push([id,d]));
  view.append(h("section",{class:"stack"},h("h2",{},"Treinos"),h("p",{class:"muted",style:"margin:0;max-width:62ch"},"Cada treino gera um exercício novo a cada rodada, no formato das listas de exercícios. Acerto total vale o XP inteiro e acerto parcial vale uma parte.")));
  for(const a of ["mem","arq","es","all"]){
    if(!groups[a].length) continue;
    const g=h("div",{class:"grid2"});
    groups[a].forEach(([id,d])=>{ const st=S.stats[id]; const acc= st&&st.n? `${Math.round(st.ok/st.n*100)}% de acerto · ${st.n} feitos` : "ainda não feito";
      g.append(h("button",{class:"drill",onclick:()=>{ if(id==="quiz") quizArea="all"; location.hash="#treino-"+id; }},h("div",{class:"top"},h("h3",{},d.name),h("span",{class:"chip "+(a==="all"?"":a)},`+${d.xp} XP`)),h("span",{class:"muted"},d.desc),h("span",{class:"acc"},acc))); });
    view.append(h("section",{class:"stack"},h("span",{class:"eyebrow"},a==="all"?"Todos os temas":AREA_LABEL[a]),g));
  }
}
function viewDrill(id){
  const d=DRILLS[id]; if(!d){ location.hash="#treinos"; return; }
  const frame=h("section",{class:"frame"}); const body=h("div",{class:"frame-body"});
  const back=h("a",{href:"#treinos",class:"mono",style:"color:var(--accent);text-decoration:none;font-size:.85rem"},"← treinos");
  let areaSel=null;
  if(id==="quiz"){ areaSel=h("div",{class:"seg"}); ["all","mem","arq","es"].forEach(a=>{ const b=h("button",{"aria-pressed":quizArea===a?"true":"false"},a==="all"?"Todos":AREA_LABEL[a]); b.addEventListener("click",()=>{quizArea=a; render();}); areaSel.append(b); }); }
  frame.append(h("div",{class:"frame-head"},h("div",{class:"row"},h("h2",{},d.name),d.area!=="all"&&h("span",{class:"chip "+d.area},AREA_LABEL[d.area])),areaSel||h("span",{class:"mono muted"},`+${d.xp} XP`)));
  if(id==="disco"){
    const f=diskFilter(); const seg=h("div",{class:"seg",role:"group","aria-label":"Algoritmos"});
    const allBtn=h("button",{"aria-pressed":f.length===0?"true":"false"},"Todos"); allBtn.addEventListener("click",()=>{ S.prefs=S.prefs||{}; S.prefs.disco=[]; save(); render(); }); seg.append(allBtn);
    DISK_ALGS.forEach(a=>{ const st=S.stats["disco:"+a]; const acc=st&&st.n?` · ${Math.round(st.ok/st.n*100)}%`:""; const on=f.includes(a);
      const b=h("button",{"aria-pressed":on?"true":"false",title:st&&st.n?`${st.ok} de ${st.n} certos`:"ainda não feito"},a+acc);
      b.addEventListener("click",()=>{ S.prefs=S.prefs||{}; let cur=diskFilter(); cur = on ? cur.filter(x=>x!==a) : [...cur,a]; S.prefs.disco=cur; save(); render(); });
      seg.append(b); });
    frame.append(h("div",{class:"frame-filter"},h("span",{class:"muted",style:"font-size:.85rem"},f.length?"Treinando só os selecionados. Toque para incluir ou tirar:":"Filtrar algoritmos (o % é o seu acerto em cada um):"),seg));
  }
  frame.append(body);
  view.append(back);
  const lid = id==="quiz" ? (quizArea!=="all" ? "area-"+quizArea : null) : (LESSONS[id]?id:null);
  if(lid) view.append(...mountLesson(lid, frame, forceLesson===lid));
  if(id==="quiz") view.append(areaLessonRow("quiz"));
  forceLesson=null;
  view.append(frame);
  const next=h("button",{class:"btn primary"},"Próximo exercício");
  function round(){
    body.replaceChildren();
    const p=d.gen(id==="quiz"?quizArea:id==="disco"?"filtro":undefined);
    d.render(p,body,(frac)=>{
      const ok=frac>=1;
      record(id,ok,frac);
      if(id==="disco"){ const k="disco:"+p.alg; const s2=S.stats[k]||(S.stats[k]={n:0,ok:0,run:0,bestRun:0}); s2.n++; if(ok) s2.ok++; }
      const gain=Math.round(d.xp*frac);
      if(id==="quiz"){ if(ok) credit(["quiz:"+p.q.a,"quiz:any"]); }
      else if(ok) credit([id]);
      const st=S.stats[id];
      addXP(gain + (st.run>0 && st.run%5===0 ? 25 : 0), st.run>0 && st.run%5===0 ? `· ${st.run} seguidos neste treino (+25)` : "");
      body.append(h("div",{class:"row"},next));
    });
  }
  next.addEventListener("click",round);
  round();
}

/* ---- Cartas (Leitner) */
let cardArea="all", cardQueue=[], cardIdx=0, flipped=false;
function cardBox(id){ return S.cards[id]?.b||0; }
function buildQueue(){
  const pool=CARDS.filter(c=>cardArea==="all"||c.a===cardArea);
  cardQueue = shuffle(pool).sort((a,b)=>cardBox(a.id)-cardBox(b.id));
  cardIdx=0; flipped=false;
}
function viewCartas(){
  if(!cardQueue.length || cardQueue._area!==cardArea){ buildQueue(); cardQueue._area=cardArea; }
  const pool=CARDS.filter(c=>cardArea==="all"||c.a===cardArea);
  const counts=[0,1,2,3].map(b=>pool.filter(c=>cardBox(c.id)===b).length);
  const sel=h("div",{class:"seg"}); ["all","mem","arq","es"].forEach(a=>{ const b=h("button",{"aria-pressed":cardArea===a?"true":"false"},a==="all"?"Todas":AREA_LABEL[a]); b.addEventListener("click",()=>{cardArea=a; render();}); sel.append(b); });
  const boxes=h("div",{class:"boxes"},...["Nova","Revisar","Quase","Sei de cor"].map((l,i)=>h("div",{class:"stat"},h("span",{class:"eyebrow"},l),h("b",{},counts[i]))));
  const c=cardQueue[cardIdx % cardQueue.length];
  const card=h("div",{class:"card"},h("div",{class:"row",style:"justify-content:space-between"},h("span",{class:"chip "+c.a},AREA_LABEL[c.a]),h("span",{class:"mono muted"},`caixa ${cardBox(c.id)} · ${cardIdx%cardQueue.length+1}/${cardQueue.length}`)),h("div",{class:"q"},c.q));
  const ctr=h("div",{class:"row"});
  if(!flipped){ card.append(h("p",{class:"muted",style:"margin:0"},"Responda em voz alta ou no papel, como escreveria na prova. Depois vire a carta.")); const b=h("button",{class:"btn primary"},"Virar carta"); b.addEventListener("click",()=>{flipped=true; render();}); ctr.append(b); }
  else {
    card.append(h("div",{class:"a"},c.r));
    [["Não sabia",-9,"bad"],["Mais ou menos",0,"part"],["Sabia",1,"ok"]].forEach(([l,dv])=>{ const b=h("button",{class:"btn"+(dv===1?" primary":"")},l); b.addEventListener("click",()=>{
      const cur=cardBox(c.id); const nb = dv<0?0 : dv===0? Math.min(cur,1)||1 : Math.min(3,cur+1);
      S.cards[c.id]={b:nb,t:Date.now()}; record("cartas",dv===1,dv===1?1:dv===0?0.5:0);
      credit(["cartas:"+c.a,"cartas:any"]);
      addXP(dv===1?8:5,"carta revisada");
      cardIdx++; flipped=false; if(cardIdx>=cardQueue.length){ buildQueue(); cardQueue._area=cardArea; }
      render(); }); ctr.append(b); });
  }
  const sec=h("section",{class:"stack"},h("div",{class:"row",style:"justify-content:space-between"},h("h2",{},"Cartas de resposta de prova"),sel),h("p",{class:"muted",style:"margin:0;max-width:62ch"},"Cartas que você não sabe voltam para o início da fila; as que sabe sobem de caixa e aparecem menos."),boxes,card,ctr);
  const lidC = cardArea!=="all" ? "area-"+cardArea : null;
  if(lidC) view.append(...mountLesson(lidC, sec, forceLesson===lidC));
  view.append(areaLessonRow("cards"));
  forceLesson=null;
  view.append(sec);
}

/* ---- Simulado */
let sim=null;
const SIM_PLAN=[["multi",1],["subst",2],["disco",2],["vitima",1.5],["niveis",1.5],["quiz",0.5],["quiz",0.5],["quiz",0.5],["quiz",0.5]];
function viewSimulado(){
  if(!sim){
    const best=S.best.simulado;
    view.append(h("section",{class:"panel stack"},h("span",{class:"eyebrow"},"Chefão"),h("h2",{},"Simulado da P3"),
      h("p",{class:"muted",style:"margin:0;max-width:62ch"},"9 questões em sequência: tabela de 2 níveis (1), FIFO/LRU (2), braço do disco (2), vítima da substituição (1,5), níveis de E/S (1,5) e 4 conceitos (0,5 cada). Nota de 0 a 10, XP = nota × 20."),
      best!=null? h("p",{style:"margin:0"},"Sua melhor nota: ",h("b",{class:"mono"},best.toFixed(1))) : null,
      h("div",{class:"row"},h("button",{class:"btn primary",onclick:()=>{ sim={i:0,score:0,parts:[],t0:Date.now()}; render(); }},"Começar simulado"))));
    return;
  }
  if(sim.i>=SIM_PLAN.length){
    const nota=Math.round(sim.score*10)/10; const mins=Math.round((Date.now()-sim.t0)/60000);
    const prev=S.best.simulado; if(prev==null||nota>prev) S.best.simulado=nota;
    S.simDone=(S.simDone||0)+1; record("simulado", nota>=6, nota/10); credit(["simulado"]);
    addXP(Math.round(nota*20),"simulado");
    const tbl=h("table",{class:"t"},h("tr",{},h("th",{},"Questão"),h("th",{},"Peso"),h("th",{},"Pontos")),...sim.parts.map(x=>h("tr",{},h("td",{style:"text-align:left"},x.n),h("td",{},x.w),h("td",{},x.p.toFixed(2)))));
    view.append(h("section",{class:"panel stack"},h("span",{class:"eyebrow"},"Resultado"),h("div",{class:"score"},nota.toFixed(1)),h("p",{class:"muted",style:"margin:0"},`em ${mins} min · melhor nota ${S.best.simulado.toFixed(1)}`),h("div",{class:"tblwrap"},tbl),h("div",{class:"row"},h("button",{class:"btn primary",onclick:()=>{sim=null; render();}},"Fechar"),h("button",{class:"btn",onclick:()=>{ sim={i:0,score:0,parts:[],t0:Date.now()}; render(); }},"Fazer outro"))));
    sim.i=-1; sim=null; return;
  }
  const [id,w]=SIM_PLAN[sim.i]; const d=DRILLS[id];
  const frame=h("section",{class:"frame"}); const body=h("div",{class:"frame-body"});
  frame.append(h("div",{class:"frame-head"},h("h2",{},`Questão ${sim.i+1} de ${SIM_PLAN.length}`),h("span",{class:"mono muted"},`${d.name} · vale ${w}`)),body);
  view.append(frame);
  const p=d.gen(id==="quiz"?"all":undefined);
  d.render(p,body,(frac)=>{ sim.score+=w*frac; sim.parts.push({n:d.name,w,p:w*frac}); record(id,frac>=1,frac);
    const nx=h("button",{class:"btn primary"},sim.i+1<SIM_PLAN.length?"Próxima questão":"Ver nota"); nx.addEventListener("click",()=>{ sim.i++; render(); }); body.append(h("div",{class:"row"},nx)); save(); });
}

/* ---- Conquistas */
const BADGES=[
 {id:"first",n:"Primeiro trap",d:"Faça o primeiro exercício.",t:()=>S.log.length>0},
 {id:"run5",n:"Sem page fault",d:"Acerte 5 exercícios seguidos, de qualquer tipo.",t:()=>(S.streakRun||0)>=5},
 {id:"mmu",n:"MMU humana",d:"Acerte 5 traduções de endereço.",t:()=>(S.stats.trad?.ok||0)>=5},
 {id:"multi",n:"Dois níveis",d:"Acerte 5 tabelas de 2 níveis.",t:()=>(S.stats.multi?.ok||0)>=5},
 {id:"belady",n:"Belady aprovaria",d:"Acerte 8 simulações FIFO/LRU/Ótimo.",t:()=>(S.stats.subst?.ok||0)>=8},
 {id:"relogio",n:"Ponteiro afiado",d:"Acerte 6 escolhas de vítima.",t:()=>(S.stats.vitima?.ok||0)>=6},
 {id:"inode",n:"Indireto simples",d:"Acerte 4 blocos via i-nodo.",t:()=>(S.stats.inode?.ok||0)>=4},
 {id:"elev",n:"Ascensorista",d:"Acerte 8 filas do braço do disco.",t:()=>(S.stats.disco?.ok||0)>=8},
 {id:"camadas",n:"Camada certa",d:"Faça uma rodada perfeita de níveis de E/S.",t:()=>(S.stats.niveis?.ok||0)>=1},
 {id:"cartas",n:"Caixa 3",d:"Deixe 10 cartas em 'sei de cor'.",t:()=>Object.values(S.cards).filter(c=>c.b>=3).length>=10},
 {id:"cartas30",n:"Baralho completo",d:"Revise todas as 30 cartas ao menos uma vez.",t:()=>Object.keys(S.cards).length>=CARDS.length},
 {id:"seg",n:"Dia 1 cumprido",d:"Conclua a missão de paginação.",t:()=>!!S.mdone.seg},
 {id:"ter",n:"Dia 2 cumprido",d:"Conclua a missão de substituição.",t:()=>!!S.mdone.ter},
 {id:"qua",n:"Dia 3 cumprido",d:"Conclua a missão de arquivos.",t:()=>!!S.mdone.qua},
 {id:"qui",n:"Dia 4 cumprido",d:"Conclua a missão de E/S.",t:()=>!!S.mdone.qui},
 {id:"sim6",n:"Passou no simulado",d:"Tire 6 ou mais no simulado.",t:()=>(S.best.simulado||0)>=6},
 {id:"sim9",n:"Gabaritando",d:"Tire 9 ou mais no simulado.",t:()=>(S.best.simulado||0)>=9},
 {id:"streak3",n:"Três dias seguidos",d:"Estude 3 dias seguidos.",t:()=>streak()>=3},
 {id:"kernel",n:"Kernel da P3",d:"Chegue ao nível máximo.",t:()=>lvl()===LEVELS.length-1},
];
function checkBadges(){
  for(const b of BADGES){ if(!S.badges[b.id] && b.t()){ S.badges[b.id]=todayISO(); setTimeout(()=>toast(`Conquista: <b>${b.n}</b>`),1200); } }
}
function viewConquistas(){
  const got=BADGES.filter(b=>S.badges[b.id]).length;
  const log7={}; S.log.forEach(l=>{ log7[l.d]=(log7[l.d]||0)+1; });
  view.append(h("section",{class:"stack"},h("h2",{},"Conquistas"),h("p",{class:"muted",style:"margin:0"},`${got} de ${BADGES.length} desbloqueadas · ${S.log.length} atividades registradas`),
    h("div",{class:"badges"},...BADGES.map(b=>h("div",{class:"badge"+(S.badges[b.id]?"":" locked")},h("span",{class:"ic"},S.badges[b.id]?"desbloqueada · "+S.badges[b.id].slice(8,10)+"/"+S.badges[b.id].slice(5,7):"bloqueada"),h("b",{},b.n),h("span",{class:"muted"},b.d))))));
  const stat=h("div",{class:"tblwrap"},h("table",{class:"t"},h("tr",{},h("th",{style:"text-align:left"},"Treino"),h("th",{},"Feitos"),h("th",{},"Acertos"),h("th",{},"Melhor sequência")),
    ...Object.entries(DRILLS).map(([id,d])=>{ const s=S.stats[id]||{n:0,ok:0,bestRun:0}; return h("tr",{},h("td",{style:"text-align:left"},d.name),h("td",{},s.n),h("td",{},s.n?Math.round(s.ok/s.n*100)+"%":"—"),h("td",{},s.bestRun)); })));
  view.append(h("section",{class:"stack"},h("span",{class:"eyebrow"},"Desempenho por treino"),stat));
  view.append(resetPanel());
}
function armBtn(label,done,fn){
  const b=h("button",{class:"btn"},label);
  b.addEventListener("click",()=>{ if(b.dataset.arm){ fn(); save(); render(); toast(done); } else { b.dataset.arm=1; b.textContent="Toque de novo para confirmar"; b.classList.add("primary"); setTimeout(()=>{ delete b.dataset.arm; b.textContent=label; b.classList.remove("primary"); },3000); } });
  return b;
}
function resetPanel(){
  const opts=[
    ["Zerar as cartas","Todas as cartas voltaram para a caixa 0","Todas as cartas voltam a ser novas.",()=>{ S.cards={}; cardQueue=[]; }],
    ["Zerar as missões","Missões zeradas","Apaga o progresso das 5 missões (o XP ganho fica).",()=>{ S.mprog={}; S.mdone={}; }],
    ["Zerar as estatísticas dos treinos","Estatísticas zeradas","Acertos, sequências e pontos fracos começam do zero (o XP fica).",()=>{ S.stats={}; S.streakRun=0; }],
    ["Mostrar as aulas de novo","As aulas vão abrir antes de cada treino","Cada treino volta a abrir com a aula (sem XP repetido).",()=>{ S.lessonsXP=Object.assign({},S.lessonsXP||{},S.lessons||{}); S.lessons={}; }],
    ["Zerar tudo","Progresso zerado","XP, nível, missões, cartas, conquistas, simulado e aulas. Não dá para desfazer.",()=>{ const pr=S.prefs; S=blank(); if(pr) S.prefs=pr; cardQueue=[]; sim=null; }],
  ];
  return h("section",{class:"panel stack",id:"recomecar"},h("span",{class:"eyebrow"},"Recomeçar"),h("p",{class:"muted",style:"margin:0"},"Cada botão pede um segundo toque para confirmar."),
    ...opts.map(([l,done,d,fn])=>h("div",{class:"task",style:"grid-template-columns:1fr auto"},h("div",{},h("b",{},l),h("div",{class:"muted",style:"font-size:.88rem"},d)),armBtn(l,done,fn))));
}

route();
