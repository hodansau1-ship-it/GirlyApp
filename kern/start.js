// Hülle der GirlyApp: Startseite mit Kacheln, Öffnen und Schließen der Apps, gemeinsame Einstellungen, PIN und Aktualisierung.
import { $, $$, esc, ic, layer, ask, toast, fail, mb, long, today, wday, PREVIEW, IOS, INSTALLED, STEPS } from './ui.js';
import { G, ladeG, sichereG, look, jahrDaten } from './allgemein.js';
import { backup, einlesen, loeschen, umfang, faellig } from './sicherung.js';
import { sperren, gesperrt, pinWechseln } from './schutz.js';
import { SYMBOL } from './symbol.js';
import { regal } from './regal.js';
import { VERSION } from '../config.js';
import apps from '../apps/liste.js';

// ---------- Apps öffnen und schließen ----------
let offen = null, lauf = 0, bereit = false;   // offen: { app, mod } der gerade sichtbaren App
const frisch = () => { const r = document.createElement('div'); r.id = 'buehne'; $('#buehne').replaceWith(r); return r; };
// Das Stylesheet einer App gilt nur, solange sie offen ist.
function stile(liste) {
  for (const l of $$('link[data-app]')) l.disabled = !liste.includes(l.dataset.app);
  return Promise.all(liste.filter(h => !$(`link[data-app="${h}"]`)).map(h => new Promise((res, rej) => { const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: h, onload: res, onerror: () => rej(new Error('Ein Teil der App fehlt. Bitte öffne die App noch einmal.')) }); l.dataset.app = h; document.head.append(l); })));
}
function schliessen() { try { offen?.mod.zu?.(); } catch (e) { console.error(e); } offen = null; }
async function zeige(id) {
  const app = apps.find(a => a.id === id && !a.bald), n = ++lauf; schliessen();
  if (!app) return startseite();
  document.documentElement.dataset.app = id; document.documentElement.classList.remove('regal'); $('#kopf').hidden = false; const root = frisch();
  try {
    const [m] = await Promise.all([app.lade(), stile(app.css ?? [])]); if (n !== lauf) return;
    offen = { app, mod: m.default }; document.title = app.name; await m.default.auf(root);
  } catch (e) { if (n !== lauf) return; fail(`„${app.name}“ lässt sich gerade nicht öffnen`, e); location.hash = ''; }
}
const ziel = () => location.hash.slice(1);
// Zurückwischen am iPhone: Ein offenes Fenster (etwa eine begonnene Notiz) geht dabei nicht verloren.
addEventListener('hashchange', () => {
  if (!bereit) return; const jetzt = offen?.app.id ?? ''; if (ziel() === jetzt) return;
  const oben = $('#layers').lastElementChild; if (oben?.matches('.seite')) oben.remove(); else if (oben?.shut) { oben.shut(); return history.pushState(null, '', jetzt ? '#' + jetzt : location.pathname + location.search); } else if (oben || $('.lock') || offen?.mod.beschaeftigt?.()) return history.pushState(null, '', jetzt ? '#' + jetzt : location.pathname + location.search);
  zeige(ziel());
});
export const oeffne = id => { location.hash = id; };
export const zurStartseite = () => { location.hash = ''; };
$('#kopf').onclick = e => { if (e.target.closest('button')) zurStartseite(); };

// ---------- Startseite ----------
let rollte = 0;   // Beim Zurückkommen steht das Regal noch an derselben Stelle
async function startseite(still) {
  const n = lauf; delete document.documentElement.dataset.app; document.title = 'GirlyApp';
  const infos = await Promise.all(apps.map(a => Promise.resolve(a.kachel?.()).catch(e => { console.error(e); return null; }))), u = await umfangKurz(); if (n !== lauf) return;
  const liste = apps.map((a, i) => { const k = infos[i] ?? {}; return { id: a.id, foto: k.foto, name: k.name ?? a.name, text: a.bald ? 'Kommt bald' : k.text ?? a.text ?? '', ding: k.ding ?? a.ding ?? '' }; });
  document.documentElement.classList.add('regal'); $('#kopf').hidden = true; stile([]); const hoehe = still ? $('#buehne main')?.scrollTop ?? 0 : rollte, root = frisch(), h = new Date().getHours(), t = today(), hi = (h < 5 ? 'Gute Nacht' : h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend') + (G.name ? `, ${G.name}` : '');
  root.innerHTML = `<main><div class="page start" ${still ? 'style="animation:none"' : ''}><header><div><p class="soft">${wday(t)}, ${long(t)}</p><h1>${esc(hi)}</h1></div><button class="round" data-e aria-label="Einstellungen">${ic('gear')}</button></header>
    ${regal(liste)}${hinweis(u)}</div></main>`; $('main', root).scrollTop = hoehe;
  root.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; if ('e' in b.dataset) einstellungen(); if ('backup' in b.dataset) sichern();
    const a = apps.find(x => x.id === b.dataset.app); if (a?.bald) ask({ title: a.name, text: a.bald, ok: 'Alles klar', no: '' }); else if (a) { rollte = $('main', root).scrollTop; oeffne(a.id); }
  };
}
const umfangKurz = () => jahrDaten().then(d => d.count()).catch(() => 0);
export const hinweis = n => faellig(n) ? `<button class="card row" style="margin-top:14px" data-backup data-act="backup">${ic('share')}<span>Zeit für ein Backup<small>${G.backup ? `Das letzte war am ${long(G.backup)}` : 'Sichere alles in der Dateien-App'}</small></span>${ic('right')}</button>` : '';
// Baut die sichtbare Ansicht neu auf, etwa nach geänderten Einstellungen oder einem eingelesenen Backup.
async function neu(daten) { if (!offen) return lauf ? startseite(true) : undefined; try { await offen.mod.neu?.(daten); } catch (e) { fail('Das hat leider nicht geklappt', e); } }
export async function sichern() { if (await backup()) await neu(); $('.seite')?.malen(); }

