// Yosys records source spans as path:start.line-end.line separated by "|"
// (e.g. design.v:8.3-8.17). Match project paths, never just a basename.
export function sourceSpans(raw, files) {
  const byPath=new Map(files.filter(f=>!['generated','test'].includes(f.role)).map(f=>[f.name,f]));
  const out=[],seen=new Set();
  for(const item of String(raw||'').split('|').map(s=>s.trim()).filter(Boolean)){
    if(seen.has(item))continue;seen.add(item);
    const match=item.match(/^(.+?):(\d+)(?:\.(\d+))?(?:-(\d+)(?:\.(\d+))?)?$/);
    if(!match){out.push({raw:item});continue;}
    const path=match[1].replace(/^\.\//,'').replace(/^\//,'');
    const line=Number(match[2]),column=match[3]?Number(match[3]):null,end=match[4]?Number(match[4]):line;
    const endColumn=match[5]?Number(match[5]):null, file=byPath.get(path);
    const valid=file&&Number.isSafeInteger(line)&&Number.isSafeInteger(end)&&line>0&&end>=line&&end<=file.src.split(/\r\n|\r|\n/).length
      &&(column===null||(Number.isSafeInteger(column)&&column>0))&&(endColumn===null||(Number.isSafeInteger(endColumn)&&endColumn>0));
    out.push(valid?{raw:item,path,line,column,end,endColumn,label:path+':'+line+(end!==line?'–'+end:'')}:{raw:item});
  }
  return out;
}
export function isNavigableModule(modules,type){
  if(!Object.hasOwn(modules,type))return false;
  const m=modules[type];
  return !/1$/.test(String(m.attributes?.blackbox||''))&&!/1$/.test(String(m.attributes?.whitebox||''))&&m.cells!=null;
}
