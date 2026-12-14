"use strict";
const {QUIZ,CARDS,LV,LV_FULL,LV_TASKS,MISSIONS}=P3;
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

/* ============================================================ cartas (respostas de prova) */

/* ============================================================ geradores de exercício */
const esc=v=>String(v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const AREA_LABEL={mem:"Memória",arq:"Arquivos",es:"E/S"};
const DRILLS={};

/* ---- tradução de endereço */
DRILLS.trad={name:"Tradução de endereço",area:"mem",xp:20,desc:"Endereço virtual → página, deslocamento e endereço físico.",
 gen(){ return P3.GEN.trad(Math.random); },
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
     const [eva,eps,epg,eoff,epa,efr]=[p.va,p.ps,p.page,p.off,p.pa,frame].map(esc);
     const exp = `${eva} ÷ ${eps} = <b>${epg}</b>, resto <b>${eoff}</b>. ` + (isPF ? `A página ${epg} está ausente: <b>page fault</b>. O SO carrega a página e a instrução é reexecutada.` : `A página ${epg} está no frame ${efr}: ${efr} × ${eps} + ${eoff} = <b>${epa}</b>.`);
     return {frac:n/3, exp};
   },done);
 }};

/* ---- tabela de 2 níveis */
DRILLS.multi={name:"Tabela de 2 níveis",area:"mem",xp:20,desc:"Desenho da prova: campos p1 | p2 | d, achar x, y e o tamanho da página.",
 gen(){ return P3.GEN.multi(Math.random); },
 render(p,box,done){
   box.append(h("p",{class:"prompt"},"Endereço virtual de 32 bits dividido como no desenho usado em sala. A tabela de 1º nível vai de 0 a ",h("b",{},"x"),"; cada tabela de 2º nível vai de 0 a ",h("b",{},"y"),"."));
   box.append(h("div",{class:"tblwrap"},h("table",{class:"t"},h("tr",{},h("th",{},"p1"),h("th",{},"p2"),h("th",{},"d")),h("tr",{},h("td",{},p.a+" bits"),h("td",{},p.b+" bits"),h("td",{},p.d+" bits")))));
   const fx=field("x (último índice do 1º nível)","m-x"), fy=field("y (último índice do 2º nível)","m-y"), fs=field("Tamanho da página (bytes)","m-s"), fn=field("Nº de páginas = 2^…","m-n");
   box.append(h("div",{class:"fields"},fx.el,fy.el,fs.el,fn.el));
   checkBtn(box,()=>{
     const {X,Y,pageSize,nExp}=P3.multi(p);
     const vx=+fx.input.value, vy=+fy.input.value;
     const okx = vx===X-1 || vx===X, oky = vy===Y-1 || vy===Y;
     const rawN=fn.input.value.trim();
     const oks = P3.parseNum(fs.input.value)===pageSize, okn = (/^\d+$/.test(rawN) && +rawN===nExp) || P3.parseNum(rawN)===2**nExp;
     [[fx.input,okx],[fy.input,oky],[fs.input,oks],[fn.input,okn]].forEach(([i,o])=>mark(i,o));
     const n=[okx,oky,oks,okn].filter(Boolean).length;
     let exp=`Organização: tabela multinível (2 níveis). Página: campos de ${esc(p.a)} e ${esc(p.b)} bits; deslocamento: ${esc(p.d)} bits.<br>x = 2^${esc(p.a)} − 1 = <b>${X-1}</b> (a tabela tem ${X} entradas). y = 2^${esc(p.b)} − 1 = <b>${Y-1}</b> (${Y} entradas). Página = 2^${esc(p.d)} = <b>${2**p.d}</b> bytes. Nº de páginas = 2^${p.a+p.b}.`;
     if((vx===X && okx)||(vy===Y && oky)) exp+=`<br>Você deu o número de entradas em vez do último índice. Aceito, mas na prova escreva "tem 2^${esc(p.a)} entradas, de 0 a ${X-1}".`;
     return {frac:n/4,exp};
   },done);
 }};

