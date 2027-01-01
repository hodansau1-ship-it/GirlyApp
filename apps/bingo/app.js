// Bingo: eigene Karten anlegen, beschriften und Felder abhaken. Jede Karte liegt unter „karte/<id>“.
import { $, $$, layer, ask, toast, fail, esc, ic } from '../../kern/ui.js';
import { speicher } from '../../kern/speicher.js';
import { sticker, stickerWaehlen } from '../../kern/sticker.js';
import { MIN, MAX, FARBEN, blatt, einpassen, volle, geschafft, stand, umbauen } from './karte.js';
import { THEMEN, ideen, vorschlag } from './ideen.js';
const s = speicher('bingo');
let root, karten = [], offen = null, schreiben = false, waechter = null, uhr = 0, listeY = 0;   // offen: Karte, die gerade zu sehen ist; schreiben: Antippen beschriftet statt abzuhaken

const laden = async () => { karten = (await s.all('karte/')).map(x => x.wert).sort((a, b) => b.erstellt - a.erstellt); };
async function sichern(k) { try { await s.put(`karte/${k.id}`, k); return true; } catch (e) { fail('Die Karte wurde nicht gespeichert', e); return false; } }

// ---------- Übersicht ----------
function uebersicht() {
  offen = null; waechter?.disconnect(); feierEnde();
  root.innerHTML = `<main><div class="page"><div class="bar"><h1 class="kopfwort lettering">Meine Bingo-Karten</h1></div>${karten.length ? `<div class="karten">${karten.map(k => `<button class="karte" data-karte="${k.id}">${blatt(k, true)}<b>${esc(k.titel || 'Ohne Titel')}</b><small>${stand(k)}</small></button>`).join('')}<button class="karte neu" data-neu><span>${ic('plus')}</span><b>Neue Karte</b></button></div>`
    : `<div class="papier leer"><p>Hier sammelst du, was du erleben oder schaffen möchtest. Wähle eine Größe, beschrifte die Felder und male aus, was geschafft ist.</p><button class="btn main" data-neu>${ic('plus')}Erste Karte anlegen</button></div>`}</div></main>`;
  $('main', root).scrollTop = listeY;
}

// ---------- Eine Karte ----------
function karte(still) {
  const y = still ? $('main', root)?.scrollTop ?? 0 : 0; if (!still) feierEnde();
  const k = offen;
  root.innerHTML = `<main><div class="page eine ${schreiben ? 'schreibt' : ''}" ${still ? 'style="animation:none"' : ''}><div class="bar"><button class="alle" data-alle>${ic('left')}Alle Karten</button><button class="aendern" data-form>${ic('pen')}Bearbeiten</button></div>${blatt(k)}
    <div class="leiste"><p class="stand" role="status"></p>${schreiben && k.felder.some(f => !f.t) ? '<button class="btn fuellen" data-fuellen>Leere Felder mit Ideen füllen</button>' : ''}<div class="seg"><button data-modus="" aria-pressed="${!schreiben}">Abhaken</button><button data-modus="1" aria-pressed="${schreiben}">Beschriften</button></div></div></div></main>`;
  const halten = () => { const m = $('main', root); if (y && offen === k && m) m.scrollTop = y; }; standText(); einpassen(root); halten(); if (y) requestAnimationFrame(halten);
  waechter?.disconnect(); let breite = 0; waechter = new ResizeObserver(([e]) => { const b = Math.round(e.contentRect.width); if (breite && b !== breite) einpassen(root); breite = b; }); waechter.observe($('.raster', root));
}
const standText = () => { const k = offen, leer = k.felder.filter(f => !f.t).length; $('.stand', root).textContent = schreiben ? (leer ? `Tippe auf ein Feld und schreibe hinein. Noch ${leer} ${leer === 1 ? 'Feld' : 'Felder'} leer.` : 'Tippe auf ein Feld, um den Text zu ändern.') : stand(k); };
async function abhaken(i) {
  const k = offen, f = k.felder[i], vorher = volle(k).length; f.an = !f.an; const reihen = volle(k), voll = new Set(reihen.flat());
  $$('.feld', root).forEach((e, n) => { e.classList.toggle('voll', voll.has(n)); if (n === i) { e.classList.toggle('an', f.an); e.classList.toggle('malt', f.an); e.setAttribute('aria-pressed', f.an); } }); standText();
  if (!f.an) toast('Das Feld ist wieder offen');
  if (f.an && geschafft(k) === k.felder.length) feiern('Alles geschafft!', 110); else if (reihen.length > vorher) feiern(reihen.length - vorher > 1 ? 'Doppel-Bingo!' : 'Bingo!', 60);
  if (!await sichern(k)) { f.an = !f.an; if (offen === k) karte(true); }
}

