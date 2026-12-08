// Offline mode is optional. Browser project data is never stored in or removed with these caches.
const supported=()=> 'serviceWorker' in navigator && 'caches' in window && window.isSecureContext;
const displaySize=n=>(n/1e6).toFixed(1)+' MB';
let installPrompt=null,busy=false,latest='尚未准备完整离线资源。';
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});
window.addEventListener('appinstalled',()=>{installPrompt=null;});
async function workerRegistration(create=false){
 let reg=await navigator.serviceWorker.getRegistration(new URL('./',location.href).href);
 if(!reg&&create)reg=await navigator.serviceWorker.register('./offline-sw.js',{scope:'./',updateViaCache:'none'});
 if(!reg)return null;
 if(create){
  await reg.update().catch(()=>{});
  const waiting=reg.installing||reg.waiting;
  if(waiting&&waiting.state!=='activated'){
   await new Promise((resolve,reject)=>{const deadline=setTimeout(()=>{waiting.removeEventListener('statechange',changed);reject(Error('离线服务初始化超时'));},30000);function changed(){if(['activated','redundant'].includes(waiting.state)){clearTimeout(deadline);waiting.removeEventListener('statechange',changed);waiting.state==='activated'?resolve():reject(Error('离线服务初始化失败'));}}waiting.addEventListener('statechange',changed);changed();});
  }
 }
 return reg;
}
function request(worker,command,onProgress=()=>{}){
 return new Promise((resolve,reject)=>{
  if(!worker){reject(Error('离线服务尚未就绪'));return;}
  const {port1,port2}=new MessageChannel();
  let timer;
  const close=()=>{clearTimeout(timer);port1.close();};
  const watchdog=()=>{clearTimeout(timer);timer=setTimeout(()=>{close();reject(Error('离线服务等待超时，请稍后重试'));},120000);};
  port1.onmessage=({data:m})=>{
   watchdog();
   if(m.type==='progress')onProgress(m);
   else if(m.type==='done'){close();resolve(m);}
   else if(m.type==='error'){close();reject(Error(m.message));}
  };
  watchdog();worker.postMessage({command},[port2]);
 });
}
export function openOfflinePanel({panel,notice}){
 const p=panel('完整离线模式'),status=p.pre(latest),meter=document.createElement('progress');
 meter.className='offline-meter';meter.hidden=true;meter.setAttribute('aria-label','离线资源下载进度');meter.max=100;status.after(meter);
 const set=s=>{latest=s;status.textContent=s;};
 p.pre('下载一次后，可在无网络时打开本站、编辑代码、仿真、综合、查看波形和电路图。工程仍保存在浏览器。仅外部源码链接需要联网。');
 if(!supported()){set('当前浏览器不支持 Service Worker 或离线缓存，请使用最新版 Edge/Chrome（HTTPS）。');return;}
 const refresh=async()=>{try{const reg=await workerRegistration();if(!reg?.active)return set('尚未准备完整离线资源。');
  const r=await request(reg.active,'status');set(r.ready?'离线资源已就绪 · '+displaySize(r.bytes)+' · '+r.version+(r.update?'（有更新，可重新下载）':''):'尚未准备完整离线资源。');}catch(e){set(e.message);}};
 if(!busy)refresh();
 const prepare=p.button('下载 / 更新离线资源',async()=>{
  if(busy)return;busy=true;prepare.disabled=remove.disabled=true;meter.hidden=false;meter.value=0;set('准备离线服务…');
  try{
   const reg=await workerRegistration(true),r=await request(reg.active,'prepare',m=>{meter.value=m.total?Math.min(100,Math.floor(m.received/m.total*100)):0;set('正在下载 '+displaySize(m.received)+' / '+displaySize(m.total)+'（'+meter.value+'%）\n'+m.path);});
   meter.value=100;set('离线资源已就绪 · '+displaySize(r.bytes)+' · '+r.version+'。若页面为旧版本，请联网刷新一次。');notice('完整离线资源已准备好');
  }catch(e){set('准备失败：'+e.message+'。原有离线资源（如有）仍保留。');}
  finally{busy=false;prepare.disabled=remove.disabled=false;}
 });
 const remove=p.button('关闭离线模式 / 清除缓存',async()=>{
  if(busy)return;if(!confirm('关闭离线模式并删除本站下载的离线资源？不会删除编辑工程。'))return;
  busy=true;prepare.disabled=remove.disabled=true;
  try{
   const reg=await workerRegistration();if(reg?.active)await request(reg.active,'disable');
   if(reg)await reg.unregister();
   // Also clean stale temporary caches if registration was already removed.
   for(const k of await caches.keys())if(k.startsWith('verisim-offline-'))await caches.delete(k);
   meter.hidden=true;set('离线模式已关闭。工程未删除。刷新页面恢复普通在线模式。');notice('离线缓存已清除');
  }catch(e){set('关闭失败：'+e.message);}
  finally{busy=false;prepare.disabled=remove.disabled=false;}
 });
 p.button('安装到桌面',async()=>{
  if(installPrompt){const e=installPrompt;installPrompt=null;await e.prompt();}
  else notice('在 Edge / Chrome 菜单中选择「安装应用」或「添加到主屏幕」；安装不等于已下载完整离线资源。');
 });
 p.pre('提示：下载失败不会替换已有的完整缓存；更新需要联网。关闭离线模式只删除本站离线资源，不删除工程或设置。浏览器主动清理站点数据时需重新下载。');
}
