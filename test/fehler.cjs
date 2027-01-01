// Nachgestellte Fehlerfälle: Backup, Einlesen, verlorene Speicherverbindung, Notiz beim Ersetzen, Mitternacht, PIN, Eingabefelder
const {chromium}=require('/opt/node22/lib/node_modules/playwright'),http=require('http'),fs=require('fs'),path=require('path'),root=path.join(__dirname,'..');
const ty={js:'text/javascript',html:'text/html',css:'text/css',jpg:'image/jpeg',mp4:'video/mp4',mp3:'audio/mpeg'};
const srv=http.createServer((q,r)=>{const f=path.join(root,q.url=='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.statusCode=404;return r.end()}r.setHeader('content-type',ty[f.split('.').pop()]||'text/plain');fs.createReadStream(f).pipe(r)}).listen(0,async()=>{
const url='http://localhost:'+srv.address().port,b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});let bad=0;const ok=(n,c,x='')=>{console.log(c?'ok  ':'FAIL',n,x);if(!c)bad++};
const run=async(name,fn,init)=>{if(process.argv[2]&&!name.includes(process.argv[2]))return;const c=await b.newContext({viewport:{width:390,height:760},acceptDownloads:true}),p=await c.newPage();p.setDefaultTimeout(7000);if(init)await p.addInitScript(init);
  try{p.on('console',m=>m.type()=='error'&&console.log(name,'>',m.text().slice(0,200)));await p.clock.install({time:new Date('2027-02-03T12:00:00')});await p.goto(url);await p.waitForSelector('.welcome');await p.evaluate(async()=>(await import('./test/seed.js')).seed());await p.reload();await p.waitForSelector('.ring');await fn(p)}catch(e){ok(name,false,e.message.split('\n')[0]+' '+await p.locator('#layers').innerText().catch(()=>''))}await c.close()};
const db=(p,fn,a)=>p.evaluate(([s,a])=>new Promise((res,rej)=>{indexedDB.open('meinjahr').onsuccess=e=>{const d=e.target.result,t=d.transaction(['entries','media','meta'],'readwrite');let out;(new Function('t','a','out','return ('+s+')(t,a,out)'))(t,a,v=>out=v);t.oncomplete=()=>{d.close();res(out)};t.onerror=()=>rej(t.error)}}),[String(fn),a]);
const tab=(p,k)=>p.click(`nav [data-k=${k}]`),txt=(p,s)=>p.locator(s).innerText(),ready=p=>p.waitForSelector('[data-save]:not([disabled])');
const files=[];
await Promise.all([
run('Backup trotz fehlender Aufnahme',async p=>{
  await db(p,t=>{t.objectStore('media').delete('2027-01-05')});await tab(p,'mehr');const[d]=await Promise.all([p.waitForEvent('download'),(async()=>{await p.click('[data-act=backup]');await p.click('[data-y]')})()]);await d.saveAs('/tmp/f-luecke.zip');
  await p.waitForSelector('text=/5. Januar 2027/');ok('Backup trotz fehlender Aufnahme',1)}),
run('Großes Backup in Teilen',async p=>{
  await db(p,t=>{const s=t.objectStore('entries');s.getAll().onsuccess=e=>e.target.result.forEach(x=>s.put({...x,size:2e7}))});await p.reload();await p.waitForSelector('.ring');await tab(p,'mehr');await p.click('[data-act=backup]');
  for(let i=0;i<3;i++){await p.waitForSelector(`text=/Teil ${i+1} von 3/`);const[d]=await Promise.all([p.waitForEvent('download'),p.click('[data-y]')]);const f=`/tmp/f-teil${i}.zip`;await d.saveAs(f);files.push(f)}
  await p.waitForSelector('text=/Zuletzt am 3. Februar/');
  await p.click('[data-act=wipe]');await p.click('[data-y]');await p.click('[data-y]');await p.fill('#wname','Neu');await p.click('.welcome .main');
  await p.setInputFiles('#pick-backup',files.slice(0,2));await p.waitForSelector('text=/fehlt noch/');await p.click('[data-n]');
  await p.setInputFiles('#pick-backup',files);await p.click('[data-y]');await p.waitForSelector('.hero');await p.waitForFunction(()=>document.querySelector('.ring b').textContent==='30');ok('Großes Backup in Teilen',1)}),
run('Einstellungen kommen mit dem Backup zurück',async p=>{
  await db(p,t=>{t.objectStore('meta').put({name:'Alt',appName:'Unser Jahr',start:'2027-01-04',time:'21:15'},'settings')});await p.reload();await p.waitForSelector('.ring');await tab(p,'mehr');
  const[d]=await Promise.all([p.waitForEvent('download'),(async()=>{await p.click('[data-act=backup]');await p.click('[data-y]')})()]);await d.saveAs('/tmp/f-set.zip');await p.click('[data-act=wipe]');await p.click('[data-y]');await p.click('[data-y]');await p.fill('#wname','Neu');await p.click('.welcome .main');
  await p.setInputFiles('#pick-backup','/tmp/f-set.zip');await p.click('[data-y]');await p.waitForFunction(()=>document.querySelector('.ring b').textContent==='30');await tab(p,'mehr');
  const v=await p.evaluate(()=>['name','appName','start','time'].map(k=>document.querySelector(`[data-set=${k}]`).value).join());ok('Einstellungen kommen mit dem Backup zurück',v==='Neu,Unser Jahr,2027-01-04,21:15',v)}),
run('Backup mit einer defekten Aufnahme',async p=>{
  await tab(p,'mehr');const[d]=await Promise.all([p.waitForEvent('download'),(async()=>{await p.click('[data-act=backup]');await p.click('[data-y]')})()]);await d.saveAs('/tmp/f-def.zip');const x=fs.readFileSync('/tmp/f-def.zip');x[x.indexOf('aufnahmen/2027-01-10',x.indexOf('vorschau/2027-01-09.jpg',x.indexOf('PK\x03\x04',99)))+5000]^=255;fs.writeFileSync('/tmp/f-def.zip',x);
  await db(p,t=>{t.objectStore('entries').clear();t.objectStore('media').clear()});await p.reload();await p.waitForSelector('.ring');await p.setInputFiles('#pick-backup','/tmp/f-def.zip');await p.waitForSelector('text=/beschädigt/i');await p.click('[data-y]');
  await p.waitForFunction(()=>document.querySelector('.ring b')?.textContent==='29');ok('Backup mit einer defekten Aufnahme',1)}),
run('Einlesen bricht mittendrin ab',async p=>{
  await tab(p,'mehr');const[d]=await Promise.all([p.waitForEvent('download'),(async()=>{await p.click('[data-act=backup]');await p.click('[data-y]')})()]);await d.saveAs('/tmp/f-ab.zip');await db(p,t=>{t.objectStore('entries').clear();t.objectStore('media').clear()});await p.reload();await p.waitForSelector('.ring');
  await p.evaluate(()=>{const o=IDBObjectStore.prototype.put;let n=0;IDBObjectStore.prototype.put=function(v,k){if(this.name==='media'&&++n>10)throw new DOMException('voll','QuotaExceededError');return o.call(this,v,k)}});
  await p.setInputFiles('#pick-backup','/tmp/f-ab.zip');await p.click('[data-y]');await p.waitForSelector('text=/nicht genug Speicherplatz/');await p.click('[data-y]');ok('Einlesen bricht mittendrin ab',(await txt(p,'.ring b'))==='10',await txt(p,'.ring b'))}),
run('Speicherverbindung geht verloren',async p=>{
  await p.evaluate(()=>window.__dbs.forEach(d=>d.close()));await p.setInputFiles('#pick-photo',root+'/test/bilder/f4.jpg');await ready(p);await p.click('[data-save]');await p.waitForSelector('[data-save]',{state:'detached'});ok('Speicherverbindung geht verloren',(await txt(p,'.ring b'))==='31')},
  ()=>{window.__dbs=[];const o=IDBFactory.prototype.open;IDBFactory.prototype.open=function(...a){const r=o.apply(this,a);r.addEventListener('success',()=>window.__dbs.push(r.result));return r}}),
run('Notiz bleibt beim Ersetzen',async p=>{
  await db(p,t=>{const s=t.objectStore('entries');s.get('2027-02-02').onsuccess=e=>s.put({...e.target.result,note:'Am Meer'})});await p.reload();await p.waitForSelector('.ring');await tab(p,'kalender');await p.click('[data-d="2027-02-02"]');await p.click('[data-e]');await ready(p);await p.click('[data-rep]');
  const[fc]=await Promise.all([p.waitForEvent('filechooser'),p.click('[data-s=library]')]);await fc.setFiles(root+'/test/bilder/f4.jpg');await ready(p);ok('Notiz bleibt beim Ersetzen',(await p.inputValue('textarea'))==='Am Meer')}),
run('Mitternacht',async p=>{
  await p.clock.runFor(12*3600e3+90e3);const h=await txt(p,'header');ok('Mitternacht',h.includes('4. Februar'),h.split('\n')[0])}),
run('PIN vergessen nach Fehlversuchen',async p=>{
  const pin=async s=>{for(const d of s)await p.click(`.lock [data-n="${d}"]`);await p.clock.runFor(200);await p.waitForTimeout(400)};
  await tab(p,'mehr');await p.click('[data-act=pin]');await pin('1234');await pin('1234');await p.click('.layer .btn');await p.reload();await p.waitForSelector('.lock');for(let i=0;i<5;i++){await pin('0000');await p.clock.runFor(10)}
  await p.click('.lock [data-c]');ok('PIN vergessen nach Fehlversuchen',await p.locator('.layer input').count()===1)}),
run('Feldwechsel behält die Eingabe',async p=>{
  await tab(p,'film');await p.click('[data-film=title]');await p.keyboard.type('Sommer');await p.click('[data-film=outro]');await p.clock.runFor(1000);await p.waitForTimeout(200);ok('Feldwechsel behält die Eingabe',await p.evaluate(()=>document.activeElement?.dataset?.film==='outro'));
  await p.fill('[data-range=from]','2027-01-05').catch(()=>{});await p.click('[data-k=frei]');await p.clock.runFor(500);await p.focus('[data-range=from]');await p.evaluate(()=>{const i=document.querySelector('[data-range=from]');i.value='2027-01-05';i.dispatchEvent(new Event('change',{bubbles:true}))});await p.clock.runFor(1000);await p.waitForTimeout(200);
  ok('Datumsauswahl bleibt offen',await p.evaluate(()=>document.activeElement?.dataset?.range==='from'))}),
run('Fertiger Film nach Absturz',async p=>{
  await p.evaluate(async()=>{const{store}=await import('./store.js');await store.put('alt/seg/0',new Blob(['x'.repeat(1000)]))});await p.reload();await p.waitForSelector('.ring');await p.waitForTimeout(600);ok('Alte Filmreste werden entfernt',await p.evaluate(async()=>(await(await import('./store.js')).store.keys()).length===0))}),
]);
const src=fs.readFileSync(root+'/push/src/index.js','utf8');fs.writeFileSync('/tmp/worker.mjs',src);const{due}=await import('/tmp/worker.mjs?'+Date.now());const z={time:'23:58',zone:'Europe/Berlin',last:''},at=s=>Date.parse(s+'+01:00');
ok('Mitteilung kurz vor Mitternacht',due(z,at('2027-01-11T00:00:30'))==='2027-01-10'&&due({...z,last:'2027-01-10'},at('2027-01-11T00:05:00'))===null&&due({...z,last:'2027-01-10'},at('2027-01-12T00:00:30'))==='2027-01-11');
console.log(bad?bad+' Fehler':'alles ok');await b.close();srv.close();process.exit(bad?1:0)});process.on('unhandledRejection',e=>{console.log('ABBRUCH',e.message.slice(0,700));process.exit(1)});
