// Versanddienst für die tägliche Erinnerung. Speichert je Gerät nur: technische Push-Adresse, Uhrzeit, Zeitzone, Tag des letzten Versands.
// Die Mitteilung selbst hat keinen Inhalt; den Text zeigt die App auf dem Gerät an.
const HOSTS = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com)$/, MAX = 20;
const u64 = b => btoa(typeof b === 'string' ? b : String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const idOf = async s => 's:' + u64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
async function keys(env) {   // entsteht beim ersten Aufruf von selbst, niemand muss etwas eintragen
  let k = await env.DATA.get('vapid', 'json');
  if (!k) {
    const p = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    k = { pub: u64(await crypto.subtle.exportKey('raw', p.publicKey)), jwk: await crypto.subtle.exportKey('jwk', p.privateKey) }; await env.DATA.put('vapid', JSON.stringify(k));
  }
  return k;
}
async function send(endpoint, k, origin, now) {
  const body = u64(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' + u64(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 43200, sub: origin }));
  const key = await crypto.subtle.importKey('jwk', k.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']), sig = u64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(body)));
  return fetch(endpoint, { method: 'POST', headers: { Authorization: `vapid t=${body}.${sig}, k=${k.pub}`, TTL: '14400', Urgency: 'normal', 'Content-Length': '0' } });
}
export function local(now, zone) { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(now).map(x => [x.type, x.value])); return { day: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute }; }
// Fällig ab der Wunschzeit, höchstens eine Stunde verspätet und nur einmal am Tag. Zählt auch über Mitternacht hinweg.
export function due(m, now) { const l = local(now, m.zone), [h, i] = m.time.split(':'), d = (l.min - (+h * 60 + +i) + 1440) % 1440, day = local(now - d * 6e4, m.zone).day; return d < 60 && m.last !== day ? day : null; }
export default {
  async fetch(req, env) {
    const o = req.headers.get('origin'), h = { 'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN, 'Access-Control-Allow-Headers': 'content-type', Vary: 'Origin' }, out = (d, status = 200) => Response.json(d, { status, headers: h }), path = new URL(req.url).pathname;
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    if (path === '/') return out({ ok: true }); if (o !== env.ALLOWED_ORIGIN) return out({ fehler: 'nicht erlaubt' }, 403);
    if (path === '/key' && req.method === 'GET') return out({ key: (await keys(env)).pub });
    if (req.method !== 'POST' || !['/an', '/aus'].includes(path)) return out({ fehler: 'unbekannt' }, 404);
    let b; try { const t = await req.text(); if (t.length > 2000) throw 0; b = JSON.parse(t); const u = new URL(b.endpoint); if (u.protocol !== 'https:' || u.port || !HOSTS.test(u.hostname)) throw 0; } catch { return out({ fehler: 'ungültig' }, 400); }
    const id = await idOf(b.endpoint); if (path === '/aus') { await env.DATA.delete(id); return out({ ok: true }); }
    try { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(b.time)) throw 0; local(Date.now(), b.zone); } catch { return out({ fehler: 'ungültig' }, 400); }
    const list = (await env.DATA.list({ prefix: 's:' })).keys, old = list.find(k => k.name === id); if (!old && list.length >= MAX) return out({ fehler: 'voll' }, 429);
    await env.DATA.put(id, b.endpoint, { metadata: { time: b.time, zone: b.zone, last: old?.metadata?.time === b.time ? old.metadata.last : '' } }); return out({ ok: true });
  },
  async scheduled(ev, env, ctx, now = Date.now()) {
    for (const { name, metadata: m } of (await env.DATA.list({ prefix: 's:' })).keys) {
      const day = m && due(m, now); if (!day) continue; const endpoint = await env.DATA.get(name); if (!endpoint) continue;
      const r = await send(endpoint, await keys(env), env.ALLOWED_ORIGIN, now).catch(() => null);
      if (r?.status === 404 || r?.status === 410) await env.DATA.delete(name); else if (r?.ok) await env.DATA.put(name, endpoint, { metadata: { ...m, last: day } }); else console.log('Versand fehlgeschlagen', r?.status);
    }
  },
};
