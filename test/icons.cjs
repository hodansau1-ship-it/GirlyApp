// Erzeugt die Bilder im Ordner icons aus kern/symbol.js
const {chromium}=require('/opt/node22/lib/node_modules/playwright'),fs=require('fs');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'}),svg=fs.readFileSync(__dirname+'/../kern/symbol.js','utf8').match(/`([^`]+)`/)[1].replace('rx="40"','rx="0"');
for(const n of [180,192,512]){const p=await b.newPage({viewport:{width:n,height:n}});await p.setContent(`<style>*{margin:0}svg{display:block;width:${n}px;height:${n}px}</style>${svg}`);await p.screenshot({path:`${__dirname}/../icons/icon-${n}.png`});}await b.close()})()
