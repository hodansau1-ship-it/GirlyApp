// Filmexport: baut aus Fotos, Videos und Musik ein MP4, in kurzen Abschnitten.
// Jeder Abschnitt wird sofort auf dem Gerät gesichert. Nach einer Unterbrechung geht es dort weiter.
import * as MB from './mediabunny.js';
import { store } from './store.js';

const FPS = 30, RATE = 48000, SEG = 10, PAGE = 4 * 1024 * 1024;
// Reihenfolge der Versuche. Safari meldet manche davon als unterstützt, liefert dann aber nie ein Bild. Deshalb wird jeder kurz wirklich ausprobiert.
const TRIES = [['avc1.42e028', 'quality'], ['avc1.42e028', 'realtime'], ['avc1.420028', 'quality'], ['avc1.4d0028', 'realtime'], ['avc1.640028', 'realtime'], ['hvc1.1.6.L120.B0', 'quality'], ['hvc1.1.6.L120.B0', 'realtime']];
const family = c => c.startsWith('avc') ? 'avc' : 'hevc';
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ease = x => x * x * (3 - 2 * x);

export const DEFAULTS = {
  width: 1080, height: 1920, bitrate: 6e6, photoSeconds: 2, transition: 0.4, blur: true,
  showDate: true, showNotes: false, showMonths: true, intro: 'karte', cover: '', title: 'Mein Jahr', subtitle: '', outro: 'Bis zum nächsten Jahr',
  musicVolume: 0.8, videoVolume: 0.5, fadeIn: 1, fadeOut: 2.5,
};

// Filmanfang. Sind es zu wenige Aufnahmen für Collage oder Rückblick, wird daraus der Titel auf einem Foto.
const FLASH = .34;   // unter drei Bildwechsel pro Sekunde, damit es nicht flackert
const spread = (list, n) => list.length <= n ? list : Array.from({ length: n }, (_, i) => list[Math.round(i * (list.length - 1) / (n - 1))]);
export const small = (w, h) => Math.round(Math.min(w, h));
export function introClip(items, s) {
  let style = s.intro; if (!items.length || style === 'ohne') return null;
  if ((style === 'collage' && items.length < 4) || (style === 'rueckblick' && items.length < 3)) style = 'foto';
  const clip = { id: 'intro', kind: 'intro', style, title: s.title, sub: s.subtitle };
  if (style === 'foto') return { ...clip, picks: [items.find(x => (x.key ?? x.date) === s.cover) ?? items.find(x => x.kind === 'photo') ?? items[0]], dur: 3 };
  if (style === 'collage') return { ...clip, picks: spread(items, items.length >= 12 ? 12 : items.length >= 6 ? 6 : 4), dur: 3.5 };
  if (style === 'rueckblick') { const picks = spread(items, 8); return { ...clip, picks, dur: picks.length * FLASH + 1.7 }; }
  return { id: 'intro', kind: 'card', title: s.title, sub: s.subtitle, dur: 2.5 };
}
const noteOf = (it, s) => s.showNotes ? String(it.note ?? '').replace(/\s+/g, ' ').trim() : '';

// items: [{id, kind:'photo'|'video', blob, date:'YYYY-MM-DD', start?, seconds?}]
export function buildTimeline(items, s) {
  const sorted = [...items].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0), intro = introClip(sorted, s), list = intro ? [intro] : [];
  let month = intro || !sorted.length ? '' : sorted[0].date.slice(0, 7);   // ohne Vorspann beginnt der Film direkt mit der ersten Erinnerung
  for (const it of sorted) {
    const m = it.date.slice(0, 7);
    if (s.showMonths && m !== month) list.push({ id: 'm' + m, kind: 'card', title: MONTHS[+m.slice(5) - 1], sub: m.slice(0, 4), dur: 1.4 });
    month = m;
    const note = noteOf(it, s), secs = clamp(s.photoSeconds, 1, 3);   // Fotos mit langem Kommentar bleiben länger stehen, damit man ihn lesen kann
    list.push({ ...it, note, dur: it.kind === 'video' ? clamp(it.seconds ?? 2, 0.5, 2) : note ? Math.max(secs, Math.min(5, 1 + note.length / 20)) : secs });
  }
  list.push({ id: 'outro', kind: 'card', title: s.outro, sub: '', dur: 2.5 });
  let t = 0;
  list.forEach((c, i) => { c.at = t; t += c.dur - (i < list.length - 1 ? s.transition : 0); });
  const frames = Math.round(t * FPS);
  return { clips: list, frames, duration: frames / FPS };
}

// Ein Encoder, der hängen bleibt (bekannter Fehler in Safari vor 27.2), meldet keinen Fehler. Deshalb eine Zeitgrenze.
// War die App währenddessen im Hintergrund, zählt die Zeit nicht.
let hiddenAt = -1;
document.addEventListener('visibilitychange', () => { hiddenAt = performance.now(); });
const guard = (p, ms, msg) => {
  let id, again = 0, since = performance.now();
  return Promise.race([p, new Promise((_, rej) => {
    const arm = () => id = setTimeout(() => {
      if ((document.hidden || hiddenAt > since) && again++ < 3) { since = performance.now(); return arm(); }
      rej(Object.assign(new Error(msg), { stalled: true }));
    }, ms);
    arm();
  })]).finally(() => clearTimeout(id));
};
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const free = c => { if (c) c.width = c.height = 0; };   // gibt auf iOS den Bildspeicher sofort frei

