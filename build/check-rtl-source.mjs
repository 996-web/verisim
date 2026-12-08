import assert from 'node:assert/strict';
import {sourceSpans,isNavigableModule} from '../rtl-source.js';

const files=[{name:'a/top.v',role:'design',src:'first\nsecond\nthird\n'},{name:'b/top.v',role:'design',src:'one\ntwo'},{name:'tb.v',role:'test',src:'test'}];
assert.deepEqual(sourceSpans('a/top.v:2.1-3.4',files),[{raw:'a/top.v:2.1-3.4',path:'a/top.v',line:2,column:1,end:3,endColumn:4,label:'a/top.v:2–3'}]);
const spans=sourceSpans('a/top.v:1.2-1.4|b/top.v:2|a/top.v:1.2-1.4|top.v:1|a/top.v:50|tb.v:1',files);
assert.equal(spans.length,5);
assert.deepEqual(spans.filter(s=>s.path).map(s=>s.path),['a/top.v','b/top.v']);
assert.equal(sourceSpans('/a/top.v:2.1-2.6',files)[0].line,2);
assert.equal(sourceSpans('./a/top.v:2.1-2.6',files)[0].line,2);
assert.equal(sourceSpans('a/top.v:3-2',files)[0].path,undefined);
assert.deepEqual(sourceSpans('',files),[]);
const modules={child:{cells:{}},black:{attributes:{blackbox:'0001'},cells:{}},white:{attributes:{whitebox:'0001'},cells:{}},primitive:{}};
assert(isNavigableModule(modules,'child'));
assert(!isNavigableModule(modules,'black'));
assert(!isNavigableModule(modules,'white'));
assert(!isNavigableModule(modules,'primitive'));
assert(!isNavigableModule(modules,'$and'));
console.log('PASS source span parsing, path identity, unresolved or ambiguous spans, hierarchy eligibility');

// Exercise the repository's actual packaged Yosys WASM for a two-file design.
// Node's built-in fetch doesn't support file URLs; serve only the local engine
// files through Response objects, preserving content length and WASM MIME type.
if(process.argv.includes('--wasm')){
 const fs=await import('node:fs'),{fileURLToPath}=await import('node:url'),nativeFetch=globalThis.fetch;
 globalThis.fetch=async (u,opts)=>{let url=new URL(u instanceof Request?u.url:u);if(url.protocol==='file:'){
  const data=fs.readFileSync(fileURLToPath(url));return new Response(data,{headers:{'Content-Type':url.pathname.endsWith('.wasm')?'application/wasm':'application/octet-stream','Content-Length':String(data.length)}});
 }return nativeFetch(u,opts)};
 const {runYosys}=await import('../vendor/yosys/gen/bundle.js');
 const sources=[{name:'top.v',role:'design',src:'module top(input a,b,output y);\n child u(.a(a),.b(b),.y(y));\nendmodule\n'},
 {name:'child.v',role:'design',src:'module child(input a,b,output y);\n assign y=a&b;\nendmodule\n'}];
 const tree=Object.fromEntries(sources.map(f=>[f.name,new TextEncoder().encode(f.src)]));
 const out=await runYosys(['-Q','-p','read_verilog top.v child.v; hierarchy -check -top top; prep -top top; write_json /check.json'],tree,{stdout:()=>{},stderr:()=>{}});
 const str=out['check.json'];const json=JSON.parse(typeof str==='string'?str:new TextDecoder().decode(str));
 const instance=json.modules.top.cells.u, child=json.modules[instance.type];
 assert.equal(instance.type,'child');
 assert(isNavigableModule(json.modules,instance.type));
 assert.equal(sourceSpans(instance.attributes.src,sources)[0].path,'top.v');
 assert.equal(sourceSpans(instance.attributes.src,sources)[0].line,2);
 assert.equal(sourceSpans(child.attributes.src,sources)[0].path,'child.v');
 const gate=Object.values(child.cells).find(c=>c.type==='$and');
 assert(gate&&sourceSpans(gate.attributes.src,sources)[0].line===2);
 assert(!isNavigableModule(json.modules,'$and'));
 console.log('PASS actual WASM hierarchical instance, module definition, AND-cell spans: '+instance.attributes.src+' / '+child.attributes.src+' / '+gate.attributes.src);
}
