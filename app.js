import {EXAMPLES} from './examples.js';
import {modules,roles,safePath,suggestRole,makeBench,explain} from './hdl.js';
import {validate,pack,unpack,storage} from './project.js';
import {waveView} from './wave.js';
import {schematic} from './schematic.js?download=1';
import {loadSimulation,progressText} from './engine-download.js';
import {codeLink,readLink} from './links.js';
import {createLint} from './lint.js';
import {openOfflinePanel} from './offline.js';
const $=id=>document.getElementById(id), db=storage();
let restored=await db.load(),files=[],docs=new Map(),active='',secondary='',focusSide='left',view='console',timer=0,saveTimer=0,versionTimer=0,noticeTimer=0,changed=false;
const prefs=Object.assign({theme:'light',font:14,timeout:15,auto:true,lint:true,gen:'2005',split:false,height:44,mode:'rtl',radix:'16',top:'',synTop:''},restored?.prefs||{});
function notice(s){$('notice').textContent=s;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').textContent='',4300);}
function save(name,bytes,type='application/octet-stream'){const link=document.createElement('a');const url=URL.createObjectURL(new Blob([bytes],{type}));link.href=url;link.download=name.split('/').pop();link.click();setTimeout(()=>URL.revokeObjectURL(url),8000);}
async function copy(s){try{await navigator.clipboard.writeText(s);notice('已复制');}catch{const p=panel('复制文本');const t=p.textarea(s);t.select();}}
function panel(title){
 const dialog=$('panel'),body=$('panelBody');body.replaceChildren();$('panelTitle').textContent=title;if(!dialog.open)dialog.showModal();
 let group=null;const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
 const add=n=>{group=null;body.append(n);return n;};
 const field=(text,n)=>{const l=el('label');l.append(el('span',text),n);add(l);return n;};
 return {close:()=>dialog.close(),title:t=>add(el('h3',t)),pre:s=>add(el('pre',s)),diagnostics:s=>{const pre=add(el('pre'));for(const line of s.split('\n')){const d=el('div');appendDiagnostic(d,line,()=>dialog.close());pre.append(d);const h=explain(line);if(h)pre.append(el('div','↳ '+h));}return pre;},textarea:s=>{const t=el('textarea');t.value=s;return add(t);},
 table(rows){const table=el('table');table.className='report';for(const [k,v] of rows){const tr=el('tr');tr.append(el('td',k),el('td',' '+v));table.append(tr);}return add(table);},
 button(t,fn){if(!group){group=el('div');group.className='actions';body.append(group);}const b=el('button',t);b.onclick=()=>Promise.resolve().then(fn).catch(e=>alert(e.message));group.append(b);return b;},
 check(t,v,fn){const i=el('input');i.type='checkbox';i.checked=v;i.onchange=()=>fn(i.checked);return field(t,i);},
 input(t,v,type='text'){const i=el('input');i.type=type;i.value=v;return field(t,i);},
 select(t,items,v,fn){const s=el('select');fill(s,items,v);s.onchange=()=>fn(s.value);return field(t,s);}};
}
function fill(s,items,value){s.replaceChildren(...items.map(([k,v])=>new Option(v,k)));s.value=items.some(([k])=>k===value)?value:(items[0]?.[0]||'');}
const cmOptions={lineNumbers:true,indentUnit:2,tabSize:2,smartIndent:true,matchBrackets:true,lineWrapping:false,extraKeys:{
 'Ctrl-Space':hint,'Cmd-Space':hint,'Ctrl-H':'replace','Cmd-Alt-F':'replace','Ctrl-F':'find','Cmd-F':'find',
 Tab:cm=>cm.somethingSelected()?cm.indentSelection('add'):cm.replaceSelection(' '.repeat(cm.getOption('indentUnit')))}};
const keywords='module endmodule input output inout wire reg logic bit signed unsigned assign always always_ff always_comb always_latch begin end initial if else case endcase default for while repeat forever generate endgenerate genvar parameter localparam integer int typedef enum struct interface endinterface posedge negedge or and xor not function endfunction task endtask import package endpackage return unique priority automatic $display $monitor $dumpfile $dumpvars $finish $fatal'.split(' ');
function hint(cm){cm.showHint({completeSingle:false,hint:editor=>{const p=editor.getCursor(),line=editor.getLine(p.line),word=line.slice(0,p.ch).match(/[\w$]+$/)?.[0]||'';
 const terms=new Set([...keywords,...(editor.getValue().match(/[a-zA-Z_$][\w$]*/g)||[])]);return {list:[...terms].filter(t=>t!==word&&t.startsWith(word)).sort().slice(0,100),from:{line:p.line,ch:p.ch-word.length},to:p};}});}
const editors={left:CodeMirror($('left'),cmOptions),right:CodeMirror($('right'),cmOptions)};
let lintDiagnostics=[],lintMessage='语法检查准备中';
const lint=createLint({getFiles:()=>files,getOptions:()=>prefs,getDocs:()=>docs,getBinaries:()=>prepareSimulation(),initialEnabled:prefs.lint!==false,
 onStatus:(message,diagnostics=[])=>{lintMessage=message;lintDiagnostics=diagnostics;const b=$('lintStatus');b.textContent=message;b.title=message;b.dataset.severity=diagnostics.some(d=>d.severity==='error')?'error':diagnostics.some(d=>d.severity==='warning')?'warning':'';}});
$('lintStatus').onclick=()=>{const p=panel('实时语法检查');p.pre(lintMessage);for(const d of lintDiagnostics){const title=(d.severity==='warning'?'警告':'错误')+' · '+(d.file?d.file+':'+d.line:'工程');p.title(title);p.pre(d.message);if(d.file&&files.some(f=>f.name===d.file))p.button('跳转到源码',()=>{p.close();openFile(d.file,d.line);});}if(!lintDiagnostics.length)p.pre('检查在停止输入后自动运行；仅编译，不执行仿真。');};
const blank=()=>new CodeMirror.Doc('','text/plain');
function lang(f){return /\.(v|sv|vh|svh)$/i.test(f.name)?(/\.s(v|vh)$/i.test(f.name)||prefs.gen!=='2005'?'text/x-systemverilog':'text/x-verilog'):'text/plain';}
function doc(f){if(!docs.has(f.name)){const d=new CodeMirror.Doc(f.src,lang(f));docs.set(f.name,d);lint.applyToDoc(f.name,d);
 d.on('change',()=>{f.src=d.getValue();lint.schedule();if(['design','include','data'].includes(f.role))syn.invalidate();dirty();clearTimeout(versionTimer);versionTimer=setTimeout(refreshTops,220);});}return docs.get(f.name);}
function snapshot(){const positions={};for(const [n,d] of docs){const scroll=d.getEditor()?.getScrollInfo();positions[n]={a:d.getCursor('anchor'),h:d.getCursor('head'),x:scroll?.left??d.scrollLeft,y:scroll?.top??d.scrollTop};}
 return {time:Date.now(),files:files.map(({name,role,src})=>({name,role,src})),active,secondary,focusSide,view,prefs:{...prefs},positions};}
function dirty(){changed=true;clearTimeout(saveTimer);saveTimer=setTimeout(()=>db.write(snapshot()).catch(e=>notice(e.message)),160);}
function flushProject(){if(changed){const s=snapshot();db.backup(s);db.write(s).catch(e=>notice(e.message));}}
window.addEventListener('pagehide',flushProject);document.addEventListener('visibilitychange',()=>{if(document.hidden)flushProject();});
function applyPrefs(){document.body.classList.toggle('dark',prefs.theme==='dark');document.body.style.setProperty('--code-size',prefs.font+'px');$('bottom').style.height=prefs.height+'%';
 for(const cm of Object.values(editors)){cm.setOption('theme',prefs.theme==='dark'?'material-darker':'default');cm.refresh();}
 $('radix').value=prefs.radix;$('signed').checked=!!prefs.signed;$('mode').value=prefs.mode;}
function updateTabs(){const box=$('tabs');box.replaceChildren();for(const f of files){const b=document.createElement('button');
 b.className='ftab'+(f.name===current()?.name?' active':'')+(f.role==='generated'?' ro':'');b.textContent=f.name;b.title=roles[f.role]+' · '+f.name;b.onclick=()=>openFile(f.name);box.append(b);}}
function current(){const name=focusSide==='right'&&prefs.split?secondary:active;return files.find(f=>f.name===name)||files[0];}
function showEditors(){
 const exists=n=>files.some(f=>f.name===n);
 if(!exists(active))active=files[0]?.name;
 if(!exists(secondary)||secondary===active){const role=files.find(f=>f.name===active)?.role;
 secondary=(files.find(f=>f.role===(role==='test'?'design':'test')&&f.name!==active)||files.find(f=>f.name!==active))?.name||'';}
 const useRight=prefs.split&&!!secondary;$('right').hidden=!useRight;if(!useRight)focusSide='left';
 const a=files.find(f=>f.name===active),b=useRight?files.find(f=>f.name===secondary):null;
 const targets={left:a?doc(a):null,right:b?doc(b):null};
 for(const [k,cm] of Object.entries(editors))if(cm.getDoc()!==targets[k])cm.swapDoc(blank());
 for(const [k,cm] of Object.entries(editors)){const f=k==='left'?a:b;if(f){if(cm.getDoc()!==targets[k])cm.swapDoc(targets[k]);cm.setOption('mode',lang(f));cm.setOption('readOnly',f.role==='generated');}cm.refresh();}
 $('split').setAttribute('aria-pressed',String(!!useRight));updateTabs();}
function openFile(name,line){if(!files.some(f=>f.name===name))return;if(prefs.split&&secondary===name&&secondary!==active)focusSide='right';else{focusSide='left';active=name;}showEditors();
 const cm=editors[focusSide];cm.focus();if(line){const pos={line:Math.max(0,line-1),ch:0};cm.setCursor(pos);cm.scrollIntoView(pos,65);}dirty();}
for(const [k,cm] of Object.entries(editors)){cm.on('focus',()=>{focusSide=k;updateTabs();});cm.on('cursorActivity',dirty);cm.on('scroll',dirty);}
let logFrame=0,rawConsole=[];
function clearConsole(){rawConsole=[];$('consoleText').replaceChildren();}
function appendDiagnostic(d,line,before=()=>{}){
 const loc=line.match(/(?:^|[\s(])(?:\/project\/)?([\p{L}\p{N}_.\/-]+):(\d+)(?=[:.\s)]|$)/u),file=loc&&files.find(f=>f.name===loc[1].replace(/^\.\//,''));
 if(!file){d.textContent=line;return;}
 const link=document.createElement('span');link.className='jump';link.setAttribute('role','button');link.tabIndex=0;link.textContent=line;link.onclick=()=>{before();openFile(file.name,+loc[2]);};link.onkeydown=e=>{if(e.key==='Enter')link.click();};d.append(link);
}
function diag(s,kind='out',stage=''){if(!s)return;const pre=$('consoleText'),frag=document.createDocumentFragment();
 rawConsole.push(String(s));
 for(const line of String(s).split('\n')){const d=document.createElement('div');
 if(/^error: Failed to open 'system\.vpi' because:/.test(line)){const details=document.createElement('details');details.className='info vpi-note';const head=document.createElement('summary');head.textContent='Icarus 系统任务已静态链接 · 查看加载器原文';details.append(head,document.createTextNode(line+'\n'));frag.append(details);continue;}
 if(/^\s*:\s*dynamic linking not enabled/.test(line)&&pre.lastElementChild?.classList.contains('vpi-note')){pre.lastElementChild.append(document.createTextNode(line));continue;}
 d.className=/fatal:|error:|错误/i.test(line)?'err':/warning:|警告/i.test(line)?'warn':kind==='diag'?'info':kind;
 appendDiagnostic(d,line);
 frag.append(d);const explanation=explain(line);if(explanation){const h=document.createElement('div');h.className='info';h.textContent='  ↳ '+explanation;frag.append(h);}}
 pre.append(frag);if(!logFrame)logFrame=requestAnimationFrame(()=>{pre.scrollTop=pre.scrollHeight;logFrame=0;});
}
const wave=waveView({$,save,notice,prefs,dirty});
function setGenerated(f){const existing=files.filter(x=>x.role==='generated');for(const old of existing)docs.delete(old.name);files=files.filter(x=>x.role!=='generated');
 if(f){if(files.some(x=>x.name===f.name)){let i=1;while(files.some(x=>x.name==='generated/'+i+'_'+f.name))i++;f.name='generated/'+i+'_'+f.name;}files.push(f);}
 if(existing.length||f){showEditors();dirty();}}
const syn=schematic({$,prefs,dirty,panel,notice,save,copy,diagnostic:(s)=>diag(s,'err','综合'),generated:setGenerated,design:()=>files.map(f=>({...f})),options:()=>prefs,openSource:(path,line)=>{const go=()=>{document.querySelector('.expanded')?.classList.remove('expanded');openFile(path,line);};if(document.fullscreenElement)document.exitFullscreen().then(go,go);else go();}});
function topChoices(role){return [...new Set(files.filter(f=>f.role===role).flatMap(f=>modules(f.src).map(m=>m.name)))];}
function refreshTops(){const names=topChoices('design');if(prefs.synTop&&!names.includes(prefs.synTop))names.push(prefs.synTop);fill($('synTop'),[['','自动'],...names.map(n=>[n,n])],prefs.synTop);}
function changeView(v){view=v;document.querySelectorAll('.view').forEach(n=>n.classList.toggle('active',n.id===v));document.querySelectorAll('[data-view]').forEach(n=>n.classList.toggle('active',n.dataset.view===v));
 if(v==='wave')wave.draw();if(v==='synth')syn.fit();dirty();}
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>changeView(b.dataset.view);
function status(text){$('stat').textContent=text;}
const simDownload=document.createElement('div'),simMeter=document.createElement('progress'),simLabel=document.createElement('span');
simDownload.className='bar';simDownload.hidden=true;simMeter.setAttribute('aria-label','仿真引擎下载进度');
simDownload.append(simMeter,simLabel);$('console').before(simDownload);
function prepareSimulation(){
 return loadSimulation((received,total)=>{
  simDownload.hidden=false;simMeter.hidden=false;simMeter.max=total;simMeter.value=received;
  simLabel.textContent='仿真引擎下载 '+progressText(received,total);
 }).then(binaries=>{
  simDownload.hidden=true;
  if($('stat').textContent==='就绪')status('仿真引擎已就绪');
  return binaries;
 },error=>{
  simDownload.hidden=false;simMeter.hidden=true;
  simLabel.textContent='仿真引擎下载失败 · '+error.message+'。点 Run 重试。';
  throw error;
 });
}
let task=null;
function endSim(){clearTimeout(timer);task?.terminate();task=null;$('run').disabled=false;$('stop').disabled=true;lint.resume();}
function stop(label='已停止'){if(!task)return;endSim();status(label);diag(label,'info');}
function run(){if(task)return;lint.suspend();changeView('console');clearConsole();wave.set(null,null);const w=new Worker('./sim-worker.js?download=1',{type:'module'});task=w;
 $('run').disabled=true;$('stop').disabled=false;status('等待仿真引擎');let phase='引擎加载';
 const runSeconds=prefs.timeout;
 w.onmessage=({data:m})=>{if(task!==w)return;
 if(m.type==='loading')status('正在加载仿真引擎（'+m.ready+'/3）');
 else if(m.type==='stage'){
   if(phase==='引擎加载'){
     clearTimeout(timer);
     timer=setTimeout(()=>stop('已超时 · '+runSeconds+' 秒'),runSeconds*1000);
     phase='编译';
   }
   status(m.value);if(m.value==='仿真中')phase='仿真';}
 else if(m.type==='log'){for(const row of m.lines)diag(row.s,row.kind);}
 else if(m.type==='error'){endSim();status(m.stage+'错误');diag(m.message,'err');}
 else if(m.type==='done'){endSim();wave.set(m.model,m.output);if(m.issue)diag(m.issue,'warn');
 status(m.issue?'仿真完成 · 波形提示':m.warn?'已完成 · 有警告':'已完成');diag('测试顶层 '+m.top,'info');}};
 w.onerror=e=>{if(task!==w)return;endSim();status(phase+'错误');diag(e.message,'err');};
 const job={files:files.filter(f=>f.role!=='generated').map(f=>({...f})),top:prefs.top,gen:prefs.gen,auto:prefs.auto};
 prepareSimulation().then(binaries=>{
  if(task!==w)return;
  status('正在初始化仿真引擎');
  timer=setTimeout(()=>stop('仿真引擎初始化超时'),180000);
  w.postMessage({...job,binaries});
 }).catch(error=>{if(task===w){endSim();status('引擎加载错误');diag(error.message,'err');}});}
$('run').onclick=run;$('stop').onclick=()=>stop();$('clear').onclick=clearConsole;$('copyLog').onclick=()=>copy(rawConsole.join('\n'));
function loadProject(newFiles,opts={},selectName){validate(newFiles);stop();syn.invalidate();files=newFiles.map(f=>({...f}));docs=new Map();active=selectName||files.find(f=>f.role==='design')?.name||files[0].name;secondary='';focusSide='left';
 const validTop=v=>typeof v==='string'&&/^[A-Za-z_][\w$]*$/.test(v)?v:'';
 prefs.top=validTop(opts.top);prefs.synTop=validTop(opts.synTop);if(['2005','2009','2012'].includes(opts.gen))prefs.gen=opts.gen;
 showEditors();refreshTops();wave.set(null,null);clearConsole();status('就绪');lint.schedule();dirty();}
async function example(k){let e=EXAMPLES[k];if(!e){const paths=k==='soc'?['examples/riscv-soc/design.v','examples/riscv-soc/testbench.v']:['examples/basic/'+k+'.v','examples/basic/'+k+'_tb.v'];
 const res=await Promise.all(paths.map(async p=>{const r=await fetch(p);if(!r.ok)throw Error('读取本地示例失败 '+p);return r.text();}));e={design:res[0],tb:res[1]};}
 loadProject([{name:'design.v',role:'design',src:e.design},{name:'testbench.v',role:'test',src:e.tb},...(e.extra||[]).map(f=>({...f,role:'include'}))]);}
$('examples').onchange=async e=>{const k=e.target.value;e.target.value='';if(k&&confirm('加载示例将替换当前编辑工程，继续？'))try{await example(k);}catch(err){notice(err.message);}};
function toggleSplit(){prefs.split=!prefs.split;showEditors();dirty();}$('split').onclick=toggleSplit;
$('mode').onchange=()=>{prefs.mode=$('mode').value;syn.invalidate();dirty();};$('synTop').onchange=()=>{prefs.synTop=$('synTop').value;syn.invalidate();dirty();};
async function fullscreen(el){try{if(document.fullscreenElement)await document.exitFullscreen();else if(!el.classList.contains('expanded')&&el.requestFullscreen)await el.requestFullscreen();else el.classList.toggle('expanded');}catch{el.classList.toggle('expanded');}
 requestAnimationFrame(()=>{Object.values(editors).forEach(cm=>cm.refresh());wave.draw();syn.fit();});}
document.querySelectorAll('[data-full]').forEach(b=>b.onclick=()=>fullscreen($(b.dataset.full)));
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelector('.expanded')?.classList.remove('expanded');
 if($('panel').open)return;
 if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();if(e.shiftKey)stop();else run();}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();db.write(snapshot()).then(()=>notice('工程已保存到本机浏览器')).catch(err=>notice(err.message));}},true);