// Manche WebKit-Fassungen vergrößern Zeichenflächen ohne Glättung, der Hintergrund hätte dann sichtbare Kästchen. Wird einmal geprüft.
let isSmooth; const smooth = () => {
  if (isSmooth !== undefined) return isSmooth;
  const a = canvas(2, 1), b = canvas(20, 1), x = a.getContext('2d'), y = b.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1, 1); x.fillStyle = '#fff'; x.fillRect(1, 0, 1, 1);
  y.imageSmoothingQuality = 'high'; y.drawImage(a, 0, 0, 20, 1); const d = y.getImageData(0, 0, 20, 1).data; let mid = 0; for (let i = 0; i < 80; i += 4) if (d[i] > 20 && d[i] < 235) mid++;
  return isSmooth = mid > 2;
};
// Ersatz dafür: weich überblendete Vergrößerung von w×h auf W×H, von Hand gerechnet
function soften(a, b, w, h, W, H) {
  const s = a.getImageData(0, 0, w, h).data, out = b.createImageData(W, H), o = out.data;
  for (let y = 0, k = 0; y < H; y++) {
    const fy = clamp((y + .5) * h / H - .5, 0, h - 1), y0 = Math.floor(fy), y1 = Math.min(h - 1, y0 + 1), v = ease(fy - y0);
    for (let x = 0; x < W; x++, k += 4) {
      const fx = clamp((x + .5) * w / W - .5, 0, w - 1), x0 = Math.floor(fx), x1 = Math.min(w - 1, x0 + 1), u = ease(fx - x0), p = (y0 * w + x0) * 4, q = (y0 * w + x1) * 4, r = (y1 * w + x0) * 4, z = (y1 * w + x1) * 4;
      for (let c = 0; c < 3; c++) o[k + c] = (s[p + c] * (1 - u) + s[q + c] * u) * (1 - v) + (s[r + c] * (1 - u) + s[z + c] * u) * v;
      o[k + 3] = 255;
    }
  }
  b.putImageData(out, 0, 0);
}
// Unscharfer Hintergrund über starkes Verkleinern (funktioniert auch ohne canvas-Filter).
function paintFitted(ctx, src, sw, sh, W, H, blur, tmp) {
  if (blur) {
    const c = Math.max(W / sw, H / sh), a = tmp[0].getContext('2d'), b = tmp[1].getContext('2d');
    a.imageSmoothingQuality = b.imageSmoothingQuality = ctx.imageSmoothingQuality = 'high';
    const { width: w, height: h } = tmp[0]; a.drawImage(src, (w - sw * c * w / W) / 2, (h - sh * c * h / H) / 2, sw * c * w / W, sh * c * h / H);
    if (smooth()) b.drawImage(tmp[0], 0, 0, tmp[1].width, tmp[1].height); else soften(a, b, w, h, tmp[1].width, tmp[1].height);
    ctx.drawImage(tmp[1], 0, 0, W, H);
    ctx.fillStyle = 'rgba(60,45,40,.22)'; ctx.fillRect(0, 0, W, H);
  } else { ctx.fillStyle = '#f5ede3'; ctx.fillRect(0, 0, W, H); }
  // Fast passende Bilder füllen den Schirm, alle anderen werden vollständig gezeigt. Nie verzerrt.
  const near = Math.abs(sw / sh - W / H) < 0.03, k = (near ? Math.max : Math.min)(W / sw, H / sh);
  ctx.drawImage(src, (W - sw * k) / 2, (H - sh * k) / 2, sw * k, sh * k);
}

function paintCover(ctx, img, x, y, w, h) {
  const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), sw = w / k, sh = h / k; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}
// Umbruch nach Wörtern. Überlange Wörter werden geteilt.
export function wrap(ctx, text, max) {
  const out = []; let line = '';
  for (let word of text.split(' ')) {
    if (line && ctx.measureText(`${line} ${word}`).width <= max) { line += ` ${word}`; continue; }
    if (line) out.push(line);
    while (ctx.measureText(word).width > max) { const ch = [...word]; let n = ch.length - 1; while (n > 1 && ctx.measureText(ch.slice(0, n).join('')).width > max) n--; out.push(ch.slice(0, n).join('')); word = ch.slice(n).join(''); }
    line = word;
  }
  if (line) out.push(line); return out;
}
export const SERIF = '"New York", ui-serif, Georgia, serif', SANS = '-apple-system, system-ui, sans-serif';
export function fitText(ctx, text, max, size, min, rows) {
  for (;;) { ctx.font = `500 ${size}px ${SERIF}`; const lines = wrap(ctx, text, max); if (lines.length <= rows || size <= min) return { lines, size }; size = Math.max(min, size * .94); }
}
export async function loadImage(blob) {
  const url = URL.createObjectURL(blob), img = new Image();
  try { img.src = url; await guard(img.decode(), 20000, 'Foto lädt nicht'); return img; } finally { URL.revokeObjectURL(url); }
}

