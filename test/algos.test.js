const test = require("node:test");
const assert = require("node:assert/strict");
const P3 = require("../algos.js");

const faults = (r,n,a) => P3.simulate(r,n,a).filter(s=>s.fault).length;

/* ---- substituição de páginas */
test("FIFO/LRU/ótimo do exemplo da aula", () => {
  const r=[1,2,3,4,2,1,6,1,2,3];
  assert.equal(faults(r,4,"FIFO"),8); assert.equal(faults(r,4,"LRU"),6); assert.equal(faults(r,4,"OPT"),5);
});
test("Belady", () => { const r=[1,2,3,4,1,2,5,1,2,3,4,5]; assert.equal(faults(r,3,"FIFO"),9); assert.equal(faults(r,4,"FIFO"),10); });
test("string 0570520151321", () => { const r=[0,5,7,0,5,2,0,1,5,1,3,2,1]; assert.equal(faults(r,3,"FIFO"),10); assert.equal(faults(r,3,"LRU"),8); });

/* ---- disco */
test("braço, exemplo dos slides subindo", () => {
  const q=[98,183,37,122,14,124,65,67], d=a=>P3.diskOrder(a,53,"sobe",q,199).dist;
  assert.equal(d("FCFS"),640); assert.equal(d("SSTF"),236); assert.equal(d("SCAN"),331);
  assert.equal(d("LOOK"),299); assert.equal(d("C-SCAN"),183); assert.equal(d("C-LOOK"),153);
  assert.ok(P3.diskOrder("C-LOOK",53,"sobe",q,199).path.includes("|"));
});
test("pedido no cilindro da cabeça", () => {
  assert.deepEqual(P3.diskOrder("LOOK",20,"sobe",[10,22,20,2,40,6,38],44).order,[20,22,38,40,10,6,2]);
});
test("pedido no cilindro da cabeça nos outros algoritmos", () => {
  const q=[10,22,20,2,40,6,38];
  assert.deepEqual(P3.diskOrder("SCAN",20,"sobe",q,44).order,[20,22,38,40,10,6,2]);
  assert.deepEqual(P3.diskOrder("SCAN",20,"desce",q,44).order,[20,10,6,2,22,38,40]);
  assert.deepEqual(P3.diskOrder("C-LOOK",20,"sobe",q,44).order,[20,22,38,40,2,6,10]);
  assert.deepEqual(P3.diskOrder("C-SCAN",20,"desce",q,44).order,[20,10,6,2,40,38,22]);
  assert.equal(P3.diskOrder("LOOK",20,"sobe",q,44).dist,20+38);
  assert.equal(P3.diskOrder("SSTF",20,"sobe",q,44).order[0],20);
  assert.deepEqual(P3.diskOrder("FCFS",20,"sobe",q,44).order,q);
});

/* ---- memória */
test("tradução", () => { assert.deepEqual(P3.translate({ps:1024,table:[2,null,5],va:2253}),{page:2,off:205,pa:5325}); });
test("tradução com page fault", () => { assert.deepEqual(P3.translate({ps:1024,table:[2,null,5],va:1500}),{page:1,off:476,pa:null}); });
test("2 níveis", () => { assert.deepEqual(P3.multi({a:9,b:13,d:10}),{X:512,Y:8192,pageSize:1024,nExp:22}); });

