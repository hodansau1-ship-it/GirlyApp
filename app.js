import { openData, freeId, MAX } from './db.js';
import { exportFilm, playPreview, buildTimeline, introClip, clearWork, support, DEFAULTS } from './engine.js';
import { photoThumb, openVideo } from './media.js';
import { planBackup, makeBackup, readBackup, reminderFile } from './backup.js';
import { planBook, makeBook } from './book.js';
import { PUSH_URL, VERSION } from './config.js';
import * as pin from './pin.js';
import * as push from './push.js';

const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const P = {
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M18.5 5.5l-1.4 1.4M6.9 17.1l-1.4 1.4"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="4"/><path d="M3.5 10h17M8 2.8V6M16 2.8V6"/>', film: '<rect x="3.5" y="4" width="17" height="16" rx="4"/><path d="M10 8.8v6.4l5.2-3.2z"/>',
  gear: '<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.5" cy="7" r="2.5"/><circle cx="8.5" cy="17" r="2.5"/>', cam: '<path d="M4 8.5A2.5 2.5 0 0 1 6.500 6h1.700l1.400-2h4.800l1.400 2h1.700A2.500 2.500 0 0 1 20 8.500v8a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 16.500z"/><circle cx="12" cy="12.300" r="3.400"/>',
  video: '<rect x="3" y="6" width="12.500" height="12" rx="3"/><path d="m15.500 10.800 5-2.800v8l-5-2.800z"/>', photos: '<rect x="3.500" y="4" width="17" height="16" rx="4"/><circle cx="9" cy="9.500" r="1.700"/><path d="m4 17 4.800-4.300 3.400 3 3-2.700 5 4.500"/>',
  book: '<path d="M12 6.500C10 5 7.500 4.500 4 4.500v13.500c3.500 0 6 .5 8 2 2-1.500 4.500-2 8-2V4.500c-3.500 0-6 .5-8 2zM12 6.500V20"/>', tall: '<rect x="7" y="3" width="10" height="18" rx="2.500"/>', tv: '<rect x="3" y="5" width="18" height="12" rx="2.500"/><path d="M8.500 20.500h7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', left: '<path d="m14.500 5-7 7 7 7"/>', right: '<path d="m9.500 5 7 7-7 7"/>', down: '<path d="m6 9.500 6 6 6-6"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>', play: '<path d="M8 5.500v13l10.500-6.500z"/>', pen: '<path d="m4.500 19.500.9-4L16 4.900l3.100 3.100L8.500 18.600z"/>',
  bin: '<path d="M5 7h14M9.500 7V4.500h5V7M7 7l.8 12.500h8.400L17 7"/>', note: '<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>', heart: '<path d="M12 20S3.500 15 3.500 9.200A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2.200C20.500 15 12 20 12 20z"/>', up: '<path d="m6 14.500 6-6 6 6"/>', share: '<path d="M12 15V3.500M8 7l4-3.500L16 7M6 11H5v9.500h14V11h-1"/>',
  sound: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>', mute: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>',
};
const ic = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
const ICON = `<svg class="icon" viewBox="0 0 180 180" role="img" aria-label="App-Symbol"><defs><linearGradient id="ig" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="#fdf4e8"/><stop offset="1" stop-color="#e6b3ab"/></linearGradient></defs><rect width="180" height="180" rx="40" fill="url(#ig)"/>${Array.from({ length: 12 }, (_, i) => `<rect x="85" y="27" width="10" height="25" rx="5" fill="${i < 9 ? '#b9706f' : '#fffaf4'}" transform="rotate(${i * 30} 90 90)"/>`).join('')}<path d="M90 114s-25-14.500-25-31.500a13.200 13.200 0 0 1 25-6 13.200 13.200 0 0 1 25 6C115 99.500 90 114 90 114z" fill="#fffaf4"/></svg>`;
// Die private Vorschau läuft in einem geschützten Rahmen ohne Home-Bildschirm, Offline-Modus und Mitteilungen.
const PREVIEW = !!window.claude, IOS = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1), INSTALLED = navigator.standalone === true || matchMedia('(display-mode:standalone)').matches;
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'], DAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const z = n => String(n).padStart(2, '0'), iso = (y, m, d) => `${y}-${z(m)}-${z(d)}`, toIso = d => iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
const parts = s => s.split('-').map(Number), utc = s => { const [y, m, d] = parts(s); return Date.UTC(y, m - 1, d) / 864e5; }, add = (s, n) => new Date((utc(s) + n) * 864e5).toISOString().slice(0, 10);
const daysIn = (y, m) => new Date(y, m, 0).getDate(), long = s => { const [y, m, d] = parts(s); return `${d}. ${MON[m - 1]} ${y}`; }, wday = s => DAYS[(utc(s) + 4) % 7];
const mins = s => `${Math.floor(Math.round(s) / 60)}:${z(Math.round(s) % 60)}`, mb = b => b > 1e9 ? `${(b / 1e9).toFixed(1).replace('.', ',')} GB` : `${Math.max(b ? 1 : 0, Math.round(b / 1e6))} MB`;
const PRE = { name: '', appName: 'Mein Jahr', start: '2027-01-01', scheme: 'creme', mode: 'auto', time: '20:00', recall: true, book: { notes: true, dates: true }, film: { wide: false, photoSeconds: 2, transition: true, blur: true, showDate: true, showNotes: true, showMonths: true, intro: 'rueckblick', cover: '', title: '', outro: 'Bis zum nächsten Jahr', musicVolume: .8, videoVolume: .5, hd: true } };
const S = { tab: 'heute', data: null, set: null, entries: new Map(), days: new Map(), music: [], urls: new Map(), cal: null, range: { kind: 'jahr' }, preview: null };
const today = () => toIso(new Date());
// Innerhalb eines Tages in der Reihenfolge, in der die Aufnahmen dazukamen
const order = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.created ?? 0) - (b.created ?? 0) || (a.id < b.id ? -1 : 1), sorted = () => [...S.entries.values()].sort(order);

// ---------- Grundbausteine ----------
let tt; const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 3200); };
function layer(html, cls = 'layer', label = '') { const d = document.createElement('div'); d.className = cls; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); if (label) d.setAttribute('aria-label', label); d.innerHTML = html; $('#layers').append(d); return d; }
const ask = ({ title, text = '', ok, no = 'Abbrechen', danger }) => new Promise(res => {
  const l = layer(`<div class="sheet"><h2>${esc(title)}</h2><p class="soft" style="margin-top:8px">${esc(text)}</p><div class="stack"><button class="btn ${danger ? 'danger' : 'main'}" data-y>${esc(ok)}</button>${no ? `<button class="btn" data-n>${esc(no)}</button>` : ''}</div></div>`, 'layer', title);
  const end = v => { l.remove(); res(v); }; $('[data-y]', l).onclick = () => end(true); if (no) $('[data-n]', l).onclick = () => end(false); l.onclick = e => { if (e.target === l && no) end(false); };
});
// Meldungen des Browsers sind englisch und technisch. Sie werden durch einen verständlichen Satz ersetzt.
const words = e => e?.name === 'QuotaExceededError' ? 'Auf dem Gerät ist nicht genug Speicherplatz frei. Deine bisherigen Erinnerungen sind unverändert.' : e instanceof DOMException || e instanceof TypeError ? `Das Gerät hat den Vorgang abgebrochen. Bitte schließe die App einmal ganz und versuche es noch einmal. Bereits gespeicherte Erinnerungen bleiben erhalten. (${e.name})` : e?.message ?? String(e);
const fail = (title, e) => { console.error(e); return ask({ title, text: words(e), ok: 'Verstanden', no: '' }); };
function busy(title) { const l = layer(`<div class="sheet"><h2>${esc(title)}</h2><p class="big">0 %</p><progress max="1" value="0" style="width:100%"></progress><p class="soft small" style="margin-top:14px;text-align:center">Bitte lass die App geöffnet.</p></div>`, 'layer', title); return { set: p => { $('.big', l).textContent = `${Math.floor(p * 100)} %`; $('progress', l).value = p; }, end: () => l.remove() }; }
let downloads = null; const ready = (async () => { try { downloads = await window.claude?.use?.('downloads') ?? null; } catch { /* ohne Vorschau-Umgebung */ } })();
// Ergebnis: true = übergeben, false = abgebrochen, null = ungewiss (Teilen ging nicht, Ersatzweg über einen Download).
async function deliver(blob, filename) {
  if (window.claude && !downloads) await Promise.race([ready, new Promise(r => setTimeout(r, 4000))]);
  if (downloads) {
    try { await downloads.save({ filename, data: blob }); return true; }
    catch (e) { if (e.code === 'declined') return false; throw new Error(e.code === 'too_large' ? 'Die Datei ist für die Vorschau zu groß. Wähle 720p oder einen kürzeren Zeitraum.' : e.code === 'rate_limited' ? 'Es ist noch ein anderes Speichern-Fenster offen. Bitte versuche es gleich noch einmal.' : 'Speichern ist in dieser Ansicht nicht möglich. Öffne die Vorschau bitte in der Claude-App oder in Safari. (' + (e.code ?? e.message) + ')'); }
  }
  const file = new File([blob], filename, { type: blob.type }); let sure = true;
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; console.warn(e); sure = null; } }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: filename }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); return sure;
}

// ---------- Daten ----------
async function load() {
  S.data = await openData(); const st = await S.data.getMeta('settings') ?? {};
  S.set = { ...PRE, ...st, film: { ...PRE.film, ...st.film }, book: { ...PRE.book, ...st.book } };
  await reload();
  S.urls.forEach(u => URL.revokeObjectURL(u)); S.urls.clear(); S.cal = null; S.range = { kind: 'jahr' }; look();
}
// `load` holt die eigentliche Aufnahme erst dann, wenn sie gebraucht wird.
async function reload() { const d = S.data; S.entries = new Map((await d.entries()).map(e => [e.id, { ...e, load: () => d.media(e.id, e.type) }])); S.days = new Map(); for (const e of sorted()) S.days.has(e.date) ? S.days.get(e.date).push(e) : S.days.set(e.date, [e]); S.music = (await d.music()).map(m => ({ ...m, load: () => d.media('musik:' + m.id, m.type) })); }
const saveSet = () => S.data.setMeta('settings', S.set);
const thumb = e => { if (!S.urls.has(e.id)) S.urls.set(e.id, URL.createObjectURL(e.thumb)); return S.urls.get(e.id); };
const forget = d => { if (S.urls.has(d)) { URL.revokeObjectURL(S.urls.get(d)); S.urls.delete(d); } };
const dark = matchMedia('(prefers-color-scheme:dark)');
function look() { const r = document.documentElement, host = r.dataset.theme; r.dataset.scheme = S.set.scheme; r.dataset.mode = S.set.mode === 'auto' ? (host || (dark.matches ? 'dark' : 'light')) : S.set.mode; }
dark.addEventListener('change', () => S.set && look()); new MutationObserver(() => S.set && look()).observe(document.documentElement, { attributeFilter: ['data-theme'] });
function yearStats() {
  const t = today(), y = +t.slice(0, 4), from = S.set.start > iso(y, 1, 1) && S.set.start <= iso(y, 12, 31) ? S.set.start : iso(y, 1, 1);
  let run = 0, d = S.days.has(t) ? t : add(t, -1); while (S.days.has(d)) { run++; d = add(d, -1); }
  const have = [...S.days.keys()].filter(d => d.startsWith(y + '-')), first = have[0] < from ? iso(y, 1, 1) : from;
  return { y, have: have.length, total: utc(iso(y, 12, 31)) - utc(first) + 1, run, left: utc(iso(y, 12, 31)) - utc(t) };
}

