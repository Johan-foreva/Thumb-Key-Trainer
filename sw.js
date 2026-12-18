const CACHE="thumb-key-trainer-v3";
const FILES=["./","./index.html","./style.css","./app.js","./manifest.webmanifest","./sentences/basic.json","./icons/icon-192.png","./icons/icon-512.png"];

self.addEventListener("install",event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await Promise.all(FILES.map(async url=>{
    const request=new Request(url,{cache:"reload"});
    const response=await fetch(request);
    if(!response.ok)throw new Error("Не удалось обновить ресурс: "+url);
    await cache.put(request,response);
  }));
  // One-time migration: the previous app has no update prompt to activate this worker.
  const keys=await caches.keys();
  if(keys.includes("thumb-key-trainer-v2"))await self.skipWaiting();
})()));

self.addEventListener("message",event=>{
  if(event.data?.type==="SKIP_WAITING")self.skipWaiting();
});

self.addEventListener("activate",event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith("thumb-key-trainer-")&&key!==CACHE).map(key=>caches.delete(key)));
  await self.clients.claim();
})()));

self.addEventListener("fetch",event=>{
  if(event.request.method!=="GET")return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin)return;
  event.respondWith((async()=>{
    const cached=await caches.match(event.request);
    if(cached)return cached;
    try{
      const response=await fetch(event.request);
      if(response.ok){
        const cache=await caches.open(CACHE);
        await cache.put(event.request,response.clone());
      }
      return response;
    }catch(error){
      if(event.request.mode==="navigate"){
        const fallback=await caches.match("./");
        if(fallback)return fallback;
      }
      throw error;
    }
  })());
});