// Ein Backup für alle Apps: erstellen, einlesen, alles löschen.
import { planBackup, makeBackup, readBackup } from './archiv.js';
import { alles, fehlt, uebernehmen, leeren } from './speicher.js';
import { G, sichereG, jahrDaten, look } from './allgemein.js';
import { ask, busy, fail, toast, deliver, words, names, count, mb, today } from './ui.js';
import { freeId } from '../apps/mein-jahr/db.js';
import apps from '../apps/liste.js';
const order = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.created ?? 0) - (b.created ?? 0) || (a.id < b.id ? -1 : 1);
const und = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} und ${l.at(-1)}`, appNamen = daten => und([...new Set(daten.map(s => s.app))].map(id => apps.find(a => a.id === id)?.name ?? id));
async function bestand() {
  const d = await jahrDaten(), entries = (await d.entries()).sort(order).map(e => ({ ...e, load: () => d.media(e.id, e.type) })), music = (await d.music()).map(m => ({ ...m, load: () => d.media('musik:' + m.id, m.type) }));
  return { d, entries, music, daten: await alles(), settings: await d.getMeta('settings') ?? {} };
}
export const umfang = async () => { const b = await bestand(); return { erinnerungen: b.entries.length, eintraege: b.daten.length, bytes: [...b.entries, ...b.music, ...b.daten].reduce((s, e) => s + (e.size ?? (e.wert ? JSON.stringify(e.wert).length : 0)) + (e.thumb?.size ?? 0), 0) }; };

export async function backup() {
  let v; try { v = await bestand(); } catch (e) { fail('Backup nicht erstellt', e); return false; } const { entries, music, daten, settings } = v;
  if (!entries.length && !daten.length) { toast('Es gibt noch nichts zu sichern.'); return false; }
  const { name, scheme, mode } = G, plan = planBackup(entries, music, daten), parts = plan.length, created = new Date().toISOString(), day = today(), broken = [], rest = appNamen(daten);
  for (const [i, p] of plan.entries()) {
    const which = parts > 1 ? `Teil ${i + 1} von ${parts}` : '', b = busy(which ? `Backup, ${which}` : 'Backup wird erstellt'); let r;
    try { r = await makeBackup({ ...p, settings, allgemein: { name, scheme, mode }, created, part: i + 1, parts }, (k, n) => b.set(k / n)); } catch (e) { b.end(); fail('Backup nicht erstellt', e); return false; } b.end(); broken.push(...r.broken);
    const n = p.entries.length - r.broken.filter(x => p.entries.some(e => e.id === x)).length, was = [n || !p.daten.length ? count(n) : '', p.daten.length ? rest : ''].filter(Boolean).join(', dazu ');
    // Ein eigener Fingertipp ist nötig, damit iOS das Teilen-Menü öffnet.
    let ok = false; if (await ask({ title: which ? `${which} ist bereit` : 'Backup ist bereit', text: `${was}, ${mb(r.zip.size)}. Wähle gleich „In Dateien sichern“.${which ? ' Du brauchst alle Teile.' : ''}`, ok: 'In Dateien sichern' })) {
      try { ok = await deliver(r.zip, `GirlyApp-Backup-${day}${which ? `-Teil-${i + 1}-von-${parts}` : ''}.zip`); } catch (e) { fail('Backup nicht gesichert', e); return false; }
      if (ok === null) ok = await ask({ title: 'Ist die Datei angekommen?', text: 'Das Teilen-Menü ließ sich nicht öffnen. Schau bitte in der Dateien-App nach, ob das Backup dort liegt.', ok: 'Ja, sie ist da', no: 'Nein' });
    }
    if (!ok) { toast(parts > 1 ? 'Das Backup ist noch nicht vollständig.' : 'Es wurde kein Backup gesichert.'); return false; }
  }
  G.backup = day; await sichereG();
  if (broken.length) ask({ title: 'Nicht alles ließ sich sichern', text: `Diese Aufnahmen sind auf dem Gerät nicht mehr lesbar und fehlen im Backup: ${names(broken)}. Alles andere ist gesichert.`, ok: 'Verstanden', no: '' });
  return true;
}

// Liefert true, sobald etwas ergänzt wurde. Auch nach einem Abbruch mittendrin, damit das bereits Ergänzte sofort erscheint.
export async function einlesen(fs) {
  if (!fs.length) return false; let b = busy('Backup wird geprüft'), done = 0, neu = [], mehr = [];
  try {
    const all = []; for (const [k, f] of fs.entries()) all.push(await readBackup(f, (i, n) => b.set((k + i / n) / fs.length))); b.end();
    const { d, entries: da, music, daten, settings } = await bestand(), hier = new Map(da.map(e => [e.id, e]));
    const days = new Map(), key = x => x.created ?? x.id, songs = new Map(), saetze = new Map(); let set = {}, allg = null; all.sort((x, y) => (x.created ?? '') < (y.created ?? '') ? -1 : 1);
    for (const r of all) {
      for (const x of r.entries) if (!((days.get(key(x))?.updated ?? 0) > (x.updated ?? 0))) days.set(key(x), x); for (const m of r.music) songs.set(m.id, m);
      for (const s of r.daten) { const k = `${s.app}/${s.key}`; if (!(saetze.get(k)?.geaendert > s.geaendert)) saetze.set(k, s); } set = r.settings; allg = r.allgemein;
    }
    const empty = !da.length, lost = [...new Set(all.flatMap(r => r.broken))].filter(x => ![...days.values()].some(e => e.id === x)), mus = [...songs.values()].filter(x => !music.some(m => m.id === x.id)); mehr = fehlt([...saetze.values()], daten);
    // Schon vorhanden ist, was denselben Entstehungszeitpunkt hat. Ältere Erinnerungen ohne diese Angabe erkennt man am Schlüssel.
    const made = new Set(da.map(e => e.created).filter(Boolean)), used = new Set(hier.keys()), crowded = new Set();
    for (const x of [...days.values()].sort(order)) {
      const h = hier.get(x.id); if (x.created && made.has(x.created) || h && !(h.created && x.created)) continue;
      const id = freeId(x.date, k => used.has(k)); if (id) { used.add(id); neu.push({ ...x, id }); } else crowded.add(x.date);
    }
    const gaps = [...new Set(all.map(r => r.created))].map(c => { const g = all.filter(r => r.created === c), have = new Set(g.map(r => r.part)); return Array.from({ length: g[0].parts }, (_, i) => i + 1).filter(i => !have.has(i)); }).flat();
    const rest = !saetze.size ? '' : mehr.length ? ` Dazu kommt, was hier in ${appNamen(mehr)} fehlt oder älter ist.` : ` ${appNamen([...saetze.values()])}: schon auf dem neuesten Stand.`;
    const text = `${count(days.size)} gefunden, ${neu.length} davon fehlen hier und werden ergänzt. Vorhandene Erinnerungen bleiben unverändert.${rest}${crowded.size ? ` Kein Platz mehr, weil es dort schon drei gibt: ${names([...crowded])}.` : ''}${gaps.length ? ` Achtung: Zu diesem Backup ${gaps.length === 1 ? 'fehlt noch' : 'fehlen noch'} Teil ${gaps.join(', ')}. Du kannst alle Teile zusammen auswählen oder den Rest später einlesen.` : ''}${lost.length ? ` Beschädigt und deshalb ausgelassen: ${names(lost)}.` : ''}`;
    if (!neu.length && !mus.length && !mehr.length && lost.length) throw new Error(`Das Backup ist beschädigt. Nicht lesbar: ${names(lost)}. Es wurde nichts verändert.`);
    if (!await ask({ title: 'Backup einlesen?', text, ok: 'Ergänzen' })) return false;
    b = busy('Backup wird eingelesen'); const total = neu.length + mehr.length || 1; let satz = 0;
    for (const s of mehr) { await uebernehmen(s); b.set(++satz / total); }
    for (const x of neu) {
      if (!x.thumb) { const M = await import('../apps/mein-jahr/media.js'); x.thumb = x.kind === 'photo' ? await M.photoThumb(x.blob) : await M.openVideo(x.blob).then(async v => { try { return await v.thumb(x.start ?? 0); } finally { v.close(); } }); }
      await d.putEntry(x); b.set((++done + satz) / total);
    }
    for (const x of mus) await d.putMusic(x);
    const name = G.name || allg?.name || set.name || ''; if (empty || !G.name) await d.setMeta('settings', { ...settings, ...set, name });
    if (!G.name || empty && !daten.length) { const q = allg ?? set; Object.assign(G, { name, scheme: q.scheme ?? G.scheme, mode: q.mode ?? G.mode }); await sichereG(); look(); }
    if (neu.length || mus.length) await d.setMeta('welcomed', true);
    b.end(); toast(done || !satz ? `${count(done)} ergänzt` : `${appNamen(mehr)} ergänzt`); return true;
  } catch (x) {
    b.end(); console.error(x);
    fail('Backup nicht vollständig eingelesen', new Error(`${done ? `${done} von ${neu.length} Erinnerungen wurden ergänzt. Lies das Backup später noch einmal ein, der Rest kommt dann dazu. ` : ''}${words(x)}`)); return true;
  }
}

export async function loeschen() {
  const u = await umfang();
  if (!await ask({ title: 'Wirklich alles löschen?', text: `${count(u.erinnerungen)}, deine Musik und alle Inhalte der übrigen Apps werden von diesem Gerät entfernt.`, ok: 'Weiter', danger: true }) || !await ask({ title: 'Hast du ein Backup?', text: 'Ohne Backup ist danach alles verloren.', ok: 'Endgültig löschen', danger: true })) return false;
  await (await jahrDaten()).clear(); await leeren(); const { clearWork } = await import('../apps/mein-jahr/engine.js'); await clearWork();
  Object.assign(G, { name: '', scheme: 'creme', mode: 'auto', willkommen: false, backup: null }); return true;
}
// Hinweis auf ein fälliges Backup, höchstens einmal im Monat
export const faellig = n => n >= 5 && (!G.backup || (Date.parse(today()) - Date.parse(G.backup)) / 864e5 > 30);