// Hinweis auf ein fälliges Backup, höchstens einmal im Monat.
function nudge() {
  if (S.entries.size < 5) return ''; const t = toIso(new Date()), since = S.lastBackup ? utc(t) - utc(S.lastBackup) : 99;
  return since > 30 ? `<button class="card row" style="margin-top:14px" data-act="backup">${ic('share')}<span>Zeit für ein Backup<small>${S.lastBackup ? `Das letzte war am ${long(S.lastBackup)}` : 'Sichere deine Erinnerungen in der Dateien-App'}</small></span>${ic('right')}</button>` : '';
}
const STEPS = `<ol><li>Öffne diese Seite in <b>Safari</b>.</li><li>Tippe auf das Teilen-Symbol (ein Quadrat mit Pfeil nach oben). Falls du es nicht siehst, tippe zuerst auf die drei Punkte.</li><li>Wähle <b>Zum Home-Bildschirm</b> und dann <b>Hinzufügen</b>.</li><li>Öffne die App ab jetzt nur noch über ihr neues Symbol.</li></ol>`;

const heart = e => `<button class="favb" data-act="fav" data-d="${e.id}" aria-pressed="${!!e.fav}" aria-label="Lieblingsmoment">${ic('heart')}</button>`;
// „Weißt du noch?“: zuerst dasselbe Datum in früheren Jahren oder Monaten, dann vor einer Woche, sonst ein älterer Moment, Lieblingsmomente zuerst.
function recall() {
  if (!S.set.recall) return ''; const t = today(), [y, m, d] = parts(t), back = n => { const k = new Date(Date.UTC(y, m - 1 - n, 1)); return d > daysIn(k.getUTCFullYear(), k.getUTCMonth() + 1) ? '' : iso(k.getUTCFullYear(), k.getUTCMonth() + 1, d); };
  let hit = null, when = ''; const from = (day, text) => { const l = S.days.get(day); if (!hit && l) { hit = l.find(e => e.fav) ?? l[0]; when = text; } };
  for (let n = 1; n <= 50; n++) from(back(n * 12), n === 1 ? 'Heute vor einem Jahr' : `Heute vor ${n} Jahren`);
  for (const n of [6, 3, 1, 9, 2, 4, 5, 7, 8, 10, 11]) from(back(n), n === 1 ? 'Heute vor einem Monat' : `Heute vor ${n} Monaten`);
  from(add(t, -7), 'Heute vor einer Woche');
  if (!hit) { const old = sorted().filter(e => e.date < add(t, -7)), fav = old.filter(e => e.fav), l = fav.length ? fav : old; if (l.length) { hit = l[utc(t) * 7 % l.length]; when = long(hit.date); } }
  return hit ? `<button class="card recall" data-act="view" data-d="${hit.id}"><img src="${thumb(hit)}" alt=""><span><b class="serif">Weißt du noch?</b><small>${when}</small>${hit.note ? `<em>${esc(hit.note)}</em>` : ''}</span>${ic('right')}</button>` : '';
}

