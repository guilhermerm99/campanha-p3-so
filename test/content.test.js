const test=require("node:test"); const assert=require("node:assert/strict");
const fs=require("node:fs"); const path=require("node:path");
const P3=require("../algos.js");
const C=require("../content.js");
const {buildLessons}=require("../lessons.js");

const NO_OLD=/prova (de )?20\d\d|provas antigas/i;

test("QUIZ: indice da resposta valido e textos nao vazios",()=>{
  assert.ok(C.QUIZ.length>0);
  C.QUIZ.forEach((x,i)=>{
    assert.ok(Number.isInteger(x.c)&&x.c>=0&&x.c<x.o.length,"QUIZ["+i+"].c");
    assert.ok(x.q&&x.q.trim(),"QUIZ["+i+"].q");
    assert.ok(x.e&&x.e.trim(),"QUIZ["+i+"].e");
  });
});

test("CARDS: ids unicos e q, r nao vazios",()=>{
  const ids=new Set();
  C.CARDS.forEach(c=>{
    assert.ok(!ids.has(c.id),"id repetido "+c.id); ids.add(c.id);
    assert.ok(c.q&&c.q.trim(),c.id+".q"); assert.ok(c.r&&c.r.trim(),c.id+".r");
  });
});

test("MISSIONS: toda tarefa aponta para um gerador ou treino conhecido",()=>{
  const extra=["quiz","cartas","simulado"];
  C.MISSIONS.forEach(m=>m.tasks.forEach(([k])=>{
    const key=k.split(":")[0];
    assert.ok(key in P3.GEN||extra.includes(key),m.id+": "+k);
  }));
});

test("LV_TASKS usam niveis de LV",()=>{
  C.LV_TASKS.forEach(([t,a])=>assert.ok(C.LV.includes(a),t));
  C.LV.forEach(l=>assert.ok(C.LV_FULL[l]));
});

test("nenhum texto cita provas antigas",()=>{
  assert.ok(!NO_OLD.test(JSON.stringify([C.QUIZ,C.CARDS,C.MISSIONS])));
  assert.ok(!NO_OLD.test(fs.readFileSync(path.join(__dirname,"../lessons.js"),"utf8")));
});

test("buildLessons monta todas as aulas sem DOM",()=>{
  assert.equal(typeof buildLessons,"function");
  const el=(tag,attrs,...kids)=>({tag,attrs,kids});
  const w=()=>el("x",{});
  const ui={h:el,P_:w,STEPS:w,TBL:w,SUB:w,NOTE:w,diskChart:w,substLessonTable:()=>({el:w(),faults:0}),diskOrder:P3.diskOrder};
  const L=buildLessons(ui);
  const ids=Object.keys(L);
  assert.ok(ids.length>0);
  ids.forEach(id=>{ assert.ok(L[id].t,id); assert.ok(Array.isArray(L[id].body()),id); });
  ["trad","multi","subst","vitima","disco","pos","fat","inode","inodemax","livres","clock","niveis","area-mem","area-arq","area-es"].forEach(id=>assert.ok(L[id],id));
});
