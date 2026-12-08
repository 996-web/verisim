// Preserve offsets while hiding comments, strings and compiler line directives.
export function mask(src) {
  return src.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\])*"|^\s*\x60line[^\n]*/gm,
    token => token.replace(/[^\n]/g,' '));
}
const id='[a-zA-Z_][\\w$]*';
export function modules(src) {
  const clean=mask(src), result=[];
  const re=new RegExp('\\b(?:module|macromodule)\\s+(?:(?:automatic|static)\\s+)?('+id+')\\b','g');
  for(const m of clean.matchAll(re)){
    const end=/\bendmodule\b/g;end.lastIndex=m.index+m[0].length;
    const close=end.exec(clean);
    result.push({name:m[1],start:m.index,after:m.index+m[0].length,end:close?.index??clean.length});
  }
  return result;
}
export function safePath(name) {
  return typeof name==='string' && name.length<180 && name.split('/').every(p=>/^[\p{L}\p{N}_][\p{L}\p{N}_.-]*$/u.test(p)) && !/^(?:__proto__|constructor|prototype)$/i.test(name);
}
export const roles={design:'设计',test:'测试',include:'头文件',data:'数据',generated:'生成网表'};
export function suggestRole(name){return /\.(vh|svh)$/i.test(name)?'include':/_netlist\.v$/i.test(name)?'generated':/\.s?v$/i.test(name)?(/(?:^|[/_])(?:tb|testbench)(?:[_.]|$)|_tb\./i.test(name)?'test':'design'):'data';}
export function chooseTop(names,code,chosen) {
  if(chosen){if(!names.includes(chosen))throw Error('未找到顶层模块 '+chosen+'，请检查文件角色、模块名和条件编译。');return chosen;}
  const unique=[...new Set(names)], body=mask(code);
  if(unique.length===1)return unique[0];
  const roots=unique.filter(n=>!new RegExp('\\b'+n.replace(/[$]/g,'\\$&')+'\\s*(?:#\\s*\\([^;]*?\\)\\s*)?'+id+'\\s*\\(').test(body.replace(/\b(?:module|macromodule)\s+(?:(?:automatic|static)\s+)?[\w$]+/g,'')));
  if(roots.length===1)return roots[0];
  throw Error(unique.length?'存在多个候选顶层或递归实例化，请在设置中选择顶层模块：'+unique.join('、'):'未找到顶层模块，请检查测试文件角色或手动选择顶层。');
}
export function prepareWave(src,top,auto){
  const clean=mask(src), df=/\$dumpfile\b/.test(clean), dv=/\$dumpvars\b/.test(clean);
  if(df||dv)return {src,expect:true,note:df&&!dv?'检测到 $dumpfile，未检测到 $dumpvars；请确认记录的信号范围。':''};
  if(!auto)return {src,expect:false,note:''};
  const m=modules(src).find(m=>m.name===top);
  if(!m||m.end===clean.length)throw Error('无法定位测试顶层的 endmodule，自动波形记录失败。');
  // A same-line insertion before endmodule keeps the compiler's source line numbers.
  return {src:src.slice(0,m.end)+' initial begin $dumpfile("__verisim_auto.vcd"); $dumpvars(0, '+top+'); end '+src.slice(m.end),
    expect:true,note:'已在临时编译副本中为 '+top+' 启用波形记录。'};
}
export function explain(s){
  const rules=[
    [/recursive|recursion|nested too deep|instance.*nested|instantiate module .* within itself|instantiations? .*too (?:deep|many)/i,'检测到模块递归实例化，检查直接自调用或子模块之间的循环引用。'],
    [/root module|top module|top-level module|no top level/i,'未找到所选顶层，请检查顶层名称和文件角色。'],
    [/unknown module type|module .*not part of the design|module .*not found/i,'缺少模块定义，请检查实例类型、拼写及设计源文件。'],
    [/expects .*bits?.*given|resizing cell port|width mismatch|padding .*bits|pruning .*bits/i,'端口位宽不同，连接可能补位或截断。'],
    [/unable to bind|could not find variable|implicit definition|implicitly declared|not declared|undeclared|unknown identifier/i,'标识符未声明或超出作用域，请检查声明和拼写。'],
    [/include file.*not found|cannot open.*include/i,'找不到 include 文件，请核对工程中的相对路径。'],
    [/syntax error|malformed statement/i,'语法错误，请检查附近的分号、括号、begin/end 和所选语言版本。'],
    [/fatal:/i,'测试代码报告致命错误，本次仿真失败。']
  ];return rules.find(([r])=>r.test(s))?.[1]||'';
}
function balanced(text,at){
  let depth=0;
  for(let i=at;i<text.length;i++){if(text[i]==='(')depth++;if(text[i]===')'&&!--depth)return i;}
  throw Error('模块端口括号不完整。');
}
function splitFields(src){let depth=0,start=0;const parts=[];for(let i=0;i<src.length;i++){
  if('([{'.includes(src[i]))depth++;if(')]}'.includes(src[i]))depth--;if(src[i]===','&&!depth){parts.push(src.slice(start,i));start=i+1;}
}parts.push(src.slice(start));return parts;}
export function makeBench(source,top,opts={}){
  const clean=mask(source), m=modules(source).find(m=>m.name===top);
  if(!m)throw Error('请选择设计模块。');
  let head=clean.slice(m.after,m.end).trimStart(), parameters=[];
  if(head.startsWith('#')){const a=head.indexOf('('),b=balanced(head,a);
    parameters=splitFields(head.slice(a+1,b)).map(p=>{const pm=p.trim().match(/(?:^|\s)([A-Za-z_][\w$]*)\s*=\s*(.+)$/s);if(!pm)throw Error('参数声明需要手动处理：'+p);return [pm[1],pm[2]];});head=head.slice(b+1).trimStart();}
  let ports=[];
  if(head.startsWith('(')){const end=balanced(head,0),fields=splitFields(head.slice(1,end)).filter(v=>v.trim());
    let decl='';
    for(let f of fields){
      f=f.trim();if(/^(input|output|inout)\b/.test(f))decl=f;
      else if(!decl){const hit=[...head.slice(end+1).matchAll(/\b(input|output|inout)\s+([^;]+);/g)].find(x=>splitFields(x[2]).some(p=>new RegExp('\\b'+f.replace(/[$]/g,'\\$&')+'\\s*$').test(p.trim())));
        if(!hit)throw Error('无法识别端口 '+f+'，请手动编写模板。');decl=hit[1]+' '+hit[2].split(',')[0];}
      const pm=decl.match(/^(input|output|inout)\s+(?:(?:reg|logic|wire|var|bit)\s+)?((?:(?:signed|unsigned)\s+)?(?:\[[^\]]+\]\s*)*)[\w$]+\s*$/);
      const n=f.match(/([A-Za-z_][\w$]*)\s*$/)?.[1];
      if(!pm||!n)throw Error('暂不支持这个端口声明：'+f);
      ports.push({dir:pm[1],width:pm[2].trim(),name:n});
      if(!/^(input|output|inout)\b/.test(fields[0].trim()))decl='';
    }}
  const ins=ports.filter(p=>p.dir==='input').map(p=>p.name);
  const clk=opts.clock===undefined?ins.find(n=>/^(clk|clock|i_clk)$/i.test(n)):opts.clock;
  const rst=opts.reset===undefined?ins.find(n=>/^(rst|reset|i_rst)(_?n|_b)?$/i.test(n)):opts.reset;
  for(const n of [clk,rst])if(n&&!ins.includes(n))throw Error('时钟或复位必须是设计的输入端口。');
  if(clk&&clk===rst)throw Error('时钟与复位必须是不同端口。');
  const active=opts.activeLow===undefined?(/(n|_b)$/i.test(rst||'')?0:1):opts.activeLow?0:1;
  const lines=['\x60timescale 1ns/1ps','module '+top+'_tb;'];
  for(const [k,v] of parameters)lines.push('  localparam '+k+' = '+v+';');
  for(const p of ports)lines.push('  '+(p.dir==='input'?'reg':'wire')+(p.width?' '+p.width:'')+' '+p.name+';');
  lines.push('','  '+top+(parameters.length?' #('+parameters.map(([k])=>'.'+k+'('+k+')').join(', ')+')':'')+' dut ('+ports.map(p=>'.'+p.name+'('+p.name+')').join(', ')+');','');
  if(clk)lines.push('  always #5 '+clk+' = ~'+clk+';');
  lines.push('  initial begin');for(const n of ins)lines.push('    '+n+' = '+(n===rst?active:0)+';');
  if(rst)lines.push('    #12 '+rst+' = '+(1-active)+';');
  for(const n of ins.filter(n=>n!==clk&&n!==rst))lines.push('    #10 '+n+' = 1;');
  lines.push('    #20 $finish;','  end','endmodule','');return lines.join('\n');
}