// ---------- Seiten ----------
const pages = {
  heute() {
    const t = today(), es = S.days.get(t) ?? [], s = yearStats(), h = new Date().getHours(), C = 2 * Math.PI * 54;
    const hi = (h < 5 ? 'Gute Nacht' : h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend') + (S.set.name ? `, ${S.set.name}` : '');
    return `<div class="page today"><header><p class="soft">${wday(t)}, ${long(t)}</p><h1>${esc(hi)}</h1></header>
    ${es.length ? `<div class="hero pics n${es.length}">${es.map((e, i) => `<div><button class="pic" data-act="view" data-d="${e.id}" aria-label="${es.length > 1 ? `Erinnerung ${i + 1} von heute` : 'Heutige Erinnerung'} ansehen"><img src="${thumb(e)}" alt="">${es.length > 1 && e.kind === 'video' ? ic('play', 'vid') : ''}${es.length === 1 ? `<span class="cap"><span>${esc(e.note || 'Dein Moment von heute')}</span>${e.kind === 'video' ? ic('play') : ''}</span>` : ''}</button>${heart(e)}</div>`).join('')}</div>`
      : `<div class="hero"><div class="empty">${ic('heart')}<h2>Welchen Moment möchtest du heute festhalten?</h2><p class="soft small">Ein Foto oder ein kurzes Video genügt.</p></div></div>`}
    <div><div class="trio">${[['photo', 'cam', 'Foto'], ['video', 'video', 'Video'], ['library', 'photos', 'Mediathek']].map(([a, i, l]) => `<button data-act="add" data-src="${a}" data-d="${t}">${ic(i)}${l}</button>`).join('')}</div>${es.length ? `<p class="soft small more">${es.length < MAX ? `Heute ${MAX - es.length === 1 ? 'ist noch ein weiterer Moment' : `sind noch ${MAX - es.length} weitere Momente`} möglich.` : 'Heute sind alle drei Momente festgehalten.'}</p>` : ''}
    ${recall()}${nudge()}<section class="card prog"><div class="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54"/>${s.have ? `<circle class="v" cx="60" cy="60" r="54" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - Math.min(1, s.have / s.total))}"/>` : ''}</svg><div><b>${s.have}</b><span class="soft small">von ${s.total}<br>Tagen</span></div></div>
    <div class="facts"><div><b>${s.run} ${s.run === 1 ? 'Tag' : 'Tage'}</b><span class="soft small">in Folge festgehalten</span></div><div><b>${s.left ? `Noch ${s.left} ${s.left === 1 ? 'Tag' : 'Tage'}` : 'Heute ist es so weit'}</b><span class="soft small">${s.left ? 'bis zum Jahresende' : 'Der letzte Tag des Jahres'}</span></div></div></section></div></div>`;
  },
  kalender() {
    const t = today(); S.cal ??= t.slice(0, 7); const [y, m] = parts(S.cal), n = daysIn(y, m), lead = (new Date(y, m - 1, 1).getDay() + 6) % 7; let c = 0, cells = '<i></i>'.repeat(lead);
    for (let d = 1; d <= n; d++) { const k = iso(y, m, d), es = S.days.get(k) ?? [], e = es[0], cl = k === t ? ' today' : '';
      if (e) { c += es.length; const fav = es.some(x => x.fav); cells += `<button class="day has${cl}" data-act="view" data-d="${e.id}" aria-label="${long(k)}, ${es.length > 1 ? `${es.length} Aufnahmen` : e.kind === 'video' ? 'Video' : 'Foto'}${fav ? ', Lieblingsmoment' : ''}"><img src="${thumb(e)}" alt="" loading="lazy">${es.length > 1 ? `<i class="cnt">${es.length}</i>` : e.kind === 'video' ? ic('play', 'vid') : ''}<span>${d}${fav ? ic('heart', 'fv') : ''}</span></button>`; }
      else if (k > t) cells += `<div class="day off">${d}</div>`;
      else cells += `<button class="day${k >= S.set.start ? ' miss' : ' off'}${cl}" data-act="fill" data-d="${k}" aria-label="${long(k)} nachtragen">${d}</button>`; }
    return `<div class="page cal"><div class="bar"><button class="titleb" data-act="jump" aria-label="Monat und Jahr wählen"><h1>${MON[m - 1]} <span class="soft">${y}</span></h1>${ic('down')}</button><div class="bar"><button class="round" data-act="month" data-n="-1" aria-label="Voriger Monat">${ic('left')}</button><button class="round" data-act="month" data-n="1" aria-label="Nächster Monat">${ic('right')}</button></div></div>
    <div class="week">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(d => `<span>${d}</span>`).join('')}</div><div class="grid" id="grid">${cells}</div>
    <p class="soft small" style="margin-top:18px">${c ? `${c} ${c === 1 ? 'Erinnerung' : 'Erinnerungen'} in diesem Monat.` : 'In diesem Monat gibt es noch keine Erinnerungen.'} Tippe auf einen leeren Tag, um ihn nachzutragen.</p></div>`;
  },
  film() {
    const f = S.set.film, sel = selection(), tl = sel.items.length ? buildTimeline(sel.items, sel.settings) : null, r = S.range, years = albumYears(), sw = (k, l, sub = '') => `<label class="row"><span>${l}${sub ? `<small>${sub}</small>` : ''}</span><input class="sw" type="checkbox" data-film="${k}" ${f[k] ? 'checked' : ''}></label>`;
    const pct = v => `${Math.round(v * 100)} %`;
    return `<div class="page film"><header><h1>Mein Film</h1></header><div class="left"><div class="reel ${f.wide ? 'wide' : ''}" id="reel">${sel.items.length ? `<img src="${thumb(S.entries.get(sel.items[0].key))}" alt=""><button class="play" data-act="preview" aria-label="Vorschau abspielen"><span>${ic('play')}</span></button>` : ''}</div>
    <p style="text-align:center"><b>${esc(sel.settings.title)}</b><br><span class="soft small">${tl ? `${sel.items.length} ${sel.items.length === 1 ? 'Erinnerung' : 'Erinnerungen'}, etwa ${mins(tl.duration)} Minuten` : r.fav ? 'Hier gibt es noch keine Lieblingsmomente. Tippe beim Ansehen einer Erinnerung auf das Herz, dann erscheint sie hier.' : 'In diesem Zeitraum gibt es noch keine Erinnerungen.'}</span></p>
    <div class="stack" style="margin-top:16px"><button class="btn main" data-act="export" ${tl ? '' : 'disabled'}>${ic('film')}Film erstellen</button><button class="btn" data-act="book" ${tl ? '' : 'disabled'}>${ic('book')}Fotobuch als PDF</button></div>${S.open ? '<p class="note">Dein letzter Film wurde unterbrochen oder noch nicht gesichert. Wenn du nichts änderst, geht es beim Erstellen dort weiter.</p>' : ''}</div>
    <div><h2 class="sec">Auswahl</h2><div class="list seg">${[['', 'Alle Momente'], ['1', 'Best of']].map(([k, l]) => `<button data-act="favs" data-k="${k}" aria-pressed="${!!r.fav === !!k}">${k ? ic('heart') : ''}${l}</button>`).join('')}</div>${r.fav ? '<p class="soft small" style="margin:10px 6px 0">Der Film zeigt nur deine mit Herz markierten Lieblingsmomente.</p>' : ''}<h2 class="sec">Format</h2><div class="list seg">${[['', 'tall', 'Hochformat', 'Handy'], ['1', 'tv', 'Querformat', 'Fernseher']].map(([k, i, l, sub]) => `<button data-act="wide" data-k="${k}" aria-pressed="${!!f.wide === !!k}">${ic(i)}<span>${l}<small>${sub}</small></span></button>`).join('')}</div><h2 class="sec">Zeitraum</h2><div class="list seg">${[['jahr', 'Jahr'], ['monat', 'Monat'], ['frei', 'Eigener']].map(([k, l]) => `<button data-act="range" data-k="${k}" aria-pressed="${r.kind === k}">${l}</button>`).join('')}</div>
    <div class="card list">${r.kind === 'frei' ? `<label class="row"><span>Von</span><input type="date" data-range="from" value="${sel.from}"></label><label class="row"><span>Bis</span><input type="date" data-range="to" value="${sel.to}"></label>` : `<label class="row"><span>Jahr</span><select data-range="year">${years.map(y => `<option ${y === sel.year ? 'selected' : ''}>${y}</option>`).join('')}</select></label>${r.kind === 'monat' ? `<label class="row"><span>Monat</span><select data-range="month">${MON.map((m, i) => `<option value="${i + 1}" ${i + 1 === sel.month ? 'selected' : ''}>${m}</option>`).join('')}</select></label>` : ''}`}</div>
    <h2 class="sec">Musik</h2><div class="card list">${S.music.map((m, i) => `<div class="row">${ic('note')}<span style="overflow-wrap:anywhere">${esc(m.name)}<small>${mins(m.duration)} Minuten</small></span><button class="round" style="box-shadow:none" data-act="listen" data-id="${m.id}" aria-label="Anhören">${ic('play')}</button>${i ? `<button class="round" style="box-shadow:none" data-act="music-up" data-id="${m.id}" aria-label="Weiter nach vorn">${ic('up')}</button>` : ''}<button class="round" style="box-shadow:none" data-act="music-del" data-id="${m.id}" aria-label="Entfernen">${ic('x')}</button></div>`).join('')}<button class="row" data-act="music-add">${ic('note')}<span style="color:var(--rose);font-weight:600">Musik hinzufügen<small style="font-weight:400">${S.music.length ? 'Die Titel laufen nacheinander und wiederholen sich bei Bedarf.' : 'Ruhige Melodien oder eigene Dateien'}</small></span></button></div>
    <div class="card list"><label class="slide"><span>Musik</span><output class="soft">${pct(f.musicVolume)}</output><input type="range" min="0" max="1" step=".05" data-film="musicVolume" value="${f.musicVolume}"></label><label class="slide"><span>Originalton der Videos</span><output class="soft">${f.videoVolume ? pct(f.videoVolume) : 'Aus'}</output><input type="range" min="0" max="1" step=".05" data-film="videoVolume" value="${f.videoVolume}"></label></div>
    ${intros(sel)}<h2 class="sec">Gestaltung</h2><div class="card list"><label class="row"><span>Titel im Vorspann</span><input type="text" maxlength="40" data-film="title" placeholder="${esc(sel.auto)}" value="${esc(f.title)}"></label><label class="row"><span>Abspann</span><input type="text" maxlength="60" data-film="outro" value="${esc(f.outro)}"></label><label class="row"><span>Dauer pro Foto</span><select data-film="photoSeconds">${[1, 1.5, 2, 2.5, 3].map(v => `<option value="${v}" ${v === f.photoSeconds ? 'selected' : ''}>${String(v).replace('.', ',')} Sek.</option>`).join('')}</select></label>${sw('showDate', 'Datum einblenden')}${sw('showNotes', 'Kommentar einblenden', 'Fotos mit langem Kommentar bleiben bis zu 5 Sekunden stehen')}${sw('showMonths', 'Monatsüberschriften')}${sw('transition', 'Sanfte Übergänge')}${sw('blur', 'Unscharfer Hintergrund')}<label class="row"><span>Qualität<small>720p ist schneller und kleiner</small></span><select data-film="hd"><option value="1" ${f.hd ? 'selected' : ''}>Full HD</option><option value="" ${f.hd ? '' : 'selected'}>720p</option></select></label></div></div></div>`;
  },
  mehr() {
    const s = S.set, set = (k, l, type, x = '') => `<label class="row"><span>${l}</span><input type="${type}" data-set="${k}" value="${esc(s[k])}" ${x}></label>`, opt = (k, l, o) => `<label class="row"><span>${l}</span><select data-set="${k}">${o.map(([v, t]) => `<option value="${v}" ${s[k] === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`, act = (a, i, l, sub = '', c = '') => `<button class="row" data-act="${a}">${ic(i)}<span style="${c}">${l}${sub ? `<small>${sub}</small>` : ''}</span>${ic('right')}</button>`;
    return `<div class="page"><h1>Einstellungen</h1><h2 class="sec">Persönlich</h2><div class="card list">${set('name', 'Dein Name', 'text', 'maxlength="30" placeholder="Name"')}${set('appName', 'Name der App', 'text', 'maxlength="24"')}${set('start', 'Startdatum', 'date')}</div>
    <h2 class="sec">Aussehen</h2><div class="card list">${opt('scheme', 'Farben', [['creme', 'Creme und Rosé'], ['rose', 'Mehr Rosé'], ['karamell', 'Karamell']])}${opt('mode', 'Darstellung', [['auto', 'Automatisch'], ['light', 'Hell'], ['dark', 'Dunkel']])}<label class="row"><span>„Weißt du noch?“<small>Zeigt auf der Startseite einen früheren Moment</small></span><input class="sw" type="checkbox" data-set="recall" ${s.recall ? 'checked' : ''}></label></div>
    <h2 class="sec">Tägliche Erinnerung</h2><div class="card list">${set('time', 'Uhrzeit', 'time')}${act('remind', 'cal', 'In den Apple-Kalender übernehmen', 'Täglicher Termin, dazu jeden Monat ein Hinweis auf das Backup')}${PUSH_URL && !PREVIEW ? `<label class="row"><span>Mitteilung aufs Gerät<small>${INSTALLED || !IOS ? 'Erinnert dich täglich zur gewählten Uhrzeit. Dafür kennt der Versanddienst nur die Uhrzeit und eine technische Adresse deines Geräts.' : 'Geht erst, wenn die App auf dem Home-Bildschirm liegt'}</small></span><input class="sw" type="checkbox" id="push" ${S.push ? 'checked' : ''} ${INSTALLED || !IOS ? '' : 'disabled'}></label>` : ''}</div><p class="soft small" style="margin:10px 6px 0">Zum Ausschalten oder Ändern löschst du den Termin in der Kalender-App mit „Alle zukünftigen Ereignisse“.</p>
    <h2 class="sec">Sicherung</h2><div class="card list">${act('backup', 'share', 'Backup erstellen', S.lastBackup ? `Zuletzt am ${long(S.lastBackup)}` : 'Noch kein Backup erstellt')}${act('restore', 'down', 'Backup einlesen', 'Ergänzt fehlende Tage und überschreibt nichts')}<div class="row"><span>Belegter Speicher<small id="space">Wird berechnet …</small></span></div></div><p class="soft small" style="margin:10px 6px 0">Alles liegt nur auf diesem Gerät. iOS kann solche Daten in seltenen Fällen löschen, deshalb ist ein regelmäßiges Backup wichtig.</p>
    <h2 class="sec">Schutz</h2><div class="card list">${act('pin', 'heart', S.pin ? 'PIN ausschalten' : 'PIN einrichten', S.pin ? 'Die App ist mit einer PIN geschützt' : 'Fragt beim Öffnen nach vier Ziffern')}</div>
    <h2 class="sec">Über die App</h2><div class="card list">${PREVIEW ? '<div class="row"><span>Private Vorschau<small>Das Symbol auf dem Home-Bildschirm und die Nutzung ohne Internet gibt es nur in der fertigen App.</small></span></div>' : INSTALLED || !IOS ? '' : act('install', 'up', 'Zum Home-Bildschirm hinzufügen')}<div class="row"><span>Fassung</span><span class="soft" style="flex:none">${VERSION}</span></div>${act('check', 'gear', 'Gerät prüfen', 'Zeigt, ob der Filmexport hier möglich ist')}${act('wipe', 'bin', 'Alles löschen', 'Entfernt alle Erinnerungen von diesem Gerät')}</div></div>`;
  },
};
// Auswahl des Filmanfangs, gezeigt mit den eigenen Aufnahmen aus dem gewählten Zeitraum
const INTROS = [['rueckblick', 'Schneller Rückblick'], ['foto', 'Titel auf Foto'], ['collage', 'Collage'], ['karte', 'Titelkarte'], ['ohne', 'Ohne Vorspann']];
function intros(sel) {
  const f = S.set.film, img = x => `<img src="${thumb(S.entries.get(x.key))}" alt="">`, name = `<b>${esc(sel.settings.title)}</b>`, picks = k => introClip(sel.items, { ...sel.settings, intro: k })?.picks ?? [], cover = picks('foto')[0];
  const look = k => !sel.items.length ? (k === 'ohne' ? '' : name) : k === 'karte' ? name : k === 'ohne' ? img(sel.items[0]) : k === 'foto' ? `${img(cover)}<u></u>${name}` : k === 'collage' ? `<span class="mini">${picks(k).slice(0, 6).map(img).join('')}</span>${name}` : `<span class="flash">${picks(k).slice(0, 4).map(img).join('')}</span><u></u>${name}`;
  return `<h2 class="sec">Filmanfang</h2><div class="intros ${f.wide ? 'wide' : ''}">${INTROS.map(([k, l]) => `<button data-act="intro" data-k="${k}" aria-pressed="${f.intro === k}"><span class="tile ${k}">${look(k)}</span>${l}</button>`).join('')}</div>${f.intro === 'foto' && cover ? `<div class="card list"><button class="row" data-act="cover">${ic('photos')}<span>Foto auswählen<small>${long(cover.date)}</small></span>${ic('right')}</button></div>` : ''}`;
}
function coverSheet() {
  const sel = selection(), photos = sel.items.filter(x => x.kind === 'photo'), list = photos.length ? photos : sel.items, now = introClip(sel.items, { ...sel.settings, intro: 'foto' })?.picks[0].key;
  const l = layer(`<div class="sheet"><div class="bar"><h2>Foto für den Anfang</h2><button class="round" data-x aria-label="Schließen">${ic('x')}</button></div><div class="covers">${list.map(x => `<button data-c="${x.key}" aria-label="${long(x.date)}" aria-pressed="${x.key === now}"><img src="${thumb(S.entries.get(x.key))}" alt="" loading="lazy"></button>`).join('')}</div></div>`, 'layer', 'Foto für den Anfang');
  l.onclick = async e => { const b = e.target.closest('[data-c]'); if (!b && e.target !== l && !e.target.closest('[data-x]')) return; l.remove(); if (b) { S.set.film.cover = b.dataset.c; draw(true); await saveSet().catch(x => fail('Die Einstellung wurde nicht gespeichert', x)); } };
}
const TABS = [['heute', 'sun', 'Heute'], ['kalender', 'cal', 'Kalender'], ['film', 'film', 'Mein Film'], ['mehr', 'gear', 'Einstellungen']];
function draw(keep) {
  stopPreview(); stopListen(); const m = $('#main'), y = keep ? m.scrollTop : 0; m.innerHTML = pages[S.tab](); m.scrollTop = y; if (keep) $('.page', m).style.animation = 'none';
  $('#nav').innerHTML = TABS.map(([k, i, l]) => `<button data-act="tab" data-k="${k}" ${k === S.tab ? 'aria-current="page"' : ''}>${ic(i)}${l}</button>`).join('');
  document.title = S.set.appName || 'Mein Jahr';
  if (S.tab === 'kalender') swipe($('#grid')); if (S.tab === 'mehr') space();
}
async function space() {
  const own = [...S.entries.values(), ...S.music].reduce((s, e) => s + (e.size ?? 0) + (e.thumb?.size ?? 0), 0), q = await navigator.storage?.estimate?.().catch(() => null), e = $('#space'); if (!e) return;
  const free = q ? q.quota - q.usage : null; e.textContent = `${mb(own)} für ${S.entries.size} ${S.entries.size === 1 ? 'Erinnerung' : 'Erinnerungen'} und Musik${free ? `, etwa ${mb(free)} noch frei` : ''}`;
  if (free !== null && free < 1e9) e.textContent += '. Achtung, der Speicherplatz wird knapp.';
}
function swipe(el) { let x, y; el.addEventListener('touchstart', e => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true }); el.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y; if (Math.abs(dx) > 60 && Math.abs(dy) < 45) shift(dx < 0 ? 1 : -1); }, { passive: true }); }
function shift(n) { let [y, m] = parts(S.cal); m += n; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } S.cal = `${y}-${z(m)}`; draw(true); }
const albumYears = () => [...new Set([+today().slice(0, 4), +S.set.start.slice(0, 4), ...[...S.entries.keys()].map(d => +d.slice(0, 4))])].sort((a, b) => b - a);
function jump() {
  const cnt = {}; for (const [d, l] of S.days) { cnt[d.slice(0, 7)] = (cnt[d.slice(0, 7)] ?? 0) + 1; cnt[d.slice(0, 4)] = (cnt[d.slice(0, 4)] ?? 0) + l.length; }
  const ys = [...new Set([...albumYears(), albumYears().at(-1) - 1])], now = today().slice(0, 7);
  const l = layer(`<div class="sheet"><div class="bar"><h2>Deine Jahre</h2><button class="round" data-x aria-label="Schließen">${ic('x')}</button></div><div class="years">${ys.map(y => `<section><b>${y}</b> <span class="soft small">${cnt[y] ? `${count(cnt[y])}` : 'noch leer'}</span><div class="months">${MON.map((m, i) => { const k = `${y}-${z(i + 1)}`; return `<button data-k="${k}" ${k > now ? 'disabled' : ''} ${k === S.cal ? 'aria-current="true"' : ''}>${m}<small>${cnt[k] ?? 0} von ${daysIn(y, i + 1)}</small></button>`; }).join('')}</div></section>`).join('')}</div></div>`, 'layer', 'Monat wählen');
  l.onclick = e => { const b = e.target.closest('[data-k]'); if (b) { S.cal = b.dataset.k; draw(); } if (b || e.target === l || e.target.closest('[data-x]')) l.remove(); };
}

