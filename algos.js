"use strict";
/* Funções puras da Campanha P3: cálculos, gabaritos e geradores de exercício.
   Nada aqui toca o DOM. Os geradores recebem `rand` (função que devolve [0,1)),
   o que permite sorteio reproduzível nos testes. No navegador tudo fica em
   window.P3; no Node, em module.exports. */
(function(){

/* ============================================================ sorteio */
// mulberry32: gerador de 32 bits, pequeno e suficiente para sortear exercícios.
function makeRng(seed){
  let a = seed >>> 0;
  return function(){
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rndWith = rand => (a,b) => a + Math.floor(rand()*(b-a+1));
const pickWith = rand => arr => arr[Math.floor(rand()*arr.length)];
const shuffleWith = rand => arr => { const a=arr.slice(); for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };

/* ============================================================ leitura de números */
const BIN_UNIT = {k:1, m:2, g:3, t:4};
/* Lê um número digitado pelo aluno. Aceita:
   - inteiros e decimais ("7", "1.5", "1,5"); ponto seguido de exatamente 3 dígitos
     é separador de milhar ("1.024" → 1024, "1.024,5" → 1024.5);
   - potência de 2 ("2^22");
   - unidades binárias, que valem 1024^n ("1K", "1 KB", "4 MB", "2 GB", "1 KiB");
   - bytes ("1024 bytes", "1024b");
   - unidades de tempo, devolvidas sem conversão ("20 ms", "1 µs", "3 s").
   Retorna NaN quando não reconhece. */
function parseNum(s){
  if(s==null) return NaN;
  s = String(s).trim().toLowerCase().replace(/\s+/g,"");
  s = s.replace(/bytes?$/,"");
  let mult = 1, m;
  if((m = s.match(/^(.*?)(ms|µs|μs|us|ns|s)$/)) && m[1]!=="") s = m[1];      // tempo: só o número
  else {
    s = s.replace(/b$/,"");
    if((m = s.match(/^(.*?)([kmgt])i?$/))){ s = m[1]; mult = 1024 ** BIN_UNIT[m[2]]; }
  }
  if(s==="") return NaN;
  if((m = s.match(/^2\^(\d+)$/))) return 2 ** +m[1] * mult;
  if(/^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g,"");          // ponto de milhar
  s = s.replace(",",".");
  const v = Number(s);
  return v * mult;
}

/* ============================================================ soluções */
/* ---- tradução de endereço */
function translate({ps,table,va}){
  const page=Math.floor(va/ps), off=va%ps, frame=table[page];
  return {page, off, pa: frame==null ? null : frame*ps+off};
}

/* ---- tabela de 2 níveis: campos p1 | p2 | d com a, b e d bits */
function multi({a,b,d}){
  return {X:2**a, Y:2**b, pageSize:2**d, nExp:a+b};
}

/* ---- substituição de páginas. alg: "FIFO" | "LRU" | "OPT" */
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

/* ---- escolha da vítima. Os textos de `why` contêm HTML. */
function victimSolve(p){
  const R=p.rows;
  if(p.alg==="NRU"){ const cls=r=>2*r.R+r.M; const m=Math.min(...R.map(cls)); return {ok:R.filter(r=>cls(r)===m).map(r=>r.pg), why:`Menor classe não vazia: ${m} (R=${m>>1}, M=${m&1}). Qualquer página dessa classe pode sair (escolha aleatória).`}; }
  if(p.alg==="FIFO"){ const v=R.slice().sort((a,b)=>a.t-b.t)[0]; return {ok:[v.pg], why:`A página ${v.pg} foi carregada primeiro (t = ${v.t}). O FIFO ignora R e M.`}; }
  if(p.alg==="Segunda chance"){ const q=R.slice().sort((a,b)=>a.t-b.t); const passed=[]; for(const r of q){ if(r.R===0) return {ok:[r.pg], why:(passed.length?`${passed.join(", ")} têm R = 1: zera R e vai para o fim da fila. `:"")+`A página ${r.pg} é a mais antiga com R = 0.`}; passed.push(r.pg);} return {ok:[q[0].pg], why:"Todas têm R = 1: o algoritmo zera tudo, dá a volta e tira a mais antiga (vira FIFO)."}; }
  if(p.alg==="Relógio"){ const byPg=Object.fromEntries(R.map(r=>[r.pg,r])); const n=p.circle.length; const passed=[]; for(let k=0;k<n;k++){ const pg=p.circle[(p.ptr+k)%n]; if(byPg[pg].R===0) return {ok:[pg], why:(passed.length?`Ponteiro passa por ${passed.join(", ")} (R = 1 → zera). `:"")+`Página ${pg} tem R = 0: sai, e a nova entra no lugar dela.`}; passed.push(pg);} const pg=p.circle[p.ptr]; return {ok:[pg], why:"Todas têm R = 1: o ponteiro dá a volta zerando e tira a página onde começou."}; }
  if(p.alg==="NFU"){ const v=R.slice().sort((a,b)=>a.c-b.c)[0]; return {ok:[v.pg], why:`Menor contador: ${v.c} (página ${v.pg}).`}; }
  const v=R.slice().sort((a,b)=>a.ag.localeCompare(b.ag))[0]; return {ok:[v.pg], why:`Menor contador de aging (lido como binário): ${v.ag} (página ${v.pg}). Os bits da esquerda são os tiques mais recentes.`};
}

/* ---- braço do disco. path tem "|" onde há volta sem atender (não conta na distância).
   Pedido no cilindro da cabeça é atendido primeiro, com distância 0 (FCFS mantém a fila). */
function diskOrder(alg,head,dir,reqs,max){
  const up=reqs.filter(r=>r>head).sort((a,b)=>a-b), down=reqs.filter(r=>r<head).sort((a,b)=>b-a);
  const here=reqs.filter(r=>r===head);
  let order, path;
  if(alg==="FCFS"){ order=reqs.slice(); path=[head,...order]; }
  else if(alg==="SSTF"){ order=[]; let pos=head, left=reqs.slice(); while(left.length){ left.sort((a,b)=>Math.abs(a-pos)-Math.abs(b-pos)); const n=left.shift(); order.push(n); pos=n; } path=[head,...order]; }
  else {
    const first = [...here, ...(dir==="sobe"?up:down)], second = dir==="sobe"?down:up;
    const end = dir==="sobe"?max:0, otherEnd = dir==="sobe"?0:max;
    if(alg==="LOOK"){ order=[...first,...second]; path=[head,...order]; }
    else if(alg==="SCAN"){ order=[...first,...second]; path=[head,...first, ...(second.length?[end]:[]), ...second]; }
    else if(alg==="C-LOOK"){ const s2=second.slice().reverse(); order=[...first,...s2]; path=[head,...first,...(s2.length?["|",...s2]:[])]; }
    else { const s2=second.slice().reverse(); order=[...first,...s2]; path=[head,...first,...(s2.length?[end,"|",otherEnd]:[]),...s2]; }
  }
  let dist=0, prev=null;
  for(const x of path){ if(x==="|"){ prev=null; continue; } if(prev!=null) dist+=Math.abs(x-prev); prev=x; }
  return {order,path,dist};
}

/* ---- tempo de seek: cilindros × ms por cilindro, mais a retração se houver volta (C-SCAN, C-LOOK) */
function seekTime({alg,head,dir,reqs,max,msPerCyl,retractMs}){
  const s=diskOrder(alg,head,dir,reqs,max);
  return {path:s.path, cyl:s.dist, ms:s.dist*msPerCyl+(s.path.includes("|")?retractMs:0)};
}

/* ---- posição corrente */
function posRun(p){ let f=p.content.split(""), pos=0, lastRead="", trace=[];
  for(const o of p.ops){
    if(o[0]==="open"){ pos=0; trace.push("open → posição 0"); }
    else if(o[0]==="read"){ const s=f.slice(pos,pos+o[1]).join(""); lastRead=s; pos+=s.length; trace.push(`read ${o[1]} → buff = "${s}", posição ${pos}`); }
    else if(o[0]==="write"){ for(let k=0;k<o[1].length;k++){ f[pos+k]=o[1][k]; } pos+=o[1].length; trace.push(`write "${o[1]}" → posição ${pos}`); }
    else { pos=o[1]; trace.push(`seek ${o[1]} → posição ${pos}`); }
  }
  return {pos,lastRead,file:f.join(""),trace};
}

/* ---- cadeia na tabela geral de blocos: segue `next` a partir do bloco inicial até −1 */
function fatChain(p){
  const start=(p.ask==="arq1"?p.A:p.B)[0], chain=[], limit=Object.keys(p.next).length;
  for(let b=start; b!=null && b!==-1 && chain.length<=limit; b=p.next[b]) chain.push(b);
  return chain;
}

/* ---- i-nodo com 10 diretos e indireto simples, blocos de 1 KB */
function inodeBlock(p){
  const L=Math.floor(p.off/1024);
  return {L, disk: L<10 ? p.direct[L] : p.indList[L-10]};
}

/* ---- tamanho máximo de arquivo: diretos + indireto simples/duplo/triplo; n = endereços por bloco */
function inodeMax({block,addr,direct,levels}){
  const n=block/addr;
  const blocks=direct+n+(levels>=2?n**2:0)+(levels>=3?n**3:0);
  return {n,blocks,kb:blocks*block/1024};
}
/* campo em KB: número puro é KB; com unidade ("266 KB", "1 MB", "2048 bytes") parseNum devolve bytes, então volta para KB */
function parseKB(s){
  const v=parseNum(s);
  return /[a-z]/i.test(String(s==null?"":s)) ? v/1024 : v;
}
/* KB → texto em KB, MB ou GB (unidades binárias, 2 casas, vírgula decimal) */
function sizeLabel(kb){
  const f=x=>x.toFixed(2).replace(".",",");
  if(kb>=1024*1024) return f(kb/1024/1024)+" GB";
  if(kb>=1024) return f(kb/1024)+" MB";
  return kb+" KB";
}

/* ---- mapa de bits x lista de livres: 1 bit por bloco x blocos de lista com (bloco/endereço − 1) endereços úteis
   (a última posição de cada bloco de lista aponta para o próximo bloco da lista) */
function freeSpace({diskBytes,block,addr,free}){
  const total=diskBytes/block;
  const bitmapBlocks=Math.ceil(total/(8*block));
  const perBlock=block/addr-1;
  const listBlocks=Math.ceil(free/perBlock);
  const smaller=listBlocks===bitmapBlocks?"empate":(bitmapBlocks<listBlocks?"bitmap":"lista");
  return {total,bitmapBlocks,perBlock,listBlocks,smaller};
}

/* ---- clock e quantum: período = 1/frequência; quantum = oscilações × período.
   Com mhz em MHz, o período é 1/mhz µs, então ns = osc×1000/mhz, µs = osc/mhz e ms = osc/(1000×mhz). */
function clockQuantum({mhz,osc}){ return {ns:osc*1000/mhz, us:osc/mhz, ms:osc/(1000*mhz)}; }
/* valor do registrador de espera = quantum em µs × frequência em MHz (oscilações no quantum) */
function clockRegister({mhz,quantumUs}){ return quantumUs*mhz; }

/* ============================================================ geradores
   Cada um é (rand, ...args) → p, no formato que o render do treino espera. */
const GEN={};

GEN.trad=function(rand){
  const rnd=rndWith(rand), pick=pickWith(rand), shuffle=shuffleWith(rand);
  const ps=pick([1024,2048,4096]); const frames=shuffle([...Array(16).keys()]);
  const table=[]; const absent=new Set(shuffle([0,1,2,3,4,5]).slice(0,rnd(1,2)));
  for(let i=0;i<6;i++) table.push(absent.has(i)?null:frames[i]);
  const page = rand()<0.22 ? [...absent][0] : pick([0,1,2,3,4,5].filter(i=>!absent.has(i)));
  const off=rnd(1,ps-1); const va=page*ps+off;
  return {ps,table,page,off,va,pa: translate({ps,table,va}).pa};
};

GEN.multi=function(rand){
  const rnd=rndWith(rand), pick=pickWith(rand);
  const d=pick([10,11,12,13]); const a=rnd(6,10); const b=32-a-d; return {a,b,d};
};

GEN.subst=function(rand){
  const rnd=rndWith(rand), pick=pickWith(rand), shuffle=shuffleWith(rand);
  const nf=pick([3,3,4]); const alg=pick(["FIFO","FIFO","LRU","LRU","Ótimo"]);
  const n=rnd(10,12); const pages=shuffle([0,1,2,3,4,5,6,7]).slice(0,nf+2); const refs=[];
  for(let i=0;i<n;i++){ refs.push(i>0 && rand()<0.35 ? pick(refs.slice(-3)) : pick(pages)); }
  return {nf,alg,refs};
};

GEN.vitima=function(rand){
  const rnd=rndWith(rand), pick=pickWith(rand), shuffle=shuffleWith(rand);
  const alg=pick(["NRU","FIFO","Segunda chance","Relógio","NFU","Aging"]);
  const pages=shuffle([...Array(30).keys()]).slice(0,5);
  const load=shuffle([1,2,3,4,5]).map(x=>x*5+rnd(0,3));
  const rows=pages.map((pg,i)=>({pg,fr:i,R:rnd(0,1),M:rnd(0,1),t:load[i]}));
  // garantir pelo menos um R=0 na maioria das vezes, e unicidade onde importa
  if(rand()<0.85 && rows.every(r=>r.R)) rows[rnd(0,4)].R=0;
  const cnts=shuffle([3,12,47,150,980,2310,64,7,511,88]).slice(0,5); rows.forEach((r,i)=>r.c=cnts[i]);
  const ages=shuffle(["00010000","10000000","01100000","00100110","11000001","00000101","01010101","10110000"]).slice(0,5); rows.forEach((r,i)=>r.ag=ages[i]);
  const ptr=rnd(0,4); const circle=shuffle(rows.map(r=>r.pg));
  return {alg,rows,ptr,circle};
};

// sel: algoritmos escolhidos no filtro do treino; vazio = sorteio com os pesos padrão.
GEN.disco=function(rand,sel){
  const rnd=rndWith(rand), pick=pickWith(rand);
  sel = sel || [];
  for(;;){
    const alg = sel.length ? pick(sel) : pick(["FCFS","FCFS","SSTF","SSTF","SSTF","SCAN","SCAN","SCAN","C-LOOK","C-LOOK","C-LOOK","LOOK","C-SCAN"]);
    const head=rnd(30,170); const n=rnd(6,8); const set=new Set(); while(set.size<n){ const r=rnd(1,198); if(r!==head) set.add(r); }
    const reqs=[...set]; const dir=pick(["sobe","desce"]);
    if(alg==="SSTF"){ // evitar empates
      let pos=head, left=reqs.slice(), tie=false; while(left.length){ left.sort((a,b)=>Math.abs(a-pos)-Math.abs(b-pos)); if(left.length>1 && Math.abs(left[0]-pos)===Math.abs(left[1]-pos)) tie=true; pos=left.shift(); } if(tie) continue; }
    if(alg!=="FCFS"&&alg!=="SSTF"){ if(!reqs.some(r=>r>head)||!reqs.some(r=>r<head)) continue; }
    return {alg,head,reqs,dir,max:199};
  }
};

// Cilindros e ms inteiros; pedido pode cair na cabeça; SSTF sem empate.
GEN.seek=function(rand){
  const rnd=rndWith(rand), pick=pickWith(rand), shuffle=shuffleWith(rand);
  for(;;){
    const alg=pick(["FCFS","SSTF","SCAN","LOOK","C-SCAN","C-LOOK"]);
    const max=pick([44,99,199]), msPerCyl=pick([1,2,3,5,6]), retractMs=pick([10,18,20]);
    const head=rnd(Math.floor(max*0.2),Math.floor(max*0.8)); const n=rnd(5,7);
    const set=new Set(); if(rand()<0.3) set.add(head);
    while(set.size<n) set.add(rnd(0,max));
    const reqs=shuffle([...set]); const dir=pick(["sobe","desce"]);
    if(alg==="SSTF"){
      let pos=head, left=reqs.slice(), tie=false;
      while(left.length){ left.sort((a,b)=>Math.abs(a-pos)-Math.abs(b-pos)); if(left.length>1 && Math.abs(left[0]-pos)===Math.abs(left[1]-pos)) tie=true; pos=left.shift(); }
      if(tie) continue;
    }
    if(alg!=="FCFS"&&alg!=="SSTF"){ if(!reqs.some(r=>r>head)||!reqs.some(r=>r<head)) continue; }
    return {alg,head,dir,reqs,max,msPerCyl,retractMs};
  }
};

// block/addr sempre dá n inteiro; com bloco de 512 o total de blocos é par, então o KB é inteiro.
GEN.inodemax=function(rand){
  const pick=pickWith(rand);
  return {block:pick([512,1024,2048,4096]), addr:pick([2,4]), direct:pick([8,10,12]), levels:pick([1,2,3])};
};

// discos em potências de 2 e block em potência de 2: total e free inteiros; free ≥ 1 mesmo com fração pequena.
GEN.livres=function(rand){
  const pick=pickWith(rand);
  const diskBytes=pick([2**30,16*2**30,256*2**30,2**40]), block=pick([512,1024,4096]);
  const total=diskBytes/block;
  return {diskBytes, block, addr:4, free:Math.max(1,Math.round(total*pick([1,0.5,0.1,0.01,0.001])))};
};

// quantum: o resultado é inteiro ≥ 1 na unidade pedida (osc sai do valor alvo). ns só com mhz ≥ 50; ms só com mhz ≤ 100.
// registro: quantum em µs ou ms (inteiro) e valor = quantumUs × mhz, inteiro.
GEN.clock=function(rand){
  const rnd=rndWith(rand), pick=pickWith(rand);
  const mhz=pick([1,2,50,100,500,1000]), mode=pick(["disparo único","onda quadrada"]);
  if(rand()<0.5){
    const units=["µs"]; if(mhz>=50) units.push("ns"); if(mhz<=100) units.push("ms");
    const unit=pick(units); let osc;
    if(unit==="µs") osc=rnd(1,20)*mhz;
    else if(unit==="ms") osc=rnd(1,10)*mhz*1000;
    else { const g=(a,b)=>b?g(b,a%b):a, step=1000/g(1000,mhz); osc=rnd(1,Math.max(1,Math.floor(2000/step)))*step*mhz/1000; }
    return {kind:"quantum",mhz,osc,unit,mode};
  }
  const quantumUs=pick([10,50,100,500,1000,2000,10000,20000]);
  return {kind:"registro",mhz,quantumUs,unit:"registrador",mode};
};

GEN.pos=function(rand){
  const rnd=rndWith(rand), pick=pickWith(rand);
  const content="AbcdefghijKLMNOPQRST"; const ops=[["open"]]; let n=rnd(3,4);
  for(let i=0;i<n;i++){ const t=pick(["read","read","write","seek"]); if(t==="read") ops.push(["read",rnd(2,6)]); else if(t==="write") ops.push(["write",pick(["9","XY","7"])]); else ops.push(["seek",rnd(0,15)]); }
  if(!ops.some(o=>o[0]==="read")) ops.push(["read",rnd(2,5)]);
  return {content,ops};
};

GEN.fat=function(rand){
  const rnd=rndWith(rand), pick=pickWith(rand), shuffle=shuffleWith(rand);
  const blocks=shuffle([...Array(16).keys()].slice(2)); const la=rnd(3,5), lb=rnd(2,4);
  const A=blocks.slice(0,la), B=blocks.slice(la,la+lb); const next={};
  [A,B].forEach(ch=>ch.forEach((b,i)=>next[b]= i<ch.length-1? ch[i+1] : -1));
  const ask=pick(["arq1","arq2"]);
  return {A,B,next,ask};
};

GEN.inode=function(rand){
  const rnd=rndWith(rand), pick=pickWith(rand), shuffle=shuffleWith(rand);
  const used=shuffle([...Array(90).keys()].map(x=>x+10)); const direct=used.slice(0,10); const ind=used[10]; const indList=used.slice(11,17);
  const L=pick([rnd(0,9),rnd(0,9),rnd(10,15)]); const off=L*1024+rnd(0,1023);
  return {direct,ind,indList,L,off};
};

// tasks: pares [tarefa, nível]. Sem argumento, usa P3.LV_TASKS (quando o conteúdo já foi carregado).
GEN.niveis=function(rand,tasks){
  tasks = tasks || (globalThis.P3 && globalThis.P3.LV_TASKS);
  return {items:shuffleWith(rand)(tasks).slice(0,5)};
};

/* ============================================================ reportar erro */
const REPO_ISSUES="https://github.com/guilhermerm99/campanha-p3-so/issues/new";
const ISSUE_MAX=7000;
function encodeParams(obj){
  const bytes=new TextEncoder().encode(JSON.stringify(obj));
  let bin=""; for(let i=0;i<bytes.length;i++) bin+=String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
function decodeParams(s){
  try{
    if(typeof s!=="string"||!s) return null;
    const b64=s.replace(/-/g,"+").replace(/_/g,"/");
    const bin=atob(b64+"=".repeat((4-b64.length%4)%4));
    const bytes=Uint8Array.from(bin,c=>c.charCodeAt(0));
    const o=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
    return o&&typeof o==="object"&&!Array.isArray(o)?o:null;
  }catch(e){ return null; }
}
function issueUrl({where,params,answer,expected,link}){
  const cut=(t,n)=>t.length>n?t.slice(0,Math.max(0,n))+" (cortado)":t;
  const str=v=>v==null?"":typeof v==="string"?v:JSON.stringify(v);
  const w=String(where==null?"":where);
  const build=(pn,an)=>{
    const lines=[];
    if(link) lines.push("Reproduzir: "+link);
    const ps=str(params); if(ps) lines.push("Parâmetros: "+cut(ps,pn));
    if(str(answer)) lines.push("Resposta do aluno: "+cut(str(answer),an));
    if(str(expected)) lines.push("Resposta esperada: "+cut(str(expected),an));
    const q=new URLSearchParams({template:"erro-no-conteudo.yml",title:"Erro em "+w,onde:w,detalhes:lines.join("\n")});
    return REPO_ISSUES+"?"+q.toString().replace(/\+/g,"%20");
  };
  let pn=str(params).length, an=Math.max(str(answer).length,str(expected).length);
  let url=build(pn,an);
  while(url.length>ISSUE_MAX&&(pn>0||an>0)){
    if(pn>0) pn=Math.floor(pn/2); else an=Math.floor(an/2);
    url=build(pn,an);
  }
  if(url.length>ISSUE_MAX&&link){ link=null; url=build(0,0); }
  return url;
}

/* Validação estrutural dos parâmetros vindos do link: mesmas chaves, mesmos tipos,
   números finitos, strings curtas e sem caracteres de HTML. */
const SAFE_STR=/^[^<>&"]{0,200}$/;
const MAX_ARR=64, MAX_NUM=1e15;
const kindOf=v=>v===null?"null":Array.isArray(v)?"array":typeof v;
function safePrim(v){
  if(typeof v==="number") return Number.isFinite(v)&&Math.abs(v)<=MAX_NUM;
  if(typeof v==="string") return SAFE_STR.test(v);
  return typeof v==="boolean"||v===null;
}
function sameShape(c,ref){
  const k=kindOf(c); if(k!==kindOf(ref)) return false;
  if(k==="number"||k==="string"||k==="boolean"||k==="null") return safePrim(c);
  if(k==="array"){
    if(c.length>MAX_ARR) return false;
    const kinds=new Set(ref.map(kindOf));
    return c.every(e=>{
      const ek=kindOf(e); if(ref.length&&!kinds.has(ek)) return false;
      if(ek==="object") return ref.some(r=>kindOf(r)==="object"&&sameShape(e,r));
      if(ek==="array") return e.length<=MAX_ARR&&e.every(x=>kindOf(x)!=="object"&&kindOf(x)!=="array"&&safePrim(x));
      return safePrim(e);
    });
  }
  if(k==="object"){
    const ck=Object.keys(c), rk=Object.keys(ref);
    if(ck.length>MAX_ARR*2) return false;
    // mapa de índices inteiros (ex.: tabela FAT): chaves livres, valores com o mesmo formato
    if(rk.length&&rk.every(x=>/^\d+$/.test(x))){
      const rv=ref[rk[0]];
      return ck.every(x=>/^\d{1,6}$/.test(x)&&sameShape(c[x],rv));
    }
    if(ck.length!==rk.length||!rk.every(x=>Object.prototype.hasOwnProperty.call(c,x))) return false;
    return rk.every(x=>sameShape(c[x],ref[x]));
  }
  return false;
}
/* Aceita se tiver a forma de algum p que o gerador produz; as chaves em enums
   (strings de um conjunto fechado) também precisam ter um valor que o gerador produz. */
function matchesGen(gen,cand,opts){
  opts=opts||{}; const n=opts.n||400, enums=opts.enums||[];
  const refs=[]; for(let i=0;i<n;i++) refs.push(gen());
  if(!refs.some(r=>sameShape(cand,r))) return false;
  // faixas: cada número (e cada comprimento) cabe no que o gerador produz, com folga de 2x no teto; campo sempre positivo não aceita 0 (piso min/2, no máximo 1)
  const num={}, len={};
  const walk=(v,path,f)=>{
    if(typeof v==="number") f.num(path,v);
    else if(Array.isArray(v)){ f.len(path,v.length); v.forEach(e=>walk(e,path+"[]",f)); }
    else if(v&&typeof v==="object") Object.keys(v).forEach(k=>walk(v[k],path+"."+(/^\d+$/.test(k)?"*":k),f));
  };
  const obs={num:(p,x)=>{ const o=num[p]||(num[p]={min:x,max:x}); if(x<o.min) o.min=x; if(x>o.max) o.max=x; },
             len:(p,x)=>{ len[p]=Math.max(len[p]||0,x); }};
  refs.forEach(r=>walk(r,"",obs));
  let ok=true;
  walk(cand,"",{
    num:(p,x)=>{ const o=num[p]; if(!o){ ok=false; return; }
      const lo=o.min>0?Math.min(o.min/2,1):o.min===0?0:o.min*2, hi=o.max>=0?o.max*2:0; if(x<lo||x>hi) ok=false; },
    len:(p,x)=>{ if(x>2*(len[p]||0)) ok=false; }});
  if(!ok) return false;
  return enums.every(k=>!(k in cand)||refs.some(r=>r[k]===cand[k]));
}
function publicBase(loc){
  return /^https?:$/.test(loc.protocol)?loc.origin+loc.pathname:"https://guilhermerm99.github.io/campanha-p3-so/";
}

/* Cada item de niveis precisa ser um par [tarefa, nível] de tasks. */
function niveisValid(p,tasks){
  return !!p&&Array.isArray(p.items)&&p.items.every(it=>Array.isArray(it)&&it.length===2&&tasks.some(t=>t[0]===it[0]&&t[1]===it[1]));
}

/* Valida e saneia um progresso importado. Nunca altera o objeto recebido. */
function validateState(o){
  const bad="O arquivo não é um progresso da Campanha P3 SO.";
  const isObj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
  if(!isObj(o)||typeof o.xp!=="number"||!Number.isFinite(o.xp)||o.xp<0) return {ok:false,error:bad};
  const out={xp:o.xp};
  for(const k of ["v","streakRun","updatedAt","simDone"]){ if(k in o){ if(typeof o[k]!=="number"||!Number.isFinite(o[k])) return {ok:false,error:"Campo "+k+" com formato inválido."}; out[k]=o[k]; } }
  for(const k of ["log","days"]){ if(k in o){ if(!Array.isArray(o[k])) return {ok:false,error:"Campo "+k+" com formato inválido."}; out[k]=o[k]; } }
  for(const k of ["cards","badges","mprog","mdone","best","stats","prefs","lessons","lessonsXP"]){ if(k in o){ if(!isObj(o[k])) return {ok:false,error:"Campo "+k+" com formato inválido."}; out[k]=o[k]; } }
  /* Entradas internas malformadas são descartadas, sem rejeitar o arquivo. */
  const fin=x=>typeof x==="number"&&Number.isFinite(x);
  const ISO=/^\d{4}-\d{2}-\d{2}$/;
  const own=x=>Object.keys(x);
  const pick=(src,keep)=>{ const c={}; for(const id of own(src)){ const v=keep(src[id]); if(v!==undefined) c[id]=v; } return c; };
  if(out.log) out.log=out.log.filter(e=>isObj(e)&&typeof e.d==="string"&&typeof e.k==="string"&&typeof e.ok==="boolean"&&fin(e.f)&&fin(e.t))
    .map(e=>({d:e.d,k:e.k,ok:e.ok,f:e.f,t:e.t}));
  if(out.days) out.days=out.days.filter(d=>typeof d==="string"&&ISO.test(d));
  if(out.cards) out.cards=pick(out.cards,c=>isObj(c)&&fin(c.b)&&fin(c.t)?{b:c.b,t:c.t}:undefined);
  if(out.stats) out.stats=pick(out.stats,t=>isObj(t)&&fin(t.n)&&fin(t.ok)?{n:t.n,ok:t.ok,run:fin(t.run)?t.run:0,bestRun:fin(t.bestRun)?t.bestRun:0}:undefined);
  if(out.best) out.best=pick(out.best,v=>fin(v)?v:undefined);
  if(out.mprog) out.mprog=pick(out.mprog,m=>isObj(m)?pick(m,v=>fin(v)?v:undefined):undefined);
  for(const k of ["badges","mdone","lessons","lessonsXP"]) if(out[k]) out[k]=pick(out[k],v=>typeof v==="string"?v:undefined);
  if(out.prefs){ const p={}; if(typeof out.prefs.examDate==="string"&&ISO.test(out.prefs.examDate)) p.examDate=out.prefs.examDate;
    if(Array.isArray(out.prefs.disco)) p.disco=out.prefs.disco.filter(a=>typeof a==="string"); out.prefs=p; }
  return {ok:true,state:out};
}

/* ============================================================ export */
const API={
  makeRng, rndWith, pickWith, shuffleWith,
  parseNum,
  translate, multi, simulate, victimSolve, diskOrder, seekTime, clockQuantum, clockRegister, posRun, fatChain, inodeBlock, inodeMax, freeSpace, parseKB, sizeLabel,
  encodeParams, decodeParams, issueUrl, sameShape, matchesGen, niveisValid, publicBase, validateState,
  GEN,
};
(typeof window!=="undefined"?window:globalThis).P3=Object.assign((typeof window!=="undefined"&&window.P3)||{},API);
if(typeof module!=="undefined") module.exports=API;
})();
