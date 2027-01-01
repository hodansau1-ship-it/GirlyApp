import { freeId, MAX } from './db.js';
import { exportFilm, playPreview, buildTimeline, introClip, clearWork, support, DEFAULTS } from './engine.js';
import { photoThumb, openVideo } from './media.js';
import { planBook, makeBook } from './book.js';
import { reminderFile } from './termine.js';
import { PUSH_URL, VERSION } from '../../config.js';
import * as push from './push.js';
import { $, $$, esc, ic, PREVIEW, IOS, INSTALLED, MON, z, iso, toIso, parts, utc, add, daysIn, long, wday, mins, mb, toast, layer, ask, fail, deliver, today, names, count, device } from '../../kern/ui.js';
import { G, jahrDaten } from '../../kern/allgemein.js';
import { einstellungen, hinweis, sichern } from '../../kern/start.js';

const PRE = { name: '', appName: 'Mein Jahr', start: '2027-01-01', scheme: 'creme', mode: 'auto', time: '20:00', recall: true, book: { notes: true, dates: true }, film: { wide: false, photoSeconds: 2, transition: true, blur: true, showDate: true, showNotes: true, showMonths: true, intro: 'rueckblick', cover: '', title: '', outro: 'Bis zum nächsten Jahr', musicVolume: .8, videoVolume: .5, hd: true } };
const S = { tab: 'heute', data: null, set: null, entries: new Map(), days: new Map(), music: [], urls: new Map(), y: {}, mehr: false, cal: null, range: { kind: 'jahr' }, preview: null };
// Innerhalb eines Tages in der Reihenfolge, in der die Aufnahmen dazukamen
const order = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.created ?? 0) - (b.created ?? 0) || (a.id < b.id ? -1 : 1), sorted = () => [...S.entries.values()].sort(order);

