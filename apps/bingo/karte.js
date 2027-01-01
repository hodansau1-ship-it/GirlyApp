// Regeln und Aussehen einer Bingo-Karte, ohne Speicher und ohne Bedienung.
// Karte: { id, titel, fuss, schrift, farbe, sp, ze, erstellt, sticker: [oben links, oben rechts, unten links, unten rechts], felder: [{ t: Text, an: geschafft }] } mit sp × ze Feldern, zeilenweise
import { esc } from '../../kern/ui.js';
import { sticker } from '../../kern/sticker.js';
export const MIN = 3, MAX = 7;
export const FARBEN = [['rose', 'Rosé', '#eaa3a6'], ['braun', 'Braun', '#7b5136'], ['lila', 'Lila', '#bea2dc'], ['gruen', 'Grün', '#74c4a2'], ['blau', 'Blau', '#86bee0'], ['orange', 'Orange', '#f4ad63'], ['bunt', 'Bunt', '']];
const BUNT = ['#eaa3a6', '#f4ad63', '#f3d36b', '#74c4a2', '#86bee0', '#bea2dc'];
const farbe = (k, i) => k.farbe === 'bunt' ? BUNT[(i % k.sp + 2 * Math.floor(i / k.sp)) % 6] : (FARBEN.find(f => f[0] === k.farbe) ?? FARBEN[0])[2];
// Alle Reihen: waagerecht, senkrecht und bei quadratischen Karten beide Diagonalen
export function reihen({ sp, ze }) {
  const n = l => Array.from({ length: l }, (_, i) => i), r = [...n(ze).map(z => n(sp).map(s => z * sp + s)), ...n(sp).map(s => n(ze).map(z => z * sp + s))];
  if (sp === ze) r.push(n(sp).map(i => i * sp + i), n(sp).map(i => i * sp + sp - 1 - i)); return r;
}
export const volle = k => reihen(k).filter(r => r.every(i => k.felder[i].an));
export const geschafft = k => k.felder.filter(f => f.an).length;
export const stand = k => { const v = volle(k).length; return `${geschafft(k)} von ${k.felder.length} geschafft${v ? `, ${v} ${v === 1 ? 'Reihe' : 'Reihen'} voll` : ''}`; };
// Neue Größe: Jedes Feld behält seinen Platz. Beschriftete Felder, deren Platz wegfällt, rücken in leere Felder. `weg` passt nicht mehr hinein.
export function umbauen(k, sp, ze) {
  const neu = Array.from({ length: sp * ze }, () => ({ t: '', an: false })), rest = [];
  k.felder.forEach((f, i) => { const s = i % k.sp, z = Math.floor(i / k.sp); if (s < sp && z < ze) neu[z * sp + s] = f; else if (f.t) rest.push(f); });
  for (let i = 0; i < neu.length && rest.length; i++) if (!neu[i].t) neu[i] = rest.shift();
  return { felder: neu, weg: rest };
}
// Kurze Wörter werden wie im Notizbuch über die ganze Breite verteilt
const wort = (t, art, cls, [l, r]) => { t = t.trim(); const bild = id => l || r ? `<span class="sticker">${id ? sticker(id) : ''}</span>` : ''; if (!t && !l && !r) return ''; const weit = art !== 'lettering' && [...t].length <= 7 && !/\s/.test(t);
  return `<div class="zeile ${cls}">${bild(l)}<div class="wort ${art === 'lettering' ? 'lettering' : 'bauchig'} ${weit ? 'weit' : ''}" style="--n:${Math.max(7, [...t].length) * (l || r ? 1.4 : 1)}">${weit ? `<span class="nurton">${esc(t)}</span>${[...t].map(b => `<i aria-hidden="true">${esc(b)}</i>`).join('')}` : esc(t)}</div>${bild(r)}</div>`; };
// Seitenverhältnis der Felder: Viele Zeilen werden flacher, damit die Karte möglichst auf einen Bildschirm passt
const format = (sp, ze) => (1 / sp) / Math.min(1.35 / sp, Math.max(.6 / sp, 1.15 / ze));
const HERZ = '<svg class="herz" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S3.500 15 3.500 9.200A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2.200C20.500 15 12 20 12 20z"/></svg>';
export function blatt(k, klein = false) {
  const st4 = k.sticker ?? [];
  const voll = new Set(volle(k).flat());
  const feld = (f, i) => { const c = `feld ${f.an ? 'an' : ''} ${voll.has(i) ? 'voll' : ''} ${(i % k.sp + Math.floor(i / k.sp)) % 2 ? 'quer' : ''}`, st = `style="--f:${farbe(k, i)}"`, filz = '<i class="filz"></i>';
    return klein ? `<span class="${c}" ${st}>${filz}</span>` : `<button class="${c}" ${st} data-i="${i}" aria-pressed="${f.an}" aria-label="${esc(f.t || `Feld ${i + 1}, noch leer`)}">${filz}<span class="t" lang="de">${esc(f.t)}</span>${HERZ}</button>`; };
  return `<div class="papier blatt ${klein ? 'klein' : ''} ${k.farbe === 'braun' ? 'dunkel' : ''}"><div class="ringe" aria-hidden="true"></div>${wort(k.titel, k.schrift, 'titel', st4)}<div class="raster" style="--sp:${k.sp};--format:${format(k.sp, k.ze).toFixed(3)}">${k.felder.map(feld).join('')}</div>${wort(k.fuss, k.schrift, 'fuss', st4.slice(2))}</div>`;
}
// Schrift je Feld so groß wie möglich. Erst wenn ein Wort auch klein nicht passt, wird es getrennt.
export function einpassen(el) {
  const ts = [...el.querySelectorAll('.blatt:not(.klein) .t')]; if (!ts.length) return; const w = ts[0].parentNode.clientWidth, max = Math.min(22, w * .25), klein = Math.min(14, Math.max(10.5, w * .2));   // unter dieser Größe wird lieber getrennt
  const passt = t => t.scrollWidth <= t.clientWidth && t.scrollHeight <= t.parentNode.clientHeight - 4, runde = (l, von, bis) => { for (let s = von; l.length && s >= bis; s -= .5) { l.forEach(t => { t.style.fontSize = `${s}px`; }); const ok = l.map(passt); l = l.filter((_, i) => !ok[i]); } return l; };
  ts.forEach(t => t.classList.remove('trennen', 'kurz')); const r = runde(ts.filter(t => t.textContent), Math.max(max, 11), klein); r.forEach(t => t.classList.add('trennen')); runde(r, klein + 1.5, 9).forEach(t => t.classList.add('kurz'));
}