// ---------- Aufnehmen und bearbeiten ----------
// Meldet, wenn ein Tag schon voll ist. Ersetzt wird nie etwas ungefragt.
const full = day => ask({ title: 'Dieser Tag ist voll', text: `Am ${long(day)} gibt es schon drei Erinnerungen, mehr sind pro Tag nicht möglich. Du kannst eine davon löschen oder beim Bearbeiten ihre Aufnahme ersetzen.`, ok: 'Verstanden', no: '' });
let target = null;
function pick(src, date, note, entry) { if (!entry && S.days.get(date)?.length >= MAX) return full(date); target = { date, note, entry }; const i = $('#pick-' + src); i.value = ''; i.click(); }
for (const s of ['photo', 'video', 'library']) $('#pick-' + s).addEventListener('change', e => { const f = e.target.files[0]; if (f) editor({ date: target?.date ?? today(), note: target?.note, swap: target?.entry, file: f }).catch(x => fail('Das hat leider nicht geklappt', x)); });
function chooser(date, note, entry) {
  const l = layer(`<div class="sheet"><h2>${wday(date)}, ${long(date)}</h2><div class="stack"><button class="btn main" data-s="library">${ic('photos')}Aus der Mediathek wählen</button><button class="btn" data-s="photo">${ic('cam')}Foto aufnehmen</button><button class="btn" data-s="video">${ic('video')}Video aufnehmen</button><button class="btn plain" data-x>Abbrechen</button></div></div>`, 'layer', entry ? 'Aufnahme ersetzen' : 'Erinnerung hinzufügen');
  l.onclick = e => { const b = e.target.closest('[data-s]'); if (b) pick(b.dataset.s, date, note, entry); if (b || e.target === l || e.target.closest('[data-x]')) l.remove(); };
}
// `entry`: vorhandene Erinnerung bearbeiten. `swap`: ihre Aufnahme durch `file` ersetzen.
async function editor({ date, file, entry, swap, note = entry?.note }) {
  if (file?.size > 4e8) return fail('Dieses Video ist zu groß', new Error(`Es hat ${mb(file.size)}. Bitte kürze es zuerst in der Fotos-App auf wenige Sekunden.`));
  const blob = file ?? await entry.load(), isVideo = entry ? entry.kind === 'video' : file.type.startsWith('video') || /\.(mov|mp4|m4v)$/i.test(file.name), url = URL.createObjectURL(blob), base = entry ?? swap, old = base?.id;
  const l = layer(`<div class="sheet"><div class="bar"><h2>${base ? 'Erinnerung bearbeiten' : 'Dein Moment'}</h2><button class="round" data-x aria-label="Schließen">${ic('x')}</button></div><div class="frame">${isVideo ? `<video src="${url}#t=0.01" muted playsinline preload="auto"></video>` : `<img src="${url}" alt="Vorschau">`}</div>
    ${isVideo ? `<div class="strip" id="strip"><i></i></div><input type="range" id="from" min="0" value="0" step=".05" aria-label="Beginn des Ausschnitts"><div class="seg" id="len">${[1, 1.5, 2].map(v => `<button data-v="${v}">${String(v).replace('.', ',')} Sek.</button>`).join('')}</div>` : ''}
    <textarea maxlength="200" placeholder="Was macht diesen Moment besonders? (freiwillig)" aria-label="Notiz">${esc(note)}</textarea>
    <div class="card list"><label class="row"><span>Tag</span><input type="date" id="day" value="${date}" max="${today()}"></label></div>
    <div class="stack"><button class="btn main" data-save disabled>Einen Moment …</button>${entry ? `<button class="btn" data-rep>${ic('photos')}Aufnahme ersetzen</button>` : ''}</div></div>`, 'layer', 'Erinnerung');
  let vid, start = entry?.start ?? 0, secs = entry?.seconds ?? 2, closed = false; const v = $('video', l), save = $('[data-save]', l);
  const close = () => { closed = true; l.remove(); vid?.close(); URL.revokeObjectURL(url); };
  $('[data-x]', l).onclick = close; if (entry) $('[data-rep]', l).onclick = () => { const text = $('textarea', l).value; close(); chooser(date, text, entry); };
  let small = entry?.thumb;
  try {
    if (isVideo) {
      vid = await openVideo(blob); if (closed) return vid.close();
      if (vid.duration < .5) throw new Error('Dieses Video ist kürzer als eine halbe Sekunde.');
      const r = $('#from', l), box = $('#strip i', l);
      const paint = () => { const len = Math.min(secs, vid.duration); r.max = Math.max(0, vid.duration - len); start = Math.min(+r.value, +r.max); r.hidden = vid.duration <= len; box.style.left = `${start / vid.duration * 100}%`; box.style.width = `${len / vid.duration * 100}%`; $$('#len button', l).forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === secs)); };
      r.max = vid.duration; r.value = start; paint(); const go = () => { v.currentTime = start; v.play().catch(() => {}); };
      r.oninput = () => { paint(); v.pause(); v.currentTime = start; }; r.onchange = go; $('#len', l).onclick = e => { const b = e.target.closest('button'); if (b) { secs = +b.dataset.v; paint(); go(); } };
      v.ontimeupdate = () => { if (v.currentTime >= start + secs || v.currentTime < start - .3) v.currentTime = start; }; v.onended = go; go();
      for (let i = 0; i < 7 && !closed; i++) { const c = await vid.strip(vid.duration * (i + .5) / 7).catch(() => null); if (c) $('#strip', l)?.append(c); }
    } else if (!small) small = await photoThumb(blob);
  } catch (e) { if (!closed) { close(); fail('Das hat leider nicht geklappt', e); } return; }
  if (closed) return; save.disabled = false; save.textContent = 'Speichern';
  save.onclick = async () => {
    const day = $('#day', l).value; if (!day || day > today()) return toast('Bitte wähle einen Tag, der nicht in der Zukunft liegt.');
    try { await reload(); } catch (e) { return fail('Speichern hat nicht geklappt', e); }   // Stand prüfen, falls die App noch in einem zweiten Fenster offen ist
    if (old && !S.entries.has(old)) return fail('Speichern hat nicht geklappt', new Error('Diese Erinnerung wurde inzwischen gelöscht.'));
    const id = old && base.date === day ? old : freeId(day, k => S.entries.has(k)); if (!id) return full(day);
    save.disabled = true; save.textContent = 'Wird gespeichert …';
    try {
      const now = Date.now(), e = { id, date: day, kind: isVideo ? 'video' : 'photo', blob, note: $('textarea', l).value.trim(), updated: now }; if (!old) e.created = now; else { if (base.created) e.created = base.created; if (S.entries.get(old).fav) e.fav = true; }
      if (isVideo) { e.start = start; e.seconds = Math.min(secs, vid.duration); small = await vid.thumb(start); } e.thumb = small;
      await S.data.putEntry(e, old); if (old) forget(old);
      // Aus dem Speicher zurücklesen: Nur was wirklich gespeichert ist, gilt als gespeichert.
      await reload(); if ((await S.entries.get(id)?.load())?.size !== blob.size) throw new Error('Die Aufnahme konnte nicht gesichert werden.');
      forget(id); navigator.storage?.persist?.().catch(() => {}); close(); $('.viewer')?.shut(); draw(true); toast('Gespeichert');
    } catch (e) { save.disabled = false; save.textContent = 'Speichern'; fail('Speichern hat nicht geklappt', e); }
  };
}

