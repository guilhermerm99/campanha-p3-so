// Atualiza a VERSION de sw.js com o hash dos arquivos listados em ASSETS.
// Rode depois de mudar qualquer arquivo servido: node scripts/bump-sw.js
const fs=require("node:fs"); const path=require("node:path"); const crypto=require("node:crypto");

function readAssets(root){
  const src=fs.readFileSync(path.join(root,"sw.js"),"utf8");
  const m=src.match(/const ASSETS=(\[[\s\S]*?\]);/);
  if(!m) throw new Error("ASSETS nao encontrado em sw.js");
  return JSON.parse(m[1]);
}

function computeVersion(root){
  const h=crypto.createHash("sha256");
  for(const a of readAssets(root)){
    if(a==="./"||a==="sw.js") continue;
    h.update(fs.readFileSync(path.join(root,a)));
  }
  return h.digest("hex").slice(0,12);
}

if(require.main===module){
  const root=path.join(__dirname,"..");
  const file=path.join(root,"sw.js");
  const v=computeVersion(root);
  const src=fs.readFileSync(file,"utf8");
  const out=src.replace(/^const VERSION="[0-9a-f]*";/m,'const VERSION="'+v+'";');
  if(out!==src) fs.writeFileSync(file,out);
  console.log("VERSION "+v);
}
module.exports={computeVersion,readAssets};
