import { SLOT } from './db.js';
// Backup als gewöhnliche ZIP-Datei: daten.json, aufnahmen/… und musik/…, auch ohne diese App lesbar.
const T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
async function crc32(blob) {
  let c = 0xFFFFFFFF;
  for (let o = 0; o < blob.size; o += 4e6) { const u = new Uint8Array(await blob.slice(o, o + 4e6).arrayBuffer()); for (let i = 0; i < u.length; i++) c = T[(c ^ u[i]) & 255] ^ (c >>> 8); }
  return (c ^ 0xFFFFFFFF) >>> 0;
}
const enc = new TextEncoder(), dec = new TextDecoder();
const ext = b => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/heic': 'heic', 'image/heif': 'heif', 'image/webp': 'webp', 'video/quicktime': 'mov', 'video/mp4': 'mp4', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a' })[b.type] ?? 'bin';
function head(sig, name, crc, size, off) {
  const central = sig === 0x02014b50, v = new DataView(new ArrayBuffer(central ? 46 : 30)); let p = 0;
  const u2 = x => { v.setUint16(p, x, true); p += 2; }, u4 = x => { v.setUint32(p, x, true); p += 4; };
  u4(sig); if (central) u2(20); u2(20); u2(0x800); u2(0); u2(0); u2(0x21); u4(crc); u4(size); u4(size); u2(name.length); u2(0);
  if (central) { u2(0); u2(0); u2(0); u4(0); u4(off); }
  return v;
}
// Große Sammlungen werden auf mehrere Dateien verteilt, damit der Arbeitsspeicher des iPhones reicht. Jede Datei ist für sich lesbar.
export function planBackup(entries, music, limit = 25e7) {
  const all = [{ entries: [], music: [] }]; let sum = 0;
  for (const [kind, list] of [['entries', entries], ['music', music]]) for (const x of list) {
    const size = (x.size ?? 0) + (x.thumb?.size ?? 0); if (sum && sum + size > limit) { all.push({ entries: [], music: [] }); sum = 0; }
    all.at(-1)[kind].push(x); sum += size;
  }
  return all;
}
// Lässt sich eine einzelne Aufnahme nicht lesen, werden alle anderen trotzdem gesichert. `broken` nennt die Tage.
export async function makeBackup({ entries, music, settings, created = new Date().toISOString(), part = 1, parts: total = 1 }, onProgress = () => {}) {
  const files = [], broken = [], meta = { app: 'mein-jahr', version: entries.some(e => (e.id ?? e.date) !== e.date) ? 2 : 1, created, part, parts: total, settings, entries: [], music: [] };
  for (const e of entries) {
    const { load, thumb, ...rest } = e, blob = await load().catch(x => { console.warn(x); broken.push(e.id); }); if (!blob) continue; const n = e.id.replace('~', '_'), path = `aufnahmen/${n}.${ext(blob)}`, tp = `vorschau/${n}.jpg`;
    files.push([path, blob], [tp, thumb]); meta.entries.push({ ...rest, file: path, type: blob.type, thumb: tp });
  }
  for (const [i, m] of music.entries()) { const { load, ...rest } = m, blob = await load().catch(x => { console.warn(x); broken.push(m.name); }); if (!blob) continue; const path = `musik/${i + 1}.${ext(blob)}`; files.push([path, blob]); meta.music.push({ ...rest, file: path, type: blob.type }); }
  if (broken.length && !files.length) throw new Error('Die Aufnahmen lassen sich gerade nicht lesen. Bitte schließe die App einmal ganz und versuche es noch einmal.');
  files.unshift(['daten.json', new Blob([JSON.stringify(meta)])]);
  const parts = [], dir = []; let off = 0;
  for (const [i, [n, b]] of files.entries()) {
    const name = enc.encode(n), crc = await crc32(b);
    parts.push(head(0x04034b50, name, crc, b.size), name, b); dir.push(head(0x02014b50, name, crc, b.size, off), name);
    off += 30 + name.length + b.size; onProgress(i + 1, files.length);
  }
  const size = dir.reduce((s, d) => s + d.byteLength, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, off, true);
  return { zip: new Blob([...parts, ...dir, end], { type: 'application/zip' }), broken };
}
export async function readBackup(file, onProgress = () => {}) {
  const bad = () => new Error('Das ist kein vollständiges Backup von „Mein Jahr“.');
  const tail = new DataView(await file.slice(Math.max(0, file.size - 22)).arrayBuffer());
  if (tail.byteLength < 22 || tail.getUint32(0, true) !== 0x06054b50) throw bad();
  const off = tail.getUint32(16, true), v = new DataView(await file.slice(off, off + tail.getUint32(12, true)).arrayBuffer()), map = new Map();
  for (let p = 0; p + 46 <= v.byteLength;) {
    if (v.getUint32(p, true) !== 0x02014b50) throw bad();
    if (v.getUint16(p + 10, true)) throw new Error('Diese Datei wurde neu gepackt. Bitte wähle die ursprüngliche Backup-Datei.');
    const n = v.getUint16(p + 28, true), size = v.getUint32(p + 24, true), o = v.getUint32(p + 42, true), name = dec.decode(new Uint8Array(v.buffer, p + 46, n));
    const start = o + 30 + n; if (start + size > file.size) throw bad();
    map.set(name, { start, size, crc: v.getUint32(p + 16, true) }); p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  let i = 0; const Damaged = class extends Error {};
  const get = async (name, type) => {
    const f = map.get(name); if (!f) throw bad();
    const b = file.slice(f.start, f.start + f.size, type); if (await crc32(b) !== f.crc) throw new Damaged('Das Backup ist beschädigt. Es wurde nichts verändert.');
    onProgress(++i, map.size); return b;
  };
  const meta = JSON.parse(await (await get('daten.json', 'application/json')).text());
  if (meta.app !== 'mein-jahr' || meta.version > 2) throw bad();
  // Eine beschädigte Aufnahme darf die übrigen nicht mitreißen. Ein defektes Vorschaubild ist kein Verlust der Aufnahme.
  const entries = [], music = [], broken = [], part = async (name, type) => { try { return await get(name, type); } catch (e) { if (e instanceof Damaged) return null; throw e; } };
  for (const { file: f, type, thumb, ...e } of meta.entries) { e.id ??= e.date; if (!SLOT.test(e.id) || e.id.slice(0, 10) !== e.date || !['photo', 'video'].includes(e.kind)) throw bad(); const blob = await part(f, type), small = await part(thumb, 'image/jpeg'); blob ? entries.push({ ...e, blob, thumb: small }) : broken.push(e.id); }
  for (const { file: f, type, ...m } of meta.music) { const blob = await part(f, type); blob ? music.push({ ...m, blob }) : broken.push(m.name); }
  return { entries, music, broken, settings: meta.settings ?? {}, created: meta.created, part: meta.part ?? 1, parts: meta.parts ?? 1 };
}
// Termine für den Apple-Kalender: täglich zur Wunschzeit, dazu monatlich der Backup-Hinweis.
export function reminderFile(time, appName) {
  const [h, m] = time.split(':'), d = new Date(), z = n => String(n).padStart(2, '0'), day = `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}`;
  const first = new Date(d.getFullYear(), d.getMonth() + 1, 1), mon = `${first.getFullYear()}${z(first.getMonth() + 1)}01`, stamp = d.toISOString().replace(/[-:]|\.\d+/g, '');
  const esc = s => s.replace(/[\\;,]/g, c => '\\' + c).replace(/\s*\n\s*/g, ' ');
  const ev = (id, start, rule, text) => ['BEGIN:VEVENT', `UID:${id}-${stamp}@mein-jahr`, `DTSTAMP:${stamp}`, `DTSTART:${start}`, 'DURATION:PT5M', `RRULE:${rule}`, `SUMMARY:${esc(text)}`, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0S', `DESCRIPTION:${esc(text)}`, 'END:VALARM', 'END:VEVENT'];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mein Jahr//DE', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${esc(appName)}`,
    ...ev('tag', `${day}T${h}${m}00`, 'FREQ=DAILY', 'Welchen Moment möchtest du heute festhalten? ❤️'),
    ...ev('backup', `${mon}T${h}${m}00`, 'FREQ=MONTHLY;BYMONTHDAY=1', `${appName}: Zeit für ein Backup in der Dateien-App`), 'END:VCALENDAR', ''].join('\r\n');
}
