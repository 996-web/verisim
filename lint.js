import {loadSimulation} from './engine-download.js';
import {explain} from './hdl.js';

// Compiler location syntax uses the project's own relative file names. Never
// guess a file by basename, or attribute a diagnostic to /combined.v.
export function parseDiagnostics(lines,files,failed=false){
 const known=new Set(files.map(f=>f.name)),out=[],seen=new Set();
 for(const raw of lines.flatMap(s=>String(s).split('\n'))){
  const match=raw.trim().match(/^(?:\/project\/|\.\/)?([\p{L}\p{N}_.\/-]+):(\d+)(?::\d+)?\s*:\s*(.*)$/u);
  if(!match||!known.has(match[1]))continue;
  const line=Number(match[2]),message=match[3];
  if(!Number.isSafeInteger(line)||line<1||!message)continue;
  const warning=/\bwarning\b|警告/i.test(message),error=/\berror\b|\bmalformed\b|\binvalid\b|\bsorry\b|not found|cannot open/i.test(message);
  // Some Icarus messages, such as Invalid module instantiation, are not
  // explicitly prefixed with “error:”. Only treat such messages as errors
  // if compilation actually failed; do not mark contextual notes as errors.
  if(!warning&&!error&&!failed)continue;
  if(!warning&&!error&&/^(?:note:|\s*:|padding|pruning|in module|in scope)/i.test(message))continue;
  const severity=warning?'warning':'error',key=match[1]+':'+line+':'+severity+':'+message;
  if(seen.has(key))continue;seen.add(key);
  out.push({file:match[1],line,severity,message,explanation:explain(message)});
  if(out.length>=300)break;
 }
 return out;
}

// Worker instances are intentionally disposable. Abort old compilation on
// every change so an old result can never mark a newer source revision.
export function createLint({getFiles,getOptions,getDocs,onStatus=()=>{},getBinaries=()=>loadSimulation(()=>{}),initialEnabled=true}){
 let enabled=initialEnabled!==false,suspended=false,generation=0,timer=0,deadline=0,worker=null,diagnostics=[];
 const marks=new Map();
 function clearDoc(doc){for(const mark of marks.get(doc)||[])mark.clear();marks.delete(doc);}
 function clear(){for(const doc of marks.keys())clearDoc(doc);diagnostics=[];}
 function cancel(){generation++;clearTimeout(timer);clearTimeout(deadline);timer=deadline=0;worker?.terminate();worker=null;}
 function applyToDoc(name,doc){
  clearDoc(doc);const grouped=new Map();
  for(const d of diagnostics.filter(d=>d.file===name)){
   const at=Math.min(doc.lastLine(),Math.max(doc.firstLine(),d.line-1));
   if(!grouped.has(at))grouped.set(at,[]);grouped.get(at).push(d);
  }
  const applied=[];
  for(const [line,ds] of grouped){
   const value=doc.getLine(line)||'',from=value.search(/\S/),severity=ds.some(d=>d.severity==='error')?'error':'warning';
   const title=ds.map(d=>d.message+(d.explanation?'\n'+d.explanation:'')).join('\n');
   // Empty trailing lines have no characters to underline; a diagnostic
   // remains visible in the separate clickable list instead.
   if(value.length)applied.push(doc.markText({line,ch:Math.max(0,from)},{line,ch:value.length},{className:'lint-'+severity,title,clearOnEnter:false}));
  }
  if(applied.length)marks.set(doc,applied);
 }
 function result(message,ds=[]){clear();diagnostics=ds;for(const [name,doc] of getDocs())applyToDoc(name,doc);onStatus(message,ds);}
 async function check(ticket){
  if(ticket!==generation||!enabled||suspended)return;
  const files=getFiles().filter(f=>f.role!=='generated').map(f=>({name:f.name,role:f.role,src:f.src}));
  const sources=files.filter(f=>f.role==='design'||f.role==='test'),opts=getOptions();
  if(!sources.some(f=>f.src.trim())){result('无代码待检查');return;}
  if(files.length>64||files.reduce((n,f)=>n+new TextEncoder().encode(f.src).length,0)>512*1024){result('工程较大，自动检查已暂停；请点击 Run');return;}
  onStatus('正在检查语法…',[]);
  let binaries;
  try{binaries=await getBinaries();}catch(e){if(ticket===generation)result('检查引擎加载失败');return;}
  if(ticket!==generation||!enabled||suspended)return;
  let w;
  try{w=new Worker(new URL('./sim-worker.js?lint=1',import.meta.url),{type:'module'});}catch(e){result('无法启动语法检查');return;}
  worker=w;const raw=[];
  function finish(failed,message=''){
   if(ticket!==generation||worker!==w)return;
   clearTimeout(deadline);deadline=0;w.terminate();worker=null;
   const ds=parseDiagnostics(raw,files,failed);
   const errors=ds.filter(d=>d.severity==='error').length,warnings=ds.length-errors;
   if(failed&&!errors){
    const detail=raw.find(s=>/error|fatal|not found|no top level|unable to/i.test(s)&&!/Failed to open 'system\.vpi'/.test(s)&&!/^\s*\d+ error/i.test(s));
    ds.push({file:null,line:null,severity:'error',message:detail||message||'编译未完成，请检查顶层或点击 Run 查看详细信息',explanation:detail?explain(detail):''});
   }
   result((errors+(failed&&!errors?1:0)||warnings)?`语法检查：${errors+(failed&&!errors?1:0)} 错误 / ${warnings} 警告`:'语法检查通过',ds);
  }
  w.onmessage=({data:m})=>{
   if(ticket!==generation||worker!==w)return;
   if(m.type==='log')for(const row of m.lines)raw.push(row.s);
   else if(m.type==='checked')finish(false);
   else if(m.type==='error')finish(true,m.message);
  };
  w.onerror=()=>{if(ticket===generation&&worker===w){cancel();result('语法检查异常；可重试 Run');}};
  deadline=setTimeout(()=>{if(ticket===generation&&worker===w){cancel();result('语法检查超时；可手动 Run');}},8000);
  try{w.postMessage({files,top:opts.top,gen:opts.gen,binaries:binaries.slice(0,2),compileOnly:true});}
  catch{cancel();result('语法检查启动失败');}
 }
 function schedule(){
  cancel();clear();if(!enabled){onStatus('语法检查已关闭',[]);return;}if(suspended){onStatus('仿真期间暂停语法检查',[]);return;}
  onStatus('等待语法检查…',[]);const ticket=generation;timer=setTimeout(()=>{timer=0;check(ticket);},800);
 }
 return {schedule,applyToDoc,setEnabled(v){enabled=!!v;schedule();},suspend(){suspended=true;cancel();clear();onStatus('仿真期间暂停语法检查',[]);},resume(){suspended=false;schedule();}};
}