/* ---- quem sai */
const vrows = () => [
  {pg:7, fr:0,R:1,M:1,t:5, c:47, ag:"01100000"},
  {pg:3, fr:1,R:1,M:0,t:10,c:3,  ag:"10000000"},
  {pg:9, fr:2,R:0,M:1,t:15,c:150,ag:"00010000"},
  {pg:12,fr:3,R:0,M:0,t:20,c:980,ag:"11000001"},
  {pg:4, fr:4,R:0,M:0,t:25,c:12, ag:"00100110"},
];
const allR1 = () => vrows().map(r=>({...r,R:1}));
const circle=[9,4,7,3,12];
test("vítima: NRU aceita qualquer página da menor classe", () => {
  const s=P3.victimSolve({alg:"NRU",rows:vrows(),ptr:0,circle});
  assert.deepEqual(s.ok.sort((a,b)=>a-b),[4,12]); assert.match(s.why,/Menor classe não vazia: 0/);
});
test("vítima: FIFO", () => { assert.deepEqual(P3.victimSolve({alg:"FIFO",rows:vrows(),ptr:0,circle}).ok,[7]); });
test("vítima: segunda chance", () => {
  const s=P3.victimSolve({alg:"Segunda chance",rows:vrows(),ptr:0,circle});
  assert.deepEqual(s.ok,[9]); assert.match(s.why,/7, 3 têm R = 1/);
});
test("vítima: segunda chance com todas R = 1 tira a mais antiga", () => {
  const s=P3.victimSolve({alg:"Segunda chance",rows:allR1(),ptr:0,circle});
  assert.deepEqual(s.ok,[7]); assert.match(s.why,/Todas têm R = 1/);
});
test("vítima: relógio", () => {
  const s=P3.victimSolve({alg:"Relógio",rows:vrows(),ptr:2,circle});
  assert.deepEqual(s.ok,[12]); assert.match(s.why,/Ponteiro passa por 7, 3/);
});
test("vítima: relógio com todas R = 1 tira a página do ponteiro", () => {
  const s=P3.victimSolve({alg:"Relógio",rows:allR1(),ptr:2,circle});
  assert.deepEqual(s.ok,[7]); assert.match(s.why,/Todas têm R = 1/);
});
test("vítima: NFU", () => { assert.deepEqual(P3.victimSolve({alg:"NFU",rows:vrows(),ptr:0,circle}).ok,[3]); });
test("vítima: aging", () => { assert.deepEqual(P3.victimSolve({alg:"Aging",rows:vrows(),ptr:0,circle}).ok,[9]); });

/* ---- arquivos */
test("posição corrente: open, read 4, write \"9\"", () => {
  const r=P3.posRun({content:"AbcdefghijKLMNOPQRST",ops:[["open"],["read",4],["write","9"]]});
  assert.equal(r.pos,5); assert.equal(r.lastRead,"Abcd"); assert.equal(r.file,"Abcd9fghijKLMNOPQRST");
  assert.deepEqual(r.trace,["open → posição 0",'read 4 → buff = "Abcd", posição 4','write "9" → posição 5']);
});
test("posição corrente: seek e read no fim do arquivo", () => {
  const r=P3.posRun({content:"AbcdefghijKLMNOPQRST",ops:[["open"],["seek",18],["read",5]]});
  assert.equal(r.pos,20); assert.equal(r.lastRead,"ST");
});
test("cadeia na tabela de blocos", () => {
  const p={A:[10,3],B:[2,5,9],next:{10:3,3:-1,2:5,5:9,9:-1}};
  assert.deepEqual(P3.fatChain({...p,ask:"arq2"}),[2,5,9]);
  assert.deepEqual(P3.fatChain({...p,ask:"arq1"}),[10,3]);
});
test("i-nodo byte→bloco nas bordas", () => {
  const p={direct:[10,11,12,13,14,15,16,17,18,19],ind:50,indList:[60,61]};
  assert.deepEqual(P3.inodeBlock({...p,off:10239}),{L:9,disk:19});
  assert.deepEqual(P3.inodeBlock({...p,off:10240}),{L:10,disk:60});
  assert.deepEqual(P3.inodeBlock({...p,off:0}),{L:0,disk:10});
});