// ---------- Feier ----------
function feierEnde() { clearTimeout(uhr); root?.querySelector('.feier')?.remove(); }
function feiern(text, menge) {
  feierEnde(); const d = document.createElement('div'); d.className = 'feier'; d.setAttribute('role', 'status'); const farben = ['#eaa3a6', '#f4ad63', '#f3d36b', '#74c4a2', '#86bee0', '#bea2dc'], zufall = (a, b) => (a + Math.random() * (b - a)).toFixed(1);
  const ruhig = matchMedia('(prefers-reduced-motion:reduce)').matches;
  d.innerHTML = `${ruhig ? '' : Array.from({ length: menge }, (_, i) => `<i style="left:${zufall(0, 100)}%;background:${farben[i % 6]};--x:${zufall(-70, 70)}px;--d:${zufall(200, 900)}deg;animation-delay:${zufall(0, .7)}s;animation-duration:${zufall(1.6, 2.8)}s;${i % 3 ? '' : 'border-radius:50%;'}"></i>`).join('')}<b class="lettering">${text}</b>`;
  root.append(d); uhr = setTimeout(feierEnde, 3400);
}

// ---------- Felder beschriften ----------
async function fuellen() {
  const k = offen, alt = k.felder; k.felder = alt.map(f => ({ ...f })); for (const f of k.felder) if (!f.t) f.t = vorschlag(k.felder.map(x => x.t), k.thema);
  if (!await sichern(k)) k.felder = alt; else { schreiben = false; toast('Fertig beschriftet. Jetzt kannst du abhaken.'); } if (offen === k) karte(true);
}
function feldFenster(i) {
  const k = offen, n = k.felder.length, l = layer(`<div class="sheet"><div class="bar"><h2></h2><button class="btn main fertig" data-fertig data-zu>Fertig</button></div><input class="field" maxlength="60" enterkeyhint="next" autocomplete="off" aria-label="Text im Feld" placeholder="Was möchtest du schaffen?"><div class="reihe"><button class="btn" data-zur="-1" aria-label="Voriges Feld">${ic('left')}</button><button class="btn" data-idee>Idee vorschlagen</button><button class="btn" data-zur="1" aria-label="Nächstes Feld">${ic('right')}</button></div></div>`, 'layer', 'Feld beschriften'), ein = $('input', l);
  let geaendert = false; const lueckig = k.felder.some(f => !f.t);
  const zeigen = () => { $('h2', l).textContent = `Zeile ${Math.floor(i / k.sp) + 1}, Feld ${i % k.sp + 1}`; ein.value = k.felder[i].t; };
  const merken = () => { const t = ein.value.trim(), f = k.felder[i]; if (t === f.t) return; k.felder[i] = { t, an: !!t && f.an }; geaendert = true; };
  const weiter = d => { merken(); if (geaendert) { geaendert = false; sichern(k); } i = (i + d + n) % n; zeigen(); ein.focus(); };
  const vv = window.visualViewport, heben = () => { l.style.bottom = `${Math.max(0, innerHeight - vv.offsetTop - vv.height)}px`; };   // über die Tastatur
  vv?.addEventListener('resize', heben); vv?.addEventListener('scroll', heben);
  const zu = async () => { merken(); vv?.removeEventListener('resize', heben); vv?.removeEventListener('scroll', heben); l.remove(); if (lueckig && k.felder.every(f => f.t)) { schreiben = false; toast('Alle Felder sind beschriftet. Jetzt kannst du abhaken.'); } if (offen === k) karte(true); if (geaendert) await sichern(k); };
  l.onclick = e => { if (e.target === l) return zu(); const b = e.target.closest('button'); if (!b) return; if ('fertig' in b.dataset) zu(); else if (b.dataset.zur) weiter(+b.dataset.zur); else { ein.value = vorschlag(k.felder.map(f => f.t).concat(ein.value), k.thema); ein.focus(); } };
  ein.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); weiter(1); } };
  zeigen(); ein.focus();
}