class Renderer {
  constructor(tl, s) {
    this.tl = tl; this.s = s; this.live = new Map();
    this.out = canvas(s.width, s.height);
    this.ctx = this.out.getContext('2d', { alpha: false });
    // Schriftgrößen richten sich nach der kurzen Seite, damit Hoch- und Querformat gleich aussehen
    const wide = s.width > s.height; this.u = small(s.width, s.height); this.text = s.width * (wide ? .7 : .84); this.wide = wide;
    this.tmp = wide ? [canvas(64, 36), canvas(256, 144)] : [canvas(36, 64), canvas(144, 256)];
    this.skipped = new Set(); this.notes = new Map();
  }
  async open(clip, from) {
    const { width: W, height: H, blur } = this.s, c = canvas(W, H), ctx = c.getContext('2d', { alpha: false });
    const h = { c, ctx, clip };
    try {
      if (clip.kind === 'photo') {
        const img = await loadImage(await clip.load());
        paintFitted(ctx, img, img.naturalWidth, img.naturalHeight, W, H, blur, this.tmp);
        img.src = '';
      } else if (clip.kind === 'video') {
        h.input = new MB.Input({ source: new MB.BlobSource(await clip.load()), formats: MB.ALL_FORMATS });
        const track = await guard(h.input.getPrimaryVideoTrack(), 20000, 'Video lädt nicht');
        if (!track || !await guard(track.canDecode(), 10000, 'Videoprüfung antwortet nicht')) throw new Error('Videoformat nicht lesbar');
        const t0 = (clip.start ?? 0) + await track.getFirstTimestamp();
        const n = Math.ceil(clip.dur * FPS) + 2;
        const k0 = Math.max(0, Math.floor((from - clip.at) * FPS));
        h.frames = new MB.VideoSampleSink(track).samplesAtTimestamps((function* () { for (let k = k0; k < n; k++) yield t0 + k / FPS; })());
        h.k = k0 - 1;
        await this.advance(h, Math.max(from, clip.at));
        if (!h.painted) throw new Error('Video liefert kein Bild');
      } else if (clip.kind === 'intro') await this.intro(h, from);
      else this.card(ctx, clip);
    } catch (e) {
      if (clip.kind === 'card') throw e;
      // Ein defektes Bild darf nicht den ganzen Film verhindern. Es wird gemeldet und neutral dargestellt.
      this.skipped.add(clip.id); await this.still(h);
    }
    return h;
  }
  // Notlösung für ein unlesbares Video oder Foto: das gespeicherte Vorschaubild als Standbild.
  async still(h) {
    h.frames = null; try { h.input?.dispose(); } catch { /* schon beendet */ } h.input = null;
    const { width: W, height: H } = this.s;
    try { const img = await loadImage(h.clip.thumb); paintFitted(h.ctx, img, img.naturalWidth, img.naturalHeight, W, H, this.s.blur, this.tmp); }
    catch { h.ctx.fillStyle = '#eadfd2'; h.ctx.fillRect(0, 0, W, H); }
  }
  // Videos erscheinen im Vorspann mit ihrem Vorschaubild. Ein unlesbares Bild hält den Film nicht auf.
  async pick(it) {
    for (const get of it.kind === 'photo' ? [it.load, () => it.thumb] : [() => it.thumb]) try { return await loadImage(await get()); } catch { /* nächster Weg */ }
    return null;
  }
  async intro(h, t) {
    const { ctx, clip } = h, { width: W, height: H } = this.s, { picks } = clip, u = this.u;
    if (clip.style === 'collage') {
      if (h.ready) return; h.ready = true;
      const long = picks.length === 12 ? 4 : picks.length === 6 ? 3 : 2, cols = this.wide ? long : picks.length / long, rows = picks.length / cols, g = u * .022, w = (W - g * (cols + 1)) / cols, hh = (H - g * (rows + 1)) / rows;
      ctx.fillStyle = '#faf5ee'; ctx.fillRect(0, 0, W, H);
      for (const [i, it] of picks.entries()) {
        const x = g + i % cols * (w + g), y = g + Math.floor(i / cols) * (hh + g), img = picks.length < 12 ? await this.pick(it) : await loadImage(it.thumb).catch(() => null);
        ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, hh, u * .03); ctx.clip();
        if (img) { paintCover(ctx, img, x, y, w, hh); img.src = ''; } else { ctx.fillStyle = '#eadfd2'; ctx.fillRect(x, y, w, hh); } ctx.restore();
      }
      const b = this.title(ctx, clip, u * .74, u * .115, null), pw = u * .86, ph = b + u * .17;
      ctx.fillStyle = 'rgba(255,253,249,.94)'; ctx.beginPath(); ctx.roundRect((W - pw) / 2, (H - ph) / 2, pw, ph, u * .07); ctx.fill();
      this.title(ctx, clip, u * .74, u * .115, ['#5b4039', '#96716a']); return;
    }
    const i = clip.style === 'foto' ? 0 : clamp(Math.floor((t - clip.at) / FLASH + 1e-6), 0, picks.length - 1); if (h.index === i) return; h.index = i;
    const img = await this.pick(picks[i]); if (img) {
      // Ein Hochkantfoto würde im Querformat zu stark beschnitten, es wird dann ganz gezeigt
      if (this.wide && img.naturalWidth / img.naturalHeight < 1) paintFitted(ctx, img, img.naturalWidth, img.naturalHeight, W, H, true, this.tmp); else paintCover(ctx, img, 0, 0, W, H); img.src = ''; } else { ctx.fillStyle = '#eadfd2'; ctx.fillRect(0, 0, W, H); }
  }
  // Titel und Untertitel, als Block in der Bildmitte. Ohne Farben wird nur die Höhe berechnet.
  title(ctx, clip, max, size, colors) {
    const { width: W, height: H } = this.s, u = this.u, f = fitText(ctx, clip.title, max, size, u * .05, 3), lh = f.size * 1.16; let sub = u * .045;
    if (clip.sub) { ctx.font = `400 ${sub}px ${SANS}`; const w = ctx.measureText(clip.sub).width; if (w > max) sub *= max / w; }
    const all = lh * f.lines.length + (clip.sub ? u * .085 : 0); if (!colors) return all;
    ctx.textAlign = 'center'; ctx.fillStyle = colors[0]; ctx.font = `500 ${f.size}px ${SERIF}`; let y = (H - all) / 2 + f.size * .88;
    for (const l of f.lines) { ctx.fillText(l, W / 2, y); y += lh; }
    if (clip.sub) { ctx.font = `400 ${sub}px ${SANS}`; ctx.fillStyle = colors[1]; ctx.fillText(clip.sub, W / 2, (H + all) / 2 - u * .01); }
    return all;
  }
  card(ctx, clip) {
    const { width: W, height: H } = this.s, u = this.u, g = ctx.createLinearGradient(0, 0, W * .4, H);
    g.addColorStop(0, '#fbf5ec'); g.addColorStop(1, '#ecd3cd');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.fillStyle = '#5b4039';
    let size = u * .12;
    do ctx.font = `500 ${size}px "New York", ui-serif, Georgia, serif`; while (ctx.measureText(clip.title).width > W * .82 && (size *= .93) > 10);
    ctx.fillText(clip.title, W / 2, H * .49);
    if (clip.sub) { ctx.font = `400 ${u * .045}px -apple-system, system-ui, sans-serif`; ctx.fillStyle = '#96716a'; ctx.fillText(clip.sub, W / 2, H * .49 + u * .1); }
  }
  async advance(h, t) {
    if (h.clip.kind === 'intro') return this.intro(h, t);
    if (!h.frames) return;
    const want = Math.floor((t - h.clip.at) * FPS + 1e-4);
    while (h.k < want) {
      const r = await guard(h.frames.next(), 12000, 'Video liefert kein Bild'); h.k++;
      if (r.done) { h.frames = null; break; }
      if (!r.value) continue;
      try {
        if (h.k >= want || !h.painted) {
          const v = r.value, img = v.rotation || v.flip ? null : v.toCanvasImageSource();
          if (img) paintFitted(h.ctx, img, v.displayWidth, v.displayHeight, this.s.width, this.s.height, this.s.blur, this.tmp);
          else {
            h.rot ??= canvas(v.displayWidth, v.displayHeight);
            v.draw(h.rot.getContext('2d'), 0, 0);
            paintFitted(h.ctx, h.rot, h.rot.width, h.rot.height, this.s.width, this.s.height, this.s.blur, this.tmp);
          }
          h.painted = true;
        }
      } finally { r.value.close(); }
    }
  }
  async close(h) { try { h.frames?.return?.()?.catch?.(() => {}); h.input?.dispose(); } catch { /* schon beendet */ } free(h.c); free(h.rot); this.live.delete(h.clip); }
  async draw(frame) {
    const t = frame / FPS, { clips } = this.tl, { ctx, s } = this;
    for (const h of [...this.live.values()]) if (t >= h.clip.at + h.clip.dur || t < h.clip.at) await this.close(h);
    const now = clips.filter(c => t >= c.at && t < c.at + c.dur);
    if (!now.length) now.push(clips.at(-1));
    for (const c of now) {
      let h = this.live.get(c);
      if (!h) this.live.set(c, h = await this.open(c, t));
      try { await this.advance(h, t); } catch { this.skipped.add(c.id); await this.still(h); }
      const p = (t - c.at) / c.dur;
      ctx.globalAlpha = c === now[0] || !s.transition ? 1 : ease(clamp((t - c.at) / s.transition, 0, 1));
      if (c.kind === 'photo' || c.style === 'foto') {
        const z = 1 + .035 * p, w = s.width * z, hh = s.height * z;
        ctx.drawImage(h.c, (s.width - w) / 2, (s.height - hh) / 2, w, hh);
      } else ctx.drawImage(h.c, 0, 0);
      if (c.style === 'foto' || c.style === 'rueckblick') {
        const a = ease(clamp((t - c.at - (c.style === 'foto' ? .2 : c.picks.length * FLASH)) / .45, 0, 1));
        if (a) { ctx.globalAlpha = a; ctx.fillStyle = 'rgba(50,36,32,.38)'; ctx.fillRect(0, 0, s.width, s.height); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = this.u * .02; this.title(ctx, c, this.text, this.u * .135, ['#fff', '#fff']); ctx.shadowBlur = 0; ctx.shadowColor = 'transparent'; }
      }
      if (c.date && (s.showDate || c.note)) this.stamp(c);
    }
    ctx.globalAlpha = 1;
  }
  // Kommentar und Datum am unteren Rand, auf einem weichen dunklen Verlauf.
  stamp(c) {
    const { ctx, s, u } = this, { width: W, height: H } = s, [y, m, d] = c.date.split('-').map(Number), base = H * .925;
    let f = this.notes.get(c); if (c.note && !f) this.notes.set(c, f = fitText(ctx, c.note, this.text, u * .056, u * .038, 4));
    const lh = f ? f.size * 1.24 : 0, up = s.showDate ? u * .075 : 0, top = base - (f ? up + lh * f.lines.length : u * .04), g = ctx.createLinearGradient(0, top - u * .2, 0, H);
    g.addColorStop(0, 'rgba(45,25,20,0)'); g.addColorStop(f ? .45 : .7, `rgba(45,25,20,${f ? .46 : .3})`); g.addColorStop(1, `rgba(45,25,20,${f ? .68 : .45})`); ctx.fillStyle = g; ctx.fillRect(0, top - u * .2, W, H - top + u * .2);
    ctx.textAlign = 'center'; ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = u * .012; ctx.fillStyle = '#fff';
    if (f) { ctx.font = `500 ${f.size}px ${SERIF}`; f.lines.forEach((l, i) => ctx.fillText(l, W / 2, base - up - (f.lines.length - 1 - i) * lh)); }
    if (s.showDate) { ctx.font = `500 ${u * .038}px ${SANS}`; ctx.fillText(`${d}. ${MONTHS[m - 1]} ${y}`, W / 2, base); }
    ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
  }
  async dispose() { for (const h of [...this.live.values()]) await this.close(h); free(this.out); this.tmp.forEach(free); }
}

