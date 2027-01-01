// Fotobuch: setzt jede Seite (DIN A4) auf einer Zeichenfläche und packt die Seiten als PDF zusammen. Alles geschieht auf dem Gerät.
import { loadImage, fitText, wrap, SERIF } from './engine.js';
import { openVideo } from './media.js';
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const SANS = '-apple-system, system-ui, sans-serif', PT = [595.28, 841.89];   // A4 in Punkt
// Verteilt die Aufnahmen: jeder Monat beginnt auf einer neuen Seite, darauf abwechselnd zwei bis vier Bilder. Ein einzelnes bleibt nur übrig, wenn der Monat nur eines hat.
export function planBook(items) {
  const pages = [], months = new Map(); for (const it of items) { const m = it.date.slice(0, 7); months.has(m) ? months.get(m).push(it) : months.set(m, [it]); }
  for (const [month, list] of months) for (let i = 0, k = 0; i < list.length; k++) { const left = list.length - i; let n = Math.min(left, [3, 4, 2, 4][k % 4]); if (left - n === 1) n = n === 4 ? 3 : n + 1; pages.push({ month, first: !i, items: list.slice(i, i + n) }); i += n; }
  return pages;
}
const esc = s => '<FEFF' + [...Array(s.length)].map((_, i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join('').toUpperCase() + '>';
// Kleinstmögliches PDF: je Seite ein JPEG in voller Größe.
function pdf(images, W, H, title) {
  const enc = new TextEncoder(), parts = [], at = []; let off = 0; const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); off += b.size ?? b.length; }, obj = (n, head, body) => { at[n] = off; put(`${n} 0 obj\n${head}\n`); if (body) { put('stream\n'); put(body); put('\nendstream\n'); } put('endobj\n'); };
  put('%PDF-1.4\n'); put(new Uint8Array([37, 226, 227, 207, 211, 10])); const N = images.length, draw = `q ${PT[0]} 0 0 ${PT[1]} 0 0 cm /B Do Q`;
  obj(1, '<< /Type /Catalog /Pages 2 0 R /Lang (de-DE) >>'); obj(2, `<< /Type /Pages /Count ${N} /Kids [${images.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] >>`); obj(3, `<< /Title ${esc(title)} /Producer (Mein Jahr) >>`); obj(4, `<< /Length ${draw.length} >>`, draw);
  images.forEach((b, i) => { obj(5 + i * 2, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PT[0]} ${PT[1]}] /Contents 4 0 R /Resources << /XObject << /B ${6 + i * 2} 0 R >> >> >>`); obj(6 + i * 2, `<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${b.size} >>`, b); });
  const start = off, n = 5 + N * 2; put(`xref\n0 ${n}\n0000000000 65535 f \n`); for (let i = 1; i < n; i++) put(`${String(at[i]).padStart(10, '0')} 00000 n \n`); put(`trailer\n<< /Size ${n} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${start}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
// Liefert ein zeichenbares Bild. Videos erscheinen mit einem Standbild vom Beginn ihres Ausschnitts.
async function picture(it, skipped) {
  try {
    if (it.kind === 'photo') return await loadImage(await it.load());
    const v = await openVideo(await it.load()); try { const c = await v.still(it.start ?? 0); if (c) return c; } finally { v.close(); }
  } catch (e) { console.warn(e); }
  skipped.push(it.date); return loadImage(it.thumb).catch(() => null);
}
const size = p => [p.naturalWidth || p.width, p.naturalHeight || p.height], free = p => { if (p instanceof HTMLCanvasElement) p.width = p.height = 0; else if (p) p.src = ''; };
export async function makeBook({ items, cover, title, subtitle = '', notes = true, dates = true, signal, onProgress = () => {} }) {
  // Bei sehr vielen Seiten etwas geringere Auflösung, damit die Datei handlich bleibt
  const plan = planBook(items), total = plan.length + 1, W = total > 130 ? 1654 : 2067, H = Math.round(W * PT[1] / PT[0]), q = total > 130 ? .8 : .87, mm = W / 210, out = [], skipped = [];
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d', { alpha: false }); x.imageSmoothingQuality = 'high';
  const stop = () => { if (signal?.aborted) throw new DOMException('Abgebrochen', 'AbortError'); };
  const fresh = () => { x.fillStyle = '#fffdfa'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; };
  const done = async () => { const b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (!b) throw new Error('Eine Seite ließ sich nicht speichern. Wähle bitte einen kürzeren Zeitraum.'); out.push(b); onProgress(out.length, total); };
  // Bild vollständig in den Rahmen setzen, darunter Datum und Kommentar. Alles zusammen steht mittig im Feld.
  const cell = async (it, X, Y, w, h) => {
    const note = notes ? String(it.note ?? '').replace(/\s+/g, ' ').trim() : '', [, m, d] = it.date.split('-').map(Number); let f = null, th = 0;
    if (note) { f = fitText(x, note, w * .96, 4.9 * mm, 3.3 * mm, 3); th += f.lines.length * f.size * 1.3 + 1.5 * mm; } if (dates) th += 6 * mm;
    const p = await picture(it, skipped), [pw, ph] = p ? size(p) : [4, 3], k = Math.min(w / pw, (h - th) / ph), iw = pw * k, ih = ph * k, top = Y + (h - th - ih) / 2, left = X + (w - iw) / 2;
    if (p) { x.save(); x.beginPath(); x.roundRect(left, top, iw, ih, 2 * mm); x.clip(); x.drawImage(p, left, top, iw, ih); x.restore(); free(p); } else { x.fillStyle = '#eadfd2'; x.fillRect(left, top, iw, ih); }
    let y = top + ih; if (dates) { y += 5 * mm; x.fillStyle = '#b9706f'; x.font = `500 ${3.3 * mm}px ${SANS}`; x.fillText(`${d}. ${MONTHS[m - 1]}${it.kind === 'video' ? ', Video' : ''}`, X + w / 2, y); y += 1 * mm; }
    if (f) { x.fillStyle = '#43322d'; x.font = `500 ${f.size}px ${SERIF}`; for (const l of f.lines) { y += f.size * 1.3; x.fillText(l, X + w / 2, y); } }
  };
  try {
    fresh(); const g = x.createLinearGradient(0, 0, W * .5, H); g.addColorStop(0, '#fbf5ec'); g.addColorStop(1, '#ecd3cd'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const p = cover ? await picture(cover, []) : null; if (p) { const [pw, ph] = size(p), k = Math.min(W * .78 / pw, H * .56 / ph), iw = pw * k, ih = ph * k, y = H * .1 + (H * .56 - ih) / 2; x.save(); x.beginPath(); x.roundRect((W - iw) / 2, y, iw, ih, 4 * mm); x.clip(); x.drawImage(p, (W - iw) / 2, y, iw, ih); x.restore(); free(p); }
    const f = fitText(x, title, W * .8, 21 * mm, 10 * mm, 2); let y = H * .765; x.fillStyle = '#5b4039'; x.font = `500 ${f.size}px ${SERIF}`; for (const l of f.lines) { x.fillText(l, W / 2, y); y += f.size * 1.15; }
    if (subtitle) { x.fillStyle = '#96716a'; x.font = `400 ${6 * mm}px ${SANS}`; x.fillText(wrap(x, subtitle, W * .8)[0], W / 2, y + 1 * mm); } await done();
    for (const [i, pg] of plan.entries()) {
      stop(); fresh(); const [yy, mo] = pg.month.split('-').map(Number), M = 15 * mm, gap = 8 * mm, n = pg.items.length; let top = 15 * mm; const bottom = H - 17 * mm;
      if (pg.first) { x.fillStyle = '#43322d'; x.font = `500 ${15 * mm}px ${SERIF}`; x.fillText(MONTHS[mo - 1], W / 2, 29 * mm); x.fillStyle = '#96716a'; x.font = `400 ${4.5 * mm}px ${SANS}`; x.fillText(String(yy), W / 2, 37 * mm); top = 44 * mm; }
      const w = W - 2 * M, h = bottom - top, half = (w - gap) / 2, low = (h - gap) / 2, L = n === 1 ? [[0, 0, w, h]] : n === 2 ? [[0, 0, w, low], [0, low + gap, w, low]] : n === 3 ? [[0, 0, w, h * .56 - gap / 2], [0, h * .56 + gap / 2, half, h * .44 - gap / 2], [half + gap, h * .56 + gap / 2, half, h * .44 - gap / 2]] : [[0, 0, half, low], [half + gap, 0, half, low], [0, low + gap, half, low], [half + gap, low + gap, half, low]];
      for (const [k, it] of pg.items.entries()) { const [a, b, cw, ch] = L[k]; await cell(it, M + a, top + b, cw, ch); }
      x.fillStyle = '#a89189'; x.font = `400 ${3 * mm}px ${SANS}`; x.fillText(`${MONTHS[mo - 1]} ${yy}   ·   ${i + 2}`, W / 2, H - 8 * mm); await done(); await new Promise(r => setTimeout(r));
    }
    return { blob: pdf(out, W, H, title), pages: total, skipped };
  } finally { c.width = c.height = 0; }
}
