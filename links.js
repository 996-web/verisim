function encode(text){const bytes=new TextEncoder().encode(text);let s='';for(const n of bytes)s+=String.fromCharCode(n);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function decode(value){if(value.length>1500000)throw Error('链接中的代码超过 1 MiB。');return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)));}
export function codeLink(design,test){return location.origin+location.pathname+'#d='+encode(design)+'&t='+encode(test);}
export async function readLink(input){
 const url=new URL(input,location.href),hash=new URLSearchParams(url.hash.slice(1)),q=url.searchParams;
 const values=['design','testbench'].map((k,i)=>({k,code:hash.get(i?'t':'d'),path:q.get(k)}));
 if(values.every(v=>v.code===null&&!v.path))throw Error('链接中没有 design、testbench 或内嵌代码。');
 for(const item of values){if(item.code!==null){item.src=decode(item.code);continue;}if(!item.path){item.src='';continue;}
  let path=new URL(item.path,url);if(!['http:','https:'].includes(path.protocol))throw Error('源码地址需要使用 HTTP 或 HTTPS。');
  if(path.hostname==='github.com'){const hit=path.pathname.match(/^\/([^/]+)\/([^/]+)\/blob\/(.+)$/);if(hit)path=new URL('https://raw.githubusercontent.com/'+hit[1]+'/'+hit[2]+'/'+hit[3]);}
  if(path.origin!==location.origin&&!confirm('这个源码链接需要联网读取 '+path.host+'。继续？'))throw Error('已取消远程读取。');
  const response=await fetch(path,{credentials:'omit'});if(!response.ok)throw Error('源码读取失败 HTTP '+response.status);
  const bytes=await response.arrayBuffer();if(bytes.byteLength>2*1024*1024)throw Error('链接文件超过 2 MiB。');item.src=new TextDecoder().decode(bytes);
 }
 return values.map((v,i)=>({name:i?'testbench.v':'design.v',role:i?'test':'design',src:v.src}));
}