const check = signal => { if (signal?.aborted) throw new DOMException('Abgebrochen', 'AbortError'); };

async function renderSegment(r, s, enc, from, to, signal, tick) {
  const target = new MB.BufferTarget();
  const out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const src = new MB.CanvasSource(r.out, { codec: family(enc.codec), fullCodecString: enc.codec, bitrate: s.bitrate, keyFrameInterval: 2, latencyMode: enc.mode });
  out.addVideoTrack(src, { frameRate: FPS });
  // Bei den harten Schnitten im Rückblick ein vollständiges Einzelbild, damit nichts vom vorigen Bild stehen bleibt
  const first = r.tl.clips[0], cuts = new Set(first.style === 'rueckblick' ? first.picks.map((_, i) => Math.ceil(i * FLASH * FPS - 1e-4)) : []);
  try {
    await guard(out.start(), 15000, 'Das Video lässt sich nicht beginnen');
    for (let f = from; f < to; f++) {
      check(signal);
      await r.draw(f);
      await guard(src.add((f - from) / FPS, 1 / FPS, { keyFrame: f === from || cuts.has(f) }), 10000, 'Der Video-Encoder reagiert nicht');
      tick(f + 1);
      if (f % 15 === 0) await new Promise(q => setTimeout(q));   // Oberfläche bleibt bedienbar
    }
    await guard(out.finalize(), 30000, 'Der Video-Encoder reagiert nicht');
  } catch (e) { out.cancel().catch(() => {}); throw e; }
  return new Blob([target.buffer], { type: 'video/mp4' });
}

