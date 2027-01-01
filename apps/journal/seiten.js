// Seitenarten, Vorlagen und das Zeichnen einer Seite. Hier wird nichts gespeichert und nichts angetippt (das macht app.js).
import { esc, ic, MON, parts, iso, daysIn, long, today } from '../../kern/ui.js';
import { sticker } from '../../kern/sticker.js';

// Pastelltöne. Gespeichert wird der Name oder ein eigener Farbton als #rrggbb.
export const FARBEN = { rosa: ['Rosa', '#f9bfd3'], blassrosa: ['Zartrosa', '#fce1e7'], rot: ['Koralle', '#f7aca8'], orange: ['Pfirsich', '#fccb9f'], gelb: ['Vanille', '#fbe79a'], oliv: ['Pistazie', '#d5e0a3'], gruen: ['Mint', '#a6dec3'], hellblau: ['Eisblau', '#cdeaf3'], blau: ['Himmelblau', '#a9cff2'], flieder: ['Flieder', '#c9bdf2'], beere: ['Mauve', '#e2b2de'], braun: ['Karamell', '#dfc6ab'], grau: ['Hellgrau', '#dad5d1'] };
const eigen = k => /^#[0-9a-f]{6}$/i.test(k);
export const farbe = k => eigen(k) ? k : (Object.hasOwn(FARBEN, k) ? FARBEN[k] : FARBEN.grau)[1];
export const farbname = k => eigen(k) ? 'Eigene Farbe' : (Object.hasOwn(FARBEN, k) ? FARBEN[k] : FARBEN.grau)[0];
const BUNT = ['flieder', 'rosa', 'oliv', 'orange', 'gelb', 'blau', 'rot'];
// Farben von Meilensteinen und freien Seiten, die sich der Reihe nach abwechseln
export const reihe = p => Array.isArray(p.farben) && p.farben.length ? p.farben : p.farbe && p.farbe !== 'bunt' ? [p.farbe] : BUNT;
export const PAPIERE = { weiss: ['Weiß', '#fffefb'], creme: ['Creme', '#fdf5e3'], rosa: ['Rosé', '#fdeef1'], flieder: ['Flieder', '#f4f0fc'], blau: ['Hellblau', '#edf6fb'], mint: ['Mint', '#edf8f1'] };
export const papier = p => (Object.hasOwn(PAPIERE, p?.papier ?? '') ? PAPIERE[p.papier] : PAPIERE.weiss)[1];
export const ARTEN = { jahr: 'Jahresraster', gewohnheit: 'Gewohnheiten', meilen: 'Meilensteine', leer: 'Freie Seite' };
export const STILE = { lettering: 'Schwungvoll', bauchig: 'Bunt', schatten: 'Mit Schatten' };
export const neueId = () => crypto.randomUUID().slice(0, 8);