// ---------- Vollbild ----------
function viewer(id) {
  const list = sorted(), at = list.findIndex(e => e.id === id), live = new Map(); let cur = at, sound = false;
  const l = layer(`<div class="vtop"><button class="round" data-x aria-label="Schließen">${ic('x')}</button><div><button class="round" data-fav aria-label="Lieblingsmoment">${ic('heart')}</button><button class="round" data-add aria-label="Weitere Aufnahme für diesen Tag">${ic('plus')}</button><button class="round" data-snd aria-label="Ton">${ic('mute')}</button><button class="round" data-e aria-label="Bearbeiten">${ic('pen')}</button><button class="round" data-del aria-label="Löschen">${ic('bin')}</button></div></div><button class="round arrow" style="left:16px" data-go="-1" aria-label="Vorige">${ic('left')}</button><button class="round arrow" style="right:16px" data-go="1" aria-label="Nächste">${ic('right')}</button><div class="track">${list.map(e => `<div class="slidep"><div class="txt"><p class="serif" style="font-size:24px">${long(e.date)}</p>${S.days.get(e.date).length > 1 ? `<p class="small">${S.days.get(e.date).indexOf(e) + 1} von ${S.days.get(e.date).length} an diesem Tag</p>` : ''}<p>${esc(e.note)}</p></div></div>`).join('')}</div>`, 'viewer', 'Erinnerungen');
  const t = $('.track', l), sl = $$('.slidep', l), drop = i => { URL.revokeObjectURL(live.get(i)); live.delete(i); $$('.bg,.fg', sl[i]).forEach(n => { n.pause?.(); n.remove(); }); };
  const marks = () => { const e = list[cur]; $('[data-fav]', l).setAttribute('aria-pressed', !!S.entries.get(e.id)?.fav); $('[data-add]', l).hidden = S.days.get(e.date)?.length >= MAX; };
  const show = async i => {
    cur = i; marks(); for (const k of [...live.keys()]) if (Math.abs(k - i) > 1) drop(k);
    for (const k of [i, i - 1, i + 1]) if (list[k] && !live.has(k)) { const e = list[k]; live.set(k, ''); const b = await e.load().catch(() => e.thumb); if (live.get(k) !== '' || !l.isConnected) continue; const u = URL.createObjectURL(b); live.set(k, u);
      sl[k].insertAdjacentHTML('afterbegin', `<img class="bg" src="${thumb(e)}" alt="">${e.kind === 'video' ? `<video class="fg" src="${u}#t=${e.start || .01}" playsinline muted preload="auto"></video>` : `<img class="fg" src="${u}" alt="">`}`);
      const v = $('video', sl[k]); if (v) { v.ontimeupdate = () => { if (v.currentTime >= e.start + e.seconds) v.currentTime = e.start; }; v.onended = () => { v.currentTime = e.start; v.play().catch(() => {}); }; } }
    for (const k of live.keys()) { const v = $('video', sl[k]); if (v) { v.muted = !sound; k === i ? v.play().catch(() => {}) : v.pause(); } } $('[data-snd]', l).hidden = list[i].kind !== 'video';
  };
  t.scrollLeft = at * t.clientWidth; show(at); let w; t.onscroll = () => { clearTimeout(w); w = setTimeout(() => { const i = Math.round(t.scrollLeft / t.clientWidth); if (i !== cur && list[i]) show(i); }, 60); };
  const go = n => sl[cur + n]?.scrollIntoView({ behavior: 'smooth', inline: 'center' }), key = e => { if ($('#layers').lastChild !== l) return; if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1); if (e.key === 'Escape') l.shut(); }, size = () => { t.scrollLeft = cur * t.clientWidth; };
  addEventListener('keydown', key); addEventListener('resize', size);
  l.shut = () => { for (const k of [...live.keys()]) drop(k); removeEventListener('keydown', key); removeEventListener('resize', size); l.remove(); };
  l.onclick = async ev => {
    const b = ev.target.closest('button'); if (!b) return; if ('x' in b.dataset) l.shut(); if (b.dataset.go) go(+b.dataset.go);
    if ('snd' in b.dataset) { sound = !sound; b.innerHTML = ic(sound ? 'sound' : 'mute'); show(cur); } if ('fav' in b.dataset) { try { await acts.fav({ d: list[cur].id }); marks(); } catch (x) { fail('Das Herz wurde nicht gespeichert', x); } } if ('add' in b.dataset) chooser(list[cur].date);
    if ('e' in b.dataset) editor({ date: list[cur].date, entry: list[cur] }).catch(x => fail('Diese Aufnahme lässt sich nicht öffnen', x));
    if ('del' in b.dataset && await ask({ title: 'Diese Erinnerung löschen?', text: `${long(list[cur].date)}. Das lässt sich nicht rückgängig machen.`, ok: 'Endgültig löschen', danger: true })) { const d = list[cur].id; try { await S.data.delEntry(d); await reload(); } catch (x) { return fail('Löschen hat nicht geklappt', x); } forget(d); l.shut(); draw(true); toast('Gelöscht'); }
  };
}