/* ---- substituição de páginas */
DRILLS.subst={name:"FIFO · LRU · Ótimo",area:"mem",xp:30,desc:"Marque onde ocorrem os page faults numa string de referência.",
 gen(){ return P3.GEN.subst(Math.random); },
 render(p,box,done){
   const algKey=p.alg==="Ótimo"?"OPT":p.alg;
   box.append(h("p",{class:"prompt"},`${p.nf} frames, inicialmente vazios. Algoritmo `,h("b",{},p.alg),". Toque nas referências que causam ",h("b",{},"page fault"),"."));
   const refs=h("div",{class:"refs"}); const btns=p.refs.map((r,i)=>{ const b=h("button",{class:"ref","aria-pressed":"false",title:"referência "+(i+1)},String(r),h("small",{},i+1)); b.addEventListener("click",()=>{ if(b.dataset.lock) return; b.setAttribute("aria-pressed", b.getAttribute("aria-pressed")==="true"?"false":"true"); upd(); }); refs.append(b); return b;});
   const cnt=h("span",{class:"mono muted"},"0 faltas marcadas");
   const upd=()=>cnt.textContent=btns.filter(b=>b.getAttribute("aria-pressed")==="true").length+" faltas marcadas";
   box.append(refs,cnt);
   checkBtn(box,()=>{
     const st=P3.simulate(p.refs,p.nf,algKey); let right=0;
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
 gen(){ return P3.GEN.vitima(Math.random); },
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
   const sol=P3.victimSolve(p); let answered=false;
   for(const r of p.rows.slice().sort((a,b)=>a.pg-b.pg)){
     const b=h("button",{class:"victim-pick"},r.pg);
     b.addEventListener("click",()=>{ if(answered) return; answered=true; const ok=sol.ok.includes(r.pg); b.classList.add(ok?"right":"wrong"); pickRow.querySelectorAll(".victim-pick").forEach(x=>{ if(sol.ok.includes(+x.textContent)) x.classList.add("right"); }); showResult(box,{frac:ok?1:0,exp:sol.why},done); });
     pickRow.append(b);
   }
   box.append(pickRow);
 }};

/* ---- disco */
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
    svg+=`<text x="${tx}" y="16" text-anchor="middle" style="fill:${isHead?"var(--fault)":isReq?"var(--ink)":"var(--muted)"};font:${isHead?600:400} 11px var(--f-mono)">${esc(v)}</text>`; });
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
 gen(mode){ return P3.GEN.disco(Math.random, mode==="filtro" ? diskFilter() : []); },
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
     const sol=P3.diskOrder(p.alg,p.head,p.dir,p.reqs,p.max);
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

/* ---- tempo de seek */
DRILLS.seek={name:"Tempo de seek",area:"es",xp:25,desc:"Cilindros percorridos e tempo total: cilindros × ms por cilindro, mais a retração no C-SCAN e no C-LOOK.",
 gen(){ return P3.GEN.seek(Math.random); },
 render(p,box,done){
   const dirTxt = (p.alg==="FCFS"||p.alg==="SSTF") ? "" : ` Sentido inicial: ${p.dir==="sobe"?"para os maiores cilindros":"para os menores cilindros"}.`;
   box.append(h("p",{class:"prompt"},`Disco com cilindros 0 a ${p.max}. O braço leva ${p.msPerCyl} ms para passar de um cilindro ao vizinho e ${p.retractMs} ms para a retração (a volta sem atender, sem contar cilindros). Cabeça no cilindro `,h("b",{},p.head),`. Algoritmo `,h("b",{},p.alg),"."+dirTxt+" Quantos cilindros o braço percorre e qual o tempo total de seek?"));
   box.append(h("p",{class:"mono muted",style:"margin:0"},"Fila (ordem de chegada): "+p.reqs.join(", ")));
   const fC=field("Cilindros percorridos","sk-c"), fT=field("Tempo total (ms)","sk-t");
   box.append(h("div",{class:"fields"},fC.el,fT.el));
   checkBtn(box,()=>{
     const s=P3.seekTime(p), retr=s.path.includes("|");
     const o1=P3.parseNum(fC.input.value)===s.cyl, o2=P3.parseNum(fT.input.value)===s.ms; mark(fC.input,o1); mark(fT.input,o2);
     const terms=[]; let prev=null;
     for(const x of s.path){ if(x==="|"){ prev=null; continue; } if(prev!=null) terms.push(Math.abs(x-prev)); prev=x; }
     const pathTxt=s.path.map(x=>x==="|"?"(volta)":x).join(" → ");
     const exp=`Ordem do braço: <span class="mono">${pathTxt}</span><br>Cilindros: <span class="mono">${terms.join(" + ")} = <b>${s.cyl}</b></span>${retr?" (a volta não conta)":""}.<br>Tempo: <span class="mono">${s.cyl} × ${p.msPerCyl}${retr?" + "+p.retractMs:""} = <b>${s.ms} ms</b></span>.`;
     return {frac:([o1,o2].filter(Boolean).length)/2, exp, extra: diskChart(s.path,p.max,p.reqs,null,Math.min(640,Math.max(300,box.clientWidth-20)))};
   },done);
 }};

