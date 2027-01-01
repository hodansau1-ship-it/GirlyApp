const {E,zu,einst,tab:T}=require('./hilfe.cjs');
const {chromium,devices}=require('/opt/node22/lib/node_modules/playwright'),http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),ty={js:'text/javascript',html:'text/html',css:'text/css',jpg:'image/jpeg',mp4:'video/mp4',mp3:'audio/mpeg'};
const srv=http.createServer((q,r)=>{const f=path.join(root,q.url=='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.statusCode=404;return r.end()}r.setHeader('content-type',ty[f.split('.').pop()]||'text/plain');fs.createReadStream(f).pipe(r)}).listen(0,async()=>{
const url='http://localhost:'+srv.address().port,b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});let bad=0;const ok=(n,c,x='')=>{console.log(c?'ok  ':'FAIL',n,x);if(!c)bad++};
const c=await b.newContext({viewport:{width:390,height:760},deviceScaleFactor:2,hasTouch:true,isMobile:true,acceptDownloads:true}),p=await c.newPage();p.on('pageerror',e=>ok('kein Fehler',0,e.message));p.on('console',m=>m.type()=='error'&&!m.text().includes('404')&&console.log('console:',m.text()));p.setDefaultTimeout(12000);
const shot=n=>p.waitForTimeout(450).then(()=>p.screenshot({path:`/tmp/shots/${n}.png`})),txt=s=>p.locator(s).innerText(),tab=k=>T(p,k);fs.mkdirSync('/tmp/shots',{recursive:true});
await p.goto(url+'/#mein-jahr');await p.waitForSelector('.welcome');await shot('01-willkommen');await p.fill('#wname','Test');await p.click('.welcome .main');await shot('02-heute-leer');
ok('Begrüßung',(await txt('h1')).includes('Test'));
const save=async()=>{await p.waitForSelector('[data-save]:not([disabled])');await p.click('[data-save]');await p.waitForSelector('[data-save]',{state:'detached'})};
await p.setInputFiles('#pick-photo',root+'/test/bilder/f4.jpg');await p.waitForSelector('[data-save]:not([disabled])');await p.fill('textarea','Hallo <b>Welt</b>');await shot('03-foto');await save();
ok('Foto gespeichert',(await txt('.ring b'))==='1');ok('Notiz sicher',(await txt('.hero .cap')).includes('<b>'));
await tab('kalender');const prev=await p.evaluate(()=>{const d=new Date(Date.now()-864e5);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,0)}-${String(d.getDate()).padStart(2,0)}`});
await p.setInputFiles('#pick-library','/tmp/long.mp4');await p.waitForSelector('#strip canvas:nth-of-type(7)');await p.evaluate(()=>{const r=document.querySelector('#from');r.value=5;r.dispatchEvent(new Event('input'));r.dispatchEvent(new Event('change'))});await p.click('#len [data-v="1.5"]');await p.fill('#day',prev);await shot('04-video');await save();
ok('Video nachgetragen',await p.evaluate(d=>new Promise(r=>{indexedDB.open('meinjahr').onsuccess=e=>{e.target.result.transaction('entries').objectStore('entries').get(d).onsuccess=q=>r(q.target.result?.start===5&&q.target.result.seconds===1.5)}}),prev));
await p.reload();await p.waitForSelector('.hero img');ok('Nach Neustart noch da',1);
// Backup → löschen → einlesen
await tab('mehr');await shot('05-einstellungen');let[dl]=await Promise.all([p.waitForEvent('download'),(async()=>{await E(p,'backup');await p.click('[data-y]')})()]);await dl.saveAs('/tmp/bk.zip');
await E(p,'wipe');await p.click('[data-y]');await p.click('[data-y]');await p.waitForSelector('.welcome');ok('Alles gelöscht',1);await p.click('.welcome .main');
await p.setInputFiles('#pick-backup','/tmp/bk.zip');await p.click('[data-y]');await p.waitForFunction(()=>document.querySelector('.hero img'));await einst(p);ok('Backup wiederhergestellt',(await p.waitForFunction(()=>/für 2 Er/.test(document.querySelector('#space')?.textContent)))&&1);
fs.writeFileSync('/tmp/bad.zip',(()=>{const x=fs.readFileSync('/tmp/bk.zip');x[x.length>>2]^=255;return x})());await p.setInputFiles('#pick-backup','/tmp/bad.zip');await p.waitForSelector('text=/beschädigt/');ok('Defektes Backup erkannt',1);await p.click('[data-y]');
await zu(p);[dl]=await Promise.all([p.waitForEvent('download'),p.click('[data-act=remind]')]);await dl.saveAs('/tmp/r.ics');ok('Kalenderdatei',/RRULE:FREQ=DAILY/.test(fs.readFileSync('/tmp/r.ics','utf8')));
// Umstieg von einer Fassung mit Demo
await p.evaluate(()=>new Promise(r=>{localStorage.mjDemo='1';const q=indexedDB.open('meinjahr-demo',2);q.onupgradeneeded=()=>q.result.createObjectStore('entries');q.onsuccess=()=>{q.result.close();r()}}));await p.reload();await p.waitForSelector('.hero img');await p.waitForTimeout(400);
ok('Umstieg: eigene Erinnerung da, Demo weg',(await txt('.ring b'))==='1'&&await p.evaluate(async()=>!localStorage.mjDemo&&!(await indexedDB.databases()).some(d=>d.name==='meinjahr-demo')));
await tab('mehr');ok('Keine Demo sichtbar',!/Demo|Ausprobieren/.test(await txt('#app')));
// Viele Erinnerungen
await p.clock.setFixedTime(new Date('2027-02-03T12:00:00'));await p.evaluate(async()=>(await import('./test/seed.js')).seed());await p.reload();await p.waitForSelector('.ring');await shot('06-heute');ok('30 Beispiele',(await txt('.ring b'))==='30',await txt('.facts'));
await tab('kalender');await p.click('[data-n="-1"]');await shot('07-kalender');ok('3 fehlende Tage',(await p.locator('.day.miss').count())===3,await p.locator('.day.miss').count()+' ');
await p.click('[data-act=jump]');await shot('08-jahre');await p.click('[data-x]');
await p.locator('.day.has').nth(3).click();await shot('09-vollbild');await p.evaluate(()=>{const t=document.querySelector('.track');t.scrollLeft+=t.clientWidth});await p.waitForTimeout(400);ok('Wischen',(await p.locator('.slidep .fg').count())===3);await p.click('.vtop [data-x]');
await p.reload();await p.waitForSelector('.ring');await tab('film');await shot('10-film');ok('Film nach Neustart',await p.locator('.reel img').count()===1);await p.click('.reel .play');await p.waitForTimeout(5500);await shot('11-vorschau');ok('Vorschau läuft',await p.evaluate(()=>document.querySelector('.reel progress')?.value>.03));await p.click('.reel .play');await p.waitForSelector('.reel img');
await p.click('#mehrfilm summary');await p.selectOption('[data-film=hd]','');await p.click('[data-act=export]');await p.waitForFunction(()=>parseInt(document.querySelector('.layer .big')?.textContent)>35,null,{timeout:60000});await shot('12-export');await p.click('[data-stop]');await p.waitForSelector('.film .note');ok('Anhalten',1);
await p.click('[data-act=export]');await p.waitForSelector('.result',{timeout:90000});await shot('13-fertig');ok('Fortgesetzt und fertig',1,await txt('.result .soft'));
[dl]=await Promise.all([p.waitForEvent('download'),p.click('[data-s]')]);await dl.saveAs('/tmp/demo.mp4');await p.click('.result [data-x]');
await p.selectOption('nav~*,[data-range=year]',{index:0}).catch(()=>{});await p.click('[data-k=monat]');await p.click('[data-k=frei]');ok('Zeitraum',(await p.locator('[data-range=from]').count())===1);
await tab('mehr');await einst(p);await p.click('[data-g=mode][data-v=dark]');await shot('14-dunkel');await tab('heute');await shot('15-heute-dunkel');await p.evaluate(()=>0);
const over=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth);ok('Nichts ragt heraus',!over);
await p.setViewportSize({width:820,height:1100});await tab('heute');await shot('20-ipad-heute');await tab('kalender');await p.click('[data-n="-1"]');await shot('21-ipad-kalender');await tab('film');await shot('22-ipad-film');
await p.setViewportSize({width:360,height:640});await tab('heute');await shot('23-klein');
console.log(bad?bad+' Fehler':'alles ok');await b.close();srv.close();process.exit(bad?1:0)});
process.on('unhandledRejection',e=>{console.log('ABBRUCH',e.message.slice(0,900));process.exit(1)});