// ---- Ton ----
class Sound {
  constructor(blob) { this.blob = blob; }
  async open() {
    this.input = new MB.Input({ source: new MB.BlobSource(this.blob), formats: MB.ALL_FORMATS });
    try {
      const t = await this.input.getPrimaryAudioTrack();
      if (!t) { this.duration = 0; return this; }
      if (await t.canDecode()) {
        this.first = await t.getFirstTimestamp();
        this.duration = await t.computeDuration() - this.first;
        this.sink = new MB.AudioBufferSink(t);
        return this;
      }
    } catch { /* unbekanntes Format: der Browser versucht es selbst */ }
    this.full = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(await this.blob.arrayBuffer());
    this.duration = this.full.duration;
    return this;
  }
  async range(ctx, a, b) {   // liefert {buffer, at}: nur den benötigten Ausschnitt
    if (this.full) return { buffer: this.full, at: 0 };
    let buf = null, at = 0;
    for await (const w of this.sink.buffers(this.first + a, this.first + b)) {
      const t = w.timestamp - this.first, sr = w.buffer.sampleRate;
      if (!buf) { at = t; buf = ctx.createBuffer(Math.min(2, w.buffer.numberOfChannels), Math.ceil((b - t + .3) * sr), sr); }
      const pos = Math.round((t - at) * sr);
      if (pos >= buf.length) break;
      for (let c = 0; c < buf.numberOfChannels; c++) buf.copyToChannel(w.buffer.getChannelData(c).subarray(0, buf.length - pos), c, pos);
    }
    return buf && { buffer: buf, at };
  }
  close() { this.input?.dispose(); this.full = this.sink = null; }
}

async function* mixAudio(tl, music, s, signal) {
  const D = tl.duration, sounds = [], plan = [];
  for (const m of music) { let x; try { x = await guard(new Sound(await m.load()).open(), 40000, 'keine Antwort'); } catch (e) { sounds.forEach(y => y.close()); throw new Error(`Das Lied „${m.name ?? ''}“ lässt sich nicht lesen. Entferne es unter „Musik“ und versuche es noch einmal. (${e?.name ?? ''})`); } if (x.duration > .05) sounds.push(x); }
  if (sounds.length) for (let t = 0, i = 0; t < D; i++) { const x = sounds[i % sounds.length]; plan.push({ x, at: t, dur: Math.min(x.duration, D - t), from: 0 }); t += x.duration; }
  const level = t => clamp(Math.min(s.fadeIn ? t / s.fadeIn : 1, s.fadeOut ? (D - t) / s.fadeOut : 1), 0, 1);
  const videos = s.videoVolume > 0 ? tl.clips.filter(c => c.kind === 'video') : [];
  try {
    for (let a = 0; a < D; a += SEG) {
      check(signal);
      const b = Math.min(D, a + SEG), ctx = new OfflineAudioContext(2, Math.round((b - a) * RATE), RATE), opened = [];
      const place = async (x, at, dur, from, shape) => {
        const t0 = Math.max(a, at), t1 = Math.min(b, at + dur); if (t1 <= t0) return;
        const r = await x.range(ctx, Math.max(0, from + t0 - at - .05), from + t1 - at + .05); if (!r) return;
        const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = r.buffer;
        const pts = [t0, t1, ...shape.pts.filter(p => p > t0 && p < t1)].sort((p, q) => p - q);
        pts.forEach((p, i) => g.gain[i ? 'linearRampToValueAtTime' : 'setValueAtTime'](shape.f(p), p - a));
        n.connect(g).connect(ctx.destination);
        const off = from + t0 - at - r.at;
        n.start(t0 - a + Math.max(0, -off), Math.max(0, off), t1 - t0);
      };
      for (const p of plan) await place(p.x, p.at, p.dur, 0, { pts: [s.fadeIn, D - s.fadeOut], f: t => s.musicVolume * level(t) });
      for (const c of videos) {
        if (c.at >= b || c.at + c.dur <= a) continue;
        let x; try { x = new Sound(await c.load()); opened.push(x); await guard(x.open(), 15000, 'Ton'); } catch { continue; }
        const from = c.start ?? 0, dur = Math.min(c.dur, x.duration - from), e = Math.max(.03, s.transition / 2);
        if (dur > .1) await place(x, c.at, dur, from, { pts: [c.at + e, c.at + dur - e], f: t => s.videoVolume * clamp(Math.min((t - c.at) / e, (c.at + dur - t) / e), 0, 1) });
      }
      const buf = await guard(ctx.startRendering(), 30000, 'Die Tonmischung antwortet nicht');
      opened.forEach(x => x.close());
      yield buf;
    }
  } finally { sounds.forEach(x => x.close()); }
}

