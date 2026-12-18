import fs from 'node:fs';
import crypto from 'node:crypto';
const files=fs.readdirSync('dist/assets').map(x=>'./assets/'+x);
const cache='minhas-financas-'+crypto.createHash('sha256').update(files.join()).digest('hex').slice(0,12);
fs.writeFileSync('dist/sw.js',`const CACHE=${JSON.stringify(cache)},FILES=${JSON.stringify(['./','./index.html','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png',...files])};
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('minhas-financas-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const path=new URL(e.request.url).pathname;if(path.endsWith('/recuperar.html')||path.endsWith('/recovery.js'))return;if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;e.respondWith(caches.open(CACHE).then(async c=>{const hit=await c.match(e.request,{ignoreSearch:true});if(hit)return hit;try{return await fetch(e.request)}catch{if(e.request.mode==='navigate')return c.match('./index.html');throw Error('Offline');}}));});`);
console.log('Cache offline preparado: '+files.length+' recursos compilados.');
