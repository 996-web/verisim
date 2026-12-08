import {runYosys} from './vendor/yosys/gen/bundle.js';
import {modules,chooseTop} from './hdl.js';
const decoder=new TextDecoder();
const asText=value=>typeof value==='string'?value:decoder.decode(value instanceof Uint8Array?value:Uint8Array.from(Object.values(value)));
function stats(json,top){
  const memo=new Map();
  function walk(name){
    if(memo.has(name))return memo.get(name);
    const counts=Object.create(null);
    for(const cell of Object.values(json.modules[name].cells||{})){
      if(cell.type==='$scopeinfo')continue;
      const sub=json.modules[cell.type];
      if(sub&&!/1$/.test(String(sub.attributes?.blackbox||''))){
        for(const [k,n] of Object.entries(walk(cell.type)))counts[k]=(counts[k]||0)+n;
      }else counts[cell.type]=(counts[cell.type]||0)+1;
    }
    memo.set(name,counts);return counts;
  }
  return walk(top);
}
self.onmessage=async({data})=>{
 let log='',stage='综合';const write=chunk=>{if(chunk){log+=typeof chunk==='string'?chunk:decoder.decode(chunk);if(log.length>3e6)throw Error('综合日志超过 3 MB。');}};
 try{
  const files=data.files.filter(f=>!['test','generated'].includes(f.role)), src=files.filter(f=>f.role==='design');
  if(!src.length)throw Error('没有参与综合的设计文件。');
  const tree=Object.create(null);
  for(const f of files){let node=tree;const parts=f.name.split('/');for(const p of parts.slice(0,-1))node=node[p]??=Object.create(null);node[parts.at(-1)]=new TextEncoder().encode(f.src);}
  const names=src.map(f=>'"'+f.name+'"').join(' ');
  const top=data.top;
  if(top&&!/^[A-Za-z_][\w$]*$/.test(top))throw Error('顶层模块名无效。');
  const pick=top?'-top '+top:'-auto-top';
  const mode=data.mode==='rtl'?'prep '+pick:data.mode==='ice40'?'synth_ice40 '+(top?'-top '+top:''):'synth '+pick+' -flatten; delete t:$scopeinfo; abc -g AND,OR; opt_clean';
  const cmd='read_verilog '+(data.gen==='2005'?'':'-sv ')+names+'; hierarchy -check '+pick+'; '+mode+'; write_json /verisim_result.json; write_verilog -noattr /verisim_result.v';
  stage='综合引擎加载';
  let lastUpdate=-Infinity,remaining=0;
  await runYosys(null,{}, {fetchProgress({doneLength,totalLength}){
   remaining=totalLength-doneLength;
   const now=performance.now();
   if(now-lastUpdate>=120 || doneLength===totalLength){
    lastUpdate=now;postMessage({type:'download',received:doneLength,total:totalLength});
   }
  }});
  if(remaining!==0)throw Error('综合引擎资源大小与当前版本不符');
  stage='综合';
  postMessage({type:'running'});
  const before=performance.now();
  const out=await runYosys(['-Q','-p',cmd],tree,{stdout:write,stderr:write});
  if(!out['verisim_result.json']||!out['verisim_result.v'])throw Error('Yosys 没有生成完整网表。');
  const json=JSON.parse(asText(out['verisim_result.json']));const actual=top||Object.keys(json.modules).find(n=>/1$/.test(json.modules[n].attributes?.top||''))||chooseTop(Object.keys(json.modules),src.map(f=>f.src).join('\n'),'');
  const counts=stats(json,actual),elapsed=performance.now()-before;
  postMessage({ok:true,top:actual,counts,elapsed,json,netlist:asText(out['verisim_result.v']),log,mode:data.mode});
 }catch(e){postMessage({ok:false,stage,log,message:e.message||String(e)});}
};