/* ---- leitura de números */
test("parseNum", () => {
  for (const [s,v] of [["1,5",1.5],["2^22",4194304],["1K",1024],["266 KB",266*1024],["1.024",1024],["20 ms",20],[" 7 ",7]]) assert.equal(P3.parseNum(s),v);
  assert.ok(Number.isNaN(P3.parseNum("")));
});
test("parseNum: unidades e formatos aceitos", () => {
  for (const [s,v] of [
    ["1 KB",1024],["4 MB",4*1024**2],["2 GB",2*1024**3],["1 µs",1],["1 μs",1],["1 us",1],["3 s",3],
    ["1024",1024],["1024 bytes",1024],["1024b",1024],["1 byte",1],["8k",8192],["2^10 bytes",1024],
    ["1.5",1.5],["0.125",0.125],["0,125",0.125],["0.125 ms",0.125],["1.024.000",1024000],["0,25",0.25],["1.024,5",1024.5],[1024,1024],
  ]) assert.equal(P3.parseNum(s),v,s);
  for (const s of ["abc","KB","2^","1,2,3",null,undefined]) assert.ok(Number.isNaN(P3.parseNum(s)),String(s));
});

/* ---- sorteio */
test("makeRng é determinístico e fica em [0,1)", () => {
  const a=P3.makeRng(7), b=P3.makeRng(7);
  for (let i=0;i<1000;i++){ const x=a(); assert.equal(x,b()); assert.ok(x>=0 && x<1); }
  assert.notEqual(P3.makeRng(1)(),P3.makeRng(2)());
});
test("rndWith, pickWith e shuffleWith", () => {
  const rand=P3.makeRng(3), rnd=P3.rndWith(rand), pick=P3.pickWith(rand), shuffle=P3.shuffleWith(rand);
  const seen=new Set(); for (let i=0;i<500;i++){ const n=rnd(2,5); assert.ok(Number.isInteger(n)&&n>=2&&n<=5); seen.add(n); }
  assert.equal(seen.size,4);
  for (let i=0;i<50;i++) assert.ok(["a","b","c"].includes(pick(["a","b","c"])));
  const src=[1,2,3,4,5,6], out=shuffle(src);
  assert.deepEqual(src,[1,2,3,4,5,6]); assert.deepEqual(out.slice().sort((a,b)=>a-b),src);
});

/* ---- geradores */
const LV_FIXTURE=[["t1","Usuário"],["t2","Driver"],["t3","Independente"],["t4","Interrupção"],["t5","Driver"],["t6","Usuário"]];
const solves = {
  trad: p => { const t=P3.translate(p); assert.equal(t.page,p.page); assert.equal(t.off,p.off); assert.equal(t.pa,p.pa); assert.ok(p.off>0 && p.off<p.ps); },
  multi: p => { assert.equal(p.a+p.b+p.d,32); assert.equal(P3.multi(p).nExp,p.a+p.b); },
  subst: p => { assert.equal(P3.simulate(p.refs,p.nf,p.alg==="Ótimo"?"OPT":p.alg).length,p.refs.length); },
  vitima: p => { const s=P3.victimSolve(p); assert.ok(s.ok.length>0); assert.ok(s.ok.every(pg=>p.rows.some(r=>r.pg===pg))); },
  disco: p => { const s=P3.diskOrder(p.alg,p.head,p.dir,p.reqs,p.max); assert.equal(s.order.length,p.reqs.length); assert.ok(!p.reqs.includes(p.head)); },
  pos: p => { assert.ok(p.ops.some(o=>o[0]==="read")); assert.ok(Number.isInteger(P3.posRun(p).pos)); },
  fat: p => { const ch=P3.fatChain(p); assert.deepEqual(ch,p.ask==="arq1"?p.A:p.B); },
  inode: p => { const r=P3.inodeBlock(p); assert.equal(r.L,p.L); assert.ok(Number.isInteger(r.disk)); },
  niveis: p => { assert.equal(p.items.length,5); assert.ok(p.items.every(it=>LV_FIXTURE.includes(it))); },
  livres: p => { const r=P3.freeSpace(p); assert.ok(Number.isInteger(r.total)&&Number.isInteger(r.perBlock)&&r.perBlock>0); assert.ok(Number.isInteger(p.free)&&p.free>=1&&p.free<=r.total); },
  inodemax: p => { const r=P3.inodeMax(p); assert.ok(Number.isInteger(r.kb)); assert.ok(Number.isInteger(r.blocks)); },
  clock: p => { assert.ok(p.kind==='quantum'||p.kind==='registro'); assert.ok(['disparo único','onda quadrada'].includes(p.mode)); },
  seek: p => { const s=P3.seekTime(p); assert.ok(Number.isInteger(s.ms)); assert.ok(s.path.length>p.reqs.length); },
};
test("geradores sempre têm solução", () => {
  const rand=P3.makeRng(42);
  assert.deepEqual(Object.keys(P3.GEN).sort(),Object.keys(solves).sort());
  for (const [k,g] of Object.entries(P3.GEN)) for (let i=0;i<500;i++) {
    const p=g(rand, k==="disco"?[]:k==="niveis"?LV_FIXTURE:undefined);
    assert.ok(p, k); solves[k](p);
  }
});
test("gerador do disco respeita o filtro", () => {
  const rand=P3.makeRng(9);
  for (let i=0;i<200;i++) assert.ok(["SCAN","C-LOOK"].includes(P3.GEN.disco(rand,["SCAN","C-LOOK"]).alg));
});

