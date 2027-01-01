const {chromium}=require('/opt/node22/lib/node_modules/playwright'),fs=require('fs'),http=require('http'),{execSync:X}=require('child_process');
const D=__dirname+'/../demo/';const srv=http.createServer((q,r)=>{r.setHeader('content-type',q.url.endsWith('js')?'text/javascript':'text/html');if(q.url.includes('favicon'))return r.end();r.end(fs.readFileSync(__dirname+(q.url=='/'?'/gen.html':q.url)))}).listen(0,async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'}),p=await b.newPage();await p.goto('http://localhost:'+srv.address().port);await p.waitForFunction('window.ok');
const sh=(...a)=>p.evaluate(a=>shot(...a),a).then(s=>Buffer.from(s,'base64'));
const sizes=[[1080,1440],[1440,1080],[1080,1920],[1200,1200]];let k=0;
for(let n=0;n<8;n++)for(let v=0;v<2;v++){const [w,h]=sizes[(n+v*2)%4];fs.writeFileSync(`${D}f${k++}.jpg`,await sh(n,w,h,v*.7,v?(n%2?1:-1):0))}
for(const [i,n] of [0,3,4,6,7,1].entries()){const d='/tmp/fr'+i;fs.mkdirSync(d,{recursive:true});const [w,h]=i%3==1?[1280,720]:[720,1280];for(let f=0;f<90;f++)fs.writeFileSync(`${d}/${String(f).padStart(3,'0')}.jpg`,await sh(n,w,h,f/30));
X(`ffmpeg -v error -y -framerate 30 -i ${d}/%03d.jpg -f lavfi -i "anoisesrc=d=3:c=pink:a=0.12,lowpass=f=${500+i*150},tremolo=f=0.6:d=0.7" -shortest -c:v libx264 -pix_fmt yuv420p -crf 25 -preset slow -c:a aac -b:a 96k -movflags +faststart ${D}v${i}.mp4`)}
await b.close();srv.close()});