// ---------- Film ----------
function selection() {
  const r = S.range, t = today(), years = albumYears(), year = r.year ?? years.find(y => [...S.entries.keys()].some(d => d.startsWith(y + '-'))) ?? years[0], month = r.month ?? +t.slice(5, 7);
  const [from, to] = r.kind === 'jahr' ? [iso(year, 1, 1), iso(year, 12, 31)] : r.kind === 'monat' ? [iso(year, month, 1), iso(year, month, daysIn(year, month))] : [r.from ?? sorted()[0]?.date ?? t, r.to ?? t], f = S.set.film;
  const auto = r.fav ? `Best of${r.kind === 'monat' ? ` ${MON[month - 1]}` : ''}${r.kind === 'frei' ? '' : ` ${year}`}` : r.kind === 'monat' ? `${MON[month - 1]} ${year}` : r.kind === 'jahr' ? `${S.set.appName} ${year}` : S.set.appName, items = sorted().filter(e => e.date >= from && e.date <= to && (!r.fav || e.fav)).map(e => ({ id: `${e.id}:${e.updated}`, key: e.id, kind: e.kind, load: e.load, size: e.size, thumb: e.thumb, date: e.date, note: e.note, start: e.start, seconds: e.seconds }));
  return { from, to, year, month, auto, items, music: S.music, settings: { ...DEFAULTS, photoSeconds: f.photoSeconds, transition: f.transition ? .4 : 0, blur: f.blur, showDate: f.showDate, showNotes: f.showNotes, intro: f.intro, cover: f.cover, showMonths: f.showMonths && r.kind !== 'monat', title: f.title.trim() || auto, subtitle: f.title.trim() ? auto : S.set.name, outro: f.outro, musicVolume: f.musicVolume, videoVolume: f.videoVolume, ...(f.hd ? {} : { bitrate: 3.5e6 }), ...(f.wide ? { width: f.hd ? 1920 : 1280, height: f.hd ? 1080 : 720 } : { width: f.hd ? 1080 : 720, height: f.hd ? 1920 : 1280 }) } };
}
function stopPreview() { S.preview?.stop(); S.preview = null; }
function preview() {
  const box = $('#reel'); if (S.preview) return stopPreview(); stopListen();
  box.innerHTML = `<canvas></canvas><progress max="1" value="0"></progress><button class="play" data-act="preview" aria-label="Vorschau beenden"></button>`; const bar = $('progress', box);
  S.preview = playPreview($('canvas', box), { ...selection(), onTime: (t, d) => { bar.value = t / d; }, onEnd: (ok, e) => { S.preview = null; if (S.tab === 'film' && box.isConnected) draw(true); if (e) fail('Die Vorschau konnte nicht starten', e); } });
}
async function makeFilm() {
  stopPreview(); stopListen(); const sel = selection(), ctl = new AbortController();
  const l = layer(`<div class="sheet"><h2>Dein Film entsteht</h2><p class="big">0 %</p><progress max="1" value="0" style="width:100%"></progress><p class="soft" id="eta" style="text-align:center;margin-top:12px">Wird vorbereitet …</p><p class="note">Bitte lass die App geöffnet und das Display an. Falls du unterbrochen wirst, geht es später an derselben Stelle weiter.</p><div class="stack"><button class="btn" data-stop>Anhalten</button></div></div>`, 'layer', 'Film erstellen');
  $('[data-stop]', l).onclick = () => { ctl.abort(); $('#eta', l).textContent = 'Wird angehalten …'; };
  let lock; const wake = async () => { try { if (!document.hidden) lock = await navigator.wakeLock?.request('screen'); } catch { /* nicht überall erlaubt */ } }; wake(); document.addEventListener('visibilitychange', wake);
  let t0, f0 = 0, last = Date.now(); const slow = setInterval(() => { if (Date.now() - last > 15000 && !ctl.signal.aborted) $('#eta', l).textContent = 'Dieser Abschnitt dauert länger als üblich …'; }, 3000); S.open = true; await S.data.setMeta('open', true);
  try {
    const { blob, stats } = await exportFilm({ ...sel, signal: ctl.signal, onProgress: p => {
      if (p.phase === 'test') return void ($('#eta', l).textContent = 'Dein Gerät wird kurz geprüft …'); last = Date.now(); const x = p.phase === 'bild' ? .95 * p.done / p.total : .95 + .05 * p.done / p.total; $('.big', l).textContent = `${Math.floor(x * 100)} %`; $('progress', l).value = x;
      if (p.phase === 'ton') return void ($('#eta', l).textContent = 'Musik und Ton werden hinzugefügt …'); if (!t0) { t0 = performance.now(); f0 = p.done; } const n = p.done - f0, s = (performance.now() - t0) / 1e3;
      if (n > 60 && !ctl.signal.aborted) { const rest = s / n * (p.total - p.done); $('#eta', l).textContent = rest < 60 ? 'Noch weniger als eine Minute' : `Noch etwa ${Math.ceil(rest / 60)} Minuten`; }
    } });
    l.remove(); result(blob, stats, sel);
  } catch (e) { l.remove(); draw(true); if (e.name === 'AbortError') toast('Angehalten. Du kannst später weitermachen.'); else trouble(e, sel); }
  finally { clearInterval(slow); document.removeEventListener('visibilitychange', wake); lock?.release?.().catch(() => {}); }
}
// Bericht zum Abfotografieren. Enthält nur technische Angaben, keine Namen oder Aufnahmen.
const device = () => `${/iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 ? 'iPad' : /iPhone/.test(navigator.userAgent) ? 'iPhone' : 'Gerät'}, Version ${(navigator.userAgent.match(/Version\/([\d.]+)/) ?? navigator.userAgent.match(/OS ([\d_]+)/))?.[1]?.replace(/_/g, '.') ?? 'unbekannt'}${/Safari\//.test(navigator.userAgent) ? ', Safari' : ', in einer App'}, Bild ${screen.width}×${screen.height}`;
function trouble(e, sel) {
  console.error(e); const text = e.name === 'QuotaExceededError' ? 'Auf dem Gerät ist nicht genug Speicherplatz frei.' : e.message ?? String(e);
  const l = layer(`<div class="sheet"><h2>Der Film wurde nicht fertig</h2><p style="margin-top:8px">${esc(text)}</p><p class="soft small" style="margin-top:6px">Deine Erinnerungen sind unverändert. Mach bitte ein Bildschirmfoto von diesem Fenster und schick es in den Chat, dann finde ich die Ursache.</p><div class="note report">Fassung ${VERSION}, ${esc(device())}\nSchritt: ${esc(e.stage ?? 'Start')}\n${sel.items.length} Aufnahmen, ${Math.min(sel.settings.width, sel.settings.height)}p ${sel.settings.width > sel.settings.height ? 'quer' : 'hoch'}, ${S.music.length} Musiktitel\n${(e.report ?? []).slice(-14).map(esc).join('\n')}</div><div class="stack"><button class="btn main" data-r>Noch einmal versuchen</button>${S.set.film.hd ? '<button class="btn" data-q>Mit 720p versuchen</button>' : ''}<button class="btn plain" data-x>Schließen</button></div></div>`, 'layer', 'Fehlerbericht');
  l.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; l.remove(); if ('q' in b.dataset) { S.set.film.hd = false; await saveSet(); draw(true); } if (!('x' in b.dataset)) makeFilm(); };
}
function result(blob, st, sel) {
  const url = URL.createObjectURL(blob), name = `${sel.settings.title.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'Mein Film'}.mp4`; let saved = false;
  const l = layer(`<div class="sheet result"><div class="bar"><h2>Dein Film ist fertig</h2><button class="round" data-x aria-label="Schließen">${ic('x')}</button></div><video src="${url}" controls playsinline></video><p class="soft small" style="margin-top:10px">${mins(st.duration)} Minuten, ${mb(blob.size)}, in ${mins(st.totalMs / 1e3)} Minuten erstellt${st.retries ? `, ${st.retries} ${st.retries === 1 ? 'Abschnitt' : 'Abschnitte'} wiederholt` : ''}${st.reduced ? '. Full HD war auf diesem Gerät nicht möglich, deshalb ist der Film in 720p.' : ''}</p>${st.skipped.length ? `<p class="note">${st.skipped.length} ${st.skipped.length === 1 ? 'Aufnahme konnte' : 'Aufnahmen konnten'} nicht gelesen werden und ${st.skipped.length === 1 ? 'erscheint' : 'erscheinen'} nur als Standbild: ${st.skipped.map(s => long(s.slice(0, 10))).join(', ')}</p>` : ''}<div class="stack"><button class="btn main" data-s>${ic('share')}Sichern oder teilen</button></div></div>`, 'layer', 'Fertiger Film');
  $('[data-s]', l).onclick = async () => { try { if (await deliver(blob, name)) saved = true; } catch (e) { fail('Der Film wurde nicht gesichert', e); } };
  $('[data-x]', l).onclick = async () => { if (!saved && !await ask({ title: 'Ohne Sichern schließen?', text: 'Der fertige Film wird dann verworfen. Deine Erinnerungen bleiben erhalten.', ok: 'Schließen', no: 'Zurück' })) return; l.remove(); URL.revokeObjectURL(url); S.open = false; await S.data.setMeta('open', false).catch(() => {}); clearWork().catch(() => {}); draw(true); };
}
// ---------- Fotobuch ----------
function bookSheet() {
  stopPreview(); stopListen(); const sel = selection(), n = planBook(sel.items).length + 1, o = S.set.book, sw = (k, t) => `<label class="row"><span>${t}</span><input class="sw" type="checkbox" data-b="${k}" ${o[k] ? 'checked' : ''}></label>`;
  const l = layer(`<div class="sheet"><div class="bar"><h2>Fotobuch als PDF</h2><button class="round" data-x aria-label="Schließen">${ic('x')}</button></div><p>${esc(sel.settings.title)}: ${count(sel.items.length)} auf ${n} Seiten in DIN A4.</p><p class="soft small" style="margin-top:6px">Zeitraum, „Best of“ und Titel übernimmt das Buch aus „Mein Film“. Videos erscheinen als Standbild.</p><div class="card list">${sw('dates', 'Datum zeigen')}${sw('notes', 'Kommentare zeigen')}</div><div class="stack"><button class="btn main" data-go>${ic('book')}Fotobuch erstellen</button></div></div>`, 'layer', 'Fotobuch');
  l.onchange = e => { const k = e.target.dataset.b; if (k) { o[k] = e.target.checked; saveSet().catch(x => fail('Die Einstellung wurde nicht gespeichert', x)); } };
  l.onclick = e => { if (e.target === l || e.target.closest('[data-x]')) l.remove(); if (e.target.closest('[data-go]')) { l.remove(); printBook(sel); } };
}
async function printBook(sel) {
  const ctl = new AbortController(), l = layer(`<div class="sheet"><h2>Dein Fotobuch entsteht</h2><p class="big">0 %</p><progress max="1" value="0" style="width:100%"></progress><p class="soft small" style="margin-top:14px;text-align:center">Bitte lass die App geöffnet.</p><div class="stack"><button class="btn" data-stop>Abbrechen</button></div></div>`, 'layer', 'Fotobuch wird erstellt'); $('[data-stop]', l).onclick = () => ctl.abort();
  let lock, r; try { lock = await navigator.wakeLock?.request('screen'); } catch { /* nicht überall erlaubt */ }
  try { r = await makeBook({ items: sel.items, cover: introClip(sel.items, { ...sel.settings, intro: 'foto' })?.picks[0], title: sel.settings.title, subtitle: sel.settings.subtitle, notes: S.set.book.notes, dates: S.set.book.dates, signal: ctl.signal, onProgress: (i, n) => { $('.big', l).textContent = `${Math.floor(i / n * 100)} %`; $('progress', l).value = i / n; } }); }
  catch (e) { l.remove(); return e.name === 'AbortError' ? toast('Abgebrochen.') : fail('Das Fotobuch wurde nicht fertig', e); } finally { lock?.release?.().catch(() => {}); } l.remove();
  const name = `${sel.settings.title.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'Mein Jahr'} Fotobuch.pdf`, d = layer(`<div class="sheet"><div class="bar"><h2>Dein Fotobuch ist fertig</h2><button class="round" data-x aria-label="Schließen">${ic('x')}</button></div><p>${r.pages} Seiten, ${mb(r.blob.size)}.</p>${r.skipped.length ? `<p class="note">Nicht in voller Qualität lesbar: ${names([...new Set(r.skipped)])}</p>` : ''}<div class="stack"><button class="btn main" data-s>${ic('share')}Sichern oder drucken</button></div></div>`, 'layer', 'Fertiges Fotobuch');
  $('[data-s]', d).onclick = () => deliver(r.blob, name).catch(e => fail('Das Fotobuch wurde nicht gesichert', e)); $('[data-x]', d).onclick = () => d.remove();
}
let player; function stopListen() { if (player) { player.pause(); URL.revokeObjectURL(player.src); player = null; $$('[data-act=listen]').forEach(b => { b.innerHTML = ic('play'); }); } }
const TUNES = [['morgenlicht', 'Morgenlicht', 'Klavier, warm und ruhig'], ['sommerabend', 'Sommerabend', 'Gezupfte Gitarre'], ['spieluhr', 'Spieluhr', 'Zart und verträumt'], ['wellen', 'Wellen', 'Sanfte Klangflächen mit Klavier'], ['schneeflocken', 'Schneeflocken', 'Helle Glocken, sehr leise']];
async function addTune(key, data = S.data, pos = (S.music.at(-1)?.pos ?? 0) + 1) {
  const r = await fetch(`musik/${key}.mp3`); if (!r.ok) throw new Error('Die Melodie konnte nicht geladen werden. Bist du mit dem Internet verbunden?');
  const blob = new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' }), a = new Audio(), url = URL.createObjectURL(blob);
  const duration = await new Promise(res => { a.onloadedmetadata = () => res(a.duration); a.onerror = () => res(60); setTimeout(() => res(60), 6000); a.src = url; }); URL.revokeObjectURL(url);
  await data.putMusic({ id: 'melodie-' + key, name: TUNES.find(t => t[0] === key)[1], duration, pos, blob });
}
function musicSheet() {
  stopListen(); stopPreview(); const has = k => S.music.some(m => m.id === 'melodie-' + k); let a, on;
  const l = layer(`<div class="sheet"><div class="bar"><h2>Musik hinzufügen</h2><button class="round" data-x aria-label="Schließen">${ic('x')}</button></div><div class="card">${TUNES.map(([k, n, t]) => `<div class="row">${ic('note')}<span>${n}<small>${t}</small></span><button class="round" style="box-shadow:none" data-p="${k}" aria-label="${n} anhören">${ic('play')}</button><button class="btn" style="width:auto;min-height:44px;font-size:15px" data-a="${k}" ${has(k) ? 'disabled' : ''}>${has(k) ? 'Dabei' : 'Nehmen'}</button></div>`).join('')}</div><div class="stack"><button class="btn main" data-f>${ic('down')}Eigene Musikdatei wählen</button></div><p class="soft small" style="margin-top:12px">Geeignet sind MP3, M4A und WAV aus der Dateien-App. Lieder aus Spotify oder Apple Music sind geschützt und lassen sich nicht einfügen.</p></div>`, 'layer', 'Musik hinzufügen');
  const quiet = () => { a?.pause(); a = on = null; $$('[data-p]', l).forEach(b => { b.innerHTML = ic('play'); }); };
  l.onclick = async e => {
    const b = e.target.closest('button'), d = b?.dataset ?? {}; if (e.target === l || 'x' in d) { quiet(); return l.remove(); }
    if (d.p) { const was = on; quiet(); if (was !== d.p) { on = d.p; a = new Audio(`musik/${d.p}.mp3`); a.onended = quiet; b.innerHTML = ic('x'); a.play().catch(x => { quiet(); fail('Die Melodie lässt sich nicht abspielen', x); }); } }
    if (d.a) { b.disabled = true; try { await addTune(d.a); await reload(); b.textContent = 'Dabei'; draw(true); } catch (x) { b.disabled = false; fail('Melodie nicht hinzugefügt', x); } }
    if ('f' in d) { quiet(); l.remove(); const i = $('#pick-music'); i.value = ''; i.click(); }
  };
}
async function listen(id, b) { const on = player?.id === id; stopListen(); stopPreview(); if (on) return; const a = player = new Audio(); a.id = id; a.src = URL.createObjectURL(await S.music.find(m => m.id === id).load()); if (player !== a) return; player.onended = stopListen; player.play().then(() => { b.innerHTML = ic('x'); }).catch(e => { stopListen(); fail('Dieses Lied lässt sich nicht abspielen', e); }); }
$('#pick-music').addEventListener('change', async e => {
  for (const f of [...e.target.files]) { try { const url = URL.createObjectURL(f), a = new Audio(); const duration = await new Promise((res, rej) => { a.onloadedmetadata = () => res(a.duration); a.onerror = () => rej(new Error(`„${f.name}“ kann hier nicht gelesen werden. Gekaufte oder gestreamte Titel aus Apple Music sind geschützt.`)); setTimeout(() => rej(new Error(`„${f.name}“ konnte nicht geladen werden.`)), 15000); a.src = url; }); URL.revokeObjectURL(url);
    await S.data.putMusic({ id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`, name: f.name.replace(/\.\w+$/, ''), duration, pos: (S.music.at(-1)?.pos ?? 0) + 1, blob: f }); await reload(); } catch (x) { await fail('Musik nicht hinzugefügt', x); } } draw(true);
});

// ---------- Sicherung ----------
const names = list => list.map(x => /^\d{4}-\d\d-\d\d(~\d)?$/.test(x) ? long(x.slice(0, 10)) : `„${x}“`).join(', '), count = n => `${n} ${n === 1 ? 'Erinnerung' : 'Erinnerungen'}`;
$('#pick-backup').addEventListener('change', async e => {
  const fs = [...e.target.files]; if (!fs.length) return; let b = busy('Backup wird geprüft'), done = 0, neu = [];
  try {
    const all = []; for (const [k, f] of fs.entries()) all.push(await readBackup(f, (i, n) => b.set((k + i / n) / fs.length))); b.end();
    const days = new Map(), key = x => x.created ?? x.id, songs = new Map(); let set = {}; all.sort((x, y) => (x.created ?? '') < (y.created ?? '') ? -1 : 1);
    for (const r of all) { for (const x of r.entries) if (!((days.get(key(x))?.updated ?? 0) > (x.updated ?? 0))) days.set(key(x), x); for (const m of r.music) songs.set(m.id, m); set = r.settings; }
    const empty = !S.entries.size, lost = [...new Set(all.flatMap(r => r.broken))].filter(x => ![...days.values()].some(e => e.id === x)), mus = [...songs.values()].filter(x => !S.music.some(m => m.id === x.id)); // Schon vorhanden ist, was denselben Entstehungszeitpunkt hat. Ältere Erinnerungen ohne diese Angabe erkennt man am Schlüssel.
    const made = new Set([...S.entries.values()].map(e => e.created).filter(Boolean)), used = new Set(S.entries.keys()), crowded = new Set(); neu = [];
    for (const x of [...days.values()].sort(order)) {
      const here = S.entries.get(x.id); if (x.created && made.has(x.created) || here && !(here.created && x.created)) continue;
      const id = freeId(x.date, k => used.has(k)); if (id) { used.add(id); neu.push({ ...x, id }); } else crowded.add(x.date);
    }
    const gaps = [...new Set(all.map(r => r.created))].map(c => { const g = all.filter(r => r.created === c), have = new Set(g.map(r => r.part)); return Array.from({ length: g[0].parts }, (_, i) => i + 1).filter(i => !have.has(i)); }).flat();
    const text = `${count(days.size)} gefunden, ${neu.length} davon fehlen hier und werden ergänzt. Vorhandene Erinnerungen bleiben unverändert.${crowded.size ? ` Kein Platz mehr, weil es dort schon drei gibt: ${names([...crowded])}.` : ''}${gaps.length ? ` Achtung: Zu diesem Backup ${gaps.length === 1 ? 'fehlt noch' : 'fehlen noch'} Teil ${gaps.join(', ')}. Du kannst alle Teile zusammen auswählen oder den Rest später einlesen.` : ''}${lost.length ? ` Beschädigt und deshalb ausgelassen: ${names(lost)}.` : ''}`;
    if (!neu.length && !mus.length && lost.length) throw new Error(`Das Backup ist beschädigt. Nicht lesbar: ${names(lost)}. Es wurde nichts verändert.`);
    if (!await ask({ title: 'Backup einlesen?', text, ok: 'Ergänzen' })) return;
    b = busy('Backup wird eingelesen');
    for (const x of neu) { x.thumb ??= x.kind === 'photo' ? await photoThumb(x.blob) : await openVideo(x.blob).then(async v => { try { return await v.thumb(x.start ?? 0); } finally { v.close(); } }); await S.data.putEntry(x); b.set(++done / neu.length); }
    for (const x of mus) await S.data.putMusic(x);
    if (empty || !S.set.name) await S.data.setMeta('settings', { ...S.set, ...set, name: S.set.name || set.name || '' });
    b.end(); await load(); draw(); toast(`${count(done)} ergänzt`);
  } catch (x) {
    b.end(); if (done) await load().then(() => draw()).catch(() => {});   // Bereits Ergänztes sofort zeigen
    console.error(x); fail('Backup nicht vollständig eingelesen', new Error(`${done ? `${done} von ${neu.length} Erinnerungen wurden ergänzt. Lies das Backup später noch einmal ein, der Rest kommt dann dazu. ` : ''}${words(x)}`));
  }
});
async function backup() {
  if (!S.entries.size) return toast('Es gibt noch keine Erinnerungen zum Sichern.');
  const plan = planBackup(sorted(), S.music), parts = plan.length, created = new Date().toISOString(), day = toIso(new Date()), broken = [];
  for (const [i, p] of plan.entries()) {
    const which = parts > 1 ? `Teil ${i + 1} von ${parts}` : '', b = busy(which ? `Backup, ${which}` : 'Backup wird erstellt'); let r;
    try { r = await makeBackup({ ...p, settings: S.set, created, part: i + 1, parts }, (k, n) => b.set(k / n)); } catch (e) { b.end(); return fail('Backup nicht erstellt', e); } b.end(); broken.push(...r.broken);
    // Ein eigener Fingertipp ist nötig, damit iOS das Teilen-Menü öffnet.
    let ok = false; if (await ask({ title: which ? `${which} ist bereit` : 'Backup ist bereit', text: `${count(p.entries.length - r.broken.filter(x => p.entries.some(e => e.id === x)).length)}, ${mb(r.zip.size)}. Wähle gleich „In Dateien sichern“.${which ? ' Du brauchst alle Teile.' : ''}`, ok: 'In Dateien sichern' })) {
      try { ok = await deliver(r.zip, `Mein-Jahr-Backup-${day}${which ? `-Teil-${i + 1}-von-${parts}` : ''}.zip`); } catch (e) { return fail('Backup nicht gesichert', e); }
      if (ok === null) ok = await ask({ title: 'Ist die Datei angekommen?', text: 'Das Teilen-Menü ließ sich nicht öffnen. Schau bitte in der Dateien-App nach, ob das Backup dort liegt.', ok: 'Ja, sie ist da', no: 'Nein' });
    }
    if (!ok) return toast(parts > 1 ? 'Das Backup ist noch nicht vollständig.' : 'Es wurde kein Backup gesichert.');
  }
  S.lastBackup = day; await S.data.setMeta('backup', day); draw(true);
  if (broken.length) await ask({ title: 'Nicht alles ließ sich sichern', text: `Diese Aufnahmen sind auf dem Gerät nicht mehr lesbar und fehlen im Backup: ${names(broken)}. Alles andere ist gesichert.`, ok: 'Verstanden', no: '' });
}
async function start() { await load(); S.lastBackup = await S.data.getMeta('backup'); S.open = await S.data.getMeta('open'); if (!S.open) clearWork().catch(() => {}); S.tab = 'heute'; draw(); if (!await S.data.getMeta('welcomed')) welcome(); }
function welcome() {
  const l = layer(`<div>${ICON}<h1>Mein Jahr</h1><p class="soft" style="margin-top:12px">Jeden Tag ein kleiner Moment.<br>Am Ende des Jahres dein eigener Film.</p>${!PREVIEW && IOS && !INSTALLED ? `<div class="install"><b>Zuerst auf den Home-Bildschirm</b>${STEPS}</div><button class="btn plain" style="margin-top:10px" data-here>Hier nur ausprobieren</button>` : ''}<form ${!PREVIEW && IOS && !INSTALLED ? 'hidden' : ''}><label>Wie heißt du?<input class="field" id="wname" maxlength="30" autocomplete="given-name" placeholder="Dein Name" style="margin-top:6px"></label><button class="btn main">Los geht’s</button></form></div>`, 'welcome', 'Willkommen');
  const here = $('[data-here]', l); if (here) here.onclick = () => { here.remove(); $('.install', l).remove(); $('form', l).hidden = false; };
  $('form', l).onsubmit = async e => { e.preventDefault(); S.set.name = $('#wname', l).value.trim(); await saveSet(); await S.data.setMeta('welcomed', true); l.remove(); draw(); addTune('morgenlicht').then(reload).catch(() => {}); };
}

// ---------- PIN ----------
function pad(title, cancel, verify) {
  return new Promise(res => {
    const l = document.createElement('div'); l.className = 'lock'; l.setAttribute('role', 'dialog'); l.setAttribute('aria-label', title); let v = '', busy = false;
    l.innerHTML = `${ICON}<h2>${title}</h2><p class="soft small" aria-live="polite"></p><div class="dots">${'<i></i>'.repeat(4)}</div><div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join('')}<button class="no" data-c>${cancel ? 'Abbrechen' : 'Vergessen?'}</button><button data-n="0">0</button><button class="no" data-b aria-label="Löschen">${ic('left')}</button></div>`;
    $('#layers').after(l); const say = t => { $('p', l).textContent = t; }, show = () => $$('.dots i', l).forEach((d, i) => d.classList.toggle('on', i < v.length)), end = x => { l.remove(); res(x); };
    l.onclick = async e => {
      const b = e.target.closest('button'); if (!b || (busy && !('c' in b.dataset))) return;
      if ('c' in b.dataset) { if (cancel) return end(null); const c = await codeSheet(); if (c) end('code'); return; }
      if ('b' in b.dataset) v = v.slice(0, -1); else if (v.length < 4) v += b.dataset.n; show(); if (v.length < 4) return;
      if (!verify) return setTimeout(() => end(v), 120);
      busy = true; const r = await pin.check(v); if (r.ok) return end(v); v = ''; show(); say(r.wait ? `Zu viele Versuche. Bitte warte ${r.wait} Sekunden.` : 'Das war nicht richtig.'); setTimeout(() => { busy = false; if (r.wait) say(''); }, (r.wait ?? 0) * 1000);
    };
  });
}
const unlock = (t, cancel) => pad(t, cancel, true);
const codeSheet = () => new Promise(res => {
  const l = layer(`<form class="sheet"><h2>Ersatzcode eingeben</h2><p class="soft" style="margin-top:8px">Du hast ihn beim Einrichten der PIN notiert. Danach ist die PIN ausgeschaltet.</p><input class="field" style="margin-top:14px" autocapitalize="characters" autocomplete="off" aria-label="Ersatzcode"><div class="stack"><button class="btn main">Entsperren</button><button type="button" class="btn">Zurück</button></div></form>`, 'layer', 'Ersatzcode'); l.style.zIndex = 9; document.body.append(l);
  $('button[type=button]', l).onclick = () => { l.remove(); res(false); }; $('form', l).onsubmit = async e => { e.preventDefault(); if (await pin.checkCode($('input', l).value)) { pin.clear(); S.pin = false; l.remove(); res(true); } else toast('Der Code stimmt nicht.'); };
});
let away = 0, locking = false;
async function lock() { if (!pin.exists() || locking) return; locking = true; await unlock('Gib deine PIN ein'); locking = false; if (S.tab === 'mehr' && S.data) draw(true); }
document.addEventListener('visibilitychange', () => { if (document.hidden) away = Date.now(); else if (away && Date.now() - away > 90000) lock(); });

// ---------- Offline und Aktualisierung ----------
if (!PREVIEW && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(reg => {
  // Erst fragen, wenn nichts offen ist: Ein Neustart würde eine begonnene Notiz oder einen laufenden Film unterbrechen.
  let offered = false; const idle = () => new Promise(r => { const t = () => !S.data || $('#layers').firstChild || $('.lock') || S.preview ? setTimeout(t, 700) : r(); t(); });
  const offer = async w => { if (!w || !navigator.serviceWorker.controller || offered) return; offered = true; await idle();
    if (w.state !== 'installed') { offered = false; return; }   // beim allerersten Start ist die Fassung schon aktiv, dann gibt es nichts zu aktualisieren
    ask({ title: 'Neue Fassung verfügbar', text: 'Die App wird kurz neu geladen. Deine Erinnerungen bleiben erhalten.', ok: 'Jetzt aktualisieren', no: 'Später' }).then(y => { if (y) { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); w.postMessage('aktualisieren'); } }); };
  if (reg.waiting) offer(reg.waiting); reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); }); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
}).catch(e => console.warn(e));

// ---------- Bedienung ----------
const acts = {
  tab: d => { S.tab = d.k; draw(); }, add: d => pick(d.src, today()), book: bookSheet, wide: async d => { S.set.film.wide = !!d.k; draw(true); await saveSet(); }, favs: d => { S.range.fav = !!d.k; draw(true); },
  fav: async d => { const e = S.entries.get(d.d); if (!e) return; const fav = !e.fav; await S.data.patchEntry(e.id, { fav }); e.fav = fav; draw(true); toast(fav ? 'Zu deinen Lieblingsmomenten hinzugefügt' : 'Kein Lieblingsmoment mehr'); }, view: d => viewer(d.d), fill: d => chooser(d.d), month: d => shift(+d.n), jump, preview, export: makeFilm,
  range: d => { S.range = { ...S.range, kind: d.k }; draw(true); }, 'music-add': musicSheet, cover: coverSheet, intro: async d => { S.set.film.intro = d.k; draw(true); await saveSet(); }, listen: (d, b) => listen(d.id, b),
  'music-up': async d => { const i = S.music.findIndex(m => m.id === d.id); [S.music[i - 1], S.music[i]] = [S.music[i], S.music[i - 1]]; S.music.forEach((m, k) => { m.pos = k + 1; }); await S.data.sortMusic(S.music.map(({ load, ...m }) => m)); draw(true); },
  'music-del': async d => { const m = S.music.find(x => x.id === d.id); if (await ask({ title: 'Musik entfernen?', text: `„${m.name}“ wird aus der App entfernt. Die Originaldatei bleibt erhalten.`, ok: 'Entfernen', danger: true })) { await S.data.delMusic(d.id); S.music = S.music.filter(x => x !== m); draw(true); } },
  remind: async () => { try { if (await deliver(new Blob([reminderFile(S.set.time, S.set.appName)], { type: 'text/calendar' }), 'Mein-Jahr-Erinnerung.ics')) toast('Öffne die Datei und tippe auf „Alle hinzufügen“.'); } catch (e) { fail('Erinnerung nicht erstellt', e); } },
  backup, restore: () => { const i = $('#pick-backup'); i.value = ''; i.click(); },
  wipe: async () => { if (await ask({ title: 'Wirklich alles löschen?', text: `${S.entries.size} Erinnerungen und deine Musik werden von diesem Gerät entfernt.`, ok: 'Weiter', danger: true }) && await ask({ title: 'Hast du ein Backup?', text: 'Ohne Backup sind die Erinnerungen danach verloren.', ok: 'Endgültig löschen', danger: true })) { await S.data.clear(); await clearWork(); await start(); } },
  install: () => ask({ title: 'Auf den Home-Bildschirm', text: 'Tippe in Safari auf das Teilen-Symbol, dann auf „Zum Home-Bildschirm“ und „Hinzufügen“. Deine bisherigen Erinnerungen ziehen nicht automatisch um: Erstelle vorher ein Backup und lies es in der neuen App ein.', ok: 'Verstanden', no: '' }),
  pin: async () => {
    if (S.pin) { if (await unlock('Gib deine PIN ein', true)) { pin.clear(); S.pin = false; draw(true); toast('Die PIN ist ausgeschaltet.'); } return; }
    const a = await pad('Wähle eine PIN', true); if (!a) return; const b = await pad('Gib sie noch einmal ein', true); if (!b) return; if (a !== b) return fail('Die PINs sind verschieden', new Error('Bitte versuche es noch einmal.'));
    const code = await pin.set(a); S.pin = true; draw(true);
    const l = layer(`<div class="sheet"><h2>Dein Ersatzcode</h2><p class="soft" style="margin-top:8px">Falls du die PIN vergisst, kommst du nur mit diesem Code wieder hinein. Mach ein Bildschirmfoto oder schreib ihn auf.</p><p class="code">${code}</p><p class="soft small">Die PIN hält neugierige Blicke ab. Die Aufnahmen selbst werden dadurch nicht verschlüsselt.</p><div class="stack"><button class="btn main">Ich habe ihn notiert</button></div></div>`, 'layer', 'Ersatzcode'); $('.btn', l).onclick = () => l.remove();
  },
  check: async () => { toast('Dein Gerät wird geprüft …'); const s = await support({ ...DEFAULTS }), ok = s.enc && s.aac; ask({ title: ok ? 'Der Filmexport sollte hier funktionieren' : 'Der Filmexport ist hier nicht möglich', text: `${device()}. Video: ${s.enc ? `ja, ${s.enc.width}p` : 'nein'}. Ton: ${s.aacBuiltIn ? 'ja' : s.aac ? 'ja, mit Ersatzverfahren' : 'nein'}. Speichern auf dem Gerät: ${s.storage === 'device' ? 'ja' : 'nein'}. Technische Angaben: ${s.log.join(' | ')}`, ok: 'Schließen', no: '' }); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) Promise.resolve(acts[b.dataset.act](b.dataset, b)).catch(x => fail('Das hat leider nicht geklappt', x)); });
$('#main').addEventListener('input', e => { const i = e.target; if (i.type === 'range') { const o = $('output', i.closest('label')); o.textContent = +i.value || i.dataset.film === 'musicVolume' ? `${Math.round(i.value * 100)} %` : 'Aus'; } });
// Solange ein Feld oder die Datumsauswahl offen ist, wird die Seite nicht neu aufgebaut. Sonst schließt iOS Tastatur und Auswahl.
const typing = i => !!i && $('#main').contains(i) && i.matches('input:not([type=checkbox]):not([type=range])'); let dirty = false, pushing;
const settle = () => { if (!dirty || S.preview || typing(document.activeElement)) return; dirty = false; draw(true); }, lazy = () => { dirty = true; setTimeout(settle, 300); };
$('#main').addEventListener('focusout', () => setTimeout(settle, 300));
$('#main').addEventListener('change', async e => {
  const i = e.target, { film, set, range } = i.dataset; try { if (film) { S.set.film[film] = i.type === 'checkbox' ? i.checked : film === 'hd' ? !!i.value : ['photoSeconds', 'musicVolume', 'videoVolume'].includes(film) ? +i.value : i.value; await saveSet(); typing(i) ? lazy() : draw(true); }
  if (range) { if (!i.value) return lazy(); S.range[range] = ['year', 'month'].includes(range) ? +i.value : i.value; if (S.range.from && S.range.to && S.range.from > S.range.to) [S.range.from, S.range.to] = [S.range.to, S.range.from]; typing(i) ? lazy() : draw(true); }
  if (set) { if (i.type === 'checkbox') S.set[set] = i.checked; else { if (!i.value.trim() && set !== 'name') return lazy(); S.set[set] = i.value.trim(); } await saveSet(); look(); typing(i) ? lazy() : draw(true); if (set === 'time' && S.push) { clearTimeout(pushing); pushing = setTimeout(() => push.update(S.set.time).catch(x => fail('Die Uhrzeit der Mitteilung wurde nicht geändert', x)), 2000); } }
  } catch (x) { return fail('Die Einstellung wurde nicht gespeichert', x); }
  if (i.id === 'push') { i.disabled = true; try { if (i.checked) { await push.on(S.set.time); S.push = true; toast(`Du wirst täglich um ${S.set.time} Uhr erinnert.`); } else { await push.off(); S.push = false; toast('Mitteilungen sind aus.'); } } catch (x) { S.push = await push.active(); fail('Die Mitteilung wurde nicht geändert', x); } draw(true); }
});
let shown = ''; document.addEventListener('visibilitychange', () => { if (document.hidden) { stopPreview(); stopListen(); } else newDay(); });
// Neuer Tag, auch wenn die App über Mitternacht offen bleibt
function newDay() { if (S.data && !document.hidden && shown !== today() && ['heute', 'kalender'].includes(S.tab) && !$('#layers').firstChild) { shown = today(); draw(true); } }
setInterval(newDay, 20000);

(async () => {
  S.pin = pin.exists(); if (S.pin) await lock(); S.push = !PREVIEW && PUSH_URL ? await push.active().catch(() => false) : false;
  // Frühere Fassungen hatten eine Demo mit eigener Datenbank. Ihre Reste werden entfernt, eigene Erinnerungen liegen woanders.
  try { delete localStorage.mjDemo; indexedDB.deleteDatabase('meinjahr-demo'); } catch { /* egal */ }
  try { await start(); shown = today(); }
  catch (e) { fail('Der Speicher auf diesem Gerät ist nicht erreichbar', new Error('Bitte öffne die Vorschau nicht im privaten Modus. ' + (e?.message ?? ''))); }
})();
