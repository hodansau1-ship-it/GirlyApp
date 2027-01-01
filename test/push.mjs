import w,{due} from '../push/src/index.js';import assert from 'node:assert';import {webcrypto as c} from 'node:crypto';
const m=new Map(),env={ALLOWED_ORIGIN:'https://a.github.io',DATA:{get:async(k,t)=>{const v=m.get(k)?.v;return v==null?null:t==='json'?JSON.parse(v):v},put:async(k,v,o)=>void m.set(k,{v,metadata:o?.metadata}),delete:async k=>void m.delete(k),list:async({prefix})=>({keys:[...m].filter(([k])=>k.startsWith(prefix)).map(([name,x])=>({name,metadata:x.metadata}))})}};
const rq=(p,b,o='https://a.github.io')=>w.fetch(new Request('https://x.dev'+p,{method:b?'POST':'GET',headers:{origin:o},body:b&&JSON.stringify(b)}),env);
const key=(await(await rq('/key')).json()).key;assert.equal(key,(await(await rq('/key')).json()).key);assert.equal((await rq('/key',null,'https://boese.de')).status,403);
const e='https://web.push.apple.com/abc';assert.equal((await rq('/an',{endpoint:e,time:'20:00',zone:'Europe/Berlin'})).status,200);
for(const b of [{endpoint:'https://evil.com/x',time:'20:00',zone:'Europe/Berlin'},{endpoint:e,time:'25:00',zone:'Europe/Berlin'},{endpoint:e,time:'20:00',zone:'Quatsch/X'},{endpoint:'https://push.apple.com.evil.com/',time:'20:00',zone:'UTC'}])assert.equal((await rq('/an',b)).status,400);
const calls=[];let status=201;globalThis.fetch=async(u,o)=>(calls.push([u,o]),new Response(null,{status}));
const run=t=>w.scheduled({},env,{},Date.parse(t));
await run('2027-01-05T18:55:00Z');assert.equal(calls.length,0);await run('2027-01-05T19:00:30Z');assert.equal(calls.length,1);await run('2027-01-05T19:05:00Z');assert.equal(calls.length,1);
await run('2027-07-05T18:02:00Z');assert.equal(calls.length,2);  // Sommerzeit
const [t,k]=calls[0][1].headers.Authorization.match(/t=([^,]+), k=(.+)/).slice(1),[a,b,s]=t.split('.');const pub=await c.subtle.importKey('raw',Buffer.from(k,'base64url'),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);assert(await c.subtle.verify({name:'ECDSA',hash:'SHA-256'},pub,Buffer.from(s,'base64url'),Buffer.from(a+'.'+b)));assert.equal(JSON.parse(Buffer.from(b,'base64url')).aud,'https://web.push.apple.com');
status=500;await run('2027-07-06T18:02:00Z');await run('2027-07-06T18:07:00Z');assert.equal(calls.length,4);status=410;await run('2027-07-06T18:12:00Z');assert.equal((await env.DATA.list({prefix:'s:'})).keys.length,0);
console.log('Versanddienst ok');
