// Gemeinsamer Speicher für alle Apps außer „Mein Jahr“ (das behält seine eigene Datenbank „meinjahr“).
// Jede App sieht nur ihren Bereich:  const s = speicher('bingo');  await s.put('karte/1', { titel: 'Sommer' });
// Alles, was hier liegt, landet von selbst im gemeinsamen Backup und wird beim Löschen mit entfernt.
// Dateien (Blob) werden als reine Bytes abgelegt, weil Safari Blob-Objekte in IndexedDB nicht zuverlässig speichert.
const VERSION = 1;
const upgrade = (db, from) => {   // künftige Versionen ergänzen hier Schritte, ohne Vorhandenes zu löschen
  if (from < 1) { db.createObjectStore('kern'); db.createObjectStore('daten', { keyPath: 'id' }); db.createObjectStore('bytes'); }
};
const connect = () => new Promise((res, rej) => {
  const r = indexedDB.open('girlyapp', VERSION); r.onupgradeneeded = e => upgrade(r.result, e.oldVersion);
  r.onsuccess = () => { const c = r.result; c.onversionchange = () => { c.close(); dbp = null; }; c.onclose = () => { dbp = null; }; res(c); }; r.onerror = () => rej(r.error);
  r.onblocked = () => rej(new Error('Die App ist noch in einem anderen Fenster offen'));
});
let dbp = null;
const once = async (stores, mode, fn) => {
  const db = await (dbp ??= connect().catch(e => { dbp = null; throw e; }));
  return new Promise((res, rej) => {
    let out; const t = db.transaction(stores, mode); t.oncomplete = () => res(out); t.onerror = t.onabort = () => rej(t.error ?? new Error('Speichern fehlgeschlagen'));
    try { fn(n => t.objectStore(n), q => { q.onsuccess = () => { out = q.result; }; }); } catch (e) { try { t.abort(); } catch { /* schon beendet */ } rej(e); }
  });
};
// iOS trennt die Verbindung manchmal, wenn die App länger im Hintergrund war. Dann wird sie einmal neu aufgebaut.
async function run(...a) {
  try { return await once(...a); } catch (e) {
    if (!(['InvalidStateError', 'UnknownError'].includes(e?.name) || /connection/i.test(e?.message ?? ''))) throw e;
    try { (await dbp)?.close(); } catch { /* schon getrennt */ } dbp = null; return once(...a);
  }
}
const bytes = async id => { const b = await run(['bytes'], 'readonly', (o, r) => r(o('bytes').get(id))); if (!b) throw new Error('Diese Datei wurde auf dem Gerät nicht gefunden.'); return b; };
// Satz im Speicher: { id: 'bingo/karte/1', app, key, geaendert, wert }  oder bei Dateien  { …, type, size } mit den Bytes im Lager „bytes“.
const offen = s => 'type' in s ? { key: s.key, geaendert: s.geaendert, type: s.type, size: s.size, load: async () => new Blob([await bytes(s.id)], { type: s.type }) } : { key: s.key, geaendert: s.geaendert, wert: s.wert };
const bereich = p => IDBKeyRange.bound(p, p + '\uffff');
async function schreiben(app, key, wert, geaendert = Date.now()) {
  if (!key || typeof key !== 'string') throw new Error('Speichern ohne Schlüssel ist nicht möglich.');
  const id = `${app}/${key}`, datei = wert instanceof Blob, b = datei ? await wert.arrayBuffer() : null;
  await run(['daten', 'bytes'], 'readwrite', o => { o('daten').put({ id, app, key, geaendert, ...(datei ? { type: wert.type, size: b.byteLength } : { wert }) }); datei ? o('bytes').put(b, id) : o('bytes').delete(id); });
  navigator.storage?.persist?.().catch(() => {});
}
export function speicher(app) {
  if (!/^[a-z][a-z0-9-]*$/.test(app)) throw new Error('Ungültiger Bereich: ' + app);
  return {
    // Liefert den gespeicherten Wert, bei Dateien einen Blob, sonst undefined
    async get(key) { const s = await run(['daten'], 'readonly', (o, r) => r(o('daten').get(`${app}/${key}`))); return !s ? undefined : 'type' in s ? offen(s).load() : s.wert; },
    put: (key, wert) => schreiben(app, key, wert),
    del: key => run(['daten', 'bytes'], 'readwrite', o => { o('daten').delete(`${app}/${key}`); o('bytes').delete(`${app}/${key}`); }),
    // Alle Einträge, deren Schlüssel so beginnt, nach Schlüssel sortiert: [{ key, wert, geaendert }], Dateien mit load() statt wert
    all: async (prefix = '') => (await run(['daten'], 'readonly', (o, r) => r(o('daten').getAll(bereich(`${app}/${prefix}`))))).map(offen),
  };
}
// ---------- Nur für den Kern ----------
export const kern = { get: k => run(['kern'], 'readonly', (o, r) => r(o('kern').get(k))), put: (k, v) => run(['kern'], 'readwrite', o => { o('kern').put(v, k); }) };
export const alles = async () => (await run(['daten'], 'readonly', (o, r) => r(o('daten').getAll()))).map(s => ({ app: s.app, ...offen(s) }));
// Fehlendes wird ergänzt. Vorhandenes wird nur ersetzt, wenn der Stand im Backup neuer ist.
export const fehlt = (liste, da) => { const hier = new Map(da.map(s => [`${s.app}/${s.key}`, s.geaendert])); return liste.filter(s => !(hier.get(`${s.app}/${s.key}`) >= s.geaendert)); };
export const uebernehmen = s => schreiben(s.app, s.key, s.blob ?? s.wert, s.geaendert);
export const leeren = () => run(['kern', 'daten', 'bytes'], 'readwrite', o => { ['kern', 'daten', 'bytes'].forEach(s => o(s).clear()); });