test("tempo de seek: exemplo resolvido", () => {
  const L={head:20,dir:"sobe",reqs:[10,22,20,2,40,6,38],max:44,msPerCyl:6,retractMs:18};
  assert.equal(P3.seekTime({...L,alg:"FCFS"}).ms,876);
  assert.equal(P3.seekTime({...L,alg:"SSTF"}).ms,360);
  assert.equal(P3.seekTime({...L,alg:"LOOK"}).ms,348);
  assert.equal(P3.seekTime({...L,alg:"C-SCAN"}).ms,222);
  assert.equal(P3.seekTime({...L,alg:"C-SCAN"}).cyl,34);
  const cl=P3.seekTime({...L,alg:"C-LOOK"});
  assert.equal(cl.cyl,28); assert.equal(cl.ms,28*6+18);
});
test("GEN.seek: inteiros, parâmetros no conjunto e sem empate no SSTF", () => {
  const rand=P3.makeRng(2026);
  for (let i=0;i<500;i++) {
    const p=P3.GEN.seek(rand), s=P3.seekTime(p);
    assert.ok(Number.isInteger(s.cyl)&&Number.isInteger(s.ms));
    assert.ok([44,99,199].includes(p.max)&&[1,2,3,5,6].includes(p.msPerCyl)&&[10,18,20].includes(p.retractMs));
    assert.ok(p.reqs.length>=5&&p.reqs.length<=7&&new Set(p.reqs).size===p.reqs.length);
    assert.ok(p.reqs.every(r=>r>=0&&r<=p.max));
    if(p.alg==="SSTF"){ let pos=p.head, left=p.reqs.slice(); while(left.length){ left.sort((a,b)=>Math.abs(a-pos)-Math.abs(b-pos)); if(left.length>1) assert.notEqual(Math.abs(left[0]-pos),Math.abs(left[1]-pos)); pos=left.shift(); } }
  }
});

test("tamanho máximo com i-nodo: exemplos", () => {
  assert.deepEqual(P3.inodeMax({block:1024,addr:4,direct:10,levels:1}),{n:256,blocks:266,kb:266});
  assert.equal(P3.inodeMax({block:512,addr:2,direct:10,levels:1}).kb,133);
  assert.equal(P3.inodeMax({block:1024,addr:4,direct:10,levels:3}).blocks,10+256+65536+16777216);
  assert.equal(P3.inodeMax({block:1024,addr:4,direct:10,levels:2}).blocks,10+256+65536);
});
test("GEN.inodemax: kb sempre inteiro e parâmetros no conjunto", () => {
  const rand=P3.makeRng(2026);
  for (let i=0;i<500;i++) {
    const p=P3.GEN.inodemax(rand), r=P3.inodeMax(p);
    assert.ok(Number.isInteger(r.kb)&&Number.isInteger(r.blocks)&&Number.isInteger(r.n));
    assert.ok([512,1024,2048,4096].includes(p.block)&&[2,4].includes(p.addr)&&[8,10,12].includes(p.direct)&&[1,2,3].includes(p.levels));
  }
});
test("parseKB: número puro é KB, unidade vira KB", () => {
  assert.equal(P3.parseKB("266"),266);
  assert.equal(P3.parseKB("266 KB"),266);
  assert.equal(P3.parseKB("266kb"),266);
  assert.equal(P3.parseKB("1 MB"),1024);
  assert.equal(P3.parseKB("2048 bytes"),2);
  assert.equal(P3.parseKB("1.024"),1024);
  assert.ok(Number.isNaN(P3.parseKB("abc")));
  assert.ok(Number.isNaN(P3.parseKB("")));
});
test("sizeLabel: KB, MB e GB binários com vírgula", () => {
  assert.equal(P3.sizeLabel(266),"266 KB");
  assert.equal(P3.sizeLabel(1024),"1,00 MB");
  assert.equal(P3.sizeLabel(65802),"64,26 MB");
  assert.equal(P3.sizeLabel(1024*1024*8),"8,00 GB");
  assert.equal(P3.sizeLabel(1024*1024+10486),"1,01 GB");
});

