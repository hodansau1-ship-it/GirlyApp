// Dankbarkeitstagebuch: jeden Tag ein Satz, monatsweise auf einer Seite. Jeder Tag liegt unter „tag/<JJJJ-MM-TT>“ als { t }.
import { $, layer, toast, fail, esc, ic, MON, parts, iso, daysIn, wday, today, z } from '../../kern/ui.js';
import { speicher } from '../../kern/speicher.js';
import { sticker } from '../../kern/sticker.js';
const s = speicher('dankbarkeit'), MAX = 120;
const FRAGEN = ['Was hat dich heute zum Lächeln gebracht?', 'Wer hat dir heute gutgetan?', 'Welcher kleine Moment war schön?', 'Worauf bist du heute stolz?', 'Was hat heute gut geschmeckt?', 'Was hat dir heute Ruhe geschenkt?', 'Worüber hast du dich gefreut?'];
let root, tage = new Map(), jahr, monat, heute, wisch = null;   // tage: Datum → Satz

const laden = async () => { tage = new Map((await s.all('tag/')).filter(x => x.wert?.t).map(x => [x.key.slice(4), x.wert.t])); };
const aktuell = () => iso(jahr, monat, 1).slice(0, 7) === heute.slice(0, 7);
const zuHeute = () => { heute = today(); [jahr, monat] = parts(heute); };

// ---------- Monatsseite ----------
function zeile(d) {
  const t = iso(jahr, monat, d), text = tage.get(t) ?? '', bald = t > heute, ist = t === heute;
  return `<li class="${text ? 'voll' : ''} ${ist ? 'heute' : ''}"><span aria-hidden="true">${z(d)}</span><button data-tag="${t}" ${bald ? 'disabled' : ''} aria-label="${d}. ${MON[monat - 1]}${ist ? ', heute' : ''}: ${text ? esc(text) : 'noch leer'}">${text ? esc(text) : ist ? 'Heute bin ich dankbar für …' : ''}</button></li>`;
}
function seite() {
  let i = 0; const name = MON[monat - 1];
  root.innerHTML = `<main><div class="papier dseite"><header><h1 class="lettering">Dankbarkeitstagebuch</h1>
    <div class="dmonat"><button data-m="-1" aria-label="Voriger Monat">${ic('left')}</button><h2 class="bauchig" style="--n:${name.length}" aria-label="${name} ${jahr}">${[...name].map(c => `<span aria-hidden="true" class="f${i++ % 6}">${c}</span>`).join('')}</h2><button data-m="1" aria-label="Nächster Monat" ${aktuell() ? 'disabled' : ''}>${ic('right')}</button></div>
    <p>${jahr}</p><i class="st links">${sticker('blume')}</i><i class="st rechts">${sticker('herz')}</i></header>
    <ol>${Array.from({ length: daysIn(jahr, monat) }, (_, n) => zeile(n + 1)).join('')}</ol></div></main><div class="dleiste"></div>`;
  leiste();
}
function leiste() { $('.dleiste', root).innerHTML = !aktuell() ? `<button class="btn" data-heute>Zurück zu heute</button>` : tage.has(heute) ? '' : `<button class="btn main" data-tag="${heute}">${ic('pen')}Satz für heute schreiben</button>`; }
// Öffnet den Monat von heute so, dass die heutige Zeile zu sehen ist
function heuteZeigen() { zuHeute(); seite(); const m = $('main', root), h = $('.heute', root).getBoundingClientRect(), r = m.getBoundingClientRect(); if (h.bottom > r.bottom - 20) m.scrollTop = h.top - r.top - r.height / 2; }
function blaettern(d) { if (d > 0 && aktuell()) return; monat += d; if (monat < 1) { monat = 12; jahr--; } else if (monat > 12) { monat = 1; jahr++; } seite(); }
// Tauscht nur die eine Zeile aus, damit die Seite in Safari nicht springt
function tagZeigen(t) {
  const b = root && $(`li [data-tag="${t}"]`, root); if (!b) return;
  const li = Object.assign(document.createElement('template'), { innerHTML: zeile(parts(t)[2]) }).content.firstChild; if (tage.has(t)) li.classList.add('malt'); b.closest('li').replaceWith(li); leiste();
}

