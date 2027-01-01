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
export async function makeBackup({ entries, music, settings }, onProgress = () => {}) {
  const files = [], meta = { app: 'mein-jahr', version: 1, created: new Date().toISOString(), settings, entries: [], music: [] };
  for (const e of entries) {
    const { load, thumb, ...rest } = e, blob = await load(), path = `aufnahmen/${e.date}.${ext(blob)}`, tp = `vorschau/${e.date}.jpg`;
    files.push([path, blob], [tp, thumb]); meta.entries.push({ ...rest, file: path, type: blob.type, thumb: tp });
  }
  for (const [i, m] of music.entries()) { const { load, ...rest } = m, blob = await load(), path = `musik/${i + 1}.${ext(blob)}`; files.push([path, blob]); meta.music.push({ ...rest, file: path, type: blob.type }); }
  files.unshift(['daten.json', new Blob([JSON.stringify(meta)])]);
  if (files.reduce((s, f) => s + f[1].size, 0) > 3.9e9) throw new Error('Für ein einzelnes Backup sind es zu viele Daten (über 3,9 GB).');
  const parts = [], dir = []; let off = 0;
  for (const [i, [n, b]] of files.entries()) {
    const name = enc.encode(n), crc = await crc32(b);
    parts.push(head(0x04034b50, name, crc, b.size), name, b); dir.push(head(0x02014b50, name, crc, b.size, off), name);
    off += 30 + name.length + b.size; onProgress(i + 1, files.length);
  }
  const size = dir.reduce((s, d) => s + d.byteLength, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...dir, end], { type: 'application/zip' });
}
export async function readBackup(file, onProgress = () => {}) {
  const bad = () => new Error('Das ist kein vollständiges Backup von „Mein Jahr“.');
  const tail = new DataView(await file.slice(Math.max(0, file.size - 22)).arrayBuffer());
  if (tail.byteLength < 22 || tail.getUint32(0, true) !== 0x06054b50) throw bad();
  const off = tail.getUint32(16, true), v = new DataView(await file.slice(off, off + tail.getUint32(12, true)).arrayBuffer()), map = new Map();
  for (let p = 0; p + 46 <= v.byteLength;) {
    if (v.getUint32(p, true) !== 0x02014b50) throw bad();
    const n = v.getUint16(p + 28, true), size = v.getUint32(p + 24, true), o = v.getUint32(p + 42, true), name = dec.decode(new Uint8Array(v.buffer, p + 46, n));
    const start = o + 30 + n; if (start + size > file.size) throw bad();
    map.set(name, { start, size, crc: v.getUint32(p + 16, true) }); p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  let i = 0;
  const get = async (name, type) => {
    const f = map.get(name); if (!f) throw bad();
    const b = file.slice(f.start, f.start + f.size, type); if (await crc32(b) !== f.crc) throw new Error('Das Backup ist beschädigt. Es wurde nichts verändert.');
    onProgress(++i, map.size); return b;
  };
  const meta = JSON.parse(await (await get('daten.json', 'application/json')).text());
  if (meta.app !== 'mein-jahr' || meta.version > 1) throw bad();
  const entries = [], music = [];
  for (const { file: f, type, thumb, ...e } of meta.entries) { if (!/^\d{4}-\d\d-\d\d$/.test(e.date) || !['photo', 'video'].includes(e.kind)) throw bad(); entries.push({ ...e, blob: await get(f, type), thumb: await get(thumb, 'image/jpeg') }); }
  for (const { file: f, type, ...m } of meta.music) music.push({ ...m, blob: await get(f, type) });
  return { entries, music, settings: meta.settings ?? {} };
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