// Schreibt die Datei seitenweise auf das Gerät, statt sie komplett im Arbeitsspeicher zu halten.
class PagedFile {
  constructor(prefix) { this.p = prefix; this.pages = new Map(); this.size = 0; this.done = new Set(); }
  async write({ data, position }) {
    this.size = Math.max(this.size, position + data.length);
    for (let o = 0; o < data.length;) {
      const i = Math.floor((position + o) / PAGE), q = (position + o) % PAGE, n = Math.min(PAGE - q, data.length - o);
      if (this.done.has(i)) { this.pages.set(i, new Uint8Array(await (await store.get(this.key(i))).arrayBuffer())); this.done.delete(i); }
      if (!this.pages.has(i)) this.pages.set(i, new Uint8Array(PAGE));
      this.pages.get(i).set(data.subarray(o, o + n), q); o += n;
    }
    const last = Math.floor(this.size / PAGE);
    for (const i of [...this.pages.keys()]) if (i && i < last) await this.flush(i);
  }
  key(i) { return `${this.p}${String(i).padStart(5, '0')}`; }
  async flush(i, len = PAGE) { await store.put(this.key(i), new Blob([this.pages.get(i).subarray(0, len)])); this.pages.delete(i); this.done.add(i); }
  async blob() {
    for (const i of [...this.pages.keys()]) await this.flush(i, Math.min(PAGE, this.size - i * PAGE));
    const parts = []; for (let i = 0; i * PAGE < this.size; i++) parts.push(await store.get(this.key(i)));
    return new Blob(parts, { type: 'video/mp4' });
  }
}

// Kodiert wirklich ein kurzes Stück, auf demselben Weg wie später der Film. Die Selbstauskunft des Browsers reicht nicht.
async function tryVideo(codec, mode, s, log) {
  const name = `${codec} ${mode} ${s.width}x${s.height}`, t = performance.now(), c = canvas(s.width, s.height), x = c.getContext('2d', { alpha: false }), N = 40;
  let f = 0, err, out;
  try {
    if (!(await guard(VideoEncoder.isConfigSupported({ codec, width: s.width, height: s.height, bitrate: s.bitrate, framerate: FPS, latencyMode: mode }), 4000, 'keine Auskunft')).supported) { log.push(`${name}: nicht unterstützt`); return false; }
    const target = new MB.BufferTarget(); out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target });
    let got = 0; const src = new MB.CanvasSource(c, { codec: family(codec), fullCodecString: codec, bitrate: s.bitrate, keyFrameInterval: 2, latencyMode: mode, onEncodedPacket: () => got++ });
    out.addVideoTrack(src, { frameRate: FPS }); await guard(out.start(), 4000, 'startet nicht');
    for (; f < N; f++) { x.fillStyle = `hsl(${f * 9} 50% 70%)`; x.fillRect(0, f * 20, s.width, s.height / 2); await guard(src.add(f / FPS, 1 / FPS), 3500, 'hängt'); }
    await guard(out.finalize(), 5000, 'hängt am Ende');
    if (got < N * .9) throw new Error(`nur ${got} von ${N} Bildern`);
  } catch (z) { err = z; out?.cancel().catch(() => {}); } finally { free(c); }
  log.push(`${name}: ${err ? err.message ?? err : 'ok'} (Bild ${f}/${N}, ${Math.round(performance.now() - t)} ms)`); return !err;
}
async function tryAudio(log) {
  let got = 0, err, e; const t = performance.now();
  try {
    if (!('AudioEncoder' in self) || !await guard(MB.canEncodeAudio('aac', { sampleRate: RATE, numberOfChannels: 2 }), 8000, 'keine Auskunft')) throw new Error('nicht vorhanden');
    e = new AudioEncoder({ output: () => got++, error: z => { err = z; } }); e.configure({ codec: 'mp4a.40.2', sampleRate: RATE, numberOfChannels: 2, bitrate: 160000 });
    for (let i = 0; i < 20; i++) { const a = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: 1024, numberOfChannels: 2, timestamp: i * 21333, data: new Float32Array(2048) }); e.encode(a); a.close(); }
    await guard(e.flush(), 5000, 'hängt');
  } catch (z) { err ??= z; } finally { try { if (e?.state !== 'closed') e?.close(); } catch { /* schon beendet */ } }
  const ok = !err && got > 10; log.push(`Ton AAC: ${ok ? 'ok' : err?.message ?? 'zu wenig Daten'} (${got}/20, ${Math.round(performance.now() - t)} ms)`); return ok;
}
let found = {}, aacReady; const broken = new Set();
export async function support(s = DEFAULTS, log = []) {
  const r = { webcodecs: 'VideoEncoder' in self && 'VideoDecoder' in self, enc: null, aac: false, aacBuiltIn: false, log };
  r.storage = await store.kind(); log.push(`Ablage: ${r.storage}, Dateien ${await store.testBlobs() ? 'ja' : 'als Bytes'}`);
  if (!r.webcodecs) { log.push('Video-Encoder fehlt'); return r; }
  const sizes = small(s.width, s.height) > 720 ? [s, { ...s, ...(s.width > s.height ? { width: 1280, height: 720 } : { width: 720, height: 1280 }), bitrate: 3.5e6 }] : [s];
  for (const z of sizes) {
    const k = `${z.width}x${z.height}`; if (found[k]) log.push(`${found[k].codec} ${found[k].mode} ${k}: bereits geprüft`);
    else for (const [codec, mode] of TRIES) if (!broken.has(codec + mode + k) && await tryVideo(codec, mode, z, log)) { found[k] = { codec, mode, width: z.width, height: z.height, bitrate: z.bitrate }; break; }
    if (found[k]) { r.enc = found[k]; break; }
  }
  aacReady ??= await tryAudio(log) ? 'eingebaut' : null;
  if (!aacReady) { (await import('./aac.js')).registerAacEncoder(); if (await guard(MB.canEncodeAudio('aac', { sampleRate: RATE, numberOfChannels: 2 }), 30000, 'Ersatz-Ton antwortet nicht').catch(e => { log.push(e.message); return false; })) aacReady = 'Ersatz'; log.push(`Ton Ersatz: ${aacReady ? 'ok' : 'nein'}`); }
  r.aac = !!aacReady; r.aacBuiltIn = aacReady === 'eingebaut'; return r;
}

