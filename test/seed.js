// Nur für Tests: füllt die App mit 30 Beispielerinnerungen (1. Januar bis 2. Februar 2027, drei Lücken).
import { openData } from '../apps/mein-jahr/db.js';
import { photoThumb, openVideo } from '../apps/mein-jahr/media.js';
export async function seed() {
  const d = await openData(), at = new URL('bilder/', import.meta.url), get = async (f, type) => new Blob([await (await fetch(new URL(f, at))).arrayBuffer()], { type }); let n = 0, ph = 0, vi = 0;
  for (let i = 0; i < 33; i++) {
    if ([6, 15, 21].includes(i)) continue; const video = n++ % 5 === 3, blob = video ? await get(`v${vi++ % 6}.mp4`, 'video/mp4') : await get(`f${ph++ * 3 % 16}.jpg`, 'image/jpeg'); let thumb;
    if (video) { const v = await openVideo(blob); thumb = await v.thumb(.5); v.close(); } else thumb = await photoThumb(blob);
    await d.putEntry({ date: new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10), kind: video ? 'video' : 'photo', blob, thumb, note: '', updated: 1, ...(video ? { start: .5, seconds: 1.5 } : {}) });
  }
  await d.putMusic({ id: 'melodie-morgenlicht', name: 'Morgenlicht', duration: 66, pos: 1, blob: new Blob([await (await fetch(new URL('../apps/mein-jahr/musik/morgenlicht.mp3', import.meta.url))).arrayBuffer()], { type: 'audio/mpeg' }) });
  await d.setMeta('welcomed', true);
}
