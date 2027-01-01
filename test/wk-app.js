const w=ms=>new Promise(r=>setTimeout(r,ms)),q=s=>document.querySelector(s),log=[];
addEventListener('error',e=>log.push('error '+e.message));addEventListener('unhandledrejection',e=>log.push('rej '+e.reason));const ce=console.error;console.error=(...a)=>{log.push('console '+a.map(x=>x&&x.stack?x+' '+x.stack:x).join(' '));ce(...a)};
const until=async(f,ms,n)=>{const t=Date.now();while(Date.now()-t<ms){const v=f();if(v)return v;await w(100)}log.push('zeit '+n);return null};
await until(()=>q('.welcome'),8000,'welcome');await(await import(location.origin+'/test/seed.js')).seed();q('.welcome .main').click();await w(1500);const n=(await indexedDB.databases()).length;
q('nav [data-k=film]').click();await w(300);const s=q('[data-film=hd]');s.value='';s.dispatchEvent(new Event('change',{bubbles:true}));await w(300);
q('[data-act=export]').click();const t=Date.now();const seen=[];
for(;;){await w(1000);if(q('.result')||!q('#eta')||Date.now()-t>75000)break;seen.push(q('.layer .big').textContent)}
const v=q('.result video');if(v)await until(()=>v.readyState>0||v.error,8000,'video');
let zweiter=null;if(v){const b=await(await fetch(v.src)).blob();await fetch('/film',{method:'POST',body:b});const x=document.createElement('video');x.src=URL.createObjectURL(b);await until(()=>x.readyState>0||x.error,8000,'zweiter');zweiter=[x.readyState,String(x.duration),x.error&&x.error.code]}
return{n,zweiter,sek:(Date.now()-t)/1e3,seen:seen.join(' '),text:q('#layers').innerText,video:v&&[v.videoWidth,v.videoHeight,String(v.duration),v.error&&[v.error.code,v.error.message]],kopf:v&&await(async()=>{const b=await(await fetch(v.src)).blob(),u=new Uint8Array(await b.slice(0,12).arrayBuffer());return[b.size,String.fromCharCode(...u.slice(4,12)),v.readyState,v.networkState]})().catch(e=>String(e)),log};