test("freeSpace: números do livro (1 TB, bloco de 1 KB, endereço de 4 bytes)", () => {
  const r=P3.freeSpace({diskBytes:2**40,block:1024,addr:4,free:2**30});
  assert.equal(r.total,2**30);
  assert.equal(r.bitmapBlocks,131072);
  assert.equal(r.perBlock,255);
  assert.equal(r.listBlocks,4210753);
  assert.equal(r.smaller,"bitmap");
  assert.equal(P3.freeSpace({diskBytes:2**40,block:1024,addr:4,free:1000}).smaller,"lista");
});
test("freeSpace: empate só quando os dois valem o mesmo", () => {
  // total 8192 blocos de 512 B: mapa = ceil(8192/4096) = 2; perBlock = 127; free 254 → 2 blocos de lista
  const r=P3.freeSpace({diskBytes:8192*512,block:512,addr:4,free:254});
  assert.equal(r.bitmapBlocks,2); assert.equal(r.listBlocks,2); assert.equal(r.smaller,"empate");
  assert.equal(P3.freeSpace({diskBytes:8192*512,block:512,addr:4,free:255}).smaller,"bitmap");
});
test("GEN.livres: parâmetros no conjunto e free inteiro entre 1 e total", () => {
  const rand=P3.makeRng(7);
  for (let i=0;i<500;i++) {
    const p=P3.GEN.livres(rand), r=P3.freeSpace(p);
    assert.ok([2**30,16*2**30,256*2**30,2**40].includes(p.diskBytes)&&[512,1024,4096].includes(p.block)&&p.addr===4);
    assert.ok(Number.isInteger(r.total)&&Number.isInteger(p.free)&&p.free>=1&&p.free<=r.total);
  }
});

test("clockQuantum e clockRegister: exemplos", () => {
  const q=P3.clockQuantum({mhz:500,osc:500});
  assert.equal(q.us,1); assert.equal(q.ns,1000); assert.equal(q.ms,0.001);
  assert.equal(P3.clockRegister({mhz:100,quantumUs:20000}),2000000);
});
test("GEN.clock: resposta inteira ≥ 1 na unidade pedida", () => {
  const rand=P3.makeRng(11), kinds=new Set(), units=new Set();
  for (let i=0;i<500;i++) {
    const p=P3.GEN.clock(rand); kinds.add(p.kind);
    assert.ok([1,2,50,100,500,1000].includes(p.mhz)); assert.ok(["disparo único","onda quadrada"].includes(p.mode));
    if (p.kind==="quantum") {
      units.add(p.unit); const v=P3.clockQuantum(p)[{"ns":"ns","µs":"us","ms":"ms"}[p.unit]];
      assert.ok(Number.isInteger(v)&&v>=1,JSON.stringify(p));
    } else {
      assert.ok(Number.isInteger(p.quantumUs)&&p.quantumUs>=1); const r=P3.clockRegister(p); assert.ok(Number.isInteger(r)&&r>=1);
    }
  }
  assert.equal(kinds.size,2); assert.equal(units.size,3);
});

