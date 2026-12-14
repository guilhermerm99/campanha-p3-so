const test=require("node:test"); const assert=require("node:assert/strict");
const fs=require("node:fs"); const path=require("node:path");
const {computeVersion}=require("../scripts/bump-sw.js");
const ROOT=path.join(__dirname,"..");
const src=fs.readFileSync(path.join(ROOT,"sw.js"),"utf8");
const ASSETS=JSON.parse(src.match(/const ASSETS=(\[[\s\S]*?\]);/)[1]);

test("SW: VERSION bate com o hash dos arquivos (rode node scripts/bump-sw.js)",()=>{
  const v=src.match(/^const VERSION="([0-9a-f]{12})";/m);
  assert.ok(v,"VERSION ausente");
  assert.equal(v[1],computeVersion(ROOT));
});

test("SW: todo item de ASSETS existe no disco",()=>{
  for(const a of ASSETS){ if(a==="./") continue; assert.ok(fs.existsSync(path.join(ROOT,a)),a+" nao existe"); }
});

test("SW: todo arquivo servido esta em ASSETS",()=>{
  const set=new Set(ASSETS);
  const skipRoot=/^(README\.md|LICENSE.*|sw\.js|_config\.yml)$/, skipFiles=new Set(["fonts/OFL.txt"]), skipDirs=new Set(["test","docs","scripts"]);
  const want=[];
  for(const e of fs.readdirSync(ROOT,{withFileTypes:true})){
    if(e.name.startsWith(".")||skipRoot.test(e.name)||skipDirs.has(e.name)) continue;
    if(e.isDirectory()){ for(const f of fs.readdirSync(path.join(ROOT,e.name))) if(!skipFiles.has(e.name+"/"+f)) want.push(e.name+"/"+f); }
    else want.push(e.name);
  }
  assert.ok(want.length>10);
  for(const w of want) assert.ok(set.has(w),w+" falta em ASSETS");
  assert.ok(set.has("./"));
});