const hash = async x => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(x))))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');

export async function exportFilm({ items, music = [], settings = {}, onProgress = () => {}, signal }) {
  const log = [], t0 = performance.now(); let again = 0; const note = t => log.push(`${((performance.now() - t0) / 1000).toFixed(1)} s ${t}`);
  let stage = 'Vorbereitung';
  const step = t => { stage = t; note(t); };
  try {
    for (;;) try { return await run(); } catch (e) {
      // Bleibt ein Videoformat erst im echten Film hängen, wird es gesperrt und das nächste genommen.
      if (!e.changeFormat || ++again > 6) throw e;
    }
  } catch (e) { if (e.name !== 'AbortError') { e.stage = stage; note(`Fehler: ${e.name ?? ''} ${e.message ?? e}`); e.report = log; } throw e; }

  async function run() {
    const s = { ...DEFAULTS, ...settings }, want = small(s.width, s.height); onProgress({ phase: 'test' }); step('Gerätetest');
    const sup = await support(s, log);
    if (!sup.webcodecs) throw new Error('Dieser Browser kann keine Videos erstellen. Bitte öffne die Vorschau direkt in Safari.');
    if (!sup.enc) throw new Error('Das Gerät hat bei keinem Videoformat ein Bild geliefert.');
    if (!sup.aac) throw new Error('Das Gerät kann den Ton nicht verarbeiten.');
    Object.assign(s, { width: sup.enc.width, height: sup.enc.height, bitrate: sup.enc.bitrate });
    const tl = buildTimeline(items, s);
    const job = await hash([s.width, s.height, s.bitrate, s.transition, s.blur, s.showDate, tl.frames, tl.clips.map(c => [c.id, c.title, c.sub, c.at, c.dur, c.start, c.size, c.note, c.style, c.picks?.map(p => p.id)])]);
    for (const k of await store.keys()) if (!k.startsWith(job)) await store.drop(k);
    const n = Math.ceil(tl.frames / (SEG * FPS)), stats = { duration: tl.duration, segments: n, resumed: 0, retries: 0, builtInAac: sup.aacBuiltIn, width: small(s.width, s.height), reduced: small(s.width, s.height) < want };
    // Alle Abschnitte müssen mit denselben Einstellungen entstehen, sonst lassen sie sich nicht zusammenfügen.
    const id = `${sup.enc.codec} ${sup.enc.mode}`; if (await store.get(job + '/codec') !== id) { await store.drop(job + '/seg/'); await store.put(job + '/codec', id); }
    let r = new Renderer(tl, s);
    try {
      for (let i = 0; i < n; i++) {
        const key = `${job}/seg/${i}`, a = i * SEG * FPS, b = Math.min(tl.frames, a + SEG * FPS); step(`Bilder, Abschnitt ${i + 1} von ${n}`);
        if (await store.get(key)) { stats.resumed++; onProgress({ phase: 'bild', done: b, total: tl.frames }); continue; }
        for (let attempt = 0; ; attempt++) {
          try { const seg = await renderSegment(r, s, sup.enc, a, b, signal, f => onProgress({ phase: 'bild', done: f, total: tl.frames })); store.blobs = false; await store.put(key, seg); stats.made = (stats.made ?? 0) + 1; break; }
          catch (e) {
            if (signal?.aborted || e.name === 'QuotaExceededError' || attempt >= 2) throw e;
            stats.retries++; note(`Wiederholung: ${e.message ?? e}`);
            if (e.stalled && !stats.made) { const k = `${sup.enc.width}x${sup.enc.height}`; broken.add(sup.enc.codec + sup.enc.mode + k); delete found[k]; e.changeFormat = true; throw e; }
            await r.dispose(); const sk = r.skipped; r = new Renderer(tl, s); r.skipped = sk; await new Promise(q => setTimeout(q, 800));
          }
        }
      }
    } finally { await r.dispose(); }
    stats.skipped = [...r.skipped]; stats.codec = id; stats.videoMs = performance.now() - t0;

    const blobs = await store.testBlobs(); let blob;
    for (const mode of blobs ? [true, false] : [false]) {
      step(`Zusammenfügen${mode ? '' : ' (Bytes)'}`);
      try { store.blobs = mode; blob = await join(tl, music, s, sup.enc, job, n, signal, onProgress); break; }
      catch (e) { if (!mode || signal?.aborted || e.name === 'QuotaExceededError') throw e; note(`Zweiter Versuch: ${e.message ?? e}`); }
      finally { store.blobs = false; }
    }
    stats.totalMs = performance.now() - t0; stats.bytes = blob.size; note('fertig'); stats.log = log;
    return { blob, stats, job };
  }
}
// Übergibt den Ton in Stücken von genau 1024 Werten, so groß wie ein AAC-Paket.
// Bei größeren Stücken vergibt WebKit mehreren Paketen dieselbe Zeitmarke.
function audioFeed(src) {
  const N = 1024, buf = new Float32Array(2 * N); let fill = 0, pos = 0;
  const flush = async len => {
    const data = new Float32Array(2 * len); data.set(buf.subarray(0, len)); data.set(buf.subarray(N, N + len), len);
    const a = new MB.AudioSample({ data, format: 'f32-planar', numberOfChannels: 2, sampleRate: RATE, timestamp: pos / RATE }); pos += len; fill = 0;
    try { await src.add(a); } finally { a.close(); }
  };
  return async (ab, last) => {
    const L = ab.getChannelData(0), R = ab.getChannelData(1);
    for (let o = 0; o < L.length;) { const k = Math.min(N - fill, L.length - o); buf.set(L.subarray(o, o + k), fill); buf.set(R.subarray(o, o + k), N + fill); fill += k; o += k; if (fill === N) await flush(N); }
    if (last && fill) await flush(fill);
  };
}
async function join(tl, music, s, enc, job, n, signal, onProgress) {
  await store.drop(job + '/out/');
  const file = new PagedFile(job + '/out/'), slow = 'Ton und Bild lassen sich nicht zusammenfügen';
  const out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: false }), target: new MB.StreamTarget(new WritableStream({ write: c => file.write(c) }), { chunked: true, chunkSize: 1024 * 1024 }) });
  const vs = new MB.EncodedVideoPacketSource(family(enc.codec)), as = new MB.AudioSampleSource({ codec: 'aac', bitrate: 160000 }), feed = audioFeed(as);
  out.addVideoTrack(vs, { frameRate: FPS }); out.addAudioTrack(as);
  try {
    await guard(out.start(), 15000, slow);
    const audio = mixAudio(tl, music, s, signal);
    for (let i = 0; i < n; i++) {
      check(signal);
      const input = new MB.Input({ source: new MB.BlobSource(await store.get(`${job}/seg/${i}`)), formats: MB.ALL_FORMATS });
      const track = await input.getPrimaryVideoTrack(), meta = { decoderConfig: await track.getDecoderConfig() };
      const ab = (await audio.next()).value;
      await guard(Promise.all([
        (async () => { for await (const p of new MB.EncodedPacketSink(track).packets()) await vs.add(p.clone({ timestamp: p.timestamp + i * SEG }), meta); if (i === n - 1) vs.close(); })(),
        (async () => { if (ab) await feed(ab, i === n - 1); if (i === n - 1) as.close(); })(),
      ]), 45000, slow);
      input.dispose();
      onProgress({ phase: 'ton', done: i + 1, total: n });
    }
    await guard(out.finalize(), 45000, slow);
  } catch (e) { out.cancel().catch(() => {}); throw e; }
  const blob = await file.blob();
  // Gegenprobe: Ist die Datei von vorn bis hinten lesbar und ein Video?
  const a = new Uint8Array(await blob.slice(4, 8).arrayBuffer()), z = await blob.slice(-64).arrayBuffer();
  if (String.fromCharCode(...a) !== 'ftyp' || z.byteLength !== 64) throw new Error('Die fertige Datei ist nicht lesbar');
  return blob;
}
export const clearWork = () => store.drop('');

