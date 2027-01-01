import * as MB from './mediabunny.js';
const make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const jpg = c => new Promise((res, rej) => c.toBlob(b => { c.width = c.height = 0; b ? res(b) : rej(new Error('Vorschaubild fehlgeschlagen')); }, 'image/jpeg', .82));
export async function photoThumb(blob) {
  const url = URL.createObjectURL(blob), img = new Image();
  try {
    img.src = url; await img.decode();
    const k = Math.min(1, 640 / Math.max(img.naturalWidth, img.naturalHeight)), c = make(Math.round(img.naturalWidth * k), Math.round(img.naturalHeight * k)), x = c.getContext('2d');
    x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); return await jpg(c);
  } catch { throw new Error('Dieses Foto kann hier nicht gelesen werden.'); } finally { URL.revokeObjectURL(url); }
}
// Liest ein Video und prüft sofort, ob es später auch in den Film passt.
export async function openVideo(blob) {
  const input = new MB.Input({ source: new MB.BlobSource(blob), formats: MB.ALL_FORMATS });
  let track; try { track = await input.getPrimaryVideoTrack(); } catch { /* siehe unten */ }
  if (!track || !await track.canDecode().catch(() => false)) { input.dispose(); throw new Error('Dieses Videoformat kann hier nicht gelesen werden. Bitte wähle ein anderes Video.'); }
  const first = await track.getFirstTimestamp(), duration = await track.computeDuration() - first, sink = new MB.VideoSampleSink(track);
  const grab = async (t, max) => {
    const v = await sink.getSample(first + Math.max(0, Math.min(t, duration - .05))); if (!v) return null;
    const k = Math.min(1, max / Math.max(v.displayWidth, v.displayHeight)), c = make(Math.round(v.displayWidth * k), Math.round(v.displayHeight * k));
    v.draw(c.getContext('2d'), 0, 0, c.width, c.height); v.close(); return c;
  };
  return { duration, strip: t => grab(t, 200), still: t => grab(t, 1600), thumb: async t => { const c = await grab(t, 640); if (!c) throw new Error('Das Video enthält kein lesbares Bild.'); return jpg(c); }, close: () => input.dispose() };
}
