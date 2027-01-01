// Journal: ein Ringbuch mit selbst angelegten Seiten. Blatt 0 ist der Inhalt, danach folgen die Seiten.
// Speicher: „buch“ = { titel }, „seite/<id>“ = { id, pos, typ, titel, stil, sticker, … } (je Seite ein Schlüssel).
import { $, $$, layer, ask, toast, fail, esc, ic, MON, parts, iso, daysIn, long, today, utc, z } from '../../kern/ui.js';
import { speicher } from '../../kern/speicher.js';
import { sticker, stickerWaehlen } from '../../kern/sticker.js';
import { FARBEN, farbe, farbname, reihe, PAPIERE, papier, ARTEN, STILE, VORLAGEN, LEERE, artZeichen, neueId, zahl, zeige, anzahlSchritte, schritte, erreicht, stifte, tagfeld, seite, inhalt } from './seiten.js';

const s = speicher('journal');
let root = null, seiten = [], buch = {}, nr = 0, blatt = null, dreht = null, kleben = false, wahl = -1, gezogen = -1e9, tag = '';
const ansicht = new Map();   // je Seite: gewählter Stift, gezeigtes Jahr, gezeigter Monat
const jetzt = () => seiten[nr - 1];
function sicht(p) { if (!ansicht.has(p.id)) ansicht.set(p.id, { jahr: +today().slice(0, 4), monat: today().slice(0, 7), stift: p.punkte?.[0]?.id ?? 'weg' }); const a = ansicht.get(p.id); if (a.stift !== 'weg' && !p.punkte?.some(x => x.id === a.stift)) a.stift = p.punkte?.[0]?.id ?? 'weg'; return a; }

async function laden() {
  buch = await s.get('buch') ?? {}; seiten = (await s.all('seite/')).map(e => e.wert).filter(p => p && ARTEN[p.typ]).sort((a, b) => a.pos - b.pos || (a.id < b.id ? -1 : 1)); nr = Math.min(nr, seiten.length);
}
const sichern = p => s.put('seite/' + p.id, p).then(() => true, async e => { await fail('Das wurde nicht gespeichert', e); try { await laden(); if (root) setze(nr); } catch (x) { console.error(x); } return false; });