const grip=$('vsplit');grip.onpointerdown=e=>{grip.setPointerCapture(e.pointerId);};grip.onpointermove=e=>{if(!grip.hasPointerCapture(e.pointerId))return;
 prefs.height=Math.max(20,Math.min(78,100*(innerHeight-e.clientY)/innerHeight));$('bottom').style.height=prefs.height+'%';};grip.onpointerup=()=>{Object.values(editors).forEach(cm=>cm.refresh());dirty();};
function newFile(f){validate([...files,f]);files.push(f);if(['design','include','data'].includes(f.role))syn.invalidate();openFile(f.name);refreshTops();lint.schedule();dirty();}
function unique(n){if(!files.some(f=>f.name===n))return n;const i=n.lastIndexOf('.'),stem=i<0?n:n.slice(0,i),ext=i<0?'':n.slice(i);let j=2;while(files.some(f=>f.name===stem+'_'+j+ext))j++;return stem+'_'+j+ext;}
function pickFile(accept){return new Promise(resolve=>{const input=document.createElement('input');input.type='file';input.accept=accept;input.hidden=true;document.body.append(input);
 const finish=file=>{input.remove();resolve(file);};input.onchange=()=>finish(input.files[0]);input.oncancel=()=>finish(null);input.click();});}
function settings(){const p=panel('设置');
 p.button('完整离线模式',()=>openOfflinePanel({panel,notice}));
 p.select('主题',[['light','浅色'],['dark','深色']],prefs.theme,v=>{prefs.theme=v;applyPrefs();wave.draw();dirty();});
 const font=p.input('代码字号（px）',prefs.font,'number');font.min=10;font.max=32;font.onchange=()=>{prefs.font=Math.min(32,Math.max(10,Number(font.value)||14));font.value=prefs.font;applyPrefs();dirty();};
 const t=p.input('运行超时（秒）',prefs.timeout,'number');t.min=1;t.max=300;t.onchange=()=>{prefs.timeout=Math.min(300,Math.max(1,Number(t.value)||15));t.value=prefs.timeout;dirty();};
 p.check('实时语法检查',prefs.lint!==false,v=>{prefs.lint=v;lint.setEnabled(v);dirty();});p.check('自动记录波形',prefs.auto,v=>{prefs.auto=v;dirty();});p.check('左右分屏',prefs.split,toggleSplit);
 p.select('语言版本',[['2005','Verilog 2005'],['2009','SystemVerilog 2009'],['2012','SystemVerilog 2012']],prefs.gen,v=>{prefs.gen=v;syn.invalidate();showEditors();lint.schedule();dirty();});
 const tops=[...new Set([...topChoices('test'),...topChoices('design')])];p.select('测试顶层',[['','自动识别'],...tops.map(n=>[n,n])],prefs.top,v=>{prefs.top=v;lint.schedule();dirty();});
 const manual=p.input('手动指定顶层（支持宏生成的模块）',prefs.top);manual.onchange=()=>{if(!manual.value||/^[A-Za-z_][\w$]*$/.test(manual.value)){prefs.top=manual.value;lint.schedule();dirty();}else notice('顶层应为模块标识符');};
 const sm=p.input('综合顶层（可留空）',prefs.synTop);sm.onchange=()=>{if(!sm.value||/^[A-Za-z_][\w$]*$/.test(sm.value)){prefs.synTop=sm.value;syn.invalidate();refreshTops();dirty();}};
 p.pre('运行 Ctrl+Enter   停止 Ctrl+Shift+Enter\n查找 Ctrl+F   替换 Ctrl+H   补全 Ctrl+Space\n撤销 Ctrl+Z   重做 Ctrl+Y / Ctrl+Shift+Z   保存 Ctrl+S');}
