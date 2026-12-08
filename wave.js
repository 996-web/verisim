import {display,extend,timeText,upper,limits} from './vcd.js';
export function waveView({$,save,notice,prefs,dirty}){
  const area=$('waveArea'),canvas=$('plot'),ctx=canvas.getContext('2d'),list=$('signals');
  let model=null,output=null,rows=[],expanded=new Set(),start=0,span=1,markers=[null,null],nameW=160,plotW=1,frame=0;
  const H=32,axis=27, pointers=new Map();let drag=null;
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw();});};
  const clamp=(x,a,b)=>Math.min(Math.max(x,a),b);
  const index=k=>Number(k.split(':')[0]), bit=k=>k.includes(':')?Number(k.split(':')[1]):null;
  const label=k=>{const v=model.vars[index(k)],b=bit(k);return b===null?v.name:v.name.replace(/\[-?\d+:-?\d+\]$/,'')+'['+b+']';};
  function value(k,s){const v=model.vars[index(k)],b=bit(k);return b===null?s:extend(s,v.width)[Math.abs(b-v.left)]||'x';}
  function format(k,s){const v=model.vars[index(k)];return bit(k)===null?display(v,s,Number($('radix').value),$('signed').checked):s;}
  function select(k,on){if(on&&rows.length>=limits.rows){notice('最多同时显示 '+limits.rows+' 条波形。');return false;}
    rows=rows.filter(v=>v!==k);if(on)rows.push(k);schedule();return true;}
  function signals(){
    list.replaceChildren();if(!model)return;const fragment=document.createDocumentFragment();
    function entry(k,expandable){const row=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=rows.includes(k);
      input.onchange=()=>{if(!select(k,input.checked))input.checked=false;};row.title=label(k);row.append(input,document.createTextNode(label(k)));
      if(expandable){const b=document.createElement('button');b.textContent=expanded.has(k)?'▾':'▸';b.title='展开或折叠总线';b.onclick=e=>{e.preventDefault();if(expanded.has(k))expanded.delete(k);else if(model.vars[index(k)].width<=256)expanded.add(k);else{notice('单次展开最多 256 位。');return;}signals();};row.append(b);}
      fragment.append(row);}
    model.vars.forEach((v,i)=>{const k=String(i);entry(k,v.width>1&&!/real|string/.test(v.type));if(expanded.has(k))for(let j=0;j<v.width;j++)entry(k+':'+(v.left+(v.right>=v.left?j:-j)),false);});list.append(fragment);
  }
  function draw(){
    if(!area.clientWidth||!area.clientHeight)return;
    const w=area.clientWidth,height=Math.max(area.clientHeight,axis+H*rows.length+4), dpr=Math.min(devicePixelRatio||1,2);
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(height*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(height*dpr);canvas.style.width=w+'px';canvas.style.height=height+'px';}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,height);const css=getComputedStyle(document.body),color=k=>css.getPropertyValue(k).trim();
    ctx.font='12px Consolas, monospace';ctx.fillStyle=color('--ink-dim');
    if(!model||!rows.length){ctx.fillText(model?'从信号列表选择波形':'运行仿真后查看波形',12,25);return;}
    const marker=markers[$('marker').value==='B'?1:0];
    const values=rows.map(k=>{let s=model.series[model.vars[index(k)].i];return marker==null?'':format(k,value(k,s[upper(s,marker)-1]?.[1]||'x'));});
    nameW=clamp(prefs.nameWidth||Math.max(...rows.map((k,i)=>ctx.measureText(label(k)+'  '+values[i]).width+18)),65,w*.55);
    plotW=Math.max(1,w-nameW-10);const X=t=>nameW+(t-start)*plotW/span;
    const line=(x,y,x2,y2,c)=>{ctx.strokeStyle=c;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();};
    const p=Math.pow(10,Math.floor(Math.log10(Math.max(span/(plotW/100),1))));let step=p;while(step<span/Math.max(1,plotW/100))step=step===p?2*p:step===2*p?5*p:10*p;
    for(let t=Math.ceil(start/step)*step;t<=start+span;t+=step){const x=X(t),text=timeText(t,model.scale);line(x,axis-4,x,height,color('--line'));ctx.fillStyle=color('--ink-dim');ctx.fillText(text,Math.min(x+2,w-ctx.measureText(text).width-3),15);if(t+step===t)break;}
    rows.forEach((k,i)=>{const v=model.vars[index(k)],s=model.series[v.i],y=axis+i*H;
      ctx.save();ctx.beginPath();ctx.rect(3,y,nameW-7,H);ctx.clip();ctx.fillStyle=color('--ink');ctx.fillText(label(k)+(values[i]?'  '+values[i]:''),5,y+20);ctx.restore();
      line(0,y+H,w,y+H,color('--line'));ctx.save();ctx.beginPath();ctx.rect(nameW,y,plotW+1,H);ctx.clip();
      let j=upper(s,start)-1,t=start;const single=bit(k)!==null||v.width===1;
      while(t<start+span){const a=value(k,j<0?'x':s[j][1]),end=Math.min(s[j+1]?.[0]??Infinity,start+span);
        const x=X(t),xx=X(end),cw=xx-x;const high=y+6,low=y+25,mid=y+16;
        if(single){if(/^[xz]$/i.test(a)){ctx.fillStyle=a.toLowerCase()==='x'?'#c7575266':'#8496aa55';ctx.fillRect(x,high,Math.max(1,cw),low-high);if(cw>16){ctx.fillStyle=color('--ink');ctx.fillText(a,x+3,mid+4);}}
          else{const vy=a==='1'?high:low;line(x,vy,xx,vy,color('--wave'));if(j>0&&s[j][0]>=start&&/^[01]$/.test(value(k,s[j-1][1]))&&value(k,s[j-1][1])!==a)line(x,high,x,low,color('--wave'));}}
        else{const d=Math.min(3,cw/2);line(x,mid,x+d,high,color('--trace'));line(x,mid,x+d,low,color('--trace'));line(x+d,high,xx-d,high,color('--trace'));line(x+d,low,xx-d,low,color('--trace'));line(xx-d,low,xx,mid,color('--trace'));line(xx-d,high,xx,mid,color('--trace'));
          if(cw>22){const str=format(k,a);if(ctx.measureText(str).width+6<cw){ctx.fillStyle=color('--ink');ctx.fillText(str,x+4,mid+4);}}}
        if(end>=start+span)break;
        const next=Math.min(start+span,Math.max(end,t+span/plotW*.8));if(next<=t)break;j=upper(s,next)-1;t=next;
      }ctx.restore();});
    line(nameW,0,nameW,height,color('--edge'));markers.forEach((t,i)=>{if(t!=null&&t>=start&&t<=start+span){const x=X(t);line(x,axis-2,x,height,i?color('--mark'):color('--accent'));ctx.fillStyle=i?color('--mark'):color('--accent');ctx.fillText(i?'B':'A',x+3,axis+10);}});
    $('measure').textContent=['A','B'].map((n,i)=>n+' '+(markers[i]==null?'—':timeText(markers[i],model.scale))).join('     ')+'     Δt '+(markers.includes(null)?'—':timeText(Math.abs(markers[1]-markers[0]),model.scale))+'     可见范围 '+timeText(Math.round(start),model.scale)+' – '+timeText(Math.round(start+span),model.scale);
  }
  function fit(){start=0;span=model?.tmax||1;schedule();}
  function zoom(f,frac=.5){if(!model)return;const target=clamp(span*f,1,model.tmax);start=clamp(start+frac*(span-target),0,model.tmax-target);span=target;schedule();}
  $('wfit').onclick=fit;$('wplus').onclick=()=>zoom(.65);$('wminus').onclick=()=>zoom(1.5);
  $('signalToggle').onclick=()=>{list.hidden=!list.hidden;prefs.hideSignals=list.hidden;dirty();schedule();};
  for(const id of ['radix','signed','marker'])$(id).onchange=()=>{prefs.radix=$('radix').value;prefs.signed=$('signed').checked;dirty();schedule();};
  const localX=e=>e.clientX-canvas.getBoundingClientRect().left;
  canvas.onwheel=e=>{if(!model)return;e.preventDefault();zoom(e.deltaY<0?.8:1.25,clamp((localX(e)-nameW)/plotW,0,1));};
  canvas.onpointerdown=e=>{if(!model)return;canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e.clientX);const x=localX(e);drag={x,start,name:nameW,resize:Math.abs(x-nameW)<7,moved:false};};
  canvas.onpointermove=e=>{const x=localX(e);if(!drag||!pointers.has(e.pointerId)){const row=Math.floor((e.clientY-canvas.getBoundingClientRect().top-axis)/H);canvas.title=rows[row]?label(rows[row]):'';return;}
    if(pointers.size===2){const other=[...pointers].find(([id])=>id!==e.pointerId)[1],a=Math.abs(pointers.get(e.pointerId)-other),b=Math.abs(e.clientX-other);if(a>3&&b>3)zoom(a/b);drag.moved=true;}
    else{const dx=x-drag.x;if(Math.abs(dx)>3)drag.moved=true;if(drag.resize)prefs.nameWidth=drag.name+dx;else if(drag.moved)start=clamp(drag.start-dx*span/plotW,0,model.tmax-span);}
    pointers.set(e.pointerId,e.clientX);schedule();};
  canvas.onpointerup=e=>{if(drag&&!drag.moved&&!drag.resize&&localX(e)>=nameW)markers[(e.shiftKey||$('marker').value==='B')?1:0]=clamp(Math.round(start+(localX(e)-nameW)*span/plotW),0,model.tmax);
    if(drag?.resize)dirty();pointers.delete(e.pointerId);drag=null;schedule();};canvas.onpointercancel=e=>{pointers.delete(e.pointerId);drag=null;};
  $('vcd').onclick=()=>{if(output)save(output.name,output.bytes);};new ResizeObserver(schedule).observe(area);
  return {draw:schedule,get output(){return output;},set(m,o){const old=rows.map(k=>model?label(k):'');model=m;output=o;rows=[];expanded.clear();markers=[null,null];$('measure').textContent='';$('vcd').disabled=!o;
    if(m){rows=m.vars.flatMap((v,i)=>old.includes(v.name)?[String(i)]:[]).slice(0,limits.rows);if(!rows.length)rows=m.vars.slice(0,6).map((_,i)=>String(i));}
    list.hidden=!!prefs.hideSignals;signals();fit();}};
}
