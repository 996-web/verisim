import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import {webcrypto} from 'node:crypto';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),base='https://example.test/verisim/';
const all=new Map(),handlers={},state={offline:false,bad:false};
const key=r=>typeof r==='string'?r:r.url;
const caches={async open(n){if(!all.has(n))all.set(n,new Map());let m=all.get(n);return {async put(r,v){m.set(key(r),v);},async match(r){return m.get(key(r))?.clone();},async keys(){return [...m.keys()];}};},async keys(){return [...all.keys()]},async has(n){return all.has(n)},async delete(n){return all.delete(n)}};
const context=vm.createContext({URL,Request,Response,Headers,AbortController,crypto:webcrypto,setTimeout,clearTimeout,caches,console,Date,Uint8Array,Map,fetch:async r=>{
 if(state.offline)throw Error('network disconnected');let u=new URL(key(r)),p=u.pathname.slice('/verisim/'.length)||'index.html';let b=fs.readFileSync(path.join(root,p));if(state.bad&&p==='app.js')b=Buffer.from('bad data');return new Response(b,{headers:{'Content-Type':p.endsWith('.wasm')?'application/wasm':'text/plain'}});
},self:{location:{href:base+'offline-sw.js'},addEventListener:(n,f)=>handlers[n]=f,skipWaiting:async()=>{},clients:{claim:async()=>{}}},importScripts:p=>vm.runInContext(fs.readFileSync(path.join(root,p),'utf8'),context)});
vm.runInContext(fs.readFileSync(path.join(root,'offline-sw.js'),'utf8'),context);
async function cmd(command){let terminal,p;handlers.message({data:{command},ports:[{postMessage(m){if(m.type!=='progress')terminal=m;}}],waitUntil(v){p=v;}});await p;return terminal;}
async function request(p){let result;handlers.fetch({request:new Request(base+p),respondWith(v){result=v;}});return result;}
let r=await cmd('status');assert.equal(r.ready,false);
r=await cmd('prepare');assert.equal(r.type,'done',JSON.stringify(r));assert.equal(r.ready,true);console.log('cached',r.bytes,'bytes',r.version);
state.offline=true;
for(const p of ['','?design=demo.v','index.html','app.js?download=1','sim-worker.js?lint=1','ivl.wasm','vendor/yosys/gen/yosys.core.wasm','examples/riscv-soc/design.v','manifest.webmanifest','icon.svg']){
 let resp=await request(p);assert.equal(resp.status,200,p);assert.ok((await resp.arrayBuffer()).byteLength>0,p);
}
r=await cmd('status');assert.equal(r.ready,true);
state.offline=false;state.bad=true;r=await cmd('prepare');assert.equal(r.type,'error');state.offline=true;r=await cmd('status');assert.equal(r.ready,true);
assert.equal((await request('app.js')).status,200);r=await cmd('disable');assert.equal(r.ready,false);assert.equal((await caches.keys()).length,0);
await assert.rejects(()=>request('app.js'),/network disconnected/);
console.log('PASS: cache all assets, offline navigation and query variants, failed update preserves old cache, disable removes only app caches');