/* ---- reportar erro e link de reprodução */
test("encodeParams/decodeParams fazem a volta completa", () => {
  const o={a:"ação",n:[1,2],z:{k:"é"}};
  const s=P3.encodeParams(o);
  assert.match(s,/^[A-Za-z0-9_-]*$/);
  assert.deepEqual(P3.decodeParams(s),o);
});
test("decodeParams devolve null para lixo", () => {
  assert.equal(P3.decodeParams("%%%"),null);
  assert.equal(P3.decodeParams(btoa("x")),null);
  assert.equal(P3.decodeParams(P3.encodeParams([1,2])),null);
  assert.equal(P3.decodeParams(P3.encodeParams(5)),null);
  assert.equal(P3.decodeParams(""),null);
  assert.equal(P3.decodeParams(null),null);
});
test("issueUrl usa o template e respeita o limite", () => {
  const base="https://github.com/guilhermerm99/campanha-p3-so/issues/new";
  const u=P3.issueUrl({where:"Tradução de endereço",params:{a:1},answer:"3",expected:"4",link:"https://x.io/#treino-trad?p=abc"});
  assert.ok(u.startsWith(base+"?"));
  assert.ok(u.includes("template=erro-no-conteudo.yml"));
  const q=new URL(u).searchParams;
  assert.equal(q.get("title"),"Erro em Tradução de endereço");
  assert.equal(q.get("onde"),"Tradução de endereço");
  assert.ok(q.get("detalhes").includes("#treino-trad?p=abc"));
  const big=P3.issueUrl({where:"X",params:"y".repeat(20000),answer:"a",expected:"b"});
  assert.ok(big.length<=7000);
  assert.ok(decodeURIComponent(big).includes("(cortado)"));
  const big2=P3.issueUrl({where:"X",params:{v:"é".repeat(20000)},answer:"a".repeat(9000),expected:"b"});
  assert.ok(big2.length<=7000);
});

/* ---- validação dos parâmetros do link */
const CT = require("../content.js");
test("sameShape aceita o p de cada gerador", () => {
  const rand=P3.makeRng(7);
  for(const k of Object.keys(P3.GEN)){
    const gen=()=>P3.GEN[k](rand);
    for(let i=0;i<40;i++){
      const p=JSON.parse(JSON.stringify(gen()));
      assert.ok(P3.matchesGen(gen,p,{enums:["alg","dir","mode","kind","unit","ask"]}), k+" "+JSON.stringify(p));
    }
  }
});
test("sameShape rejeita injeção, chaves extras, NaN e arrays grandes", () => {
  const ref={ps:4096,table:[null,1,2],va:10,s:"ok"};
  assert.ok(P3.sameShape({ps:1,table:[3,null],va:2,s:"x"},ref));
  assert.ok(!P3.sameShape({...ref,va:"<img src=x onerror=alert(1)>"},ref));
  assert.ok(!P3.sameShape({...ref,s:"<img src=x onerror=alert(1)>"},ref));
  assert.ok(!P3.sameShape({...ref,s:'a"b'},ref));
  assert.ok(!P3.sameShape({...ref,s:"a&b"},ref));
  assert.ok(!P3.sameShape({...ref,s:"x".repeat(201)},ref));
  assert.ok(!P3.sameShape({...ref,extra:1},ref));
  assert.ok(!P3.sameShape({ps:1,table:[],s:"x"},ref));
  assert.ok(!P3.sameShape({...ref,va:NaN},ref));
  assert.ok(!P3.sameShape({...ref,va:Infinity},ref));
  assert.ok(!P3.sameShape({...ref,table:Array(65).fill(1)},ref));
  assert.ok(!P3.sameShape({...ref,table:["<b>"]},ref));
  assert.ok(!P3.sameShape({...ref,table:[{a:1}]},ref));
  assert.ok(!P3.sameShape({...ref,va:"5"},ref));
});
test("matchesGen rejeita valor fora do conjunto do gerador", () => {
  const gen=()=>({alg:["FIFO","LRU"][Math.floor(Math.random()*2)],n:1});
  assert.ok(P3.matchesGen(gen,{alg:"LRU",n:2},{enums:["alg"]}));
  assert.ok(!P3.matchesGen(gen,{alg:"zzz",n:1},{enums:["alg"]}));
});
test("publicBase usa o site público fora de http(s)", () => {
  assert.equal(P3.publicBase({protocol:"file:",origin:"null",pathname:"/C:/Users/x/index.html"}),"https://guilhermerm99.github.io/campanha-p3-so/");
  assert.equal(P3.publicBase({protocol:"https:",origin:"https://a.io",pathname:"/p/"}),"https://a.io/p/");
});