// ---------- Blätter ----------
const html = (n, frisch) => n ? seite(seiten[n - 1], { ...sicht(seiten[n - 1]), frisch }) : inhalt(buch.titel || 'Mein Journal', seiten);
function baue(n) { const b = document.createElement('div'); b.className = 'blatt'; b.innerHTML = `<div class="papier" style="--papier:${papier(seiten[n - 1])}">${html(n)}</div>`; return b; }
function setze(n) { dreht = null; nr = n; blatt = baue(n); $('.jstapel', root).replaceChildren(blatt); leiste(); merken(); }
// Gleicht vorhandene Elemente an das neue HTML an, statt sie zu ersetzen. So bleiben Bildlauf, Tastaturfokus und Eingabemarke, wo sie sind (Safari springt sonst).
function angleichen(el, neu) {
  const ziel = typeof neu === 'string' ? Object.assign(document.createElement('template'), { innerHTML: neu }).content : neu, da = [...el.childNodes], soll = [...ziel.childNodes];
  soll.forEach((n, i) => {
    const a = da[i]; if (!a) return el.append(n); if (a.nodeName !== n.nodeName) return a.replaceWith(n);
    if (a.nodeType !== 1) { if (a.data !== n.data) a.data = n.data; return; }
    for (const { name } of [...a.attributes]) if (!n.hasAttribute(name)) a.removeAttribute(name);
    for (const { name, value } of n.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
    if (a.nodeName === 'svg') { if (a.innerHTML !== n.innerHTML) a.replaceWith(n); } else angleichen(a, n);
    if (/^(INPUT|TEXTAREA)$/.test(a.nodeName) && a.value !== n.value) a.value = n.value;
  });
  da.slice(soll.length).forEach(a => a.remove());
}
function malen(frisch) { const bl = $('.papier', blatt); bl.style.setProperty('--papier', papier(jetzt())); angleichen(bl, html(nr, frisch)); if (kleben) waehle(wahl); }
// Merkt sich das offene Blatt, damit das Journal dort wieder aufgeht
const merken = () => { try { localStorage.journalSeite = jetzt()?.id ?? ''; } catch { /* dann beginnt es beim Inhalt */ } };
const GRAD = -100, ruhig = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
function beginneDrehen(n) {
  const vor = n > nr, neu = baue(n), alt = blatt, oben = vor ? alt : neu, stapel = $('.jstapel', root); stapel.replaceChildren(vor ? neu : alt, oben);
  const d = { n, anteil: 0, set(f) { d.anteil = f; const w = GRAD * (vor ? f : 1 - f); oben.style.transform = `rotateY(${w}deg)`; oben.style.filter = `brightness(${1 + w / 900})`; },
    ende(ja) { if (dreht !== d) return; dreht = null; oben.style.transform = oben.style.filter = ''; blatt = ja ? neu : alt; if (ja) nr = n; (ja ? alt : neu).remove(); leiste(); merken(); },
    lauf(ja) {
      const von = d.anteil, zu = ja ? 1 : 0, t0 = performance.now(), dauer = ruhig() ? 0 : 150 + 330 * Math.abs(zu - von);
      const bild = t => { if (dreht !== d) return; const q = Math.min(1, Math.max(0, (t - t0) / (dauer || 1))); if (q >= 1 || !dauer) return d.ende(ja); d.set(von + (zu - von) * (q < .5 ? 2 * q * q : 1 - 2 * (1 - q) ** 2)); requestAnimationFrame(bild); };
      d.ja = ja; requestAnimationFrame(bild);
    } };
  d.set(0); return dreht = d;
}
const sofort = () => dreht?.ende(dreht.ja ?? false);
function gehe(n) { sofort(); if (n === nr || n < 0 || n > seiten.length) return; beginneDrehen(n).lauf(true); }

// ---------- Leiste unten ----------
const KLEBER = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 13V7.500A3.500 3.500 0 0 0 16.500 4h-9A3.500 3.500 0 0 0 4 7.500v9A3.500 3.500 0 0 0 7.500 20H13zM13 20v-3.500a3.500 3.500 0 0 1 3.500-3.500H20M9 9.500v.1M14.500 9.500v.1M9 13c.8.800 1.500 1.200 2.500 1.300"/></svg>';
const DREHEN = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.500-5.400M17 2.500v4.300h-4.300"/></svg>', MINUS = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>';
function leiste() {
  const k = (d, i, t, aus) => `<button data-l="${d}" ${aus ? 'disabled' : ''}>${i}<span>${t}</span></button>`, ohne = wahl < 0;
  $('.jleiste', root).innerHTML = kleben ? k('plus', KLEBER, 'Neuer') + k('klein', MINUS, 'Kleiner', ohne) + k('gross', ic('plus'), 'Größer', ohne) + k('dreh', DREHEN, 'Drehen', ohne) + k('weg', ic('bin'), 'Weg', ohne) + k('fertig', ic('heart'), 'Fertig')
    : k('vor', ic('left'), 'Zurück', nr === 0) + k('inhalt', ic('book'), 'Inhalt', nr === 0) + k('aendern', ic('pen'), 'Ändern') + k('kleben', KLEBER, 'Sticker', nr === 0) + k('neu', ic('plus'), 'Neu') + k('nach', ic('right'), 'Weiter', nr >= seiten.length);
  $('.jbuch', root).classList.toggle('kleben', kleben);
}

// ---------- Sticker ----------
function waehle(i) { wahl = jetzt()?.sticker?.[i] ? i : -1; for (const e of $$('.st', blatt)) e.classList.toggle('an', +e.dataset.st === wahl); leiste(); }
async function neuerSticker() {
  const p = jetzt(), b = blatt, id = await stickerWaehlen(); if (!root || p !== jetzt()) return; if (!id) { if (!p.sticker.length) { kleben = false; leiste(); } return; }
  const breit = $('.papier', b).clientWidth; p.sticker.push({ id, x: 54, y: Math.round((b.scrollTop + b.clientHeight * .4) / breit * 100), g: 20, r: 0 });
  wahl = p.sticker.length - 1; malen(); sichern(p);
}
function stickerAendern(was) {
  const p = jetzt(), x = p.sticker[wahl]; if (!x) return;
  if (was === 'weg') { p.sticker.splice(wahl, 1); wahl = -1; } else if (was === 'dreh') x.r = (x.r + 15) % 360; else x.g = Math.max(6, Math.min(60, x.g * (was === 'gross' ? 1.2 : 1 / 1.2)));
  malen(); sichern(p);
}
function stickerZiehen(e, el) {
  const p = jetzt(), i = +el.dataset.st, x = p.sticker[i], papier = $('.papier', blatt), b = papier.clientWidth / 100, max = papier.clientHeight / b, [x0, y0, cx, cy] = [x.x, x.y, e.clientX, e.clientY]; waehle(i); el.setPointerCapture(e.pointerId); let bewegt = false;
  el.onpointermove = m => { bewegt = true; x.x = Math.max(2, Math.min(98, x0 + (m.clientX - cx) / b)); x.y = Math.max(2, Math.min(max - 2, y0 + (m.clientY - cy) / b)); el.style.left = x.x + 'cqw'; el.style.top = x.y + 'cqw'; };
  el.onpointerup = el.onpointercancel = () => { el.onpointermove = el.onpointerup = el.onpointercancel = null; if (bewegt) sichern(p); };
}

// ---------- Blättern mit dem Finger ----------
function finger(stapel) {
  let g = null;
  stapel.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button) return; if (kleben) { const el = e.target.closest('.st'); if (el) stickerZiehen(e, el); else waehle(-1); return; }
    if (e.clientX < 22) return; sofort(); g = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId, d: null };   // ganz links wischt iOS selbst zurück
  });
  stapel.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.d) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { g = null; return; } if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      const n = nr + (dx < 0 ? 1 : -1); if (n < 0 || n > seiten.length) { g = null; return; }
      g.r = Math.sign(dx); g.x = e.clientX; g.d = beginneDrehen(n); stapel.setPointerCapture(e.pointerId); return;
    }
    if (dreht === g.d) g.d.set(Math.max(0, Math.min(1, (e.clientX - g.x) * g.r / (stapel.clientWidth * .85))));
  });
  const los = e => { if (!g || e.pointerId !== g.id) return; const { d, x, r, t } = g; g = null; if (!d || dreht !== d) return; gezogen = performance.now(); const v = (e.clientX - x) * r / Math.max(1, e.timeStamp - t); d.lauf(e.type === 'pointerup' && (d.anteil > .35 || v > .3)); };
  stapel.addEventListener('pointerup', los); stapel.addEventListener('pointercancel', los);
}

