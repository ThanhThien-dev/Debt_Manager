// Mở được app khi mất mạng: ưu tiên bản mới trên mạng, không được thì dùng bản đã lưu
const C="quan-ly-no-1",F=["/","/sync.js","/manifest.webmanifest","/icon-192.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==location.origin||u.pathname.startsWith("/api/"))return;
  e.respondWith((async()=>{const c=await caches.open(C),old=await c.match(u.pathname);
    const net=fetch(e.request).then(r=>{if(r.ok&&!r.redirected)e.waitUntil(c.put(u.pathname,r.clone()));return r});
    if(!old)return net;
    return Promise.race([net.then(r=>r.ok?r:old,()=>old),new Promise(r=>setTimeout(r,4000,old))]).then(r=>r.bodyUsed?c.match(u.pathname):r)})())});