/* ---- níveis de E/S */
DRILLS.niveis={name:"Níveis do software de E/S",area:"es",xp:15,desc:"Classifique cada tarefa no nível certo (questão da lista).",
 gen(){ return P3.GEN.niveis(Math.random, LV_TASKS); },
 unpack(o){ if(!P3.niveisValid(o,LV_TASKS)) throw new Error("p inválido"); return o; },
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

/* ---- clock e quantum */
DRILLS.clock={name:"Clock e quantum",area:"es",xp:15,desc:"Do período do oscilador ao quantum, ou do quantum ao valor do registrador, e o que cada modo do clock faz.",
 gen(){ return P3.GEN.clock(Math.random); },
 render(p,box,done){
   const fmt=x=>x.toLocaleString("pt-BR");
   const qLabel=u=>u>=1000&&u%1000===0?`${fmt(u/1000)} ms`:`${fmt(u)} µs`;
   let ask, field1, expected, exp;
   if(p.kind==="quantum"){
     const q=P3.clockQuantum(p), key={"ns":"ns","µs":"us","ms":"ms"}[p.unit]; expected=q[key];
     ask=`Um clock de ${fmt(p.mhz)} MHz conta ${fmt(p.osc)} oscilações até disparar. Qual o quantum, em ${p.unit}?`;
     field1=field(`Quantum (${p.unit})`,"ck-v");
     const unitTxt={"ns":`${fmt(q.ns)} ns`,"µs":`${fmt(q.us)} µs`,"ms":`${fmt(q.ms)} ms`}[p.unit];
     exp=`Período = 1 ÷ ${fmt(p.mhz)} MHz = <b>${fmt(1000/p.mhz)} ns</b> (${fmt(1/p.mhz)} µs).<br>Quantum = oscilações × período = <span class="mono">${fmt(p.osc)} × ${fmt(1000/p.mhz)} ns ${p.unit==="ns"?"":" = "+fmt(q.ns)+" ns"} = <b>${unitTxt}</b></span>.`;
   } else {
     expected=P3.clockRegister(p);
     ask=`Um clock de ${fmt(p.mhz)} MHz deve disparar a cada quantum de ${qLabel(p.quantumUs)}. Qual valor o registrador precisa guardar, em oscilações?`;
     field1=field("Valor do registrador (oscilações)","ck-v");
     exp=`Em ${fmt(p.mhz)} MHz há ${fmt(p.mhz)} oscilações por µs.<br>Registrador = quantum × frequência = <span class="mono">${fmt(p.quantumUs)} µs × ${fmt(p.mhz)} = <b>${fmt(expected)}</b></span> oscilações.`;
   }
   box.append(h("p",{class:"prompt"},ask));
   box.append(h("div",{class:"fields"},field1.el));
   const MODES={"disparo único":"o software recarrega o contador a cada quantum","onda quadrada":"o registrador é copiado automaticamente para o contador"};
   box.append(h("p",{class:"prompt"},"No modo ",h("b",{},p.mode),", qual descrição confere?"));
   let sel=null; const pickRow=h("div",{class:"opts"});
   const btns=Object.entries(MODES).map(([k,t])=>{ const b=h("button",{class:"opt","aria-pressed":"false"},t);
     b.addEventListener("click",()=>{ sel=k; btns.forEach(x=>x.b.setAttribute("aria-pressed",String(x.k===k))); });
     pickRow.append(b); return {k,b}; });
   box.append(pickRow);
   checkBtn(box,()=>{
     const o1=P3.parseNum(field1.input.value)===expected, o2=sel===p.mode; mark(field1.input,o1);
     btns.forEach(x=>{ x.b.disabled=true; if(x.k===p.mode) x.b.classList.add("right"); else if(x.k===sel) x.b.classList.add("wrong"); });
     const modeTxt=`<br>No modo <b>${p.mode}</b>, ${MODES[p.mode]}.`+(p.mode==="disparo único"?" Depois de cada interrupção o clock para até o software reiniciar a contagem.":" O clock gera interrupções periódicas sem intervenção do software.");
     return {frac:[o1,o2].filter(Boolean).length/2, exp:exp+modeTxt};
   },done);
 }};

/* ---- posição corrente */
DRILLS.pos={name:"Posição corrente",area:"arq",xp:15,desc:"Siga open, read, write e seek e diga onde o ponteiro termina.",
 gen(){ return P3.GEN.pos(Math.random); },
 render(p,box,done){
   const code=p.ops.map(o=> o[0]==="open"?'fd = open("arq1", ...);': o[0]==="read"?`read(fd, &buff, ${o[1]});`: o[0]==="write"?`strcpy(buff, "${o[1]}"); write(fd, &buff, ${o[1].length});`:`seek(fd, ${o[1]});`).join("\n");
   box.append(h("p",{class:"prompt"},"Conteúdo inicial de ",h("code",{},"arq1"),": ",h("code",{},p.content)," (posição 0 = 'A'). O processo executa:"));
   box.append(h("pre",{class:"mono",style:"margin:0;padding:10px;background:var(--sunken);border-radius:8px;overflow-x:auto"},code));
   const f1=field("Posição corrente final","p-pos"), f2=field("Conteúdo do buff após o último read","p-buf");
   box.append(h("div",{class:"fields"},f1.el,f2.el));
   checkBtn(box,()=>{ const r=P3.posRun(p); const o1=+f1.input.value===r.pos, o2=norm(f2.input.value).replace(/"/g,"")===norm(r.lastRead); mark(f1.input,o1); mark(f2.input,o2);
     return {frac:([o1,o2].filter(Boolean).length)/2, exp:r.trace.join("<br>")+`<br>Arquivo final: <code>${esc(r.file)}</code>. Cada read e write avança a posição do número de bytes lidos ou escritos; o seek apenas reposiciona.`}; },done);
 }};

/* ---- cadeia na tabela de blocos */
DRILLS.fat={name:"Tabela geral de blocos",area:"arq",xp:15,desc:"Lista encadeada com tabela (FAT): siga a cadeia de um arquivo.",
 gen(){ return P3.GEN.fat(Math.random); },
 render(p,box,done){
   box.append(h("p",{class:"prompt"},"Diretório: ",h("code",{},"arq1"),` começa no bloco ${p.A[0]}; `,h("code",{},"arq2"),` começa no bloco ${p.B[0]}. Na tabela, −1 marca o fim. Quais blocos formam `,h("b",{},p.ask),", em ordem?"));
   const keys=Object.keys(p.next).map(Number).sort((a,b)=>a-b);
   box.append(h("div",{class:"tblwrap"},h("table",{class:"t"},h("tr",{},h("th",{},"Bloco"),...keys.map(k=>h("th",{},k))),h("tr",{},h("th",{},"Próximo"),...keys.map(k=>h("td",{},p.next[k]))))));
   const f=field("Blocos separados por vírgula","f-ch"); box.append(f.el);
   checkBtn(box,()=>{ const ch=P3.fatChain(p); const got=f.input.value.split(/[^0-9]+/).filter(Boolean).map(Number); const ok=got.join(",")===ch.join(","); mark(f.input,ok);
     return {frac:ok?1:0, exp:`${esc(p.ask)}: <b>${ch.join(" → ")}</b> → fim. A entrada do diretório guarda só o primeiro bloco; o resto vem da tabela, que fica toda em memória (por isso o acesso aleatório não precisa ler os blocos anteriores no disco).`}; },done);
 }};

/* ---- i-nodo */
DRILLS.inode={name:"Bloco via i-nodo",area:"arq",xp:20,desc:"Byte do arquivo → bloco de disco, com diretos e indireto simples.",
 gen(){ return P3.GEN.inode(Math.random); },
 render(p,box,done){
   box.append(h("p",{class:"prompt"},"Blocos de 1 KB (1024 bytes). O i-nodo tem 10 endereços diretos e um indireto simples. Em qual bloco do disco está o byte ",h("b",{},p.off)," do arquivo?"));
   box.append(h("div",{class:"tblwrap"},h("table",{class:"t"},h("tr",{},h("th",{},"i-nodo"),...p.direct.map((_,i)=>h("th",{},"d"+i)),h("th",{},"ind. simples")),h("tr",{},h("td",{},"blocos"),...p.direct.map(b=>h("td",{},b)),h("td",{},p.ind)))));
   box.append(h("p",{class:"mono muted"},`Bloco ${p.ind} (indireto) contém: ${p.indList.join(", ")}, …`));
   const fL=field("Bloco lógico do arquivo (byte ÷ 1024)","i-l"), fB=field("Bloco do disco","i-b");
   box.append(h("div",{class:"fields"},fL.el,fB.el));
   checkBtn(box,()=>{ const {disk} = P3.inodeBlock(p); const o1=+fL.input.value===p.L, o2=+fB.input.value===disk; mark(fL.input,o1); mark(fB.input,o2);
     const exp = `${esc(p.off)} ÷ 1024 = bloco lógico <b>${esc(p.L)}</b>. ` + (p.L<10 ? `É um dos 10 diretos: posição d${p.L} do i-nodo → bloco <b>${disk}</b>.` : `Passou dos 10 diretos: entrada ${p.L-10} do bloco indireto ${p.ind} → bloco <b>${disk}</b>. Esse acesso custa uma leitura a mais (o bloco indireto).`);
     return {frac:([o1,o2].filter(Boolean).length)/2, exp}; },done);
 }};

/* ---- tamanho máximo de arquivo (i-nodo) */
DRILLS.inodemax={name:"Tamanho máximo (i-nodo)",area:"arq",xp:20,desc:"Diretos + indireto simples, duplo e triplo: quantos blocos e qual o tamanho máximo do arquivo.",
 gen(){ return P3.GEN.inodemax(Math.random); },
 render(p,box,done){
   const fmt=x=>x.toLocaleString("pt-BR"), blk=p.block>=1024?(p.block/1024)+" KB":p.block+" bytes";
   const ind=["um indireto simples","um indireto simples e um duplo","um indireto simples, um duplo e um triplo"][p.levels-1];
   box.append(h("p",{class:"prompt"},`Blocos de ${blk}, endereços de ${p.addr} bytes. O i-nodo tem ${p.direct} endereços diretos, ${ind}. Qual o número máximo de blocos de um arquivo e qual o tamanho máximo, em KB?`));
   const fB=field("Nº máximo de blocos","im-b"), fK=field("Tamanho máximo (KB)","im-k");
   box.append(h("div",{class:"fields"},fB.el,fK.el));
   checkBtn(box,()=>{
     const r=P3.inodeMax(p);
     const o1=P3.parseNum(fB.input.value)===r.blocks, o2=P3.parseKB(fK.input.value)===r.kb; mark(fB.input,o1); mark(fK.input,o2);
     const terms=[["diretos",p.direct],["simples",r.n]]; if(p.levels>=2) terms.push(["duplo",r.n**2]); if(p.levels>=3) terms.push(["triplo",r.n**3]);
     const sum=[p.direct,r.n,...(p.levels>=2?[`${r.n}²`]:[]),...(p.levels>=3?[`${r.n}³`]:[])].join(" + ");
     let exp=`Endereços por bloco: n = ${p.block} ÷ ${p.addr} = <b>${fmt(r.n)}</b>.<br>Blocos: <span class="mono">${p.levels>=2?sum+" = ":""}${terms.map(t=>fmt(t[1])).join(" + ")} = <b>${fmt(r.blocks)}</b></span>.<br>Tamanho: <span class="mono">${fmt(r.blocks)} × ${blk} = <b>${fmt(r.kb)} KB</b></span>`;
     if(r.kb>=1024) exp+=` (${P3.sizeLabel(r.kb)})`;
     exp+=".";
     if(p.levels>=2){ const top=terms[terms.length-1], topKb=top[1]*p.block/1024; exp+=`<br>O termo que domina é o ${top[0]==="duplo"?"n²":"n³"}: ${fmt(top[1])} blocos, cerca de ${P3.sizeLabel(topKb)}, quase todo o total.`; }
     return {frac:([o1,o2].filter(Boolean).length)/2, exp};
   },done);
 }};

/* ---- mapa de bits x lista de livres */
DRILLS.livres={name:"Mapa de bits x lista de livres",area:"arq",xp:20,desc:"Quantos blocos o mapa de bits e a lista de livres ocupam, e qual ocupa menos naquele disco.",
 gen(){ return P3.GEN.livres(Math.random); },
 render(p,box,done){
   const fmt=x=>x.toLocaleString("pt-BR"), r0=P3.freeSpace(p);
   const disk=p.diskBytes>=2**40?(p.diskBytes/2**40)+" TB":(p.diskBytes/2**30)+" GB";
   const pct=(p.free/r0.total*100).toLocaleString("pt-BR",{maximumFractionDigits:1});
   box.append(h("p",{class:"prompt"},`Disco de ${disk}, blocos de ${fmt(p.block)} bytes, endereço de bloco de ${p.addr} bytes. Há ${fmt(p.free)} blocos livres (${pct}% do disco). Quantos blocos ocupam o mapa de bits e a lista de livres? Qual dos dois ocupa menos agora?`));
   const fM=field("Blocos do mapa de bits","lv-m"), fP=field("Endereços úteis por bloco da lista","lv-p"), fL=field("Blocos da lista de livres","lv-l");
   box.append(h("div",{class:"fields"},fM.el,fP.el,fL.el));
   const opts=[["bitmap","Mapa de bits"],["lista","Lista de livres"],["empate","Empate"]]; let sel=null;
   const pickRow=h("div",{class:"row"},h("span",{class:"muted"},"Ocupa menos:"));
   const btns=opts.map(([k,t])=>{ const b=h("button",{class:"victim-pick","aria-pressed":"false"},t);
     b.addEventListener("click",()=>{ sel=k; btns.forEach(x=>x.b.setAttribute("aria-pressed",String(x.k===k))); });
     pickRow.append(b); return {k,b}; });
   box.append(pickRow);
   checkBtn(box,()=>{
     const r=P3.freeSpace(p), name={bitmap:"o mapa de bits",lista:"a lista de livres",empate:"nenhum dos dois (empate)"};
     const o1=P3.parseNum(fM.input.value)===r.bitmapBlocks, o2=P3.parseNum(fP.input.value)===r.perBlock, o3=P3.parseNum(fL.input.value)===r.listBlocks, o4=sel===r.smaller;
     mark(fM.input,o1); mark(fP.input,o2); mark(fL.input,o3);
     btns.forEach(x=>{ x.b.disabled=true; if(x.k===r.smaller) x.b.classList.add("right"); else if(x.k===sel) x.b.classList.add("wrong"); });
     const bits=8*p.block;
     const exp=`Blocos do disco: ${fmt(p.diskBytes)} ÷ ${fmt(p.block)} = <b>${fmt(r.total)}</b>.<br>Mapa de bits: <span class="mono">${fmt(r.total)} ÷ (8 × ${fmt(p.block)}) = ${fmt(r.total)} ÷ ${fmt(bits)} = <b>${fmt(r.bitmapBlocks)}</b></span> blocos (arredondado para cima).<br>Endereços úteis por bloco: <span class="mono">${fmt(p.block)} ÷ ${p.addr} − 1 = <b>${fmt(r.perBlock)}</b></span>.<br>Lista: <span class="mono">${fmt(p.free)} ÷ ${fmt(r.perBlock)} = <b>${fmt(r.listBlocks)}</b></span> blocos (arredondado para cima).<br>Ocupa menos: <b>${name[r.smaller]}</b> (${fmt(r.bitmapBlocks)} contra ${fmt(r.listBlocks)}). A lista só ocupa menos com o disco quase cheio, porque seu tamanho cresce com os blocos livres; o mapa de bits tem tamanho fixo.`;
     return {frac:[o1,o2,o3,o4].filter(Boolean).length/4, exp};
   },done);
 }};

/* ---- perguntas de conceito */
DRILLS.quiz={name:"Perguntas de conceito",area:"all",xp:10,desc:"Múltipla escolha com o vocabulário dos slides.",
 gen(area){ const pool=QUIZ.filter(q=>!area||area==="all"||q.a===area); const q=pick(pool); return {q, order:shuffle(q.o.map((_,i)=>i))}; },
 pack(p){ return {qi:QUIZ.indexOf(p.q), q:p.q.q, order:p.order}; },
 unpack(o){ const q=QUIZ[o.qi]; if(!q||!Array.isArray(o.order)||o.order.length!==q.o.length||[...o.order].sort().some((v,i)=>v!==i)) throw new Error("p inválido"); return {q, order:o.order}; },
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
  const key=alg==="Ótimo"?"OPT":alg; const st=P3.simulate(refs,nf,key);
  const rows=[h("tr",{},h("th",{},"ref"),...st.map(s=>h("th",{},s.p))),h("tr",{},h("th",{},"falta"),...st.map(s=>h("td",{class:s.fault?"f":""},s.fault?"P":"—")))];
  if(alg==="Ótimo") rows.push(h("tr",{},h("th",{},""),...st.map(s=>h("td",{},s.fault?"("+s.mem.slice().sort((a,b)=>a-b).join(",")+")":""))));
  else for(let r=0;r<nf;r++) rows.push(h("tr",{},h("th",{},""),...st.map(s=>{ if(alg==="FIFO"&&!s.fault) return h("td",{},""); return h("td",{},s.mem.slice().reverse()[r]??""); })));
  return {el:h("div",{class:"tblwrap"},h("table",{class:"t"},...rows)), faults:st.filter(s=>s.fault).length};
}
const LESSONS=P3.buildLessons({h,P_,STEPS,TBL,SUB,NOTE,diskChart,substLessonTable,diskOrder:P3.diskOrder});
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
  panel.append(h("div",{class:"row"},go,reportLink(P3.issueUrl({where:"Aula: "+L.t,params:{aula:id},answer:"",expected:""}),"Reportar erro nesta aula")));
  return panel;
}

/* ============================================================ helpers de UI de exercício */
function field(label,id){ const input=h("input",{id,inputmode:"text",autocomplete:"off"}); return {input, el:h("div",{class:"field"},h("label",{for:id},label),input)}; }
function mark(input,ok){ input.classList.remove("okf","badf"); input.classList.add(ok?"okf":"badf"); input.readOnly=true; }
function checkBtn(box,fn,done){ const b=h("button",{class:"btn primary"},"Conferir"); b.addEventListener("click",()=>{ b.remove(); let r; try{ r=fn(); }catch(e){ if(reportCtx&&reportCtx.fallback){ reportCtx.fallback(); return; } throw e; } showResult(box,r,done); }); box.append(h("div",{class:"row"},b)); }
let reportCtx=null;
const reportLink=(href,text)=>h("a",{class:"report-link",href,target:"_blank",rel:"noopener"},text);
const plainText=html=>{ const d=document.createElement("div"); d.innerHTML=(html||"").replace(/<(br|\/li|\/p|\/div|\/tr)[^>]*>/gi,"$& "); return d.textContent.replace(/\s+/g," ").trim(); };
function shortText(t,n){ t=String(t||"").replace(/\s+/g," ").trim(); return t.length>n?t.slice(0,n)+"…":t; }
function collectAnswer(box){
  const parts=[];
  box.querySelectorAll("input").forEach(i=>{
    const lab=i.id&&box.querySelector(`label[for="${i.id}"]`); const name=lab?lab.textContent.trim():i.id;
    if(i.type==="checkbox"){ if(i.checked) parts.push(name); }
    else if(i.value.trim()) parts.push(`${name}: ${i.value.trim()}`);
  });
  const sel=[...box.querySelectorAll('button[aria-pressed="true"]')].map(b=>b.classList.contains("ref")?(b.title||b.textContent):b.textContent.trim());
  if(sel.length) parts.push("marcou: "+sel.join(", "));
  const pick_=box.querySelector(".opt.wrong, .victim-pick.wrong")||box.querySelector(".opt.right, .victim-pick.right");
  if(pick_) parts.push("escolheu: "+pick_.textContent.trim());
  return shortText(parts.join(" | "),300);
}
function buildReport(box,r){
  if(r.report) return r.report;
  if(!reportCtx) return null;
  const {id,d,p}=reportCtx;
  const packed=d.pack?d.pack(p):p;
  const link=P3.publicBase(location)+"#treino-"+id+"?p="+P3.encodeParams(packed);
  return {where:d.name, params:packed, link, answer:collectAnswer(box), expected:shortText(plainText(r.exp),300)};
}
function showResult(box,r,done){
  const cls = r.frac>=1?"ok": r.frac>0?"part":"bad";
  const title = r.frac>=1?"Certo":r.frac>0?`Parcial · ${Math.round(r.frac*100)}%`:"Errado";
  const fb=h("div",{class:"feedback "+cls,role:"status"},h("h3",{},title),h("div",{class:"explain",html:r.exp}));
  if(r.extra) fb.append(r.extra);
  const rep=buildReport(box,r);
  if(rep) fb.append(h("p",{class:"muted report"},reportLink(P3.issueUrl(rep),"Reportar erro neste exercício")));
  box.append(fb); done(r.frac);
}

/* ============================================================ roteamento */
const view=$("#view");
let current=null, routeP=null;
function route(){
  const raw=(location.hash||"#hoje").slice(1); const qi=raw.indexOf("?");
  const r=qi<0?raw:raw.slice(0,qi);
  routeP=qi<0?null:new URLSearchParams(raw.slice(qi+1)).get("p");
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
  const genArg=()=>id==="quiz"?quizArea:id==="disco"?"filtro":undefined;
  let linkedP=routeP; routeP=null;
  const stripP=()=>{ if(location.hash.includes("?")) history.replaceState(null,"",location.href.split("#")[0]+"#treino-"+id); };
  function round(){
    body.replaceChildren();
    let p=null;
    const o=linkedP?P3.decodeParams(linkedP):null; linkedP=null;
    const finish=(frac)=>{
      const ok=frac>=1;
      record(id,ok,frac);
      if(id==="disco"){ const k="disco:"+p.alg; const s2=S.stats[k]||(S.stats[k]={n:0,ok:0,run:0,bestRun:0}); s2.n++; if(ok) s2.ok++; }
      const gain=Math.round(d.xp*frac);
      if(id==="quiz"){ if(ok) credit(["quiz:"+p.q.a,"quiz:any"]); }
      else if(ok) credit([id]);
      const st=S.stats[id];
      addXP(gain + (st.run>0 && st.run%5===0 ? 25 : 0), st.run>0 && st.run%5===0 ? `· ${st.run} seguidos neste treino (+25)` : "");
      body.append(h("div",{class:"row"},next));
    };
    let shown=false;
    if(o){
      try{
        p=d.unpack?d.unpack(o):o;
        if(id!=="quiz"&&!P3.matchesGen(()=>P3.GEN[id](Math.random),p,{enums:["alg","dir","mode","kind","unit","ask"]})) throw new Error("p inválido");
        reportCtx={id,d,p,fallback:()=>{ reportCtx.fallback=null; round(); }};
        d.render(p,body,finish); shown=true;
      }catch(e){ body.replaceChildren(); }
    }
    if(!shown){ stripP(); p=d.gen(genArg()); reportCtx={id,d,p}; d.render(p,body,finish); }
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
    card.append(h("p",{class:"muted report"},reportLink(P3.issueUrl({where:"Carta "+c.id,params:{carta:c.id},answer:"",expected:""}),"Reportar erro nesta carta")));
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
  const p=d.gen(id==="quiz"?"all":undefined); reportCtx={id,d,p};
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
function armBtn(label,done,fn,quiet){
  const b=h("button",{class:"btn"},label);
  b.addEventListener("click",()=>{ if(b.dataset.arm){ delete b.dataset.arm; b.textContent=label; b.classList.remove("primary"); if(quiet){ fn(); return; } fn(); save(); render(); toast(done); } else { b.dataset.arm=1; b.textContent="Toque de novo para confirmar"; b.classList.add("primary"); setTimeout(()=>{ delete b.dataset.arm; b.textContent=label; b.classList.remove("primary"); },3000); } });
  return b;
}
/* ---- exportar e importar progresso */
const MAX_IMPORT=2*1024*1024;
function exportProgress(){
  const blob=new Blob([JSON.stringify(S,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);
  const a=h("a",{href:url,download:"campanha-p3-so-progresso-"+todayISO()+".json"});
  document.body.append(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function importProgress(file){
  if(!file) return;
  if(file.size>MAX_IMPORT){ toast("Arquivo grande demais para ser um progresso."); return; }
  const fr=new FileReader();
  fr.onerror=()=>toast("Não foi possível ler o arquivo.");
  fr.onload=()=>{
    let obj; try { obj=JSON.parse(String(fr.result)); } catch(e){ toast("O arquivo não é um JSON válido."); return; }
    const r=P3.validateState(obj);
    if(!r.ok){ toast(esc(r.error)); return; }
    S=Object.assign(blank(),r.state); cardQueue=[]; sim=null; save(); render(); toast("Progresso importado.");
  };
  fr.readAsText(file);
}
let importInput=null;
function pickImport(){
  if(!importInput){
    importInput=h("input",{type:"file",accept:"application/json,.json",hidden:"",tabindex:"-1","aria-hidden":"true"});
    importInput.addEventListener("change",()=>{ const f=importInput.files[0]; importInput.value=""; importProgress(f); });
    document.body.append(importInput);
  }
  importInput.click();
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
    ...opts.map(([l,done,d,fn])=>h("div",{class:"task",style:"grid-template-columns:1fr auto"},h("div",{},h("b",{},l),h("div",{class:"muted",style:"font-size:.88rem"},d)),armBtn(l,done,fn))),
    h("div",{class:"task",style:"grid-template-columns:1fr auto"},h("div",{},h("b",{},"Exportar progresso"),h("div",{class:"muted",style:"font-size:.88rem"},"Baixa um arquivo com o progresso deste navegador.")),(()=>{ const b=h("button",{class:"btn"},"Exportar progresso"); b.addEventListener("click",exportProgress); return b; })()),
    h("div",{class:"task",style:"grid-template-columns:1fr auto"},h("div",{},h("b",{},"Importar progresso"),h("div",{class:"muted",style:"font-size:.88rem"},"Isso substitui o progresso deste navegador.")),armBtn("Importar progresso","",pickImport,true)));
}

route();

// PWA: só em http(s). O aviso de versão nova é persistente, diferente do toast.
if("serviceWorker" in navigator && /^https?:/.test(location.protocol)){
  const showUpdate=reg=>{
    if(document.getElementById("update")) return;
    const b=h("button",{type:"button"},"Atualizar");
    b.addEventListener("click",()=>{ b.disabled=true; (reg.waiting||{postMessage(){}}).postMessage("skipWaiting"); });
    document.body.append(h("div",{class:"update",id:"update",role:"status"},h("span",{},"Versão nova disponível"),b));
  };
  const hadController=!!navigator.serviceWorker.controller; let reloaded=false;
  navigator.serviceWorker.addEventListener("controllerchange",()=>{ if(!hadController||reloaded) return; reloaded=true; location.reload(); });
  navigator.serviceWorker.register("sw.js").then(reg=>{
    if(reg.waiting&&navigator.serviceWorker.controller) showUpdate(reg);
    reg.addEventListener("updatefound",()=>{ const w=reg.installing; if(!w) return; w.addEventListener("statechange",()=>{ if(w.state==="installed"&&navigator.serviceWorker.controller) showUpdate(reg); }); });
  }).catch(()=>{});
}
