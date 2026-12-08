import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const assets=[];
function walk(dir){for(const ent of fs.readdirSync(path.join(root,dir),{withFileTypes:true})){const p=path.posix.join(dir,ent.name);if(ent.isDirectory()){if(['examples','vendor'].includes(dir)||dir.startsWith('examples/')||dir.startsWith('vendor/'))walk(p);}else if(/\.(?:js|css|html|wasm|tar|v|svg|webmanifest)$/.test(p)&&!['offline-sw.js','offline-assets.js'].includes(p)){const b=fs.readFileSync(path.join(root,p));assets.push({path:p,size:b.length,sha256:crypto.createHash('sha256').update(b).digest('hex')});}}}
walk('');walk('examples');walk('vendor');assets.sort((a,b)=>a.path.localeCompare(b.path));
const version=crypto.createHash('sha256').update(JSON.stringify(assets)).digest('hex').slice(0,12);
fs.writeFileSync(path.join(root,'offline-assets.js'),'const OFFLINE_VERSION='+JSON.stringify(version)+';\nconst OFFLINE_ASSETS='+JSON.stringify(assets,null,2)+';\n');
console.log(version,assets.length,assets.reduce((n,a)=>n+a.size,0),'bytes');
