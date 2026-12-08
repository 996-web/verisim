import {zipSync,unzipSync,strToU8,strFromU8} from './vendor/zip/esm/browser.js';
import {safePath,roles,suggestRole} from './hdl.js';
export function validate(files){
 const names=new Set();if(!Array.isArray(files)||files.length>256||!files.length)throw Error('工程应包含 1 至 256 个文件。');
 let size=0;for(const f of files){if(!safePath(f.name)||names.has(f.name)||!Object.hasOwn(roles,f.role)||typeof f.src!=='string')throw Error('工程中有无效、冲突的文件名或角色：'+f.name);
 for(const key of names)if(key.startsWith(f.name+'/')||f.name.startsWith(key+'/'))throw Error('文件与目录重名：'+f.name);
 if(['verisim.project.json','run.sh','run.bat','verisim_result.json','verisim_result.v'].includes(f.name))throw Error('工程清单保留文件名：'+f.name);names.add(f.name);size+=new TextEncoder().encode(f.src).length;}
 if(!files.some(f=>f.role!=='generated'))throw Error('工程至少需要一个可编辑文件。');
 if(size>12*1024*1024)throw Error('工程源文件超过 12 MiB。');return files;
}
export function pack(files,opts,output){validate(files);const table=Object.create(null);
 const options={gen:['2005','2009','2012'].includes(opts.gen)?opts.gen:'2005',top:/^[A-Za-z_][\w$]*$/.test(opts.top||'')?opts.top:'',synTop:/^[A-Za-z_][\w$]*$/.test(opts.synTop||'')?opts.synTop:''};
 const metadata={version:1,files:files.map(({name,role})=>({name,role})),options};
 for(const f of files)table[f.name]=strToU8(f.src);
 table['verisim.project.json']=strToU8(JSON.stringify(metadata,null,2));
 const sources=files.filter(f=>f.role==='design'||f.role==='test').map(f=>'"'+f.name+'"').join(' ');
 const command=quote=>'iverilog -g'+options.gen+(options.top?' -s '+quote+options.top+quote:'')+' -o verisim.out '+sources;
 table['run.sh']=strToU8('#!/bin/sh\n'+command("'")+' && vvp verisim.out\n');table['run.bat']=strToU8('@echo off\r\n'+command('"')+'\r\nif errorlevel 1 exit /b 1\r\nvvp verisim.out\r\n');
 if(output&&!table[output.name])table[output.name]=output.bytes;
 return zipSync(table,{level:3});
}
export function unpack(bytes){
 let total=0,count=0;const data=unzipSync(bytes,{filter:e=>{if(e.name.endsWith('/'))return false;if(!safePath(e.name))throw Error('ZIP 路径无效：'+e.name);
 if((total+=e.originalSize)>32*1024*1024||++count>300)throw Error('ZIP 解压后超过 32 MiB 或文件数超过 300。');return true;}});
 const meta=data['verisim.project.json'];
 if(meta){const manifest=JSON.parse(strFromU8(meta));if(manifest.version!==1||!Array.isArray(manifest.files))throw Error('工程清单版本不支持。');
 return {files:validate(manifest.files.map(({name,role})=>{if(!Object.hasOwn(data,name))throw Error('ZIP 缺少文件 '+name);return {name,role,src:strFromU8(data[name])};})),options:manifest.options||{}};}
 const files=Object.keys(data).filter(n=>/\.(v|sv|vh|svh|hex|txt|mem|dat)$/i.test(n)).map(name=>({name,role:suggestRole(name),src:strFromU8(data[name])}));
 const included=new Set(files.flatMap(f=>[...f.src.matchAll(/\x60include\s+"([^"]+)"/g)].map(m=>m[1])));for(const f of files)if(included.has(f.name)&&f.role==='design')f.role='include';
 return {files:validate(files),options:{},legacy:true};
}
export function storage(){
 let db=null;const key='verisim-offline-project-v1';
 const ready=new Promise(resolve=>{try{const r=indexedDB.open('VeriSimOffline',1);r.onupgradeneeded=()=>r.result.createObjectStore('state');r.onsuccess=()=>{db=r.result;resolve();};r.onerror=()=>resolve();}catch{resolve();}});
 const local=()=>{try{return JSON.parse(localStorage.getItem(key));}catch{return null;}};
 return {async load(){await ready;const a=local(),b=db?await new Promise(resolve=>{const r=db.transaction('state').objectStore('state').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>resolve(null);}):null;return a&&(!b||a.time>b.time)?a:b;},
  backup(s){try{localStorage.setItem(key,JSON.stringify(s));return true;}catch{return false;}},
  async write(s){await ready;if(!db){if(!this.backup(s))throw Error('浏览器存储已满，请导出工程 ZIP。');return;}
   await new Promise((res,rej)=>{const tx=db.transaction('state','readwrite');tx.objectStore('state').put(s,key);tx.oncomplete=res;tx.onabort=tx.onerror=()=>rej(Error('自动保存失败，请导出工程 ZIP。'));});}};
}
