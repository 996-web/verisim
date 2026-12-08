import fs from 'node:fs';import assert from 'node:assert/strict';
import {EXAMPLES} from '../examples.js';
globalThis.self=globalThis;
let messages=[];globalThis.postMessage=m=>messages.push(m);
await import('../sim-worker.js');
const root=new URL('../',import.meta.url);
const bin=['ivlpp.wasm','ivl.wasm','vvp.wasm'].map(f=>new Uint8Array(fs.readFileSync(new URL(f,root))));
const keys=['gate','dataflow','behavioral','shiftreg','counter2','include','soc','fulladder','halfadder','two_to_four_decoder','twogates'];
const k=process.argv[2];
if(!keys.includes(k))throw Error('Select one example: '+keys.join(', '));
let e=EXAMPLES[k];if(!e){const p=k==='soc'?['examples/riscv-soc/design.v','examples/riscv-soc/testbench.v']:['examples/basic/'+k+'.v','examples/basic/'+k+'_tb.v'];e={design:fs.readFileSync(new URL(p[0],root),'utf8'),tb:fs.readFileSync(new URL(p[1],root),'utf8')}}
await self.onmessage({data:{files:[{name:'design.v',role:'design',src:e.design},{name:'testbench.v',role:'test',src:e.tb},...(e.extra||[]).map(f=>({...f,role:'include'}))],top:'',gen:'2005',auto:true,binaries:bin}});
const done=messages.findLast(m=>m.type==='done'||m.type==='error');
assert.equal(done?.type,'done',JSON.stringify(done));assert.ok(done.model?.vars?.length);assert.equal(done.issue,'');
if(k==='soc')assert.ok(messages.some(m=>m.type==='log'&&m.lines.some(l=>l.s.includes('RESULT: PASS'))));
console.log('PASS',k,done.model.vars.length,'signals');
