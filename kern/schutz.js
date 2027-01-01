// Sperrbildschirm und PIN-Einrichtung für die ganze App. Die Prüfwerte verwaltet pin.js.
import * as pin from './pin.js';
import { $, $$, ic, layer, toast, fail } from './ui.js';
import { SYMBOL } from './symbol.js';
function pad(title, cancel, verify) {
  return new Promise(res => {
    const l = document.createElement('div'); l.className = 'lock'; l.setAttribute('role', 'dialog'); l.setAttribute('aria-label', title); let v = '', busy = false;
    l.innerHTML = `${SYMBOL}<h2>${title}</h2><p class="soft small" aria-live="polite"></p><div class="dots">${'<i></i>'.repeat(4)}</div><div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join('')}<button class="no" data-c>${cancel ? 'Abbrechen' : 'Vergessen?'}</button><button data-n="0">0</button><button class="no" data-b aria-label="Löschen">${ic('left')}</button></div>`;
    $('#layers').after(l); const say = t => { $('p', l).textContent = t; }, show = () => $$('.dots i', l).forEach((d, i) => d.classList.toggle('on', i < v.length)), end = x => { l.remove(); res(x); };
    l.onclick = async e => {
      const b = e.target.closest('button'); if (!b || (busy && !('c' in b.dataset))) return;
      if ('c' in b.dataset) { if (cancel) return end(null); const c = await codeSheet(); if (c) end('code'); return; }
      if ('b' in b.dataset) v = v.slice(0, -1); else if (v.length < 4) v += b.dataset.n; show(); if (v.length < 4) return;
      if (!verify) return setTimeout(() => end(v), 120);
      busy = true; const r = await pin.check(v); if (r.ok) return end(v); v = ''; show(); say(r.wait ? `Zu viele Versuche. Bitte warte ${r.wait} Sekunden.` : 'Das war nicht richtig.'); setTimeout(() => { busy = false; if (r.wait) say(''); }, (r.wait ?? 0) * 1000);
    };
  });
}
const unlock = (t, cancel) => pad(t, cancel, true);
const codeSheet = () => new Promise(res => {
  const l = layer(`<form class="sheet"><h2>Ersatzcode eingeben</h2><p class="soft" style="margin-top:8px">Du hast ihn beim Einrichten der PIN notiert. Danach ist die PIN ausgeschaltet.</p><input class="field" style="margin-top:14px" autocapitalize="characters" autocomplete="off" aria-label="Ersatzcode"><div class="stack"><button class="btn main">Entsperren</button><button type="button" class="btn">Zurück</button></div></form>`, 'layer', 'Ersatzcode'); l.style.zIndex = 9; document.body.append(l);
  $('button[type=button]', l).onclick = () => { l.remove(); res(false); }; $('form', l).onsubmit = async e => { e.preventDefault(); if (await pin.checkCode($('input', l).value)) { pin.clear(); l.remove(); res(true); } else toast('Der Code stimmt nicht.'); };
});
let locking = false;
export const gesperrt = () => pin.exists();
export async function sperren() { if (!pin.exists() || locking) return; locking = true; await unlock('Gib deine PIN ein'); locking = false; }
// Schaltet die PIN ein oder aus. Liefert true, wenn sich etwas geändert hat.
export async function pinWechseln() {
  if (pin.exists()) { if (!await unlock('Gib deine PIN ein', true)) return false; pin.clear(); toast('Die PIN ist ausgeschaltet.'); return true; }
  const a = await pad('Wähle eine PIN', true); if (!a) return false; const b = await pad('Gib sie noch einmal ein', true); if (!b) return false; if (a !== b) { fail('Die PINs sind verschieden', new Error('Bitte versuche es noch einmal.')); return false; }
  const code = await pin.set(a);
  const l = layer(`<div class="sheet"><h2>Dein Ersatzcode</h2><p class="soft" style="margin-top:8px">Falls du die PIN vergisst, kommst du nur mit diesem Code wieder hinein. Mach ein Bildschirmfoto oder schreib ihn auf.</p><p class="code">${code}</p><p class="soft small">Die PIN hält neugierige Blicke ab. Die Inhalte selbst werden dadurch nicht verschlüsselt.</p><div class="stack"><button class="btn main">Ich habe ihn notiert</button></div></div>`, 'layer', 'Ersatzcode'); $('.btn', l).onclick = () => l.remove();
  return true;
}