// Vorschau in Echtzeit mit demselben Bildaufbau und derselben Tonmischung wie im fertigen Film.
// Muss direkt aus einem Fingertipp gestartet werden, sonst bleibt der Ton auf iOS stumm.
export function playPreview(view, { items, music = [], settings = {}, onTime = () => {}, onEnd = () => {} }) {
  const quer = settings.width > settings.height, s = { ...DEFAULTS, ...settings, width: quer ? 960 : 540, height: quer ? 540 : 960 }, tl = buildTimeline(items, s), ctl = new AbortController();
  const ac = new (self.AudioContext ?? self.webkitAudioContext)(), r = new Renderer(tl, s), vctx = view.getContext('2d');
  view.width = s.width; view.height = s.height; ac.resume();
  let stopped = false;
  const stop = () => { if (stopped) return; stopped = true; ctl.abort(); ac.close().catch(() => {}); };
  const done = (async () => {
    try {
      await r.draw(0); vctx.drawImage(r.out, 0, 0);
      const mix = mixAudio(tl, music, s, ctl.signal), first = (await mix.next()).value;
      const t0 = ac.currentTime + .15, put = (buf, at) => { const n = ac.createBufferSource(); n.buffer = buf; n.connect(ac.destination); n.start(at); };
      if (first) put(first, t0);
      const feed = (async () => {
        for (let i = 1; !stopped; i++) {
          while (!stopped && ac.currentTime < t0 + i * SEG - 8) await new Promise(q => setTimeout(q, 250));
          if (stopped) return; const n = await mix.next(); if (n.done) return; put(n.value, t0 + i * SEG);
        }
      })().catch(() => {});
      while (!stopped) {
        const t = ac.currentTime - t0; if (t >= tl.duration) break;
        await r.draw(Math.max(0, Math.floor(t * FPS))); vctx.drawImage(r.out, 0, 0); onTime(Math.max(0, t), tl.duration);
        await new Promise(q => requestAnimationFrame(q));
      }
      const ended = !stopped; stop(); await feed; await mix.return?.(); onEnd(ended);
    } catch (e) { const was = stopped; stop(); onEnd(false, was ? null : e); }
    finally { await r.dispose(); }
  })();
  return { stop, done, duration: tl.duration };
}
