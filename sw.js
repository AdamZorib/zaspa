// Tylko własny katalog aplikacji i tylko wybrane przez trenera, kompletne pakiety.
const wersja='67a1980283ff5a62',scope=self.registration.scope,prefix='zaspa@'+scope+'#',znacznik=scope+'__gotowe__';
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{if(e.data==='wersja')e.ports[0]?.postMessage(wersja)});

async function zPakietu(url,biezace){
 const keys=(await caches.keys()).filter(k=>k.startsWith(prefix)).reverse();
 const obecne=keys.filter(k=>k.startsWith(prefix+wersja+':'));
 const poprzednie=biezace?[]:keys.filter(k=>!obecne.includes(k));
 for(const k of [...obecne,...poprzednie]){
   const cache=await caches.open(k);
   if(!await cache.match(znacznik))continue;
   const hit=await cache.match(url);
   if(hit)return hit
 }
}
async function zakres(request,hit){
 const range=request.headers.get('range');
 if(!range)return hit;
 const b=await hit.blob(),m=/^bytes=(\d*)-(\d*)$/.exec(range.trim());
 const fail=()=>new Response(null,{status:416,headers:{'Content-Range':'bytes */'+b.size}});
 if(!m||(!m[1]&&!m[2]))return fail();
 const start=m[1]?+m[1]:Math.max(0,b.size-Number(m[2]));
 const end=m[1]&&m[2]?Math.min(+m[2],b.size-1):b.size-1;
 if(start>end||start>=b.size)return fail();
 const h=new Headers({'Content-Range':'bytes '+start+'-'+end+'/'+b.size,'Content-Length':String(end-start+1),'Content-Type':hit.headers.get('Content-Type')||b.type,'Accept-Ranges':'bytes'});
 return new Response(b.slice(start,end+1),{status:206,headers:h})
}
self.addEventListener('fetch',e=>{
 const req=e.request;
 if(req.method!=='GET'||!req.url.startsWith(scope)||new URL(req.url).search)return;
 const target=new URL(req.url);target.hash='';
 const key=target.href.slice(scope.length)||'index.html';
 if(key==='sw.js'||req.headers.get('X-Zaspa-Zapis'))return;
 const url=scope+key, media=/\.(mp4|mp3|jpg|webp|pdf|woff2|svg)$/.test(key);
 e.respondWith((async()=>{
  if(media){
   const local=await zPakietu(url,true).catch(()=>null);
   if(local)return zakres(req,local)
  }
  try{
    const r=await fetch(req);
    if(r.status<500)return r;
    const reserve=await zPakietu(url,false);
    return reserve?zakres(req,reserve):r
  }catch{
    const reserve=await zPakietu(url,false).catch(()=>null);
    if(reserve)return zakres(req,reserve);
    if(req.mode==='navigate')return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>ZASPA</title><p>Brak połączenia. Otwórz ZASPĘ w sieci i zapisz trening na tym urządzeniu.</p>',{status:503,headers:{'Content-Type':'text/html;charset=utf-8'}});
    return Response.error()
  }
 })())
});
