const w=ms=>new Promise(r=>setTimeout(r,ms)),q=s=>document.querySelector(s),qa=s=>[...document.querySelectorAll(s)],log=[],ok=(n,c)=>log.push((c?'ok ':'FAIL ')+n);
addEventListener('error',e=>log.push('FAIL error '+e.message));addEventListener('unhandledrejection',e=>log.push('FAIL rej '+e.reason));
const until=async f=>{for(let i=0;i<80;i++){const v=f();if(v)return v;await w(100)}log.push('FAIL zeit '+f);return null};
await until(()=>q('.welcome'));q('[data-here]')?.click();q('.welcome .main').click();await until(()=>!q('.welcome'));location.hash='dankbarkeit';await until(()=>q('li.heute'));
q('.dleiste [data-tag]').click();q('textarea').value='Sonne';q('.layer [data-zu]').click();await until(()=>!q('.layer'));ok('Satz steht da',q('.heute button').textContent==='Sonne');
q('[data-m="-1"]').click();const m=q('main');m.scrollTop=300;await w(200);const y=m.scrollTop;qa('li button').at(-9).click();q('textarea').value='Nachtrag';q('.layer [data-zu]').click();await until(()=>!q('.layer'));await w(200);ok('Kein Sprung',y>100&&q('main').scrollTop===y);
ok('gespeichert',(await(await import(location.origin+'/kern/speicher.js')).speicher('dankbarkeit').all()).length===2);ok('Schriften',document.fonts.check('20px Lettering')&&document.fonts.check('20px Hand'));
return log;
