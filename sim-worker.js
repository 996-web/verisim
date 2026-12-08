import initPP from './ivlpp.js';
import initIVL from './ivl.js';
import initVVP from './vvp.js';
import {chooseTop,modules,prepareWave} from './hdl.js';
import {parseVCD,limits} from './vcd.js';

function mount(fs,files){
  fs.mkdir('/project');fs.chdir('/project');
  for(const f of files){const i=f.name.lastIndexOf('/');if(i>=0)fs.mkdirTree(f.name.slice(0,i));fs.writeFile(f.name,f.src.endsWith('\n')?f.src:f.src+'\n');}
}
function sourceModules(text,accepted){
  const directives=[...text.matchAll(/^\x60line\s+\d+\s+"([^"]+)"[^\n]*/gm)];
  let i=0,file='';const found=[];
  for(const m of modules(text)){while(i<directives.length&&directives[i].index<m.start)file=directives[i++][1].replace(/^\/project\//,'').replace(/^\.\//,'');
    if(accepted.has(file))found.push(m.name);}
  return found;
}
self.onmessage=async({data})=>{
  const compileOnly=data.compileOnly===true;
  let stage='编译',used=0,lineCount=0,lines=[],warn=false,logTimer=0,exhausted=false;
  const flush=()=>{clearTimeout(logTimer);logTimer=0;if(lines.length)postMessage({type:'log',lines:lines.splice(0)});};
  function abortLimit(message){if(!exhausted){exhausted=true;flush();postMessage({type:'error',stage,message});}throw Error(message);}
  const emit=(s,kind='out')=>{s=String(s);used+=s.length+1;if(++lineCount>5000||used>512000)abortLimit('控制台输出超过 512 KB 或 5000 行，已终止任务。');
    if(/warning:|警告/i.test(s))warn=true;lines.push({s,kind});if(lines.length>=60)flush();else if(!logTimer)logTimer=setTimeout(flush,40);};
  try{
    const files=data.files.filter(f=>f.role!=='generated');
    const sources=files.filter(f=>f.role==='design'||f.role==='test');
    if(!sources.length)throw Error('工程中没有设计或测试源文件。');
    stage='引擎加载';
    let total=0;const chunks=[];
    let ready=0,runtimeError=false;
    function preprocessLine(s){if((total+=s.length+1)>8*1024*1024)throw Error('预处理结果超过 8 MiB。');chunks.push(s);}
    function runtimeLine(s,kind){if(/^(?:ERROR|FATAL):\s+.+?:\d+:/.test(s))runtimeError=true;emit(s,kind);}
    function engineReady(engine){postMessage({type:'loading',ready:++ready});return engine;}
    const [pp,cc,rt]=await Promise.all([
      initPP({wasmBinary:data.binaries?.[0],print:preprocessLine,printErr:s=>emit(s,'diag')}).then(engineReady),
      initIVL({wasmBinary:data.binaries?.[1],print:s=>emit(s,'diag'),printErr:s=>emit(s,'diag')}).then(engineReady),
      compileOnly?Promise.resolve(null):initVVP({wasmBinary:data.binaries?.[2],print:s=>runtimeLine(s,'out'),printErr:s=>runtimeLine(s,'diag')}).then(engineReady)
    ]);
    stage='编译';
    postMessage({type:'stage',value:'预处理中'});
    mount(pp.FS,files);
    const rcPP=pp.callMain(['-L',...sources.map(f=>f.name)]);
    if(rcPP!==0)throw Error('预处理器退出码 '+rcPP);
    const text=chunks.join('\n')+'\n';
    const tb=files.filter(f=>f.role==='test'), names=sourceModules(text,new Set((tb.length?tb:sources).map(f=>f.name)));
    // While editing, an incomplete module or ambiguous top should not prevent
    // the compiler itself from pointing to the source line with a syntax error.
    // With no explicit root, Icarus selects root modules during elaboration.
    let top;
    if(compileOnly){try{top=chooseTop(data.top?modules(text).map(m=>m.name):names,text,data.top);}catch{top=data.top||'';}}
    else top=chooseTop(data.top?modules(text).map(m=>m.name):names,text,data.top);
    const wave=compileOnly?{src:text,expect:false,note:''}:prepareWave(text,top,data.auto);
    if(wave.note)emit(wave.note,'info');
    postMessage({type:'stage',value:'编译中'});
    const conf=['basedir:/','module:system.vpi','generation:'+data.gen,'generation:no-specify',...(top?['root:'+top]:[]),'warnings:ip','out:/out.vvp','iwidth:32','widthcap:65536','functor:cprop','functor:nodangle','flag:DLL=vvp.tgt',''].join('\n');
    cc.FS.writeFile('/ivl.conf',conf);cc.FS.writeFile('/combined.v',wave.src);
    const rc=cc.callMain(['-C/ivl.conf','--','/combined.v']);if(rc!==0)throw Error('编译器退出码 '+rc);
    if(compileOnly){flush();postMessage({type:'checked',warn,top});return;}
    const program=cc.FS.readFile('/out.vvp');if(!program.length)throw Error('编译器没有生成可运行的程序。');
    stage='仿真';flush();postMessage({type:'stage',value:'仿真中'});
    const fs=rt.FS;mount(fs,files);fs.writeFile('/sim.vvp',program);
    const writes=new Set(),write=fs.write.bind(fs);let bytes=0;
    fs.write=(stream,buf,off,len,pos,...rest)=>{
      if(fs.isFile(stream.node.mode)){bytes+=len;if(bytes>limits.bytes)abortLimit('仿真输出文件超过 16 MiB，已终止。请缩短仿真或减少记录信号。');writes.add(fs.getPath(stream.node));}
      return write(stream,buf,off,len,pos,...rest);
    };
    const vr=rt.callMain(['-n','/sim.vvp']);if(vr!==0)throw Error('仿真器退出码 '+vr);
    if(runtimeError)throw Error('仿真器报告运行错误，详见上方原始诊断。');
    let output=null,model=null,issue='';
    for(const path of writes){const content=fs.readFile(path);const header=new TextDecoder().decode(content.subarray(0,1024));
      if(!/\$(date|version|timescale|scope)\b/.test(header))continue;
      if(output){issue='生成了多个 VCD，本次显示 '+output.name+'。';break;}
      output={name:path.split('/').pop(),bytes:content};
      try{model=parseVCD(new TextDecoder().decode(content));}catch(e){issue=e.message;}
    }
    if(!output&&wave.expect)issue='已请求波形记录，但本次没有生成有效 VCD。请检查 $dumpvars 是否执行、记录路径及仿真结束时刻。';
    flush();postMessage({type:'done',warn,issue,output,model,top},output?[output.bytes.buffer]:[]);
  }catch(e){flush();postMessage({type:'error',stage,message:String(e.message||e)});}
};
