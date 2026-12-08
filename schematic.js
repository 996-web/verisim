import {progressText} from './engine-download.js';
import {sourceSpans,isNavigableModule} from './rtl-source.js';
const NS='http://www.w3.org/2000/svg';
export function schematic({$,prefs,dirty,panel,notice,save,copy,diagnostic,generated,design,options,openSource}){
 const area=$('synarea'),status=$('synStatus');let engine=null,layout=null,deadline=0,layoutTimer=0,report=null,selected='',svg=null,zoom=1,x=0,y=0,pointer=null,log='',job=0;
 let readyEngine=null,ancestors=[],currentFocus='',currentForce=false;
 const back=document.createElement('button');back.textContent='↑ 返回上级';back.hidden=true;$('synMore').after(back);
 back.onclick=()=>{const prev=ancestors.pop();if(prev&&report)render(prev.name,prev.force,prev.focus);};
 const msg=s=>status.textContent=s;
 function cancel(){engine?.terminate();layout?.terminate();engine=layout=null;clearTimeout(deadline);clearTimeout(layoutTimer);$('synRun').disabled=false;}
 function invalidate(){job++;cancel();report=null;log='';selected='';svg=null;ancestors=[];back.hidden=true;area.replaceChildren();msg('等待综合');generated(null);}
 function apply(){if(svg)svg.style.transform='translate('+x+'px,'+y+'px) scale('+zoom+')';}
 function fit(){if(!svg||!area.clientWidth||!area.clientHeight)return;const b=svg.viewBox.baseVal,w=b.width||svg.width.baseVal.value,h=b.height||svg.height.baseVal.value;
  zoom=Math.max(.001,Math.min((area.clientWidth-20)/w,(area.clientHeight-20)/h,2));x=(area.clientWidth-w*zoom)/2;y=(area.clientHeight-h*zoom)/2;apply();}
 function scale(f,px=area.clientWidth/2,py=area.clientHeight/2){const n=Math.min(60,Math.max(.001,zoom*f));x=px-(px-x)*n/zoom;y=py-(py-y)*n/zoom;zoom=n;apply();}
 $('synFit').onclick=fit;$('synPlus').onclick=()=>scale(1.4);$('synMinus').onclick=()=>scale(1/1.4);
 area.onwheel=e=>{if(!svg)return;e.preventDefault();const b=area.getBoundingClientRect();scale(e.deltaY<0?1.15:.87,e.clientX-b.left,e.clientY-b.top);};
 const touches=new Map();area.onpointerdown=e=>{if(!svg)return;touches.set(e.pointerId,[e.clientX,e.clientY]);area.setPointerCapture(e.pointerId);pointer={cx:e.clientX,cy:e.clientY,x,y,target:e.target,moved:false};};
 area.onpointermove=e=>{if(!pointer||!touches.has(e.pointerId))return;const dx=e.clientX-pointer.cx,dy=e.clientY-pointer.cy;
  if(touches.size===2){const other=[...touches].find(([id])=>id!==e.pointerId)[1],p=touches.get(e.pointerId),a=Math.hypot(p[0]-other[0],p[1]-other[1]),b=Math.hypot(e.clientX-other[0],e.clientY-other[1]);if(a>2&&b>2)scale(b/a);pointer.moved=true;}
  else{if(Math.abs(dx)+Math.abs(dy)>4)pointer.moved=true;x=pointer.x+dx;y=pointer.y+dy;apply();}touches.set(e.pointerId,[e.clientX,e.clientY]);};
 area.onpointerup=e=>{if(pointer&&!pointer.moved){const g=pointer.target.closest('[id^="cell_"]'),name=g?.id.slice(5),cell=report?.json.modules[selected].cells[name];
  if(cell)devicePanel(name,cell);}
  touches.delete(e.pointerId);pointer=null;};area.onpointercancel=e=>{touches.delete(e.pointerId);pointer=null;};area.ondblclick=fit;
 function devicePanel(name,cell){
  const p=panel('器件 · '+name),shownReport=report,shownModule=selected;
  p.pre('类型  '+cell.type+'\n'+Object.entries(cell.connections||{}).map(([k,b])=>k+'  '+(cell.port_directions?.[k]||'')+'  '+b.length+' 位').join('\n'));
  p.title('关联源码');
  if(report.mode!=='rtl')p.pre('当前为映射后网表，器件与原始源码可能没有唯一对应关系。请切换 RTL 功能单元后查看源码。');
  else{
   const spans=sourceSpans(cell.attributes?.src,design());
   if(!spans.length)p.pre('综合器没有为此器件保留源码位置。');
   else{
    p.pre((spans.length>1?'有多个综合来源，请选相应位置。\n':'')+spans.map(s=>s.raw+(s.path?'':'（无对应工程文件或位置无效）')).join('\n'));
    for(const span of spans.filter(s=>s.path))if(openSource)p.button('跳到 '+span.label,()=>{
     if(report!==shownReport||selected!==shownModule){p.close();return notice('综合结果已改变，请重新点击器件。');}
     p.close();openSource(span.path,span.line);
    });
   }
  }
  if(isNavigableModule(report.json.modules,cell.type)&&cell.type!==selected){
   p.title('模块层级');
   p.button('进入子模块 '+cell.type,()=>{
    if(report!==shownReport||selected!==shownModule){p.close();return notice('综合结果已改变，请重新点击器件。');}
    p.close();ancestors.push({name:selected,focus:currentFocus,force:currentForce});render(cell.type);
   });
  }
 }
 function toggleLabels(){if(!svg)return;for(const n of svg.querySelectorAll('.wire-name'))n.style.display=prefs.netNames?'':'none';
  for(const n of svg.querySelectorAll('[class*="busLabel_"]'))n.style.display=prefs.netWidths===false?'none':'';}
 function annotate(mod){
  for(const g of svg.querySelectorAll('g[id^="cell_"]')){if(!Object.hasOwn(mod.cells,g.id.slice(5)))continue;
   const b=g.getBBox(),hit=document.createElementNS(NS,'rect');for(const [k,v] of Object.entries({x:b.x,y:b.y,width:b.width,height:b.height}))hit.setAttribute(k,v);
   hit.setAttribute('style','fill:transparent;stroke:none;pointer-events:all');g.prepend(hit);g.style.cursor='pointer';}
  const labels=new Map();for(const [name,net] of Object.entries(mod.netnames||{})){if(!net.hide_name)labels.set('net_'+net.bits.join(','),name);}
  const anchors=new Map();for(const l of svg.querySelectorAll('line[class*="net_"]')){const key=[...l.classList].find(s=>s.startsWith('net_'));if(!labels.has(key))continue;
   const a=+l.getAttribute('x1'),b=+l.getAttribute('x2'),yy=+l.getAttribute('y1');if(yy!==+l.getAttribute('y2')||Math.abs(b-a)<30)continue;
   if((anchors.get(key)?.len||0)<Math.abs(b-a))anchors.set(key,{len:Math.abs(b-a),x:(a+b)/2,y:yy});}
  for(const [k,p] of anchors){const t=document.createElementNS(NS,'text');t.setAttribute('x',p.x);t.setAttribute('y',p.y-4);t.setAttribute('text-anchor','middle');t.setAttribute('style','font:9px monospace;fill:#195385;paint-order:stroke;stroke:white;stroke-width:2px');t.setAttribute('class','wire-name');t.textContent=labels.get(k);svg.append(t);}
  toggleLabels();
 }
 const summary=()=>report.top+' · '+({rtl:'RTL',gates:'门级',ice40:'iCE40'}[report.mode])+' · '+Object.values(report.counts).reduce((a,b)=>a+b,0)+' 个单元 · '+(report.elapsed/1000).toFixed(2)+' s';
 function chooseFocus(name){const p=panel('局部电路 · '+name),names=Object.keys(report.json.modules[name].cells||{}),q=p.input('搜索器件实例或类型','');
  const s=p.select('中心器件',[],null,()=>{});const update=()=>{const term=q.value.trim().toLowerCase(),matches=[];
   for(const n of names){const type=report.json.modules[name].cells[n].type;if((n+' '+type).toLowerCase().includes(term))matches.push([n,n+' · '+type]);if(matches.length>=60)break;}fillMatches(matches);};
  function fillMatches(matches){s.replaceChildren(...matches.map(([k,v])=>new Option(v,k)));}q.oninput=update;update();
  p.pre('显示中心器件及最多 24 个直接相邻器件。boundary 编号对应原网表位连接，资源统计始终覆盖完整顶层。');
  p.button('绘制局部电路',()=>{if(s.value){p.close();render(name,false,s.value);}});}
 function render(name,force=false,focus=''){
  selected=name;currentFocus=focus;currentForce=force;back.hidden=!ancestors.length;layout?.terminate();clearTimeout(layoutTimer);svg=null;area.replaceChildren();
  const mod=report.json.modules[name],count=Object.keys(mod.cells||{}).length;
  if(!focus&&(count>1200||(count>350&&!force))){const b=document.createElement('button');b.textContent='选择器件查看局部电路';b.onclick=()=>chooseFocus(name);area.append(b);
   if(count<=1200){const all=document.createElement('button');all.textContent='绘制全图（'+count+' 个单元）';all.onclick=()=>render(name,true);area.append(all);}msg(summary()+' · 图规模较大，可选择器件或子模块。');return;}
  const w=new Worker('./layout-worker.js');layout=w;msg(summary()+' · 正在布局');
  const finish=s=>{if(w!==layout)return;w.terminate();layout=null;clearTimeout(layoutTimer);msg(summary()+(s?' · '+s:''));};
  w.onerror=e=>finish('绘图错误 '+e.message);
  w.onmessage=({data})=>{if(w!==layout)return;if(data.error){finish('绘图错误 '+data.error);return;}
   const doc=new DOMParser().parseFromString(data.svg,'image/svg+xml');if(doc.querySelector('parsererror')){finish('SVG 解析失败');return;}
   svg=document.importNode(doc.documentElement,true);svg.dataset.focus=focus;area.replaceChildren(svg);annotate(mod);fit();finish(focus?'局部电路 '+name+' / '+focus:'当前模块 '+name);};
  layoutTimer=setTimeout(()=>finish('布局超时，可选择更小的模块或局部电路。'),40000);w.postMessage({module:mod,name,focus});
 }
 function categories(counts){
  const groups={'AND':0,'OR':0,'NOT':0,'XOR':0,'D 触发器':0,'锁存器':0,'加法器':0,'乘法器':0,'多路选择器':0,'其他单元':0};
  for(const [type,n] of Object.entries(counts)){const t=type.replace(/^[\$_]+|_$/g,'').toUpperCase();
   const k=/^(AND|OR|NOT|XOR)$/.test(t)?t:/DFF|^SB_DFF/.test(t)?'D 触发器':/LATCH/.test(t)?'锁存器':t==='ADD'?'加法器':t==='MUL'?'乘法器':/MUX/.test(t)?'多路选择器':'其他单元';groups[k]+=n;}return groups;
 }
 function details(){const p=panel('电路图与综合报告');
  if(report){p.select('显示模块',Object.keys(report.json.modules).filter(n=>!/1$/.test(report.json.modules[n].attributes?.blackbox||'')).map(k=>[k,k]),selected,v=>{p.close();ancestors=[];render(v);});
   if(report.mode==='rtl'){
    const spans=sourceSpans(report.json.modules[selected].attributes?.src,design());
    if(spans.length){p.title('当前模块定义');p.pre(spans.map(s=>s.raw+(s.path?'':'（无对应工程文件或位置无效）')).join('\n'));
     for(const span of spans.filter(s=>s.path))if(openSource)p.button('跳到 '+span.label,()=>{if(!report){p.close();return notice('综合结果已改变。');}p.close();openSource(span.path,span.line);});}
   }
   p.check('显示信号名称',!!prefs.netNames,v=>{prefs.netNames=v;toggleLabels();dirty();});p.check('显示连线位宽',prefs.netWidths!==false,v=>{prefs.netWidths=v;toggleLabels();dirty();});
   if(Object.keys(report.json.modules[selected].cells||{}).length)p.button('查看器件局部电路',()=>chooseFocus(selected));
   p.button('导出 SVG',()=>{if(!svg)return notice('当前模块还没有生成图。');const s=svg.cloneNode(true);s.style.removeProperty('transform');save(selected+(svg.dataset.focus?'_局部':'')+'.svg',new XMLSerializer().serializeToString(s),'image/svg+xml');});
   p.button('下载综合网表',()=>save(report.top+'_netlist.v',report.netlist));p.title('资源统计');
   p.table([['综合顶层',report.top],['综合模式',report.mode],['综合耗时',(report.elapsed/1000).toFixed(3)+' s'],['逻辑单元总数',Object.values(report.counts).reduce((a,b)=>a+b,0)],...Object.entries(categories(report.counts))]);
   p.title('Yosys 原始单元类型');p.table(Object.entries(report.counts).sort());
  }
  p.title('警告与错误');p.diagnostics(log.split('\n').filter(s=>/\b(warning|error):/i.test(s)).join('\n')||'无');p.button('复制综合日志',()=>copy(log));p.title('综合日志');p.pre(log||'尚未运行。');}
 $('synMore').onclick=details;
 $('synRun').onclick=()=>{invalidate();const n=job;const files=design(),opt=options();
  engine=readyEngine||new Worker('./synth-worker.js?download=1',{type:'module'});readyEngine=null;
  $('synRun').disabled=true;msg('正在加载综合引擎…');
  function failed(s){if(n!==job)return;cancel();if(!log.includes(s))log+='\nERROR: '+s+'\n';msg('综合错误 · '+s);diagnostic(log.split('\n').filter(l=>/warning|error/i.test(l)).join('\n')||s,'综合');}
  function watchDownload(){clearTimeout(deadline);deadline=setTimeout(()=>failed('综合引擎连续 3 分钟没有加载进度，请重新点综合。'),180000);}
  engine.onerror=e=>failed(e.message);engine.onmessage=({data})=>{if(n!==job)return;
   if(data.type==='download'){watchDownload();msg('综合引擎下载 '+progressText(data.received,data.total));return;}
   if(data.type==='running'){clearTimeout(deadline);deadline=setTimeout(()=>failed('综合超过 120 秒，已终止。'),120000);msg('综合中…');return;}
   // A completed invocation can reuse Yosys even if the user's design failed to compile.
   if(data.ok||data.stage==='综合'){readyEngine=engine;engine=null;}
   log=data.log||'';if(!data.ok){failed(data.stage==='综合引擎加载'?'引擎加载失败 · '+data.message+'。请重新点综合。':log.split('\n').findLast(s=>/ERROR:/.test(s))||data.message);return;}
   cancel();report=data;generated({name:data.top+'_netlist.v',src:data.netlist,role:'generated'});render(data.top);};
  watchDownload();engine.postMessage({files,gen:opt.gen,top:$('synTop').value,mode:$('mode').value});};
 new ResizeObserver(()=>{if(svg)fit();}).observe(area);
 return {invalidate,fit,details,get report(){return report;}};
}
