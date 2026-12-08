export const limits={bytes:16*1024*1024,signals:4096,events:400000,rows:64};
export function parseVCD(text) {
  const vars=[], series=[], codes=new Map(), scopes=[];
  let time=0,last=0,scale=0,events=0,inData=false,token='',def=[],command='',value=null,comment=false;
  const factors={s:1e15,ms:1e12,us:1e9,ns:1e6,ps:1e3,fs:1};
  function finishDef(){
    if(command==='$scope')scopes.push(def[1]);if(command==='$upscope')scopes.pop();
    if(command==='$timescale'){const m=def.join('').match(/^(1|10|100)(s|ms|us|ns|ps|fs)$/);if(!m)throw Error('无法识别 VCD 时间单位 '+def.join(' '));scale=Number(m[1])*factors[m[2]];}
    if(command==='$var'){
      const [type,widthText,code,ref,...range]=def,width=Number(widthText);
      if(vars.length>=limits.signals||!Number.isInteger(width)||width<1||width>65536)throw Error('VCD 信号数量或位宽超过上限。');
      let i=codes.get(code);if(i===undefined){i=series.length;codes.set(code,i);series.push([]);}
      const index=range.join('').match(/^\[(-?\d+)(?::(-?\d+))?\]$/);
      vars.push({name:[...scopes,ref].join('.')+(index?range.join(''):''),width,type,i,left:index?+index[1]:width-1,right:index?+(index[2]??index[1]):0});
    }
    if(command==='$enddefinitions')inData=true;
    command='';def=[];
  }
  function write(id,v){const s=series[codes.get(id)];if(!s)return;if(s.length&&s[s.length-1][1]===v)return;
    if(++events>limits.events)throw Error('VCD 变化记录超过 '+limits.events+' 条，请缩短仿真或减少记录信号。');s.push([time,v]);}
  const tokens=/\S+/g;let match;
  while((match=tokens.exec(text))){token=match[0];
    if(!inData){if(token==='$end')finishDef();else if(!command)command=token;else def.push(token);continue;}
    if(comment){if(token==='$end')comment=false;continue;}
    if(value!==null){write(token,value);value=null;continue;}
    if(token==='$comment'){comment=true;continue;}
    if(token[0]==='$')continue;
    if(token[0]==='#'){time=Number(token.slice(1));if(!Number.isSafeInteger(time)||time<last)throw Error('VCD 时间戳超出支持范围或未按顺序排列。');last=time;}
    else if(/^[bBrRsS]/.test(token))value=token.slice(1);
    else if(/^[01xXzZ]/.test(token))write(token.slice(1),token[0].toLowerCase());
  }
  if(!inData||!vars.length||value!==null)throw Error('VCD 文件不完整，或没有可显示的信号。');
  return {vars,series,tmax:Math.max(time,1),scale};
}
export function upper(events,t){let lo=0,hi=events.length;while(lo<hi){const mid=(lo+hi)>>>1;if(events[mid][0]<=t)lo=mid+1;else hi=mid;}return lo;}
export function extend(raw,width){const v=raw.toLowerCase();return v.padStart(width,/^[xz]/.test(v)?v[0]:'0').slice(-width);}
export function display(v,raw,base,signed){
  if(v.type==='real'||v.type==='realtime'||v.type==='string')return raw;
  const b=extend(raw,v.width);if(base===2||(v.width===1&&!(signed&&base===10)))return b;
  if(/[xz]/.test(b)){
    if(base===10)return b;const step=base===16?4:3;let s='';for(let i=b.length;i>0;i-=step){const g=b.slice(Math.max(0,i-step),i);s=(g.includes('x')?'x':g.includes('z')?'z':parseInt(g,2).toString(base))+s;}return s;
  }
  let n=BigInt('0b'+b);if(signed&&base===10)n=BigInt.asIntN(v.width,n);return n.toString(base).toUpperCase();
}
export function timeText(t,scale){const ticks=BigInt(Math.round(t));if(!scale)return ticks+' tick';const n=ticks*BigInt(scale);
  if(!n)return '0';for(const [u,f] of [['s',1000000000000000n],['ms',1000000000000n],['µs',1000000000n],['ns',1000000n],['ps',1000n],['fs',1n]])if(n%f===0n)return (n/f)+' '+u;
}