// ---------- Gemeinsame Einstellungen ----------
export function einstellungen() {
  if ($('.seite')) return; const l = layer('', 'seite', 'Einstellungen'); let geaendert = false;
  const opt = (k, t, o) => `<div class="auswahl" role="group" aria-label="${t}"><span>${t}</span><div>${o.map(([v, x]) => `<button data-g="${k}" data-v="${v}" aria-pressed="${G[k] === v}">${k === 'scheme' ? `<i class="probe ${v}"></i>` : ''}${x}</button>`).join('')}</div></div>`, act = (a, i, t, sub = '') => `<button class="row" data-act="${a}">${ic(i)}<span>${t}${sub ? `<small>${sub}</small>` : ''}</span>${ic('right')}</button>`;
  l.malen = () => {
    const y = l.scrollTop;
    l.innerHTML = `<div class="page"><div class="bar"><h1>Einstellungen</h1><button class="round" data-zu aria-label="Schließen">${ic('x')}</button></div><h2 class="sec">Persönlich</h2><div class="card list"><label class="row"><span>Dein Name</span><input type="text" data-g="name" maxlength="30" placeholder="Name" value="${esc(G.name)}"></label></div>
    <h2 class="sec">Aussehen</h2><div class="card list">${opt('scheme', 'Farben', [['creme', 'Creme'], ['rose', 'Rosé'], ['karamell', 'Karamell']])}${opt('mode', 'Darstellung', [['auto', 'Automatisch'], ['light', 'Hell'], ['dark', 'Dunkel']])}</div>
    <h2 class="sec">Sicherung</h2><div class="card list">${act('backup', 'share', 'Backup erstellen', G.backup ? `Zuletzt am ${long(G.backup)}` : 'Noch kein Backup erstellt')}${act('restore', 'down', 'Backup einlesen', 'Ergänzt, was fehlt. Auch ältere Backups von „Mein Jahr“')}<div class="row"><span>Belegter Speicher<small id="space">Wird berechnet …</small></span></div></div><p class="soft small" style="margin:10px 6px 0">Ein Backup enthält alle Apps. Alles liegt nur auf diesem Gerät. iOS kann solche Daten in seltenen Fällen löschen, deshalb ist ein regelmäßiges Backup wichtig.</p>
    <h2 class="sec">Schutz</h2><div class="card list">${act('pin', 'heart', gesperrt() ? 'PIN ausschalten' : 'PIN einrichten', gesperrt() ? 'Die App ist mit einer PIN geschützt' : 'Fragt beim Öffnen nach vier Ziffern')}</div>
    <h2 class="sec">Über die App</h2><div class="card list">${PREVIEW ? '<div class="row"><span>Private Vorschau<small>Das Symbol auf dem Home-Bildschirm und die Nutzung ohne Internet gibt es nur in der fertigen App.</small></span></div>' : INSTALLED || !IOS ? '' : act('install', 'up', 'Zum Home-Bildschirm hinzufügen')}<div class="row"><span>Fassung</span><span class="soft" style="flex:none">${VERSION}</span></div>${act('wipe', 'bin', 'Alles löschen', 'Entfernt die Inhalte aller Apps von diesem Gerät')}</div></div>`;
    l.scrollTop = y; platz();
  };
  const acts = {
    backup: sichern, restore: () => { const i = $('#pick-backup'); i.value = ''; i.click(); }, pin: async () => { if (await pinWechseln()) l.malen(); },
    wipe: async () => { if (await loeschen()) { l.remove(); await beginn(); } },
    install: () => ask({ title: 'Auf den Home-Bildschirm', text: 'Tippe in Safari auf das Teilen-Symbol, dann auf „Zum Home-Bildschirm“ und „Hinzufügen“. Deine bisherigen Inhalte ziehen nicht automatisch um: Erstelle vorher ein Backup und lies es in der neuen App ein.', ok: 'Verstanden', no: '' }),
  };
  const setze = async (k, v) => { G[k] = v; geaendert = true; look(); try { await sichereG(); if (!l.isConnected) neu(); } catch (x) { fail('Die Einstellung wurde nicht gespeichert', x); } };
  l.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.g) { for (const x of $$(`[data-g=${b.dataset.g}]`, l)) x.setAttribute('aria-pressed', x === b); setze(b.dataset.g, b.dataset.v); } else if ('zu' in b.dataset) { l.remove(); if (geaendert) neu(); } else acts[b.dataset.act]?.()?.catch?.(x => fail('Das hat leider nicht geklappt', x)); };
  l.onchange = e => { const k = e.target.dataset.g; if (k) setze(k, e.target.value.trim()); };
  l.malen();
}
async function platz() {
  const u = await umfang().catch(() => null), q = await navigator.storage?.estimate?.().catch(() => null), e = $('#space'); if (!e || !u) return;
  const free = q ? q.quota - q.usage : null; e.textContent = `${mb(u.bytes)} für ${u.erinnerungen} ${u.erinnerungen === 1 ? 'Erinnerung' : 'Erinnerungen'} und alles Übrige${free ? `, etwa ${mb(free)} noch frei` : ''}`;
  if (free !== null && free < 1e9) e.textContent += '. Achtung, der Speicherplatz wird knapp.';
}
$('#pick-backup').addEventListener('change', async e => { if (await einlesen([...e.target.files])) { look(); await neu(true); $('.seite')?.malen(); } });