// ---------- Karte anlegen und bearbeiten ----------
function formular(alt) {
  const e = alt ? { ...alt, sticker: [...alt.sticker ?? []] } : { titel: 'BINGO', sticker: [], fuss: String(new Date().getFullYear()), schrift: 'bauchig', farbe: 'rose', sp: 5, ze: 5, felder: [] }; let thema = 'leer', eigen = false, eigeneFarbe = false, eigeneSchrift = false, eigeneSticker = false;
  const zahl = (k, t) => `<div class="row"><span>${t}</span><div class="zahl"><button data-z="${k}" data-d="-1" aria-label="Weniger ${t}">−</button><output data-o="${k}"></output><button data-z="${k}" data-d="1" aria-label="Mehr ${t}">+</button></div></div>`;
  const l = layer(`<div class="sheet formular"><div class="bar"><h2>${alt ? 'Karte bearbeiten' : 'Neue Karte'}</h2><button class="round" data-zu aria-label="Abbrechen">${ic('x')}</button></div><div class="vorschau"></div>
    ${alt ? '' : `<h3>Womit möchtest du beginnen?</h3><p class="soft small wisch"></p><div class="wahl">${THEMEN.map(t => `<button data-thema="${t.id}"><span>${t.sticker ? sticker(t.sticker[0]) : ic('plus')}</span>${t.name}</button>`).join('')}</div>`}
    <div class="card list"><label class="row"><span>Titel</span><input type="text" data-k="titel" maxlength="24" value="${esc(e.titel)}" placeholder="Ohne Titel"></label><label class="row"><span>Text unten</span><input type="text" data-k="fuss" maxlength="24" value="${esc(e.fuss)}" placeholder="Leer"></label>${zahl('sp', 'Spalten')}${zahl('ze', 'Zeilen')}</div>
    <h3>Schrift</h3><div class="seg"><button data-schrift="bauchig"><span class="bauchig">Rund</span></button><button data-schrift="lettering"><span class="lettering">Geschwungen</span></button></div>
    <h3>Stift</h3><div class="stifte">${FARBEN.map(([id, n, f]) => `<button data-farbe="${id}" aria-label="${n}" ${f ? `style="--f:${f}"` : ''}></button>`).join('')}</div>
    <h3>Sticker</h3><div class="plaetze"></div>
    ${alt ? '<div class="stack"><button class="btn" data-neustart>Alle Häkchen entfernen</button><button class="btn danger" data-weg>Karte löschen</button></div>' : ''}<div class="unten"><button class="btn main" data-ok>${alt ? 'Speichern' : 'Karte anlegen'}</button></div></div>`, 'layer', alt ? 'Karte bearbeiten' : 'Neue Karte');
  const malen = () => {
    if (!alt) { const t = THEMEN.find(x => x.id === thema).liste; $('.wisch', l).textContent = t ? `Zum Beispiel: ${t.slice(0, 3).join(', ')}` : `${THEMEN.length - 1} Vorlagen, wische nach links für mehr`; }
    $('.plaetze', l).innerHTML = ['Oben links', 'Oben rechts', 'Unten links', 'Unten rechts'].map((n, i) => { const id = e.sticker[i]; return `<button data-platz="${i}" aria-label="${n}: Sticker ${id ? 'entfernen' : 'auswählen'}"><span>${id ? `${sticker(id)}<em>${ic('x')}</em>` : ic('plus')}</span><small>${n}</small></button>`; }).join('');
    for (const o of $$('[data-o]', l)) o.textContent = e[o.dataset.o]; for (const b of $$('[data-z]', l)) b.disabled = b.dataset.d < 0 ? e[b.dataset.z] <= MIN : e[b.dataset.z] >= MAX;
    for (const [d, w] of [['schrift', e.schrift], ['farbe', e.farbe], ['thema', thema]]) for (const b of $$(`[data-${d}]`, l)) b.setAttribute('aria-pressed', b.dataset[d] === w);
    const { felder } = alt ? umbauen(alt, e.sp, e.ze) : { felder: Array.from({ length: e.sp * e.ze }, (_, i) => ({ t: '', an: i % 7 === 2 || i % 11 === 6 })) }; $('.vorschau', l).innerHTML = blatt({ ...e, felder }, true);
  };
  l.oninput = x => { const k = x.target.dataset.k; if (!k) return; e[k] = x.target.value; if (k === 'titel') eigen = true; malen(); };
  const schritte = {
    zu: () => l.remove(), z: b => { e[b.dataset.z] = Math.min(MAX, Math.max(MIN, e[b.dataset.z] + +b.dataset.d)); malen(); }, schrift: b => { e.schrift = b.dataset.schrift; eigeneSchrift = true; malen(); }, farbe: b => { e.farbe = b.dataset.farbe; eigeneFarbe = true; malen(); },
    thema: b => { thema = b.dataset.thema; const t = THEMEN.find(x => x.id === thema); if (!eigen) $('[data-k=titel]', l).value = e.titel = t.titel ?? 'BINGO'; if (!eigeneSticker) e.sticker = [...t.sticker ?? []]; if (!eigeneFarbe) e.farbe = t.farbe ?? 'rose'; if (!eigeneSchrift) e.schrift = t.schrift ?? 'bauchig'; malen(); },
    platz: async b => { const i = +b.dataset.platz, id = e.sticker[i] ? null : await stickerWaehlen(); if (!e.sticker[i] && !id) return; e.sticker = [0, 1, 2, 3].map(n => n === i ? id : e.sticker[n] ?? null); eigeneSticker = true; malen(); },
    neustart: async () => { if (!await ask({ title: 'Alle Häkchen entfernen?', text: 'Die Texte bleiben stehen, alle Felder sind wieder offen.', ok: 'Häkchen entfernen', danger: true })) return; const k = { ...alt, felder: alt.felder.map(f => ({ ...f, an: false })) }; await uebernehmen(k); },
    weg: async () => { if (!await ask({ title: 'Karte löschen?', text: `„${alt.titel || 'Ohne Titel'}“ wird mit allen Feldern von diesem Gerät entfernt.`, ok: 'Löschen', danger: true })) return; try { await s.del(`karte/${alt.id}`); } catch (x) { return fail('Löschen hat nicht geklappt', x); } karten = karten.filter(k => k.id !== alt.id); l.remove(); zurueck(); toast('Karte gelöscht'); },
    ok: async b => {
      let felder; if (alt) { const u = umbauen(alt, e.sp, e.ze); if (u.weg.length && !await ask({ title: 'Nicht alle Felder passen', text: `Auf der kleineren Karte ${u.weg.length === 1 ? 'fällt ein Feld' : `fallen ${u.weg.length} Felder`} weg: ${u.weg.map(f => `„${f.t}“`).join(', ')}.`, ok: 'Trotzdem verkleinern', danger: true })) return; felder = u.felder; }
      else { const t = ideen(thema, e.sp * e.ze); felder = Array.from({ length: e.sp * e.ze }, (_, i) => ({ t: t[i] ?? '', an: false })); }
      b.disabled = true; await uebernehmen({ ...e, titel: e.titel.trim(), fuss: e.fuss.trim(), felder, thema: alt ? alt.thema : thema, id: alt?.id ?? neueId(), erstellt: alt?.erstellt ?? Date.now() }); b.disabled = false;
    },
  };
  async function uebernehmen(k) { if (!await sichern(k)) return; l.remove(); const i = karten.findIndex(x => x.id === k.id); if (i < 0) { karten.unshift(k); schreiben = thema === 'leer'; oeffnen(k); } else { karten[i] = offen = k; karte(true); } }
  l.onclick = x => { const b = x.target.closest('button'); if (b) for (const a in schritte) if (a in b.dataset) return schritte[a](b); };
  malen();
}
const neueId = () => crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