test("matchesGen limita os valores aceitos", () => {
  const rand=P3.makeRng(11);
  const subst=()=>P3.GEN.subst(rand), pos=()=>P3.GEN.pos(rand);
  const ps=JSON.parse(JSON.stringify(subst()));
  assert.ok(P3.matchesGen(subst,ps,{enums:["alg"]}));
  assert.ok(!P3.matchesGen(subst,{...ps,nf:1e15},{enums:["alg"]}));
  assert.ok(!P3.matchesGen(subst,{...ps,nf:-1},{enums:["alg"]}));
  assert.ok(!P3.matchesGen(subst,{...ps,refs:Array(64).fill(1)},{enums:["alg"]}));
  const pp=JSON.parse(JSON.stringify(pos()));
  assert.ok(P3.matchesGen(pos,pp));
  assert.ok(!P3.matchesGen(pos,{...pp,ops:[["seek",4e9],["write","XY"]]}));
  for(const k of Object.keys(P3.GEN)){
    const gen=()=>P3.GEN[k](rand);
    for(let i=0;i<200;i++) assert.ok(P3.matchesGen(gen,JSON.parse(JSON.stringify(gen())),{enums:["alg","dir","mode","kind","unit","ask"]}), k);
  }
});

/* ---- importar progresso */
test("validateState aceita estado mínimo e completo antigo", () => {
  assert.equal(P3.validateState({v:1,xp:0}).ok,true);
  const fx=JSON.parse(require("node:fs").readFileSync(require("node:path").join(__dirname,"fixtures","state-v1.json"),"utf8"));
  const r=P3.validateState(fx); assert.equal(r.ok,true); assert.equal(r.state.xp,fx.xp); assert.deepEqual(r.state.cards,fx.cards);
});
test("validateState rejeita lixo", () => {
  for(const x of [null,[],{xp:"10"},{},{xp:5,stats:[]},{xp:-1},{xp:Infinity},{xp:5,log:{}},{xp:5,v:"1"}]) assert.equal(P3.validateState(x).ok,false);
  assert.equal(P3.validateState({}).error,"O arquivo não é um progresso da Campanha P3 SO.");
  assert.equal(P3.validateState({xp:5,stats:[]}).error,"Campo stats com formato inválido.");
});
test("validateState descarta campos desconhecidos e data inválida", () => {
  const r=P3.validateState({xp:5,foo:1,prefs:{examDate:"<img src=x onerror=alert(1)>",disco:["SCAN",3],x:1},badges:{a:"2026-01-01",b:5}});
  assert.equal(r.ok,true); assert.equal("foo" in r.state,false);
  assert.deepEqual(r.state.prefs,{disco:["SCAN"]}); assert.deepEqual(r.state.badges,{a:"2026-01-01"});
  assert.equal(P3.validateState({xp:1,prefs:{examDate:"2026-12-20"}}).state.prefs.examDate,"2026-12-20");
});