// ---------- Erster Start ----------
function willkommen() {
  const zuerst = !PREVIEW && IOS && !INSTALLED;
  return new Promise(res => {
    const l = layer(`<div>${SYMBOL}<h1>GirlyApp</h1><p class="soft" style="margin-top:12px">Alles, was dir wichtig ist,<br>an einem Ort.</p>${zuerst ? `<div class="install"><b>Zuerst auf den Home-Bildschirm</b>${STEPS}</div><button class="btn plain" style="margin-top:10px" data-here>Hier nur ausprobieren</button>` : ''}<form ${zuerst ? 'hidden' : ''}><label>Wie heißt du?<input class="field" id="wname" maxlength="30" autocomplete="given-name" placeholder="Dein Name" style="margin-top:6px"></label><button class="btn main">Los geht’s</button></form></div>`, 'welcome', 'Willkommen');
    const here = $('[data-here]', l); if (here) here.onclick = () => { here.remove(); $('.install', l).remove(); $('form', l).hidden = false; };
    $('form', l).onsubmit = async e => { e.preventDefault(); G.name = $('#wname', l).value.trim(); G.willkommen = true; try { await sichereG(); } catch (x) { return fail('Speichern hat nicht geklappt', x); } l.remove(); res(); };
  });
}
async function beginn() { await ladeG(); look(); bereit = false; if (!G.willkommen) { schliessen(); lauf++; frisch(); $('#kopf').hidden = true; await willkommen(); } bereit = true; await zeige(ziel()); }

// ---------- Sperre, Mitternacht, Aktualisierung ----------
let weg = 0, vorher = '';
document.addEventListener('visibilitychange', () => { if (document.hidden) weg = Date.now(); else { if (weg && Date.now() - weg > 90000) sperren(); auffrischen(); } });
const auffrischen = () => { const jetzt = `${today()} ${new Date().getHours()}`; if (bereit && !offen && !document.hidden && jetzt !== vorher && !$('#layers').firstChild && ziel() === '') { vorher = jetzt; startseite(true); } };
setInterval(auffrischen, 20000);
if (!PREVIEW && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(reg => {
  // Erst fragen, wenn nichts offen ist: Ein Neustart würde eine begonnene Notiz oder einen laufenden Film unterbrechen.
  let offered = false; const idle = () => new Promise(r => { const t = () => !bereit || $('#layers').firstChild || $('.lock') || offen?.mod.beschaeftigt?.() ? setTimeout(t, 700) : r(); t(); });
  const offer = async w => { if (!w || !navigator.serviceWorker.controller || offered) return; offered = true; await idle();
    if (w.state !== 'installed') { offered = false; return; }   // beim allerersten Start ist die Fassung schon aktiv, dann gibt es nichts zu aktualisieren
    ask({ title: 'Neue Fassung verfügbar', text: 'Die App wird kurz neu geladen. Deine Inhalte bleiben erhalten.', ok: 'Jetzt aktualisieren', no: 'Später' }).then(y => { if (y) { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); w.postMessage('aktualisieren'); } }); };
  if (reg.waiting) offer(reg.waiting); reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); }); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
}).catch(e => console.warn(e));

(async () => {
  await sperren();
  // Ganz frühe Fassungen hatten eine Demo mit eigener Datenbank. Ihre Reste werden entfernt, eigene Erinnerungen liegen woanders.
  try { delete localStorage.mjDemo; indexedDB.deleteDatabase('meinjahr-demo'); } catch { /* egal */ }
  try { await beginn(); } catch (e) { fail('Der Speicher auf diesem Gerät ist nicht erreichbar', new Error('Bitte öffne die App nicht im privaten Modus. ' + (e?.message ?? ''))); }
})();
