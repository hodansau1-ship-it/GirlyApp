// Erzeugt Testbilder, kurze Testvideos mit Ton und eine Testmelodie. Alles entsteht auf dem Gerät.
import * as MB from '../mediabunny.js';
import { support } from '../apps/mein-jahr/engine.js';
const PAL = [['#f6d9c8', '#d99a8b', '#7c5147'], ['#f3e6cf', '#d8b58a', '#77593b'], ['#dfe4d6', '#a9b89b', '#53634a'], ['#f2d4d4', '#cf8f97', '#73434c'], ['#d9e2ea', '#98afc4', '#45586c']];
const SHAPES = [[1200, 1600], [1600, 1200], [1080, 1920], [1400, 1400]];
function scene(ctx, W, H, n, t = 0) {
  const [a, b, c] = PAL[n % PAL.length], g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, a); g.addColorStop(1, b); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const x = W * (.25 + .5 * ((n * .37) % 1)) + t * W * .15;
  ctx.fillStyle = 'rgba(255,250,240,.9)'; ctx.beginPath(); ctx.arc(x, H * .32 - t * H * .05, Math.min(W, H) * .11, 0, 7); ctx.fill();
  for (let l = 0; l < 3; l++) {
    ctx.fillStyle = c; ctx.globalAlpha = .25 + l * .25; ctx.beginPath(); ctx.moveTo(0, H);
    for (let i = 0; i <= 40; i++) ctx.lineTo(W * i / 40, H * (.58 + l * .12) + Math.sin(i / 40 * (4 + l * 2) + n + l * 2 + t) * H * .05);
    ctx.lineTo(W, H); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
const make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
async function photo(n) {
  const [w, h] = SHAPES[n % 4], c = make(w, h); scene(c.getContext('2d'), w, h, n);
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)); c.width = 0; return b;
}
async function video(n, codec) {
  const [w, h] = n % 2 ? [1280, 720] : [720, 1280], c = make(w, h), x = c.getContext('2d', { alpha: false });
  const target = new MB.BufferTarget(), out = new MB.Output({ format: new MB.Mp4OutputFormat(), target });
  const v = new MB.CanvasSource(c, { codec: 'avc', fullCodecString: codec, bitrate: 3e6 }), a = new MB.AudioBufferSource({ codec: 'aac', bitrate: 96000 });
  out.addVideoTrack(v); out.addAudioTrack(a); await out.start();
  const o = new OfflineAudioContext(2, 96000, 48000), s = o.createOscillator(), g = o.createGain();
  s.frequency.value = 440 + n % 5 * 80; g.gain.value = .15; s.connect(g).connect(o.destination); s.start();
  await a.add(await o.startRendering());
  for (let f = 0; f < 60; f++) { scene(x, w, h, n, f / 60); await v.add(f / 30, 1 / 30); }
  await out.finalize(); c.width = 0; return new Blob([target.buffer], { type: 'video/mp4' });
}
// Alle `every` Tage ein Video, sonst Fotos. Der Inhalt wiederholt sich, jede Aufnahme wird trotzdem einzeln verarbeitet.
export async function makeSamples(count, year, onProgress = () => {}) {
  const sup = await support(), codec = 'avc1.42e01f', pool = [], kinds = Math.min(count, 20);
  for (let n = 0; n < kinds; n++) { pool.push(n % 4 === 2 ? { kind: 'video', blob: await video(n, codec), start: 0, seconds: 1 + n % 3 * .5 } : { kind: 'photo', blob: await photo(n) }); onProgress(n + 1, kinds); }
  return Array.from({ length: count }, (_, i) => ({ ...pool[i % kinds], load: async () => pool[i % kinds].blob, size: pool[i % kinds].blob.size, id: 's' + i, date: new Date(Date.UTC(year, 0, 1 + i)).toISOString().slice(0, 10) }));
}
export async function makeMusic() {
  const D = 24, o = new OfflineAudioContext(2, 44100 * D, 44100), m = o.createGain(); m.gain.value = .22; m.connect(o.destination);
  const chords = [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]];
  for (let b = 0; b < D * 2; b++) { const ch = chords[Math.floor(b / 4) % 4], f = ch[[0, 1, 2, 1][b % 4]] * (b % 8 > 5 ? 2 : 1), s = o.createOscillator(), g = o.createGain(), t = b / 2;
    s.type = 'triangle'; s.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .02); g.gain.exponentialRampToValueAtTime(.001, Math.min(D, t + 1.4)); s.connect(g).connect(m); s.start(t); s.stop(Math.min(D, t + 1.5)); }
  const b = await o.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1), v = new DataView(new ArrayBuffer(44 + b.length * 4)), w = (p, s) => [...s].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + b.length * 4, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, 44100, true); v.setUint32(28, 176400, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, b.length * 4, true);
  for (let i = 0; i < b.length; i++) { v.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); v.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
  return new Blob([v], { type: 'audio/wav' });
}
