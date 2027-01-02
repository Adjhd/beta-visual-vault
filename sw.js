const prefix='vault:'+self.registration.scope+':'
const cacheName=prefix+'v5:b05144fe63dcb2431706'
const shell=['./','./index.html','./assets/app.js','./assets/app.css','./manifest.webmanifest',
  './icons/vault-192.png','./icons/vault-512.png','./icons/apple-touch-icon.png','./vault/config.json','./vault/meta.enc']
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(cacheName)
  await cache.addAll(shell.map(url=>new Request(url,{cache:'reload'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const stale=(await caches.keys()).filter(key=>key.startsWith(prefix) && key!==cacheName)
  for(const key of stale) await caches.delete(key)
  await self.clients.claim()
  // An older cache-first worker may have served its own UI on the update navigation.
  if(stale.length) {
    const windows=await self.clients.matchAll({type:'window'})
    // Navigation fetches depend on activation completing. Do not block waitUntil on them.
    for(const client of windows) {
      if(client.url.startsWith(self.registration.scope)) client.navigate(client.url).catch(()=>{})
    }
  }
})()))
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET' || !e.request.url.startsWith(self.registration.scope)) return
  const path=e.request.url.slice(self.registration.scope.length)
  if(!shell.includes('./'+path) && !/^vault\/[tf]_[a-f0-9]{12}\.enc$/.test(path)) return
  e.respondWith((async()=>{
    const cache=await caches.open(cacheName)
    const hit=await cache.match(e.request)
    if(hit) return hit
    const response=await fetch(e.request)
    if(response.status===200 && path.endsWith('.enc')) {
      try {await cache.put(e.request,response.clone())} catch {}
    }
    return response
  })())
})