$('settings').onclick=settings;
function generator(){const design=files.filter(f=>f.role==='design');const names=design.flatMap(f=>modules(f.src).map(m=>m.name));if(!names.length)throw Error('请先添加包含 module 的设计文件。');
 const p=panel('生成 Testbench');let selected=names[0];const select=p.select('设计模块',names.map(n=>[n,n]),selected,v=>{selected=v;preview(true);});
 const clk=p.input('时钟输入端口（可留空）',''),rst=p.input('复位输入端口（可留空）','');let low=false;const lowBox=p.check('复位低电平有效',false,v=>{low=v;preview(false);});
 const txt=p.textarea('');function preview(guess){const src=design.find(f=>modules(f.src).some(m=>m.name===selected)).src;
 try{if(guess){const draft=makeBench(src,selected);clk.value=draft.match(/always #5 ([\w$]+)/)?.[1]||'';const match=draft.match(/#12 ([\w$]+) = ([01]);/);rst.value=match?.[1]||'';low=match?.[2]==='1';lowBox.checked=low;}txt.value=makeBench(src,selected,{clock:clk.value.trim(),reset:rst.value.trim(),activeLow:low});}catch(e){txt.value='';notice(e.message);}}
 clk.onchange=rst.onchange=()=>preview(false);preview(true);
 p.button('新建可编辑测试文件',()=>{if(!txt.value.trim())throw Error('生成内容为空。');const name=unique(selected+'_tb.v');newFile({name,role:'test',src:txt.value});prefs.top=modules(txt.value)[0]?.name||'';lint.schedule();dirty();p.close();});}
function projectMenu(){const p=panel('工程与文件'),f=current();
 p.title('当前文件 · '+f.name);p.select('文件角色',Object.entries(roles),f.role,v=>{if(f.role==='generated'||v==='generated'){notice('生成网表由综合器管理');projectMenu();return;}f.role=v;syn.invalidate();showEditors();refreshTops();lint.schedule();dirty();});
 p.button('新建文件',()=>{const name=prompt('工程内的相对文件名','module.v');if(!name)return;newFile({name,role:suggestRole(name),src:''});p.close();});
 p.button('重命名',()=>{if(f.role==='generated')throw Error('生成网表只读。');const name=prompt('新的相对文件名',f.name);if(!name||name===f.name)return;validate(files.map(v=>v===f?{...f,name}:v));docs.delete(f.name);f.name=name;syn.invalidate();openFile(name);refreshTops();lint.schedule();p.close();});
 p.button('移出工程',()=>{if(!files.some(v=>v!==f&&v.role!=='generated'))throw Error('工程至少要保留一个可编辑文件。');if(!confirm('从当前工程移出 '+f.name+'？'))return;files=files.filter(v=>v!==f);docs.delete(f.name);syn.invalidate();showEditors();refreshTops();lint.schedule();dirty();p.close();});
 p.button('清空当前文件',()=>{if(f.role==='generated')throw Error('生成网表只读。');if(confirm('清空 '+f.name+' 的代码？可在编辑器中撤销。')){doc(f).setValue('');p.close();}});
 p.button('导入单个文件',async()=>{const file=await pickFile('.v,.sv,.vh,.svh,.hex,.mem,.dat,.txt');if(!file)return;if(file.size>8*1024*1024)throw Error('单文件超过 8 MiB。');newFile({name:unique(file.name),role:suggestRole(file.name),src:await file.text()});p.close();});
 p.button('导出当前文件',()=>save(f.name,f.src,'text/plain;charset=utf-8'));
 p.title('工程');p.button('导出工程 ZIP',()=>save('VeriSim_Project.zip',pack(files,prefs,wave.output),'application/zip'));
 p.button('导入工程 ZIP',async()=>{const file=await pickFile('.zip');if(!file)return;if(file.size>36*1024*1024)throw Error('压缩包过大。');const project=unpack(new Uint8Array(await file.arrayBuffer()));
 const preview=project.files.map(f=>roles[f.role]+' · '+f.name).join('\n');if(!confirm('导入将替换当前编辑工程。文件角色如下，可在“工程”中调整。\n'+preview))return;loadProject(project.files,project.options);p.close();});
 p.button('生成 Testbench',generator);p.button('源码链接',()=>{const q=panel('源码链接');const url=q.input('VeriSim 链接','');
 q.button('复制设计与测试代码链接',()=>copy(codeLink(files.find(f=>f.role==='design')?.src||'',files.find(f=>f.role==='test')?.src||'')));
 q.button('载入链接',async()=>{const set=await readLink(url.value);if(confirm('使用链接中的代码替换当前工程？')){loadProject(set);q.close();}});q.pre('代码链接保存一份设计文件和一份测试文件。多文件工程请使用工程 ZIP。');});
 p.button('查找',()=>{p.close();editors[focusSide].execCommand('find');});p.button('替换',()=>{p.close();if(current().role!=='generated')editors[focusSide].execCommand('replace');});}
$('projectMenu').onclick=projectMenu;
if(restored?.files){try{files=validate(restored.files);active=restored.active;secondary=restored.secondary;focusSide=restored.focusSide==='right'?'right':'left';view=restored.view||'console';}catch(e){notice(e.message);}}
if(!files.length){const e=EXAMPLES.dataflow;files=[{name:'design.v',src:e.design,role:'design'},{name:'testbench.v',src:e.tb,role:'test'}];active='design.v';}
applyPrefs();showEditors();for(const [n,pos] of Object.entries(restored?.positions||{})){const f=files.find(f=>f.name===n);if(f){const d=doc(f);if(pos.a&&pos.h)d.setSelection(pos.a,pos.h);d.scrollLeft=pos.x||0;d.scrollTop=pos.y||0;if(d.getEditor())d.getEditor().scrollTo(d.scrollLeft,d.scrollTop);}}
refreshTops();changeView(['console','wave','synth'].includes(view)?view:'console');document.documentElement.dataset.ready='1';
setTimeout(()=>prepareSimulation().catch(()=>{/* The download row offers a retry via Run. */}),0);
if(/[?&](design|testbench)=/.test(location.search)||/(^#|&)(d|t)=/.test(location.hash)){
 if(!restored||confirm('使用链接中的设计与测试代码替换上一次工程？'))try{loadProject(await readLink(location.href));history.replaceState(null,'',location.pathname);}catch(e){notice(e.message);}
}

if(prefs.lint!==false)lint.schedule();else lint.setEnabled(false);