// ---------- Zurückwischen: von der Karte zur Übersicht, erst dann zur Startseite ----------
const merke = id => { try { history.pushState({ karte: id }, '', '#bingo'); } catch { /* in der Vorschau nicht erlaubt */ } };
function oeffnen(k) { offen = k; merke(k.id); karte(); }
function zurueck() { if (history.state?.karte) history.back(); else uebersicht(); }
function verlauf() {
  if (location.hash !== '#bingo') return;
  if ($('#layers').firstChild && offen) { merke(offen.id); return; }   // ein offenes Fenster schützt die Eingabe
  const k = karten.find(x => x.id === history.state?.karte); if (k) { offen = k; schreiben = false; karte(); } else uebersicht();
}

export default {
  async auf(r) {
    root = r; schreiben = false; listeY = 0; await Promise.all([laden(), ...['16px Hand', '16px Lettering', '700 16px Bauchig'].map(f => document.fonts.load(f).catch(() => {}))]); if (root !== r || !r.isConnected) return;
    addEventListener('popstate', verlauf); offen = karten.find(k => k.id === history.state?.karte) ?? null; offen ? karte() : uebersicht();
    r.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (!offen) listeY = $('main', r).scrollTop;
      if ('neu' in d) formular(); else if ('fuellen' in d) { b.disabled = true; fuellen(); } else if (d.karte) { schreiben = false; oeffnen(karten.find(k => k.id === d.karte)); } else if ('alle' in d) zurueck(); else if ('form' in d) formular(offen);
      else if ('modus' in d) { schreiben = !!d.modus; karte(true); } else if (d.i) { if (schreiben || !offen.felder[d.i].t) feldFenster(+d.i); else abhaken(+d.i); }
    };
  },
  zu() { removeEventListener('popstate', verlauf); waechter?.disconnect(); feierEnde(); root = offen = null; },
  async neu(daten) { if (daten) await laden(); const k = offen && karten.find(x => x.id === offen.id); if (k) { offen = k; karte(true); } else uebersicht(); },
};
