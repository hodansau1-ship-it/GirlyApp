// WebKit: drei pro Tag, Herz, Fotobuch und Film im Querformat
const w=ms=>new Promise(r=>setTimeout(r,ms)),q=s=>document.querySelector(s),log=[];addEventListener('error',e=>log.push('error '+e.message));addEventListener('unhandledrejection',e=>log.push('rej '+e.reason));
const until=async(f,ms,n)=>{const t=Date.now();while(Date.now()-t<ms){const v=await f();if(v)return v;await w(100)}log.push('zeit '+n);return null};
await until(()=>q('.welcome'),8000,'welcome');await(await import('/test/seed.js')).seed();q('.welcome .main').click();await w(1500);
const put=async f=>{const b=await(await fetch('/test/bilder/'+f)).blob(),d=new DataTransfer();d.items.add(new File([b],f,{type:b.type}));const i=q('#pick-library');i.files=d.files;i.dispatchEvent(new Event('change'));await until(()=>q('[data-save]:not([disabled])'),9000,'save '+f);q('[data-save]')?.click();await until(()=>!q('[data-save]'),9000,'zu '+f)};
await put('f4.jpg');await put('v1.mp4');const drei=document.querySelectorAll('.hero .pic').length;q('.hero .favb').click();const herz=!!await until(()=>q('.favb[aria-pressed=true]'),3000,'herz');
const{openData}=await import('/apps/mein-jahr/db.js'),D=await openData(),E=(await D.entries()),gleich=E.length,items=E.slice(0,6).map(e=>({...e,key:e.id,id:e.id+':1',load:()=>D.media(e.id,e.type)}));
const{makeBook}=await import('/apps/mein-jahr/book.js'),B=await makeBook({items,cover:items[0],title:'Mein Jahr 2027',subtitle:'Test'});
await fetch('/film?pdf',{method:'POST',body:B.blob});const pdf=[B.pages,B.blob.size,B.skipped];await fetch('/film?pdf',{method:'POST',body:B.blob});
const{makeBackup,readBackup}=await import('/kern/archiv.js'),Z=await makeBackup({entries:E.map(e=>({...e,load:()=>D.media(e.id,e.type)})),music:[],settings:{}}),R=await readBackup(Z.zip),back=[R.entries.length,R.broken.length,R.entries.filter(e=>e.fav).length,R.entries.filter(e=>e.id.includes('~')).length];
const{exportFilm}=await import('/apps/mein-jahr/engine.js'),F=await exportFilm({items,settings:{width:1280,height:720,bitrate:3.5e6,intro:'rueckblick',title:'Mein Jahr',showNotes:true}});await fetch('/film',{method:'POST',body:F.blob});
return{drei,herz,gleich,pdf,back,film:[F.stats.duration,F.blob.size,F.stats.width,F.stats.skipped],log}