// ---------- Vorlagen ----------
const punkte = (...l) => l.map(([name, farbe]) => ({ id: neueId(), name, farbe }));
const ecken = (a, b) => [[a, 15, -6], [b, 91, 6]].filter(x => x[0]).map(([id, x, r]) => ({ id, x, y: 11, g: 13, r }));
export const VORLAGEN = [
  ['hantel', 'Workout', 'Jahresraster: Trainingstage und Ruhetage', () => ({ typ: 'jahr', titel: 'Workout Tracker', stil: 'bauchig', punkte: punkte(['Trainingstag', 'gruen'], ['Ruhetag', 'orange']), sticker: ecken('hantel', 'turnschuh') })],
  ['wolke', 'Ängste', 'Jahresraster: jeder Tag von „keine“ bis „sehr stark“', () => ({ typ: 'jahr', titel: 'Angst Tracker', stil: 'schatten', punkte: punkte(['Keine', 'blassrosa'], ['Leicht', 'beere'], ['Mittel', 'hellblau'], ['Stark', 'oliv'], ['Sehr stark', 'gelb']), sticker: ecken('wolke', 'sonne') })],
  ['kuerbis', 'Gewohnheiten', 'Monat für Monat abhaken, was du geschafft hast', () => ({ typ: 'gewohnheit', titel: 'Habit Tracker', stil: 'lettering', punkte: punkte(...['Spazieren', 'Workout', 'Kräutertee', '2 Liter Wasser', 'Meditieren', 'Aufräumen'].map((n, i) => [n, ['gruen', 'flieder', 'oliv', 'blau', 'orange', 'rosa'][i]])), sticker: ecken('kuerbis', 'fledermaus') })],
  ['blume', 'Gewicht', 'Meilensteine: in kleinen Schritten zum Ziel', () => ({ typ: 'meilen', titel: 'Weight Loss Tracker', stil: 'lettering', start: '', ziel: '', schritt: 1, einheit: 'kg', sticker: ecken('blume', 'apfel') })],
  ['schwein', 'Sparen', 'Meilensteine: Schritt für Schritt zum Sparziel', () => ({ typ: 'meilen', titel: 'Mein Sparziel', stil: 'lettering', start: 0, ziel: 1000, schritt: 50, einheit: '€', sticker: ecken('schwein', 'muenzen') })],
  ['turnschuh', 'Laufen', 'Meilensteine: Kilometer sammeln', () => ({ typ: 'meilen', titel: 'Lauf Tracker', stil: 'bauchig', start: 0, ziel: 100, schritt: 5, einheit: 'km', sticker: ecken('turnschuh', 'pokal') })],
];
export const LEERE = [
  ['jahr', 'Eigenes Jahresraster', 'Zwölf Monate, eigene Farben und Bedeutungen', () => ({ typ: 'jahr', titel: '', stil: 'lettering', punkte: punkte(['', 'gruen'], ['', 'orange']), sticker: [] })],
  ['gewohnheit', 'Eigene Gewohnheiten', 'Beliebige Zeilen zum täglichen Abhaken', () => ({ typ: 'gewohnheit', titel: '', stil: 'lettering', punkte: punkte(['', 'rosa'], ['', 'gruen'], ['', 'flieder']), sticker: [] })],
  ['meilen', 'Eigene Meilensteine', 'Von einer Zahl zur anderen, aufwärts oder abwärts', () => ({ typ: 'meilen', titel: '', stil: 'lettering', start: '', ziel: '', schritt: '', einheit: '', sticker: [] })],
  ['leer', 'Freie Seite', 'Platz für Text, Listen und Sticker', () => ({ typ: 'leer', titel: '', stil: 'lettering', text: '', punkte: [], sticker: [] })],
];
const zeichen = { jahr: '<path d="M4 4h16v16H4zM4 9.300h16M4 14.700h16M9.300 4v16M14.700 4v16"/>', gewohnheit: '<path d="M4 5h5v5H4zM4 14h5v5H4zM12 7.500h8M12 16.500h8"/>', meilen: '<path d="M3 5h6v5H3zM15 5h6v5h-6zM9 7.500h6M18 10v4M15 14h6v5h-6z"/>', leer: '<path d="M6 3.500h12v17H6zM9 8h6M9 12h6M9 16h3"/>' };
export const artZeichen = t => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${zeichen[t]}</svg>`;

// ---------- Zahlen ----------
export function zahl(t) {   // versteht 204,4 und 1.000 und 1.000,50; sonst NaN
  t = String(t ?? '').replace(/\s/g, ''); if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  return /^-?\d+(\.\d+)?$/.test(t) ? +t : NaN;
}
export const zeige = n => Number(n).toLocaleString('de-DE', { maximumFractionDigits: 3 });
export const anzahlSchritte = p => Math.ceil(Math.abs(p.ziel - p.start) / p.schritt);
// Kästchen zwischen Start und Ziel, auf runde Vielfache des Schritts gelegt. Das letzte ist immer das Ziel. Gerechnet wird in ganzen Tausendsteln.
export function schritte(p) {
  const [S, Z, T] = [p.start, p.ziel, p.schritt].map(n => Math.round(Number(n) * 1000)), ab = Z < S, out = []; if (!(T > 0) || S === Z || anzahlSchritte(p) > 400) return out;
  for (let v = ab ? Math.ceil(S / T) * T - T : Math.floor(S / T) * T + T; ab ? v > Z : v < Z; v += ab ? -T : T) out.push(v / 1000);
  return [...out, Z / 1000];
}
export const erreicht = (p, v) => p.stand != null && (p.ziel < p.start ? v >= p.stand : v <= p.stand);

// ---------- Zeichnen ----------
const filz = f => `filz" style="--f:${farbe(f)}`;
function titel(p) {
  const t = p.titel, n = Math.max(t.length, 1), cq = (breit, min) => Math.max(min, Math.min(10, 60 / (breit * n))).toFixed(2);
  if (p.stil === 'bauchig') {
    const fs = p.typ === 'meilen' || !p.punkte?.length ? reihe(p) : [...new Set(p.punkte.map(x => x.farbe))]; let i = 0;
    return `<h1 class="bauchig" aria-label="${esc(t)}" style="--g:${cq(.62, 8)}cqw">${t.split(/\s+/).map(w => `<span class="wort" aria-hidden="true">${[...w].map(c => `<span style="color:${farbe(fs[i++ % fs.length])}">${esc(c)}</span>`).join('')}</span>`).join(' ')}</h1>`;
  }
  if (p.stil === 'schatten') return `<h1 class="schattig" style="--g:${cq(.5, 6)}cqw"><span class="hinten" aria-hidden="true">${esc(t)}</span><span class="lettering">${esc(t)}</span></h1>`;
  return `<h1 class="lettering" style="--g:${cq(.5, 6.5)}cqw">${esc(t)}</h1>`;
}
const wechsel = (was, text) => `<div class="wechsel"><button data-${was}="-1" aria-label="Zurück">${ic('left')}</button><b aria-live="polite">${text}</b><button data-${was}="1" aria-label="Weiter">${ic('right')}</button></div>`;
export const stifte = (p, stift) => `<div class="stifte" role="group" aria-label="Stift wählen">${p.punkte.map(x => `<button data-stift="${esc(x.id)}" aria-pressed="${stift === x.id}"><i class="${filz(x.farbe)}"></i>${esc(x.name)}</button>`).join('')}<button data-stift="weg" aria-pressed="${stift === 'weg'}"><i class="radierer"></i>Radierer</button></div>`;
const punkt = (p, id) => p.punkte.find(x => x.id === id);
export function tagfeld(p, d, text, frisch) {
  const x = punkt(p, p.tage?.[d]);
  return `<button data-tag="${d}" class="${d === today() ? 'heute ' : ''}${frisch === d ? 'frisch ' : ''}${x ? filz(x.farbe) : ''}" aria-label="${long(d)}: ${esc(x?.name ?? 'leer')}">${text}</button>`;
}
function jahr(p, { jahr: j, stift, frisch }) {
  let h = '<i></i>' + MON.map((m, i) => `<button class="mon" data-monat="${i + 1}" aria-label="${m} groß anzeigen">${m[0]}</button>`).join('');
  for (let t = 1; t <= 31; t++) { h += `<span class="tnr">${t}</span>`; for (let m = 1; m <= 12; m++) h += t > daysIn(j, m) ? '<i class="kein"></i>' : tagfeld(p, iso(j, m, t), '', frisch); }
  const s = punkt(p, stift), leer = !Object.keys(p.tage ?? {}).length;
  return wechsel('jahr', j) + `<div class="jspalten"><div class="jraster">${h}</div><div class="jneben">${stifte(p, stift)}<button class="heuteknopf" data-heute>${s ? `<i class="${filz(s.farbe)}"></i>Heute ausmalen` : 'Heute radieren'}</button></div><p class="tipp">${leer ? 'Wähle einen Stift und tippe auf einen Tag.' : 'Tippe oben auf einen Monat, um ihn groß zu sehen.'}</p></div>`;
}
function gewohnheit(p, { monat, frisch }) {
  const [j, m] = parts(monat), n = daysIn(j, m);
  const t = today(), [, tm, tt] = parts(t), heute = `<div class="heutebox" role="group" aria-label="Heute"><b>Heute, ${tt}. ${MON[tm - 1]}</b>${p.punkte.map(x => { const da = p.tage?.[t]?.includes?.(x.id); return `<button data-hak="${esc(x.id)}|${t}" aria-pressed="${!!da}"><i class="${da ? filz(x.farbe) : ''}"></i>${esc(x.name)}</button>`; }).join('')}</div>`;
  return heute + wechsel('mon', `${MON[m - 1]} ${j}`) + `<div class="gzeilen">${p.punkte.map(x => {
    let h = '', zahl = 0;
    for (let t = 1; t <= n; t++) { const d = iso(j, m, t), da = p.tage?.[d]?.includes?.(x.id); zahl += !!da; h += `<button data-hak="${esc(x.id)}|${d}" aria-pressed="${!!da}" aria-label="${esc(x.name)}, ${long(d)}" class="${d === today() ? 'heute ' : ''}${frisch === `${x.id}|${d}` ? 'frisch ' : ''}${da ? filz(x.farbe) : ''}">${t}</button>`; }
    return `<section><button class="gname" data-name="${esc(x.id)}" aria-label="${esc(x.name)} ändern"><span>${esc(x.name)}${ic('pen')}</span><small>${zahl} von ${n}</small></button><div class="gtage">${h}</div></section>`;
  }).join('')}</div>${p.punkte.length ? '' : '<p class="tipp">Tippe unten auf „Ändern“, um Gewohnheiten einzutragen.</p>'}`;
}
const PFEIL = '<svg class="pf" viewBox="0 0 24 24" aria-hidden="true"><path class="ger" d="M2 12.500c6-1 12-.5 19-.5M15.500 6.500c2 2.500 3.500 4 5.500 5.500-2 1.500-4 3-5.500 5.500"/><path class="eck" d="M6 3c-.5 4-.5 7 0 11 5 .5 9 0 15 0M16 9.500c1.500 2 3 3.500 5 4.500-2 1-3.500 2.500-5 4.500"/></svg>';
function meilen(p, { frisch }) {
  const l = schritte(p), farben = reihe(p), e = p.einheit ? ' ' + esc(p.einheit) : '', fertig = l.filter(v => erreicht(p, v)).length, lang = Math.max(...l.map(v => zeige(v).length), 0) > 5;
  const rest = Math.round(Math.abs(p.ziel - (p.stand ?? p.start)) * 1000) / 1000;
  return `<div class="startziel"><p>Start: <b>${zeige(p.start)}${e}</b></p><p>Ziel: <b>${zeige(p.ziel)}${e}</b></p></div><div class="mfelder ${lang ? 'lang' : ''}">${l.map((v, i) => { const da = erreicht(p, v); return `<span>${i ? PFEIL : ''}<button data-meile="${v}" aria-pressed="${da}" aria-label="${zeige(v)}${e}" class="${frisch === v ? 'frisch ' : ''}${da ? filz(farben[i % farben.length]) : ''}">${zeige(v)}</button></span>`; }).join('')}</div>
    <p class="stand ${fertig === l.length ? 'lettering' : ''}" aria-live="polite">${fertig === l.length ? 'Ziel erreicht!' : fertig ? `${fertig} von ${l.length} geschafft, noch ${zeige(rest)}${e}` : 'Tippe auf ein Kästchen, sobald du es erreicht hast.'}</p>`;
}
const frei = p => `${p.text ? `<p class="ftext">${esc(p.text)}</p>` : ''}${p.punkte?.length ? `<div class="fliste">${p.punkte.map((x, i) => `<button data-punkt="${esc(x.id)}" aria-pressed="${!!x.fertig}"><i class="${x.fertig ? filz(reihe(p)[i % reihe(p).length]) : ''}"></i><span>${esc(x.name)}</span></button>`).join('')}</div>` : ''}${p.text || p.punkte?.length ? '' : '<p class="tipp">Tippe unten auf „Ändern“, um etwas zu schreiben, oder klebe einen Sticker auf.</p>'}`;
const klebe = p => (p.sticker ?? []).map((s, i) => `<span class="st" data-st="${i}" style="left:${+s.x}cqw;top:${+s.y}cqw;width:${+s.g}cqw;transform:translate(-50%,-50%) rotate(${+s.r}deg)">${sticker(s.id)}</span>`).join('');
export const seite = (p, a) => `<div class="kopfzeile">${titel(p)}</div>${{ jahr, gewohnheit, meilen, leer: frei }[p.typ](p, a)}${klebe(p)}`;
export const inhalt = (titelText, seiten) => `<div class="kopfzeile">${titel({ titel: titelText, stil: 'lettering' })}</div>${seiten.length ? `<div class="inhalt">${seiten.map((p, i) => `<button data-zu="${i + 1}">${artZeichen(p.typ)}<span>${esc(p.titel)}</span><i></i><b>${i + 1}</b></button>`).join('')}</div><p class="tipp mitte">Zum Blättern nach links oder rechts wischen.</p>` : '<p class="tipp gross">Dein Journal ist noch leer.<br>Leg deine erste Seite an: einen Tracker, einen Kalender oder ein Ziel.</p>'}<button class="neuknopf" data-neu>${ic('plus')}Neue Seite</button>`;
