// Zwischenspeicher auf dem Gerät. Fällt auf den Arbeitsspeicher zurück, falls der Browser keinen anbietet.
const DB = 'meinjahr-film';
let dbp, mem = null;
function open() {
  return dbp ??= new Promise(res => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('parts');
      r.onsuccess = () => res(r.result);
      r.onerror = r.onblocked = () => { mem = new Map(); res(null); };
    } catch { mem = new Map(); res(null); }
  });
}
async function tx(mode, fn) {
  try { return await once(mode, fn); } catch (e) {   // Verbindung verloren (iOS im Hintergrund): einmal neu aufbauen
    if (!(['InvalidStateError', 'UnknownError'].includes(e?.name) || /connection/i.test(e?.message ?? ''))) throw e;
    try { (await dbp)?.close(); } catch { /* schon getrennt */ } dbp = null; return once(mode, fn);
  }
}
async function once(mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction('parts', mode), q = fn(t.objectStore('parts'));
    t.oncomplete = () => res(q?.result);
    t.onerror = t.onabort = () => rej(t.error ?? new Error('Speichern auf dem Gerät fehlgeschlagen'));
  });
}
export const store = {
  blobs: false,
  // Darf der fertige Film als Datei-Objekt abgelegt werden (spart Arbeitsspeicher)? Nur wenn das hier nachweislich klappt.
  async testBlobs() {
    this.blobs = false; await open(); if (mem) return false;
    try { await tx('readwrite', s => s.put(new Blob([new Uint8Array([7, 8, 9])]), 'test')); const u = new Uint8Array(await (await this.get('test')).arrayBuffer()); this.blobs = u.length === 3 && u[2] === 9; } catch { /* dann eben als Bytes */ }
    await this.drop('test').catch(() => {}); return this.blobs;
  },
  async kind() { await open(); return mem ? 'memory' : 'device'; },
  async put(k, v) { await open(); if (v instanceof Blob && !this.blobs) v = { bytes: await v.arrayBuffer() }; return mem ? void mem.set(k, v) : tx('readwrite', s => s.put(v, k)); },
  async get(k) { await open(); const v = mem ? mem.get(k) : await tx('readonly', s => s.get(k)); return v?.bytes instanceof ArrayBuffer ? new Blob([v.bytes]) : v; },
  async keys(prefix = '') {
    await open();
    return (mem ? [...mem.keys()] : await tx('readonly', s => s.getAllKeys())).filter(k => String(k).startsWith(prefix));
  },
  async drop(prefix) {
    for (const k of await this.keys(prefix)) mem ? mem.delete(k) : await tx('readwrite', s => s.delete(k));
  },
};
