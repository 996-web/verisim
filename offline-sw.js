// Scope is the VeriSim directory. Cache only release assets, never imported user code or external URLs.
importScripts('./offline-assets.js');
const ROOT=new URL('./',self.location.href);
const PREFIX='verisim-offline-',META=PREFIX+'meta',KEY=new URL('__offline_state__',ROOT).href;
const VERSION=OFFLINE_VERSION,ASSETS=OFFLINE_ASSETS;
const total=ASSETS.reduce((s,a)=>s+a.size,0);
let preparing=false;
const urlFor=p=>new URL(p,ROOT).href;
async function state(){const c=await caches.open(META),r=await c.match(KEY);return r?await r.json():null;}
async function setState(value){const c=await caches.open(META);await c.put(KEY,new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}}));}
async function readyStatus(){
 const s=await state();if(!s||!await caches.has(s.cache))return {ready:false,version:VERSION,bytes:0};
 const c=await caches.open(s.cache);const keys=await c.keys();return {ready:keys.length===s.count,version:s.version,bytes:s.bytes,update:s.version!==VERSION};
}
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
async function prepare(send){
 if(preparing)throw Error('已有离线下载正在运行');
 preparing=true;const name=PREFIX+'release-'+VERSION+'-'+Date.now();let received=0,lastProgress=0;
 try{
  const cache=await caches.open(name);
  for(const a of ASSETS){
   const url=urlFor(a.path),controller=new AbortController();let timer;
   const reset=()=>{clearTimeout(timer);timer=setTimeout(()=>controller.abort(),90000);};
   reset();
   try{
    const r=await fetch(url,{cache:'reload',signal:controller.signal});
    if(!r.ok||r.type==='opaque')throw Error('HTTP '+r.status+' · '+a.path);
    const bytes=new Uint8Array(a.size);let offset=0;
    const append=d=>{if(offset+d.length>bytes.length)throw Error('资源版本不一致：'+a.path);bytes.set(d,offset);offset+=d.length;reset();const now=Date.now();if(now-lastProgress>=100||offset===a.size){lastProgress=now;send({type:'progress',received:received+offset,total,path:a.path});}};
    if(r.body?.getReader){const reader=r.body.getReader();for(;;){const {done,value}=await reader.read();if(done)break;append(value);}}
    else append(new Uint8Array(await r.arrayBuffer()));
    if(offset!==a.size)throw Error('资源未完整下载：'+a.path);
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('');
    if(hash!==a.sha256)throw Error('资源校验失败，请等待网站更新后重试：'+a.path);
    // Use decoded payload, not original compressed Content-Length/Encoding.
    const headers=new Headers();headers.set('Content-Type',r.headers.get('Content-Type')||'application/octet-stream');
    if(a.path.endsWith('.wasm'))headers.set('Content-Type','application/wasm');
    if(a.path.endsWith('.js'))headers.set('Content-Type','text/javascript; charset=utf-8');
    if(a.path.endsWith('.html'))headers.set('Content-Type','text/html; charset=utf-8');
    await cache.put(url,new Response(bytes,{headers}));received+=offset;
   }finally{clearTimeout(timer);}
  }
  await setState({cache:name,version:VERSION,bytes:total,count:ASSETS.length});
  for(const k of await caches.keys())if(k.startsWith(PREFIX+'release-')&&k!==name)await caches.delete(k).catch(()=>{});
  return {ready:true,version:VERSION,bytes:total};
 }catch(e){await caches.delete(name).catch(()=>{});throw e;}finally{preparing=false;}
}
async function disable(){
 if(preparing)throw Error('正在下载，请等待结束后关闭');
 // Delete pointer and only this application's CacheStorage entries.
 for(const k of await caches.keys())if(k.startsWith(PREFIX))await caches.delete(k);
 return {ready:false};
}
self.addEventListener('message',event=>{
 const port=event.ports?.[0];if(!port)return;
 const send=m=>port.postMessage(m);
 event.waitUntil((async()=>{try{
  const cmd=event.data?.command;
  const result=cmd==='prepare'?await prepare(send):cmd==='disable'?await disable():cmd==='status'?await readyStatus():null;
  if(!result)throw Error('未知离线命令');send({type:'done',...result});
 }catch(e){send({type:'error',message:e.message||String(e)});}})());
});
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==ROOT.origin||!u.pathname.startsWith(ROOT.pathname)||r.headers.has('Range'))return;
 event.respondWith((async()=>{
  const s=await state().catch(()=>null);
  if(s&&await caches.has(s.cache)){
   const c=await caches.open(s.cache);
   const path=u.pathname===ROOT.pathname?'index.html':u.pathname.slice(ROOT.pathname.length);
   // Module query strings and navigation query parameters are intentionally not part of release cache keys.
   const found=await c.match(urlFor(path));if(found)return found;
  }
  return fetch(r);
 })());
});
