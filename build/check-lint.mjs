import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseDiagnostics} from '../lint.js';
import {EXAMPLES} from '../examples.js';
const messages=[];globalThis.self=globalThis;globalThis.postMessage=m=>messages.push(m);
await import('../sim-worker.js');
const binaries=['ivlpp.wasm','ivl.wasm'].map(f=>new Uint8Array(fs.readFileSync(new URL('../'+f,import.meta.url))));
async function check(files,top='',gen='2005'){messages.length=0;await self.onmessage({data:{files,top,gen,compileOnly:true,binaries}});
 const end=messages.findLast(m=>m.type==='checked'||m.type==='error');assert.ok(end);assert.ok(!messages.some(m=>m.type==='stage'&&m.value==='仿真中'));assert.ok(!messages.some(m=>m.type==='done'));
 const raw=messages.filter(m=>m.type==='log').flatMap(m=>m.lines).map(l=>l.s),ds=parseDiagnostics(raw,files,end.type==='error');
 console.log(end.type,end.message||'',JSON.stringify(ds),raw.slice(-4));return {end,ds};}
const design=(name,src)=>({name,role:'design',src}),test=(name,src)=>({name,role:'test',src});
const good=[design('design.v','module adder(input a,b,output y); assign y=a+b; endmodule'),test('testbench.v','module tb;reg a=1,b=0;wire y;adder dut(a,b,y);initial begin $display("DO NOT EXECUTE");$finish;end endmodule')];
let r=await check(good);assert.equal(r.end.type,'checked');assert.equal(r.ds.length,0);assert.ok(!messages.flatMap(m=>m.lines||[]).some(m=>m.s.includes('DO NOT EXECUTE')));
r=await check([design('deep/design.v','module adder(input a,b,output y);\nassign y = ;\nendmodule'),good[1]]);assert.equal(r.end.type,'error');assert.ok(r.ds.some(d=>d.file==='deep/design.v'&&d.line===2&&d.severity==='error'));
r=await check([design('a.v','module a;\n'),design('b.v','module b;endmodule')]);assert.equal(r.end.type,'error');
r=await check([design('adder.v','module adder(input [3:0] a,output y);assign y=a[0];endmodule'),test('nested/tb.v','module tb;reg a;wire y;\nadder dut(a,y);\nendmodule')]);assert.equal(r.end.type,'checked');assert.ok(r.ds.some(d=>d.file==='nested/tb.v'&&d.line===2&&d.severity==='warning'));
r=await check([design('a.v','module a;endmodule'),design('b.v','module b;endmodule')]);assert.equal(r.end.type,'checked');
for(const key of ['gate','dataflow','behavioral','shiftreg','counter2','include']){const e=EXAMPLES[key];const fs=[design('design.v',e.design),test('testbench.v',e.tb),...(e.extra||[]).map(f=>({...f,role:'include'}))];r=await check(fs);assert.equal(r.end.type,'checked');assert.equal(r.ds.length,0);}
console.log('PASS: valid/no execution, syntax error with nested path, incomplete code, width warning, multiple roots, built-in examples.');

// Controller checks: use deterministic fake timers/worker, not browser sleeps.
const {createLint}=await import('../lint.js');
let next=0,scheduled=new Map();const realSet=globalThis.setTimeout,realClear=globalThis.clearTimeout;
globalThis.setTimeout=(fn,ms)=>{scheduled.set(++next,{fn,ms});return next;};globalThis.clearTimeout=id=>scheduled.delete(id);
const workers=[];globalThis.Worker=class{constructor(){workers.push(this);}terminate(){this.terminated=true;}postMessage(m){this.job=m;}send(m){this.onmessage({data:m});}};
const states=[],marked=[];const doc={firstLine:()=>0,lastLine:()=>2,getLine:()=> '  assign y = ;',markText:(a,b,o)=>{const mark={a,b,o,cleared:false,clear(){this.cleared=true;}};marked.push(mark);return mark;}};
const fixture=[design('design.v','module a;\nassign y = ;\nendmodule')];
const lint=createLint({getFiles:()=>fixture,getOptions:()=>({top:'',gen:'2005'}),getDocs:()=>new Map([['design.v',doc]]),getBinaries:async()=>binaries,onStatus:(s,ds)=>states.push([s,ds])});
async function tickDebounce(){const entry=[...scheduled].find(([,v])=>v.ms===800);assert.ok(entry);scheduled.delete(entry[0]);await entry[1].fn();await Promise.resolve();}
try{
 lint.schedule();lint.schedule();assert.equal([...scheduled.values()].filter(v=>v.ms===800).length,1);await tickDebounce();assert.equal(workers.length,1);assert.equal(workers[0].job.compileOnly,true);
 let a=workers[0];a.send({type:'log',lines:[{s:'design.v:2: syntax error'}]});a.send({type:'error',message:'编译器退出码 1'});assert.equal(marked.length,1);assert.equal(marked[0].o.className,'lint-error');assert.equal(marked[0].a.line,1);
 lint.schedule();assert.equal(marked[0].cleared,true);await tickDebounce();let b=workers[1];lint.schedule();assert.equal(b.terminated,true);b.send({type:'error',message:'STALE'});assert.notEqual(states.at(-1)[1][0]?.message,'STALE');await tickDebounce();workers[2].send({type:'checked'});assert.equal(states.at(-1)[0],'语法检查通过');
 lint.suspend();assert.ok(states.at(-1)[0].includes('暂停'));lint.resume();await tickDebounce();assert.equal(workers.length,4);lint.setEnabled(false);assert.equal(workers[3].terminated,true);assert.equal(states.at(-1)[0],'语法检查已关闭');
 console.log('PASS: debounce, mark/clear, stale result rejection, suspend/resume, disable.');
}finally{globalThis.setTimeout=realSet;globalThis.clearTimeout=realClear;}
