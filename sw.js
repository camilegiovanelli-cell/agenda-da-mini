const CACHE='agenda-mile-typed-reminders-v19';
const FILES=['./','./index.html','./manifest.json','./icon.svg','./avatar-mile.png','./icon-192.png','./icon-512.png','./cloud-client.js'];
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(FILES);await self.skipWaiting()})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)));await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const url=new URL(event.request.url);
 const isAppHtml=url.pathname.endsWith('/')||url.pathname.endsWith('/index.html');
 if(isAppHtml){event.respondWith((async()=>{const cache=await caches.open(CACHE);try{const response=await fetch(event.request,{cache:'no-store'});if(response&&response.ok)await cache.put(event.request,response.clone());return response}catch(error){return (await cache.match(event.request))||(await cache.match('./index.html'))}})());return}
 event.respondWith((async()=>{const cached=await caches.match(event.request);if(cached)return cached;try{const response=await fetch(event.request);if(response&&response.ok){const cache=await caches.open(CACHE);cache.put(event.request,response.clone())}return response}catch(error){return caches.match('./')}})());
});

self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil((async()=>{const wins=await self.clients.matchAll({type:'window',includeUncontrolled:true});for(const client of wins){if('focus'in client)return client.focus()}if(self.clients.openWindow)return self.clients.openWindow('./')})())});

self.addEventListener('push',event=>{let data={};try{data=event.data?event.data.json():{}}catch(e){data={body:event.data?event.data.text():'Você tem um compromisso agora.'}}const title=data.title||'Agenda da Mile 💜';const options={body:data.body||'Você tem um compromisso agora.',icon:'./icon-192.png',badge:'./icon-192.png',tag:data.tag||'mile-reminder',renotify:true,requireInteraction:true,data:{url:data.url||'/'}};event.waitUntil(self.registration.showNotification(title,options))});
self.addEventListener('notificationclick',event=>{event.notification.close();const target=event.notification.data&&event.notification.data.url||'/';event.waitUntil((async()=>{const wins=await self.clients.matchAll({type:'window',includeUncontrolled:true});for(const client of wins){if('focus'in client){await client.focus();if('navigate'in client)await client.navigate(target);return}}if(self.clients.openWindow)return self.clients.openWindow(target)})())});