// ---------- Ausmalen ----------
function faerbe(p, d, a) {
  p.tage ??= {}; const weg = a.stift === 'weg' || p.tage[d] === a.stift; if (weg) delete p.tage[d]; else p.tage[d] = a.stift;
  toast(`${long(d)}: ${weg ? 'leer' : p.punkte.find(x => x.id === a.stift)?.name ?? ''}`); sichern(p); return weg ? null : d;
}
const plusMonat = (m, n) => { const [j, k] = parts(m), i = j * 12 + k - 1 + n; return `${Math.floor(i / 12)}-${z(i % 12 + 1)}`; };
function tippen(e) {
  if (performance.now() - gezogen < 350) { e.preventDefault(); e.stopPropagation(); return; }
  if (!kleben && !dreht && e.target.closest('.blatt h1')) return jetzt() ? formular(jetzt()) : buchTitel();
  const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset, p = jetzt(), a = p && sicht(p);
  if (d.l) return ({ vor: () => gehe(nr - 1), nach: () => gehe(nr + 1), inhalt: () => gehe(0), neu: neueSeite, aendern: () => { sofort(); jetzt() ? formular(jetzt()) : buchTitel(); }, plus: neuerSticker,
    kleben: () => { sofort(); if (!jetzt()) return; jetzt().sticker ??= []; kleben = true; waehle(-1); if (jetzt().sticker.length) toast('Tippe einen Sticker an und verschiebe ihn.'); else neuerSticker(); }, fertig: () => { waehle(-1); kleben = false; leiste(); } }[d.l] ?? (() => stickerAendern(d.l)))();
  if (kleben || dreht) return;
  if (d.zu) return gehe(+d.zu); if ('neu' in d) return neueSeite(); if (!p) return;
  if (d.name) return formular(p, false, d.name);
  if (d.stift) { a.stift = d.stift; malen(); } else if (d.jahr) { a.jahr += +d.jahr; malen(); } else if (d.mon) { a.monat = plusMonat(a.monat, +d.mon); malen(); }
  else if (d.tag) malen(faerbe(p, d.tag, a)); else if ('heute' in d) { const t = today(); a.jahr = +t.slice(0, 4); if (a.stift === 'weg' || p.tage?.[t] !== a.stift) malen(faerbe(p, t, a)); else { malen(); toast('Heute ist schon ausgemalt.'); } }
  else if (d.monat) monatGross(p, a, +d.monat);
  else if (d.hak) { const [id, t] = d.hak.split('|'), l = (p.tage ??= {})[t] ?? [], da = l.includes(id), neu = da ? l.filter(x => x !== id) : [...l, id]; if (neu.length) p.tage[t] = neu; else delete p.tage[t]; malen(da ? null : d.hak); sichern(p); }
  else if (d.meile) {   // antippen füllt bis hierher, das zuletzt erreichte Feld noch einmal antippen nimmt es zurück
    const v = +d.meile, l = schritte(p), i = l.indexOf(v), letzte = l.filter(x => erreicht(p, x)).length - 1; p.stand = i === letzte ? l[i - 1] ?? null : v; malen(i > letzte ? v : null); sichern(p); if (i === l.length - 1 && p.stand === v) toast('Geschafft! Du hast dein Ziel erreicht.');
  } else if (d.punkt) { const x = p.punkte.find(y => y.id === d.punkt); x.fertig = !x.fertig; malen(); sichern(p); }
}
function monatGross(p, a, m) {
  const l = layer('', 'layer', 'Monat'), bild = frisch => {
    const erster = iso(a.jahr, m, 1), leer = (utc(erster) + 3) % 7; let h = '';
    for (let t = 1; t <= daysIn(a.jahr, m); t++) h += tagfeld(p, iso(a.jahr, m, t), t, frisch);
    angleichen(l, `<div class="sheet papier"><div class="bar"><div class="wechsel"><button data-v="-1" aria-label="Voriger Monat">${ic('left')}</button><b>${MON[m - 1]} ${a.jahr}</b><button data-v="1" aria-label="Nächster Monat">${ic('right')}</button></div><button class="round" data-zu aria-label="Schließen">${ic('x')}</button></div>${stifte(p, a.stift)}<div class="mgross">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(t => `<span>${t}</span>`).join('')}${'<i></i>'.repeat(leer)}${h}</div></div>`);
  };
  l.onclick = e => {
    const b = e.target.closest('button'), d = b?.dataset; if (e.target === l || (d && 'zu' in d)) { l.remove(); if (root) malen(); return; } if (!d) return;
    if (d.v) { const [j, k] = parts(plusMonat(`${a.jahr}-${m}`, +d.v)); a.jahr = j; m = k; bild(); } else if (d.stift) { a.stift = d.stift; bild(); } else if (d.tag) bild(faerbe(p, d.tag, a));
  }; bild();
}