// ---------- Satz schreiben ----------
function schreiben(t) {
  const [, m, d] = parts(t), l = layer(`<div class="sheet"><div class="bar"><h2>${t === heute ? 'Heute' : wday(t)}, ${d}. ${MON[m - 1]}</h2><button class="btn main dfertig" data-zu>Fertig</button></div><label class="dfrage" for="dsatz">Ich bin dankbar für …</label><textarea id="dsatz" class="papier" rows="3" maxlength="${MAX}" enterkeyhint="done" placeholder="${FRAGEN[(d + m) % FRAGEN.length]}"></textarea><p class="soft small drest" aria-live="polite"></p></div>`, 'layer', 'Satz schreiben'), ein = $('textarea', l);
  ein.value = tage.get(t) ?? '';
  const rest = () => { const n = MAX - ein.value.length; $('.drest', l).textContent = n <= 30 ? `Noch ${n} Zeichen` : ''; };
  const sichern = async () => {
    const neu = ein.value.replace(/\s+/g, ' ').trim(), alt = tage.get(t) ?? ''; if (neu === alt) return true;
    try { neu ? await s.put(`tag/${t}`, { t: neu }) : await s.del(`tag/${t}`); } catch (e) { fail('Der Satz wurde nicht gespeichert', e); return false; }
    neu ? tage.set(t, neu) : tage.delete(t); tagZeigen(t); if (!neu) toast('Der Satz ist entfernt'); return true;
  };
  const vv = window.visualViewport, heben = () => { l.style.bottom = `${Math.max(0, innerHeight - vv.offsetTop - vv.height)}px`; };   // über die Tastatur
  const weg = () => { if (document.hidden && ein.value.trim()) sichern(); };   // ein begonnener Satz bleibt erhalten, auch wenn iOS die App beendet
  vv?.addEventListener('resize', heben); vv?.addEventListener('scroll', heben); document.addEventListener('visibilitychange', weg);
  let laeuft = false; const zu = async () => { if (laeuft) return; laeuft = true; const ok = await sichern(); laeuft = false; if (!ok) return; vv?.removeEventListener('resize', heben); vv?.removeEventListener('scroll', heben); document.removeEventListener('visibilitychange', weg); l.remove(); };
  l.onclick = e => { if (e.target === l || e.target.closest('[data-zu]')) zu(); }; ein.oninput = rest;
  ein.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); zu(); } };
  rest(); ein.focus(); ein.setSelectionRange(ein.value.length, ein.value.length);
}

// Nach Mitternacht gehört „heute“ zum neuen Tag
function neuerTag() { if (root && !document.hidden && heute !== today() && !$('#layers').firstChild) heuteZeigen(); }

export default {
  async auf(r) {
    root = r; await Promise.all([laden(), ...['16px Hand', '16px Lettering', '700 16px Bauchig'].map(f => document.fonts.load(f).catch(() => {}))]); if (root !== r || !r.isConnected) return;
    heuteZeigen(); document.addEventListener('visibilitychange', neuerTag);
    r.onclick = e => { const d = e.target.closest('button')?.dataset; if (!d) return; if (d.tag) schreiben(d.tag); else if (d.m) blaettern(+d.m); else if ('heute' in d) heuteZeigen(); };
    // Zur Seite wischen wechselt den Monat. Der linke Rand gehört dem Zurückwischen des iPhones.
    r.addEventListener('touchstart', e => { const t = e.touches[0]; wisch = e.touches.length > 1 || t.clientX < 30 ? null : [t.clientX, t.clientY]; }, { passive: true });
    r.addEventListener('touchend', e => { if (!wisch) return; const t = e.changedTouches[0], x = t.clientX - wisch[0], y = t.clientY - wisch[1]; wisch = null; if (Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(y)) { if (e.cancelable) e.preventDefault(); blaettern(x < 0 ? 1 : -1); } });
  },
  zu() { document.removeEventListener('visibilitychange', neuerTag); root = null; },
  async neu(daten) { if (daten) await laden(); if (!root) return; heute = today(); const y = $('main', root)?.scrollTop ?? 0; seite(); $('main', root).scrollTop = y; },
};
