const C='desayunos-v6';
const FILES=['./','./index.html','./manifest.json','./icon-192.png','./icon-512.png','./fondos/fondo1.jpg','./fondos/fondo2.jpg','./fondos/fondo3.jpg','./fondos/fondo4.jpg','./fondos/fondo5.jpg','./fondos/fondo6.jpg','./fondos/fondo7.jpg','./fondos/fondo8.jpg','./fondos/fondo9.jpg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
// Red primero (para recibir actualizaciones); si no hay internet, usa la copia guardada
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).pathname.startsWith('/api/'))return;
 e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r})
 .catch(()=>caches.match(e.request).then(r=>r||caches.match('./index.html'))))});