test("validateState descarta entradas internas malformadas sem rejeitar o arquivo", () => {
  const r=P3.validateState({xp:1,cards:{c1:null,c2:{b:"x",t:1},c3:{b:2,t:5}},best:{simulado:"7",ok:6},stats:{trad:5,x:{n:1,ok:NaN},y:{n:2,ok:1}},
    mprog:{seg:{a:1,b:"2"},ter:3},days:["2026-01-01","x",5],log:[{d:"2026-01-01",k:"trad",ok:true,f:1,t:1},{d:"2026-01-01"},null],mdone:{seg:"2026-01-01",ter:true},simDone:2});
  assert.equal(r.ok,true); const s=r.state;
  assert.deepEqual(s.cards,{c3:{b:2,t:5}}); assert.deepEqual(s.best,{ok:6});
  assert.deepEqual(s.stats,{y:{n:2,ok:1,run:0,bestRun:0}}); assert.deepEqual(s.mprog,{seg:{a:1}});
  assert.deepEqual(s.days,["2026-01-01"]); assert.equal(s.log.length,1); assert.deepEqual(s.mdone,{seg:"2026-01-01"}); assert.equal(s.simDone,2);
  assert.equal(P3.validateState({xp:1,simDone:"2"}).ok,false);
});
test("estado validado não quebra os acessos do app", () => {
  const S=P3.validateState({xp:1,cards:{c1:null},stats:{a:1},best:{simulado:"7"},mprog:{seg:null}}).state;
  assert.doesNotThrow(()=>{ Object.values(S.cards||{}).filter(c=>c.b>=3); (S.best||{}).simulado; Object.values(S.stats||{}).forEach(t=>{t.n++;t.ok++;}); });
});
test("estado rico sobrevive à validação sem mudar", () => {
  const fx=JSON.parse(require("node:fs").readFileSync(require("node:path").join(__dirname,"fixtures","state-rich.json"),"utf8"));
  const r=P3.validateState(fx); assert.equal(r.ok,true); assert.deepEqual(r.state,fx);
});

test("seek C-LOOK/C-SCAN com pedidos de um lado só não contam retração", () => {
  const L={head:50,dir:"sobe",reqs:[60,80],max:99,msPerCyl:1,retractMs:100};
  const cl=P3.seekTime({...L,alg:"C-LOOK"});
  assert.equal(cl.cyl,30); assert.equal(cl.ms,30); assert.ok(!cl.path.includes("|"));
  const cs=P3.seekTime({...L,alg:"C-SCAN"});
  assert.equal(cs.ms,cs.cyl);
  const both=P3.seekTime({...L,reqs:[60,80,10],alg:"C-LOOK"});
  assert.ok(both.path.includes("|")); assert.equal(both.ms,both.cyl+100);
});
test("matchesGen rejeita zero em campos positivos e aceita todo clock gerado", () => {
  const rand=P3.makeRng(31);
  const clock=()=>P3.GEN.clock(rand);
  const q=JSON.parse(JSON.stringify(P3.GEN.clock(()=>0.9)));
  assert.ok(P3.matchesGen(clock,q,{enums:["kind","unit","mode"]}));
  assert.ok(!P3.matchesGen(clock,{...q,mhz:0},{enums:["kind","unit","mode"]}));
  const lv=()=>P3.GEN.livres(rand), pl=JSON.parse(JSON.stringify(lv()));
  assert.ok(!P3.matchesGen(lv,{...pl,block:0}));
  const sub=()=>P3.GEN.subst(rand), ps=JSON.parse(JSON.stringify(sub()));
  assert.ok(!P3.matchesGen(sub,{...ps,nf:0},{enums:["alg"]}));
  const rand2=P3.makeRng(77);
  for(let i=0;i<2000;i++){
    const p=JSON.parse(JSON.stringify(P3.GEN.clock(rand2)));
    assert.ok(P3.matchesGen(()=>P3.GEN.clock(rand),p,{enums:["kind","unit","mode"]}), JSON.stringify(p));
  }
});
test("niveisValid exige itens do banco de tarefas", () => {
  const T=[["t1","Usuário"],["t2","Driver"]];
  assert.ok(P3.niveisValid({items:[["t1","Usuário"],["t2","Driver"]]},T));
  assert.ok(!P3.niveisValid({items:[["t1","Driver"]]},T));
  assert.ok(!P3.niveisValid({items:[["x","Usuário"]]},T));
  assert.ok(!P3.niveisValid({items:["t1"]},T));
  assert.ok(!P3.niveisValid({},T));
});
