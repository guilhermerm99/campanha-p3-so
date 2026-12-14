const VERSION="94af9ab205ad";
const ASSETS=[
  "./",
  "index.html",
  "styles.css",
  "algos.js",
  "content.js",
  "lessons.js",
  "app.js",
  "manifest.webmanifest",
  "fonts/atkinson-mono-400.woff2",
  "fonts/atkinson-mono-600.woff2",
  "fonts/atkinson-next-400.woff2",
  "fonts/atkinson-next-600.woff2",
  "fonts/atkinson-next-700.woff2",
  "fonts/kalam-700.woff2",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-512.png",
  "icons/og.png"
];
const CACHE="p3-"+VERSION;

self.addEventListener("install",e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)));
});

self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});

self.addEventListener("fetch",e=>{
  const req=e.request;
  if(req.method!=="GET") return;
  const url=new URL(req.url);
  if(url.origin!==self.location.origin) return;
  // navegacao ignora hash e query e cai no index.html em cache
  const key=req.mode==="navigate"?new Request("./index.html"):req;
  e.respondWith(caches.open(CACHE).then(async c=>{
    const hit=await c.match(key);
    const net=fetch(key).then(r=>{ if(r&&r.ok&&r.type==="basic") c.put(key,r.clone()); return r; });
    if(hit){ net.catch(()=>{}); return hit; }
    return net;
  }));
});

self.addEventListener("message",e=>{
  if(e.data==="skipWaiting") self.skipWaiting();
});