// ---------- Seiten anlegen und ändern ----------
function neueSeite() {
  sofort(); const l = layer(`<div class="sheet"><div class="bar"><h2>Neue Seite</h2><button class="round" data-zu aria-label="Schließen">${ic('x')}</button></div>
    <h2 class="sec">Vorlagen</h2><div class="card list">${VORLAGEN.map(([st, n, t], i) => `<button class="row" data-v="${i}"><span class="mini">${sticker(st)}</span><span>${n}<small>${t}</small></span>${ic('right')}</button>`).join('')}</div>
    <h2 class="sec">Ganz eigene Seite</h2><div class="card list">${LEERE.map(([t, n, x], i) => `<button class="row" data-e="${i}">${artZeichen(t)}<span>${n}<small>${x}</small></span>${ic('right')}</button>`).join('')}</div></div>`, 'layer', 'Neue Seite');
  l.onclick = e => { const d = e.target.closest('button')?.dataset; if (!d && e.target !== l) return; l.remove(); const v = d?.v ? VORLAGEN[d.v] : d?.e ? LEERE[d.e] : null; if (v) formular({ id: neueId(), ...v[3]() }, true); };
}
function buchTitel() {
  const l = layer(`<form class="sheet"><div class="bar"><h2>Titel des Journals</h2><button type="button" class="round" data-zu aria-label="Schließen">${ic('x')}</button></div><input class="field" maxlength="30" aria-label="Titel" placeholder="Mein Journal" value="${esc(buch.titel ?? '')}"><div class="stack"><button class="btn main">Speichern</button></div></form>`, 'layer', 'Titel des Journals');
  $('[data-zu]', l).onclick = () => l.remove();
  $('form', l).onsubmit = async e => { e.preventDefault(); const neu = { ...buch, titel: $('input', l).value.trim() }; try { await s.put('buch', neu); } catch (x) { return fail('Das wurde nicht gespeichert', x); } buch = neu; l.remove(); if (root) setze(nr); };
}
const LISTE = { jahr: ['Farben und ihre Bedeutung', 'Bedeutung', 'Farbe hinzufügen', 10], gewohnheit: ['Gewohnheiten', 'Gewohnheit', 'Gewohnheit hinzufügen', 15], leer: ['Liste zum Abhaken', 'Eintrag', 'Eintrag hinzufügen', 60] };
function formular(p, neu, zeile) {
  const d = structuredClone(p), vorher = JSON.stringify(d), L = LISTE[d.typ]; let palette = zeile ? d.punkte.findIndex(x => x.id === zeile) : null;
  const l = layer('', 'layer', neu ? 'Neue Seite' : 'Seite ändern'), feld = (k, t, x = '') => `<label class="row"><span>${t}</span><input type="text" data-f="${k}" autocomplete="off" value="${esc(typeof d[k] === 'number' ? zeige(d[k]) : d[k])}" ${x}></label>`;
  // k: Nummer der Zeile, 'alle' für alle Zeilen oder 'reihe' für mehrere Farben im Wechsel. Eigene Töne stehen zusätzlich in der Auswahl.
  const farben = (k, an) => { const eigene = [...new Set([...an, ...(d.punkte ?? []).map(x => x.farbe), ...(d.farben ?? [])])].filter(f => f?.[0] === '#'); return `<div class="palette" role="group" aria-label="Farbe wählen">${[...Object.keys(FARBEN), ...eigene].map(f => `<button type="button" data-farbe="${esc(f)}" data-bei="${k}" aria-label="${farbname(f)}" aria-pressed="${an.includes(f)}" style="--f:${farbe(f)}"></button>`).join('')}<label class="eigen"><input type="color" data-eigen="${k}" value="${farbe(an.at(-1) ?? 'rosa')}" aria-label="Eigene Farbe mischen">${ic('plus')}</label></div>`; };
  const setzeFarbe = (k, f) => { if (k === 'alle') d.punkte.forEach(x => { x.farbe = f; }); else if (k === 'reihe') { const l = reihe(d); d.farben = !l.includes(f) ? [...l, f] : l.length > 1 ? l.filter(x => x !== f) : l; } else d.punkte[k].farbe = f; };
  const bild = () => {
    const i = seiten.indexOf(p);
    angleichen(l, `<form class="sheet jform" novalidate><div class="bar"><h2>${neu ? 'Neue Seite' : 'Seite ändern'}</h2><button type="button" class="round" data-a="zu" aria-label="Schließen">${ic('x')}</button></div>
    <input class="field" data-f="titel" maxlength="40" aria-label="Titel" placeholder="Titel der Seite" autocomplete="off" value="${esc(d.titel)}">
    <div class="seg" style="margin-top:12px" role="group" aria-label="Schrift der Überschrift">${Object.keys(STILE).map(k => `<button type="button" data-stil="${k}" aria-pressed="${d.stil === k}">${STILE[k]}</button>`).join('')}</div>
    ${d.typ === 'meilen' ? `<h2 class="sec">Ziel</h2><div class="card list">${feld('start', 'Start', 'inputmode="decimal" placeholder="zum Beispiel 0"')}${feld('ziel', 'Ziel', 'inputmode="decimal" placeholder="zum Beispiel 100"')}${feld('schritt', 'Schritt je Kästchen', 'inputmode="decimal" placeholder="zum Beispiel 5"')}${feld('einheit', 'Einheit', 'maxlength="12" placeholder="€, km, kg …"')}</div><p class="soft small" style="margin:10px 6px 0">Ist das Ziel kleiner als der Start, wird nach unten gezählt.</p>` : ''}
    ${['meilen', 'leer'].includes(d.typ) ? `<h2 class="sec">Farben dieser Seite</h2>${farben('reihe', reihe(d))}<p class="soft small" style="margin:0 6px">Die ausgewählten Farben wechseln sich ab. Tippe eine an, um sie dazuzunehmen oder wegzulassen.</p>` : ''}
    ${d.typ === 'leer' ? `<textarea data-f="text" rows="6" maxlength="5000" aria-label="Text" placeholder="Was möchtest du festhalten?">${esc(d.text)}</textarea>` : ''}
    ${L ? `<h2 class="sec">${L[0]}</h2>${d.typ === 'leer' ? '' : '<p class="soft small" style="margin:4px 6px 0">Tippe auf einen Farbkreis, um die Farbe zu ändern.</p>'}<div class="card list">${d.punkte.map((x, n) => `<div class="row zeile">${d.typ === 'leer' ? '' : `<button type="button" class="tupfer" data-tupfer="${n}" aria-label="Farbe ändern: ${farbname(x.farbe)}" aria-expanded="${palette === n}" style="--f:${farbe(x.farbe)}">${ic('pen')}</button>`}<input type="text" data-p="${n}" maxlength="${d.typ === 'leer' ? 120 : 40}" autocomplete="off" aria-label="${L[1]} ${n + 1}" placeholder="${L[1]}" value="${esc(x.name)}"><button type="button" class="weg" data-weg="${n}" aria-label="${L[1]} ${n + 1} entfernen">${ic('x')}</button></div>${palette === n ? farben(n, [x.farbe]) : ''}`).join('')}${d.punkte.length < L[3] ? `<button type="button" class="row" data-a="dazu">${ic('plus')}<span>${L[2]}</span></button>` : ''}</div>` : ''}
    ${d.typ === 'gewohnheit' && d.punkte.length > 1 ? `<div class="card list"><button type="button" class="row" data-a="alle" aria-expanded="${palette === 'alle'}">${ic('pen')}<span>Eine Farbe für alle</span></button>${palette === 'alle' ? farben('alle', [...new Set(d.punkte.map(x => x.farbe))].length === 1 ? [d.punkte[0].farbe] : []) : ''}</div>` : ''}
    <h2 class="sec">Papier</h2><div class="palette" role="group" aria-label="Papierfarbe">${Object.keys(PAPIERE).map(k => `<button type="button" data-papier="${k}" aria-label="${PAPIERE[k][0]}" aria-pressed="${papier(d) === PAPIERE[k][1]}" style="--f:${PAPIERE[k][1]}"></button>`).join('')}</div>
    <div class="stack unten"><button class="btn main">${neu ? 'Seite anlegen' : 'Speichern'}</button></div>
    ${neu ? '' : `<h2 class="sec">Seite im Buch</h2><div class="card list">${i > 0 ? `<button type="button" class="row" data-a="hoch">${ic('left')}<span>Eine Seite nach vorn</span></button>` : ''}${i < seiten.length - 1 ? `<button type="button" class="row" data-a="runter">${ic('right')}<span>Eine Seite nach hinten</span></button>` : ''}<button type="button" class="row" data-a="kopie">${ic('plus')}<span>Als leere Kopie anlegen<small>Gleicher Aufbau, noch nichts ausgemalt</small></span></button><button type="button" class="row" data-a="loeschen">${ic('bin')}<span>Seite löschen</span></button></div>`}</form>`);
  };
  const geaendert = () => JSON.stringify(d) !== vorher;
  const weiter = async () => !geaendert() || await ask({ title: 'Änderungen verwerfen?', text: 'Was du hier geändert hast, ist noch nicht gespeichert.', ok: 'Verwerfen', no: 'Weiter bearbeiten', danger: true });
  const acts = {
    zu: async () => { if (await weiter()) l.remove(); }, dazu: () => { d.punkte.push({ id: neueId(), name: '', farbe: Object.keys(FARBEN).find(f => !d.punkte.some(x => x.farbe === f)) ?? 'grau' }); palette = null; bild(); $(`[data-p="${d.punkte.length - 1}"]`, l).focus(); },
    alle: () => { palette = palette === 'alle' ? null : 'alle'; bild(); }, hoch: () => schieben(-1), runter: () => schieben(1),
    kopie: async () => { if (!await weiter()) return; const k = structuredClone(p); Object.assign(k, { id: neueId(), pos: (seiten.at(-1)?.pos ?? 0) + 1 }); delete k.tage; delete k.stand; k.punkte?.forEach(x => delete x.fertig); if (!await sichern(k)) return; l.remove(); seiten.push(k); gehe(seiten.length); toast('Die Kopie liegt jetzt hinten im Buch.'); },
    loeschen: async () => { if (!await ask({ title: 'Seite löschen?', text: `„${p.titel}“ wird mit allem, was du eingetragen hast, entfernt.`, ok: 'Löschen', danger: true })) return; try { await s.del('seite/' + p.id); } catch (e) { return fail('Löschen hat nicht geklappt', e); } l.remove(); seiten = seiten.filter(x => x !== p); if (root) setze(Math.min(nr, seiten.length)); },
  };
  async function schieben(r) {   // nur diese eine Seite bekommt eine neue Position zwischen zwei Nachbarn
    if (!await weiter()) return; const rest = seiten.filter(x => x !== p), i = seiten.indexOf(p) + r, a = rest[i - 1]?.pos, b = rest[i]?.pos; p.pos = a == null ? b - 1 : b == null ? a + 1 : (a + b) / 2; if (!await sichern(p)) return l.remove();
    l.remove(); rest.splice(i, 0, p); seiten = rest; setze(i + 1); toast(`Jetzt auf Seite ${i + 1}.`);
  }
  // iOS meldet beim Mischen laufend Zwischentöne. Der letzte zählt, neu gezeichnet wird erst beim Schließen der Farbwahl.
  let gemischt = null; const mischen = e => { const k = e.target.dataset.eigen, f = e.target.value; if (k === 'reihe') { const l = reihe(d).filter(x => x !== gemischt); d.farben = l.includes(f) ? l : [...l, f]; gemischt = l.includes(f) ? null : f; } else setzeFarbe(k, f); };
  l.onchange = e => { if (!e.target.dataset.eigen) return; mischen(e); gemischt = null; palette = null; bild(); };
  l.oninput = e => { if (e.target.dataset.eigen) return mischen(e); const { f, p: n } = e.target.dataset; if (f) d[f] = e.target.value; if (n) d.punkte[n].name = e.target.value; };
  l.onclick = async e => {
    const b = e.target.closest('button[type=button]'); if (!b) { if (e.target === l) acts.zu(); return; } const x = b.dataset;
    if (x.stil) { d.stil = x.stil; bild(); } else if (x.tupfer) { palette = palette === +x.tupfer ? null : +x.tupfer; bild(); } else if (x.farbe) { setzeFarbe(x.bei, x.farbe); if (x.bei !== 'reihe') palette = null; bild(); } else if (x.papier) { d.papier = x.papier; bild(); }
    else if (x.weg) {
      const q = d.punkte[x.weg], benutzt = Object.values(p.tage ?? {}).some(t => t === q.id || (Array.isArray(t) && t.includes(q.id)));
      if (benutzt && !await ask({ title: `„${q.name}“ entfernen?`, text: 'Alle Tage, die du damit ausgemalt hast, werden beim Speichern wieder leer.', ok: 'Entfernen', danger: true })) return; d.punkte = d.punkte.filter(y => y !== q); palette = null; bild();
    } else await acts[x.a]?.();
  };
  const fehler = (t, k) => { toast(t); $(`[data-f="${k}"]`, l)?.focus(); };
  l.onsubmit = async e => {
    e.preventDefault(); const n = { ...d, titel: d.titel.trim() || ARTEN[d.typ] };
    if (d.punkte) n.punkte = d.punkte.map(x => ({ ...x, name: x.name.trim() })).filter(x => x.name);
    if (d.typ === 'jahr' && !n.punkte.length) { toast('Gib mindestens einer Farbe eine Bedeutung.'); return $('[data-p]', l)?.focus(); } if (d.typ === 'gewohnheit' && !n.punkte.length) { toast('Trag mindestens eine Gewohnheit ein.'); return $('[data-p]', l)?.focus(); }
    if (d.typ === 'meilen') {
      for (const [k, t] of [['start', 'Start'], ['ziel', 'Ziel'], ['schritt', 'Schritt']]) { if (typeof d[k] !== 'number') n[k] = zahl(d[k]); if (!Number.isFinite(n[k])) return fehler(`Bitte trag bei „${t}“ eine Zahl ein.`, k); }
      if (n.start === n.ziel) return fehler('Start und Ziel sind gleich.', 'ziel'); if (n.schritt < .001) return fehler('Der Schritt muss größer als 0 sein.', 'schritt'); if (anzahlSchritte(n) > 200) return fehler(`Das wären ${zeige(anzahlSchritte(n))} Kästchen. Wähle einen größeren Schritt, höchstens 200 passen auf eine Seite.`, 'schritt');
      n.einheit = n.einheit.trim(); if (n.stand != null) { const ab = n.ziel < n.start, da = schritte(n).filter(v => ab ? v >= n.stand : v <= n.stand); n.stand = (n.ziel < n.start) === (p.ziel < p.start) ? da.at(-1) ?? null : null; }
    }
    if (n.tage) { const ids = new Set(n.punkte.map(x => x.id)); for (const [t, v] of Object.entries(n.tage)) { if (Array.isArray(v)) { const r = v.filter(x => ids.has(x)); if (r.length) n.tage[t] = r; else delete n.tage[t]; } else if (!ids.has(v)) delete n.tage[t]; } }
    if (neu) n.pos = (seiten.at(-1)?.pos ?? 0) + 1; $('.btn.main', l).disabled = true;
    try { await s.put('seite/' + n.id, n); } catch (x) { $('.btn.main', l).disabled = false; return fail('Das wurde nicht gespeichert', x); }
    l.remove(); if (neu) { seiten.push(n); if (root) gehe(seiten.length); } else { seiten[seiten.indexOf(p)] = n; if (root) malen(); }
  };
  bild(); if (zeile) $(`[data-p="${palette}"]`, l)?.closest('.row').scrollIntoView({ block: 'center' }); if (neu && !d.titel) $('[data-f=titel]', l).focus({ preventScroll: true });
}