// ---------- Daten ----------
async function load() {
  S.data = await jahrDaten(); const st = await S.data.getMeta('settings') ?? {};
  S.set = { ...PRE, ...st, film: { ...PRE.film, ...st.film }, book: { ...PRE.book, ...st.book }, name: G.name, scheme: G.scheme, mode: G.mode };   // Name und Farben gelten für alle Apps
  await reload();
  S.urls.forEach(u => URL.revokeObjectURL(u)); S.urls.clear(); S.cal = null; S.range = { kind: 'jahr' };
}
// `load` holt die eigentliche Aufnahme erst dann, wenn sie gebraucht wird.
async function reload() { const d = S.data; S.entries = new Map((await d.entries()).map(e => [e.id, { ...e, load: () => d.media(e.id, e.type) }])); S.days = new Map(); for (const e of sorted()) S.days.has(e.date) ? S.days.get(e.date).push(e) : S.days.set(e.date, [e]); S.music = (await d.music()).map(m => ({ ...m, load: () => d.media('musik:' + m.id, m.type) })); }
const saveSet = () => S.data.setMeta('settings', S.set);
const thumb = e => { if (!S.urls.has(e.id)) S.urls.set(e.id, URL.createObjectURL(e.thumb)); return S.urls.get(e.id); };
const forget = d => { if (S.urls.has(d)) { URL.revokeObjectURL(S.urls.get(d)); S.urls.delete(d); } };
function yearStats() {
  const t = today(), y = +t.slice(0, 4), from = S.set.start > iso(y, 1, 1) && S.set.start <= iso(y, 12, 31) ? S.set.start : iso(y, 1, 1);
  let run = 0, d = S.days.has(t) ? t : add(t, -1); while (S.days.has(d)) { run++; d = add(d, -1); }
  const have = [...S.days.keys()].filter(d => d.startsWith(y + '-')), first = have[0] < from ? iso(y, 1, 1) : from;
  return { y, have: have.length, total: utc(iso(y, 12, 31)) - utc(first) + 1, run, left: utc(iso(y, 12, 31)) - utc(t) };
}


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
    ${recall()}${hinweis(S.entries.size)}<section class="card prog"><div class="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54"/>${s.have ? `<circle class="v" cx="60" cy="60" r="54" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - Math.min(1, s.have / s.total))}"/>` : ''}</svg><div><b>${s.have}</b><span class="soft small">von ${s.total}<br>Tagen</span></div></div>
    <div class="facts"><div><b>${s.run} ${s.run === 1 ? 'Tag' : 'Tage'}</b><span class="soft small">in Folge festgehalten</span></div><div><b>${s.left ? `Noch ${s.left} ${s.left === 1 ? 'Tag' : 'Tage'}` : 'Heute ist es so weit'}</b><span class="soft small">${s.left ? 'bis zum Jahresende' : 'Der letzte Tag des Jahres'}</span></div></div></section></div></div>`;
  },
  kalender() {
    const t = today(); S.cal ??= t.slice(0, 7); const [y, m] = parts(S.cal), n = daysIn(y, m), lead = (new Date(y, m - 1, 1).getDay() + 6) % 7; let c = 0, cells = '<i></i>'.repeat(lead);
    for (let d = 1; d <= n; d++) { const k = iso(y, m, d), es = S.days.get(k) ?? [], e = es[0], cl = k === t ? ' today' : '';
      if (e) { c += es.length; const fav = es.some(x => x.fav); cells += `<button class="day has${cl}" data-act="view" data-d="${e.id}" aria-label="${long(k)}, ${es.length > 1 ? `${es.length} Aufnahmen` : e.kind === 'video' ? 'Video' : 'Foto'}${fav ? ', Lieblingsmoment' : ''}"><img src="${thumb(e)}" alt="" loading="lazy">${es.length > 1 ? `<i class="cnt">${es.length}</i>` : e.kind === 'video' ? ic('play', 'vid') : ''}<span>${d}${fav ? ic('heart', 'fv') : ''}</span></button>`; }
      else if (k > t) cells += `<div class="day off">${d}</div>`;
      else cells += `<button class="day${k >= S.set.start ? ' miss' : ' off'}${cl}" data-act="fill" data-d="${k}" aria-label="${long(k)} nachtragen">${d}</button>`; }
    return `<div class="page cal"><div class="bar"><button class="titleb" data-act="jump" aria-label="Monat und Jahr wählen"><h1>${MON[m - 1]} <span class="soft">${y}</span></h1>${ic('down')}</button><div class="bar"><button class="round" data-act="month" data-n="-1" aria-label="Voriger Monat">${ic('left')}</button><button class="round" data-act="month" data-n="1" ${nachher(S.cal) ? '' : 'disabled'} aria-label="Nächster Monat">${ic('right')}</button></div></div>
    <div class="week">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(d => `<span>${d}</span>`).join('')}</div><div class="grid" id="grid">${cells}</div>
    <p class="soft small" style="margin-top:18px">${c ? `${c} ${c === 1 ? 'Erinnerung' : 'Erinnerungen'} in diesem Monat.` : 'In diesem Monat gibt es noch keine Erinnerungen.'} Tippe auf einen leeren Tag, um ihn nachzutragen.</p>${S.cal === t.slice(0, 7) ? '' : `<button class="btn zuheute" data-act="heute">${ic('cal')}Zurück zu heute</button>`}</div>`;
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
    ${intros(sel)}<details id="mehrfilm" ${S.mehr ? 'open' : ''}><summary class="card row"><span>Weitere Einstellungen<small>Titel, Texte, Dauer pro Foto und Qualität</small></span>${ic('down')}</summary><div class="card list"><label class="row"><span>Titel im Vorspann</span><input type="text" maxlength="40" data-film="title" placeholder="${esc(sel.auto)}" value="${esc(f.title)}"></label><label class="row"><span>Abspann</span><input type="text" maxlength="60" data-film="outro" value="${esc(f.outro)}"></label><label class="row"><span>Dauer pro Foto</span><select data-film="photoSeconds">${[1, 1.5, 2, 2.5, 3].map(v => `<option value="${v}" ${v === f.photoSeconds ? 'selected' : ''}>${String(v).replace('.', ',')} Sek.</option>`).join('')}</select></label>${sw('showDate', 'Datum einblenden')}${sw('showNotes', 'Kommentar einblenden', 'Fotos mit langem Kommentar bleiben bis zu 5 Sekunden stehen')}${sw('showMonths', 'Monatsüberschriften')}${sw('transition', 'Sanfte Übergänge')}${sw('blur', 'Unscharfer Hintergrund')}<label class="row"><span>Qualität<small>720p ist schneller und kleiner</small></span><select data-film="hd"><option value="1" ${f.hd ? 'selected' : ''}>Full HD</option><option value="" ${f.hd ? '' : 'selected'}>720p</option></select></label></div></details></div></div>`;
  },
  mehr() {
    const s = S.set, set = (k, l, type, x = '') => `<label class="row"><span>${l}</span><input type="${type}" data-set="${k}" value="${esc(s[k])}" ${x}></label>`, act = (a, i, l, sub = '', c = '') => `<button class="row" data-act="${a}">${ic(i)}<span style="${c}">${l}${sub ? `<small>${sub}</small>` : ''}</span>${ic('right')}</button>`;
    return `<div class="page"><h1>Einstellungen</h1><h2 class="sec">Mein Jahr</h2><div class="card list">${set('appName', 'Name', 'text', 'maxlength="24"')}${set('start', 'Startdatum', 'date')}<label class="row"><span>„Weißt du noch?“<small>Zeigt unter „Heute“ einen früheren Moment</small></span><input class="sw" type="checkbox" data-set="recall" ${s.recall ? 'checked' : ''}></label></div>
    <h2 class="sec">Tägliche Erinnerung</h2><div class="card list">${set('time', 'Uhrzeit', 'time')}${act('remind', 'cal', 'In den Apple-Kalender übernehmen', 'Täglicher Termin, dazu jeden Monat ein Hinweis auf das Backup')}${PUSH_URL && !PREVIEW ? `<label class="row"><span>Mitteilung aufs Gerät<small>${INSTALLED || !IOS ? 'Erinnert dich täglich zur gewählten Uhrzeit. Dafür kennt der Versanddienst nur die Uhrzeit und eine technische Adresse deines Geräts.' : 'Geht erst, wenn die App auf dem Home-Bildschirm liegt'}</small></span><input class="sw" type="checkbox" id="push" ${S.push ? 'checked' : ''} ${INSTALLED || !IOS ? '' : 'disabled'}></label>` : ''}</div><p class="soft small" style="margin:10px 6px 0">Zum Ausschalten oder Ändern löschst du den Termin in der Kalender-App mit „Alle zukünftigen Ereignisse“.</p>
    <h2 class="sec">Gilt für alle Apps</h2><div class="card list">${act('allgemein', 'kacheln', 'Name, Farben, Backup und PIN', 'Öffnet die Einstellungen der GirlyApp')}</div>
    <h2 class="sec">Hilfe</h2><div class="card list">${act('check', 'gear', 'Gerät prüfen', 'Zeigt, ob der Filmexport hier möglich ist')}</div></div>`;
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
  if (!S.an) return;
  stopPreview(); stopListen(); const m = $('#main'), y = keep ? m.scrollTop : 0; m.innerHTML = pages[S.tab](); m.scrollTop = y; if (keep) $('.page', m).style.animation = 'none';
  $('#nav').innerHTML = TABS.map(([k, i, l]) => `<button data-act="tab" data-k="${k}" ${k === S.tab ? 'aria-current="page"' : ''}>${ic(i)}${l}</button>`).join('');
  document.title = S.set.appName || 'Mein Jahr';
  const w = $('#mehrfilm'); if (w) w.ontoggle = () => { S.mehr = w.open; };
  if (S.tab === 'kalender') swipe($('#grid'));
}
function swipe(el) { let x, y; el.addEventListener('touchstart', e => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true }); el.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y; if (Math.abs(dx) > 60 && Math.abs(dy) < 45) shift(dx < 0 ? 1 : -1); }, { passive: true }); }
// Weiter als bis zum heutigen Monat geht es nur, wenn dort schon etwas liegt.
const nachher = k => k < today().slice(0, 7) || sorted().at(-1)?.date.slice(0, 7) > k;
function shift(n) { if (n > 0 && !nachher(S.cal)) return; let [y, m] = parts(S.cal); m += n; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } S.cal = `${y}-${z(m)}`; draw(true); }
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
  // Eingegebenes oder Aufgenommenes wird nie ungefragt verworfen
  const anders = () => $('textarea', l).value.trim() !== (base?.note ?? '').trim() || $('#day', l).value !== date || (entry?.kind === 'video' && (start !== (entry.start ?? 0) || secs !== (entry.seconds ?? 2)));
  $('[data-x]', l).onclick = async () => { if ((!!file || anders()) && !await ask({ title: file ? 'Aufnahme verwerfen?' : 'Änderungen verwerfen?', text: file ? 'Diese Aufnahme ist noch nicht gespeichert.' : 'Was du hier geändert hast, ist noch nicht gespeichert.', ok: 'Verwerfen', no: 'Weiter bearbeiten', danger: true })) return; if (!closed) close(); };
  if (entry) $('[data-rep]', l).onclick = () => { const text = $('textarea', l).value; close(); chooser(date, text, entry); };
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
  const l = layer(`<div class="vtop"><button class="round" data-x aria-label="Schließen">${ic('x')}</button></div><div class="vleiste" role="toolbar" aria-label="Diese Erinnerung"><button data-fav aria-label="Lieblingsmoment">${ic('heart')}<span>Liebling</span></button><button data-snd aria-label="Ton">${ic('mute')}<span>Ton an</span></button><button data-e>${ic('pen')}<span>Bearbeiten</span></button><button data-add aria-label="Weitere Aufnahme für diesen Tag">${ic('plus')}<span>Dazu</span></button><button data-del>${ic('bin')}<span>Löschen</span></button></div><button class="round arrow" style="left:16px" data-go="-1" aria-label="Vorige">${ic('left')}</button><button class="round arrow" style="right:16px" data-go="1" aria-label="Nächste">${ic('right')}</button><div class="track">${list.map(e => `<div class="slidep"><div class="txt"><p class="serif" style="font-size:24px">${long(e.date)}</p>${S.days.get(e.date).length > 1 ? `<p class="small">${S.days.get(e.date).indexOf(e) + 1} von ${S.days.get(e.date).length} an diesem Tag</p>` : ''}<p>${esc(e.note)}</p></div></div>`).join('')}</div>`, 'viewer', 'Erinnerungen');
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
    if ('snd' in b.dataset) { sound = !sound; b.innerHTML = `${ic(sound ? 'sound' : 'mute')}<span>${sound ? 'Ton aus' : 'Ton an'}</span>`; show(cur); } if ('fav' in b.dataset) { try { await acts.fav({ d: list[cur].id }); marks(); } catch (x) { fail('Das Herz wurde nicht gespeichert', x); } } if ('add' in b.dataset) chooser(list[cur].date);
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
  const r = await fetch(`apps/mein-jahr/musik/${key}.mp3`); if (!r.ok) throw new Error('Die Melodie konnte nicht geladen werden. Bist du mit dem Internet verbunden?');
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
    if (d.p) { const was = on; quiet(); if (was !== d.p) { on = d.p; a = new Audio(`apps/mein-jahr/musik/${d.p}.mp3`); a.onended = quiet; b.innerHTML = ic('x'); a.play().catch(x => { quiet(); fail('Die Melodie lässt sich nicht abspielen', x); }); } }
    if (d.a) { b.disabled = true; try { await addTune(d.a); await reload(); b.textContent = 'Dabei'; draw(true); } catch (x) { b.disabled = false; fail('Melodie nicht hinzugefügt', x); } }
    if ('f' in d) { quiet(); l.remove(); const i = $('#pick-music'); i.value = ''; i.click(); }
  };
}
async function listen(id, b) { const on = player?.id === id; stopListen(); stopPreview(); if (on) return; const a = player = new Audio(); a.id = id; a.src = URL.createObjectURL(await S.music.find(m => m.id === id).load()); if (player !== a) return; player.onended = stopListen; player.play().then(() => { b.innerHTML = ic('x'); }).catch(e => { stopListen(); fail('Dieses Lied lässt sich nicht abspielen', e); }); }
$('#pick-music').addEventListener('change', async e => {
  for (const f of [...e.target.files]) { try { const url = URL.createObjectURL(f), a = new Audio(); const duration = await new Promise((res, rej) => { a.onloadedmetadata = () => res(a.duration); a.onerror = () => rej(new Error(`„${f.name}“ kann hier nicht gelesen werden. Gekaufte oder gestreamte Titel aus Apple Music sind geschützt.`)); setTimeout(() => rej(new Error(`„${f.name}“ konnte nicht geladen werden.`)), 15000); a.src = url; }); URL.revokeObjectURL(url);
    await S.data.putMusic({ id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`, name: f.name.replace(/\.\w+$/, ''), duration, pos: (S.music.at(-1)?.pos ?? 0) + 1, blob: f }); await reload(); } catch (x) { await fail('Musik nicht hinzugefügt', x); } } draw(true);
});

// ---------- Bedienung ----------
const acts = {
  tab: d => { const m = $('#main'); if (d.k === S.tab) return m.scrollTo({ top: 0, behavior: 'smooth' }); S.y[S.tab] = m.scrollTop; S.tab = d.k; draw(); m.scrollTop = S.y[d.k] ?? 0; }, heute: () => { S.cal = null; draw(true); }, add: d => pick(d.src, today()), book: bookSheet, wide: async d => { S.set.film.wide = !!d.k; draw(true); await saveSet(); }, favs: d => { S.range.fav = !!d.k; draw(true); },
  fav: async d => { const e = S.entries.get(d.d); if (!e) return; const fav = !e.fav; await S.data.patchEntry(e.id, { fav }); e.fav = fav; draw(true); toast(fav ? 'Zu deinen Lieblingsmomenten hinzugefügt' : 'Kein Lieblingsmoment mehr'); }, view: d => viewer(d.d), fill: d => chooser(d.d), month: d => shift(+d.n), jump, preview, export: makeFilm,
  range: d => { S.range = { ...S.range, kind: d.k }; draw(true); }, 'music-add': musicSheet, cover: coverSheet, intro: async d => { S.set.film.intro = d.k; draw(true); await saveSet(); }, listen: (d, b) => listen(d.id, b),
  'music-up': async d => { const i = S.music.findIndex(m => m.id === d.id); [S.music[i - 1], S.music[i]] = [S.music[i], S.music[i - 1]]; S.music.forEach((m, k) => { m.pos = k + 1; }); await S.data.sortMusic(S.music.map(({ load, ...m }) => m)); draw(true); },
  'music-del': async d => { const m = S.music.find(x => x.id === d.id); if (await ask({ title: 'Musik entfernen?', text: `„${m.name}“ wird aus der App entfernt. Die Originaldatei bleibt erhalten.`, ok: 'Entfernen', danger: true })) { await S.data.delMusic(d.id); S.music = S.music.filter(x => x !== m); draw(true); } },
  remind: async () => { try { if (await deliver(new Blob([reminderFile(S.set.time, S.set.appName)], { type: 'text/calendar' }), 'Mein-Jahr-Erinnerung.ics')) toast('Öffne die Datei und tippe auf „Alle hinzufügen“.'); } catch (e) { fail('Erinnerung nicht erstellt', e); } },
  backup: sichern, allgemein: einstellungen,
  check: async () => { toast('Dein Gerät wird geprüft …'); const s = await support({ ...DEFAULTS }), ok = s.enc && s.aac; ask({ title: ok ? 'Der Filmexport sollte hier funktionieren' : 'Der Filmexport ist hier nicht möglich', text: `${device()}. Video: ${s.enc ? `ja, ${s.enc.width}p` : 'nein'}. Ton: ${s.aacBuiltIn ? 'ja' : s.aac ? 'ja, mit Ersatzverfahren' : 'nein'}. Speichern auf dem Gerät: ${s.storage === 'device' ? 'ja' : 'nein'}. Technische Angaben: ${s.log.join(' | ')}`, ok: 'Schließen', no: '' }); },
};
// Solange ein Feld oder die Datumsauswahl offen ist, wird die Seite nicht neu aufgebaut. Sonst schließt iOS Tastatur und Auswahl.
const typing = i => !!i && !!$('#main')?.contains(i) && i.matches('input:not([type=checkbox]):not([type=range])'); let dirty = false, pushing;
const settle = () => { if (!dirty || S.preview || typing(document.activeElement)) return; dirty = false; draw(true); }, lazy = () => { dirty = true; setTimeout(settle, 300); };
const aenderung = async e => {
  const i = e.target, { film, set, range } = i.dataset; try { if (film) { S.set.film[film] = i.type === 'checkbox' ? i.checked : film === 'hd' ? !!i.value : ['photoSeconds', 'musicVolume', 'videoVolume'].includes(film) ? +i.value : i.value; await saveSet(); typing(i) ? lazy() : draw(true); }
  if (range) { if (!i.value) return lazy(); S.range[range] = ['year', 'month'].includes(range) ? +i.value : i.value; if (S.range.from && S.range.to && S.range.from > S.range.to) [S.range.from, S.range.to] = [S.range.to, S.range.from]; typing(i) ? lazy() : draw(true); }
  if (set) { if (i.type === 'checkbox') S.set[set] = i.checked; else { if (!i.value.trim() && set !== 'name') return lazy(); S.set[set] = i.value.trim(); } await saveSet(); typing(i) ? lazy() : draw(true); if (set === 'time' && S.push) { clearTimeout(pushing); pushing = setTimeout(() => push.update(S.set.time).catch(x => fail('Die Uhrzeit der Mitteilung wurde nicht geändert', x)), 2000); } }
  } catch (x) { return fail('Die Einstellung wurde nicht gespeichert', x); }
  if (i.id === 'push') { i.disabled = true; try { if (i.checked) { await push.on(S.set.time); S.push = true; toast(`Du wirst täglich um ${S.set.time} Uhr erinnert.`); } else { await push.off(); S.push = false; toast('Mitteilungen sind aus.'); } } catch (x) { S.push = await push.active(); fail('Die Mitteilung wurde nicht geändert', x); } draw(true); }
};
const regler = e => { const i = e.target; if (i.type === 'range') { const o = $('output', i.closest('label')); o.textContent = +i.value || i.dataset.film === 'musicVolume' ? `${Math.round(i.value * 100)} %` : 'Aus'; } };
let shown = ''; document.addEventListener('visibilitychange', () => { if (document.hidden) { stopPreview(); stopListen(); } else newDay(); });
// Neuer Tag, auch wenn die App über Mitternacht offen bleibt
function newDay() { if (S.an && S.set && !document.hidden && shown !== today() && ['heute', 'kalender'].includes(S.tab) && !$('#layers').firstChild) { shown = today(); draw(true); } }
setInterval(newDay, 20000);

// ---------- Schnittstelle zur GirlyApp ----------
export default {
  async auf(root) {
    await load(); S.open = await S.data.getMeta('open'); if (!S.open) clearWork().catch(() => {}); S.push = !PREVIEW && PUSH_URL ? await push.active().catch(() => false) : false;
    if (!root.isConnected) return;   // inzwischen schon wieder geschlossen
    root.innerHTML = '<main id="main"></main><nav id="nav" aria-label="Bereiche von Mein Jahr"></nav>'; S.an = true; S.tab = 'heute'; S.y = {}; S.mehr = false; shown = today();
    root.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) Promise.resolve(acts[b.dataset.act](b.dataset, b)).catch(x => fail('Das hat leider nicht geklappt', x)); });
    const m = $('#main'); m.addEventListener('input', regler); m.addEventListener('change', aenderung); m.addEventListener('focusout', () => setTimeout(settle, 300)); draw();
    if (!await S.data.getMeta('welcomed')) { await S.data.setMeta('welcomed', true); addTune('morgenlicht').then(reload).catch(() => {}); }
  },
  zu() { stopPreview(); stopListen(); S.an = false; dirty = false; S.urls.forEach(u => URL.revokeObjectURL(u)); S.urls.clear(); },
  async neu(daten) { if (daten) await load(); Object.assign(S.set, { name: G.name, scheme: G.scheme, mode: G.mode }); draw(!daten); },
  beschaeftigt: () => !!S.preview,
};
