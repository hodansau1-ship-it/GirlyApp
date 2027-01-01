// node run.cjs <anzahl> <ausgabe.mp4> [abbrechenBeiFrame] [musikdatei]
const {chromium}=require('/opt/node22/lib/node_modules/playwright'),http=require('http'),fs=require('fs'),path=require('path'),{execSync}=require('child_process');
const [,,N,OUT,ABORT,MUSIC,W]=process.argv,root=path.join(__dirname,'..');
const srv=http.createServer((q,r)=>{if(q.method==='POST'){const w=fs.createWriteStream(OUT);q.pipe(w);w.on('finish',()=>r.end('ok'));return}
 const u=q.url.split('?')[0];if(u==='/t'){r.setHeader('content-type','text/html');return r.end('<!doctype html><body>')}
 if(u==='/music')return fs.createReadStream(MUSIC).pipe(r);
 const f=path.join(root,u);if(!fs.existsSync(f)){r.statusCode=404;return r.end()}r.setHeader('content-type',f.endsWith('.js')?'text/javascript':'text/html');fs.createReadStream(f).pipe(r)}).listen(0,async()=>{
 const url='http://localhost:'+srv.address().port,b=await chromium.launch({executablePath:'/usr/bin/google-chrome'}),p=await b.newPage();
 p.on('console',m=>console.log('>',m.text()));p.on('pageerror',e=>console.log('ERR',e.message));await p.goto(url+'/t');
 let peak=0;const iv=setInterval(()=>{try{const s=execSync("ps -eo rss,args | grep -- '--type=renderer' | grep -v grep | awk '{print $1}' | sort -n | tail -1").toString();peak=Math.max(peak,+s/1024)}catch{}},1000);
 const res=await p.evaluate(async([n,ab,mu,w])=>{const E=await import('/apps/mein-jahr/engine.js'),S=await import('/test/samples.js');
  const items=await S.makeSamples(n,2027),mb=mu?await(await fetch('/music')).blob():await S.makeMusic(),music=[{load:async()=>mb}];let last=0;
  const go=(signal,hook)=>E.exportFilm({items,music,signal,settings:{title:'Mein Jahr 2027',...(w?{width:w,height:w*16/9,bitrate:4e6}:{})},onProgress:p=>{hook?.(p);if(Date.now()-last>30000){last=Date.now();console.log(JSON.stringify(p))}}});
  let first;if(ab){const c=new AbortController();try{await go(c.signal,p=>{if(p.done>=ab)c.abort()})}catch(e){first=e.name}}
  const r=await go();await fetch('/up',{method:'POST',body:r.blob});return{first,...r.stats}},[+N,+ABORT||0,!!MUSIC&&MUSIC!=='-',+W||0]).catch(e=>({error:e.message}));
 clearInterval(iv);console.log(JSON.stringify({...res,peakRendererMB:Math.round(peak)},null,1));await b.close();srv.close();process.exit(res.error?1:0)});