// ---------- Anmeldung bei der Hülle ----------
const wach = () => { if (document.hidden || !root || tag === today()) return; tag = today(); ansicht.clear(); if (!dreht && !kleben && !$('#layers').firstChild) setze(nr); };   // neuer Tag: „Heute“ wandert mit
const RINGE = [9, 15.500, 22, 78, 84.500, 91].map(y => `<svg style="top:${y}%" viewBox="0 0 44 26" aria-hidden="true"><circle cx="34" cy="17" r="5" fill="#5b4a46"/><path d="M34 17C31 3 9 2 6 15" fill="none" stroke="#8d8683" stroke-width="5.500" stroke-linecap="round"/><path d="M33 15.500C30 4 11 3 7 13.500" fill="none" stroke="#f4f1ef" stroke-width="2" stroke-linecap="round"/></svg>`).join('');
export default {
  async auf(r) {
    root = r; kleben = false; wahl = -1; dreht = null; tag = today(); ansicht.clear(); await laden(); if (root !== r) return;
    r.innerHTML = `<div class="jbuch"><div class="jseite"><div class="jstapel"></div><div class="jringe">${RINGE}</div></div></div><div class="jleiste" role="toolbar" aria-label="Journal"></div>`;
    r.addEventListener('click', tippen); finger($('.jstapel', r)); document.addEventListener('visibilitychange', wach);
    let id; try { id = localStorage.journalSeite; } catch { /* beginnt beim Inhalt */ } setze(seiten.findIndex(p => p.id === id) + 1);
  },
  zu() { document.removeEventListener('visibilitychange', wach); dreht = null; root = null; },
  async neu(daten) { const r = root; if (daten) { kleben = false; wahl = -1; await laden(); } if (root && root === r) setze(nr); },
};
