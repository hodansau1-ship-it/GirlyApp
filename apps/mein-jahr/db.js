// Alle Daten liegen nur auf diesem Gerät.
// Aufnahmen werden als reine Bytes gespeichert: Safari kann Blob-Objekte in IndexedDB nicht überall zuverlässig ablegen
// (etwa im privaten Modus). Angaben und Aufnahmen sind getrennt, damit nie alle Aufnahmen gleichzeitig geladen werden.
const VERSION = 2;
const upgrade = (db, from) => {   // künftige Versionen ergänzen hier Schritte, ohne Vorhandenes zu löschen
  if (from < 1) { db.createObjectStore('entries', { keyPath: 'date' }); db.createObjectStore('music', { keyPath: 'id' }); db.createObjectStore('meta'); }
  if (from < 2) db.createObjectStore('media');
};
// Bis zu drei Aufnahmen pro Tag. Die erste hat als Schlüssel nur das Datum (wie in allen früheren Fassungen), weitere „Datum~2“ und „Datum~3“.
// Gespeichert steht der Schlüssel im Feld `date`. Nach außen gibt es `id` (Schlüssel) und `date` (Tag).
export const MAX = 3, SLOT = /^\d{4}-\d\d-\d\d(~[23])?$/, freeId = (day, has) => [day, `${day}~2`, `${day}~3`].find(k => !has(k));
const bytes = b => b.arrayBuffer();
export async function openData() {
  const name = 'meinjahr';
  const connect = () => new Promise((res, rej) => {
    const r = indexedDB.open(name, VERSION);
    r.onupgradeneeded = e => upgrade(r.result, e.oldVersion);
    r.onsuccess = () => { const c = r.result; c.onversionchange = () => c.close(); res(c); }; r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('Die App ist noch in einem anderen Fenster offen'));
  });
  let db = await connect();
  const once = (stores, mode, fn) => new Promise((res, rej) => {
    let out, t; const bad = () => rej(t.error ?? new Error('Speichern fehlgeschlagen'));
    t = db.transaction(stores, mode); t.oncomplete = () => res(out); t.onerror = t.onabort = bad;
    try { fn(n => t.objectStore(n), q => { q.onsuccess = () => { out = q.result; }; }); } catch (e) { try { t.abort(); } catch { /* schon beendet */ } rej(e); }
  });
  // iOS trennt die Verbindung manchmal, wenn die App länger im Hintergrund war. Dann wird sie einmal neu aufgebaut.
  const run = async (...a) => {
    for (let n = 0; ; n++) try { db ??= await connect(); return await once(...a); } catch (e) {
      if (n || !(['InvalidStateError', 'UnknownError'].includes(e?.name) || /connection/i.test(e?.message ?? ''))) throw e;
      try { db?.close(); } catch { /* schon getrennt */ } db = null;
    }
  };
  const raw = s => run([s], 'readonly', (o, k) => k(o(s).getAll()));
  const d = {
    entries: async () => (await raw('entries')).map(e => ({ ...e, id: e.date, date: e.date.slice(0, 10), thumb: new Blob([e.thumb], { type: 'image/jpeg' }) })),
    // Neuester Eintrag für die Startseite, ohne alle anderen zu laden
    async latest() { const k = (await run(['entries'], 'readonly', (o, r) => r(o('entries').getAllKeys()))).at(-1), e = k && await run(['entries'], 'readonly', (o, r) => r(o('entries').get(k))); return e ? { date: e.date.slice(0, 10), thumb: new Blob([e.thumb], { type: 'image/jpeg' }) } : null; },
    count: () => run(['entries'], 'readonly', (o, r) => r(o('entries').count())),
    music: async () => (await raw('music')).sort((a, b) => a.pos - b.pos),
    async media(key, type) { const b = await run(['media'], 'readonly', (o, r) => r(o('media').get(key))); if (!b) throw new Error('Diese Aufnahme wurde auf dem Gerät nicht gefunden.'); return new Blob([b], { type }); },
    // Angaben und Aufnahme werden zusammen gespeichert oder gar nicht. `old` ist der bisherige Schlüssel, falls sich der Tag geändert hat.
    async putEntry({ blob, thumb, id, ...e }, old) {
      e.date = id ?? e.date;
      const [m, t] = [await bytes(blob), await bytes(thumb)];
      await run(['entries', 'media'], 'readwrite', o => { o('media').put(m, e.date); o('entries').put({ ...e, size: m.byteLength, type: blob.type, thumb: t }); if (old && old !== e.date) { o('entries').delete(old); o('media').delete(old); } });
    },
    patchEntry: (k, p) => run(['entries'], 'readwrite', o => { const s = o('entries'), q = s.get(k); q.onsuccess = () => { if (q.result) s.put({ ...q.result, ...p }); }; }),
    delEntry: k => run(['entries', 'media'], 'readwrite', o => { o('entries').delete(k); o('media').delete(k); }),
    async putMusic({ blob, ...m }) { const b = await bytes(blob); await run(['music', 'media'], 'readwrite', o => { o('media').put(b, 'musik:' + m.id); o('music').put({ ...m, size: b.byteLength, type: blob.type }); }); },
    sortMusic: list => run(['music'], 'readwrite', o => { list.forEach(m => o('music').put(m)); }),
    delMusic: k => run(['music', 'media'], 'readwrite', o => { o('music').delete(k); o('media').delete('musik:' + k); }),
    getMeta: k => run(['meta'], 'readonly', (o, r) => r(o('meta').get(k))),
    setMeta: (k, v) => run(['meta'], 'readwrite', o => { o('meta').put(v, k); }),
    clear: () => run(['entries', 'music', 'meta', 'media'], 'readwrite', o => { ['entries', 'music', 'meta', 'media'].forEach(s => o(s).clear()); }),
  };
  // Daten aus Version 1 übernehmen. Schlägt ein Eintrag fehl, bleibt er unverändert liegen.
  for (const e of await raw('entries')) if (e.blob) await d.putEntry(e).catch(() => {});
  for (const m of await raw('music')) if (m.blob) await d.putMusic(m).catch(() => {});
  return d;
}
