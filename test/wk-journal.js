const w=ms=>new Promise(r=>setTimeout(r,ms)),q=s=>document.querySelector(s),qa=s=>[...document.querySelectorAll(s)],log=[],ok=(n,c)=>log.push((c?'ok ':'FAIL ')+n);
addEventListener('error',e=>log.push('FAIL error '+e.message));addEventListener('unhandledrejection',e=>log.push('FAIL rej '+e.reason));
const until=async f=>{for(let i=0;i<80;i++){const v=f();if(v)return v;await w(100)}log.push('FAIL zeit '+f);return null},ruhe=()=>until(()=>qa('.blatt').length===1&&!q('.blatt').style.transform);
await until(()=>q('.welcome'));q('[data-here]')?.click();q('.welcome .main').click();await until(()=>!q('.welcome'));location.hash='journal';await until(()=>q('.inhalt,.neuknopf'));
const neu=async(v,f)=>{q('[data-l=neu]').click();q(v).click();f?.();q('.jform .btn.main').click();await until(()=>!q('.jform'));await w(100);await ruhe()};
await neu('[data-v="0"]');q('[data-tag$="-02-03"]').click();ok('ausgemalt',q('[data-tag$="-02-03"]').classList.contains('filz'));
await neu('[data-v="2"]');q('[data-hak]').click();ok('Haken',q('[data-hak]').getAttribute('aria-pressed')==='true');
q('[data-l=aendern]').click();q('[data-tupfer="1"]').click();ok('Farbwahl öffnet sich',!!q('.zeile+.palette'));q('[data-bei="1"][data-farbe=gelb]').click();q('.jform .btn.main').click();await until(()=>!q('.jform'));{const h=qa('section')[1].querySelector('.gtage button');h.click();ok('Eigene Farbe je Gewohnheit',qa('section')[1].querySelector('.gtage button').style.getPropertyValue('--f')==='#fbe79a'&&qa('section')[0].querySelector('.gtage button').style.getPropertyValue('--f')==='#a6dec3')}
await neu('[data-v="5"]');q('[data-meile="50"]').click();ok('Meilen',qa('.mfelder .filz').length===10);
const st=q('.stapel,.jstapel'),b=st.getBoundingClientRect(),pe=(t,x)=>q('.blatt:last-child .papier').dispatchEvent(new PointerEvent(t,{bubbles:true,isPrimary:true,pointerId:1,clientX:b.x+b.width*x,clientY:300}));
const cap=st.setPointerCapture;st.setPointerCapture=()=>{};pe('pointerdown',.3);pe('pointermove',.4);pe('pointermove',.95);ok('dreht mit',qa('.blatt').length===2&&/rotateY/.test(qa('.blatt')[1].style.transform));pe('pointerup',.95);await ruhe();st.setPointerCapture=cap;ok('zurückgewischt',q('.blatt h1').textContent.includes('Habit'));
{const b=q('.blatt');b.scrollTop=250;await w(200);const v=b.scrollTop,x=qa('.gtage button').at(-9);x.focus({preventScroll:true});x.click();await w(200);ok('Kein Sprung beim Antippen',v>100&&b.scrollTop===v);b.scrollTop=0}
const e=(await(await import(location.origin+'/kern/speicher.js')).speicher('journal').all('seite/')).length;ok('gespeichert',e===3);
const c=q('.st').getBoundingClientRect(),p=q('.blatt').getBoundingClientRect();ok('Sticker sitzt oben links',c.left>p.left&&c.width>p.width*.1&&c.top<p.top+p.width*.2);ok('Schriften',document.fonts.check('20px Lettering')&&document.fonts.check('20px Hand'));
return log;
