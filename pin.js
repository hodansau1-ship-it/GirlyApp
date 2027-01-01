// PIN als Sichtschutz. Gespeichert werden nur Prüfwerte, nie die PIN selbst.
const KEY = 'mjPin', hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, write = v => localStorage.setItem(KEY, JSON.stringify(v));
async function derive(text, salt) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(text), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 200000 }, k, 256)); }
export const exists = () => !!read(), clear = () => localStorage.removeItem(KEY);
export async function set(p) {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', code = [...crypto.getRandomValues(new Uint8Array(8))].map(b => A[b % A.length]).join(''), salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  write({ salt, pin: await derive(p, salt), code: await derive(code, salt), fails: 0, until: 0 }); return code.slice(0, 4) + '-' + code.slice(4);
}
export async function check(p) {
  const v = read(); if (!v) return { ok: true }; const left = Math.ceil((v.until - Date.now()) / 1000); if (left > 0) return { wait: Math.min(left, 300) };
  if (await derive(p, v.salt) === v.pin) { write({ ...v, fails: 0, until: 0 }); return { ok: true }; }
  const fails = v.fails + 1, wait = fails >= 5 ? Math.min(300, 30 * (fails - 4)) : 0; write({ ...v, fails, until: wait ? Date.now() + wait * 1000 : 0 }); return wait ? { wait } : {};
}
export async function checkCode(c) { const v = read(); return !!v && await derive(c.toUpperCase().replace(/[^A-Z0-9]/g, ''), v.salt) === v.code; }
