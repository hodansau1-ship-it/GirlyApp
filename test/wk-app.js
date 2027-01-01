const w=ms=>new Promise(r=>setTimeout(r,ms)),q=s=>document.querySelector(s),log=[];
addEventListener('error',e=>log.push('error '+e.message));addEventListener('unhandledrejection',e=>log.push('rej '+e.reason));const ce=console.error;console.error=(...a)=>{log.push('console '+a.map(x=>x&&x.stack?x+' '+x.stack:x).join(' '));ce(...a)};
const until=async(f,ms,n)=>{const t=Date.now();while(Date.now()-t<ms){const v=f();if(v)return v;await w(100)}log.push('zeit '+n);return null};
await until(()=>q('.welcome'),8000,'welcome');q('[data-act=demo-on]').click();await until(()=>q('#demo:not([hidden])')||q('.layer h2')?.textContent.includes('nicht'),40000,'demo');
const demo=q('#demo').textContent+' | '+(q('.ring b')?.textContent);if(!q('#demo:not([hidden])'))return{demo,log,text:q('#layers').innerText};
q('nav [data-k=film]').click();await w(300);const s=q('[data-film=hd]');s.value='';s.dispatchEvent(new Event('change',{bubbles:true}));await w(300);
q('[data-act=export]').click();const t=Date.now();const seen=[];
for(;;){await w(1000);if(q('.result')||!q('#eta')||Date.now()-t>75000)break;seen.push(q('.layer .big').textContent)}
const v=q('.result video');if(v)await until(()=>v.readyState>0||v.error,8000,'video');
return{demo,sek:(Date.now()-t)/1e3,seen:seen.join(' '),text:q('#layers').innerText,video:v&&[v.videoWidth,v.videoHeight,v.duration,v.error?.message],log};
