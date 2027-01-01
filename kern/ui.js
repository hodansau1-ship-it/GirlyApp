// Bausteine der Oberfläche für alle Apps: Fenster, Fragen, Hinweise, Symbole, Datei übergeben.
export const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const P = {
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M18.5 5.5l-1.4 1.4M6.9 17.1l-1.4 1.4"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="4"/><path d="M3.5 10h17M8 2.8V6M16 2.8V6"/>', film: '<rect x="3.5" y="4" width="17" height="16" rx="4"/><path d="M10 8.8v6.4l5.2-3.2z"/>',
  kacheln: '<rect x="4" y="4" width="7" height="7" rx="2.200"/><rect x="13" y="4" width="7" height="7" rx="2.200"/><rect x="4" y="13" width="7" height="7" rx="2.200"/><path d="M16.500 19.500s-3.500-2-3.500-4.200a1.900 1.900 0 0 1 3.500-.8 1.900 1.900 0 0 1 3.500.8c0 2.200-3.500 4.200-3.500 4.200z"/>',
  gear: '<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.5" cy="7" r="2.5"/><circle cx="8.5" cy="17" r="2.5"/>', cam: '<path d="M4 8.5A2.5 2.5 0 0 1 6.500 6h1.700l1.400-2h4.800l1.400 2h1.700A2.500 2.500 0 0 1 20 8.500v8a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 16.500z"/><circle cx="12" cy="12.300" r="3.400"/>',
  video: '<rect x="3" y="6" width="12.500" height="12" rx="3"/><path d="m15.500 10.800 5-2.800v8l-5-2.800z"/>', photos: '<rect x="3.500" y="4" width="17" height="16" rx="4"/><circle cx="9" cy="9.500" r="1.700"/><path d="m4 17 4.800-4.300 3.400 3 3-2.700 5 4.500"/>',
  book: '<path d="M12 6.500C10 5 7.500 4.500 4 4.500v13.500c3.500 0 6 .5 8 2 2-1.500 4.500-2 8-2V4.500c-3.500 0-6 .5-8 2zM12 6.500V20"/>', tall: '<rect x="7" y="3" width="10" height="18" rx="2.500"/>', tv: '<rect x="3" y="5" width="18" height="12" rx="2.500"/><path d="M8.500 20.500h7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', left: '<path d="m14.500 5-7 7 7 7"/>', right: '<path d="m9.500 5 7 7-7 7"/>', down: '<path d="m6 9.500 6 6 6-6"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>', play: '<path d="M8 5.500v13l10.500-6.500z"/>', pen: '<path d="m4.500 19.500.9-4L16 4.900l3.100 3.100L8.500 18.600z"/>',
  bin: '<path d="M5 7h14M9.500 7V4.500h5V7M7 7l.8 12.500h8.400L17 7"/>', note: '<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>', heart: '<path d="M12 20S3.500 15 3.500 9.200A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2.200C20.500 15 12 20 12 20z"/>', up: '<path d="m6 14.500 6-6 6 6"/>', share: '<path d="M12 15V3.500M8 7l4-3.500L16 7M6 11H5v9.500h14V11h-1"/>',
  sound: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>', mute: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>',
};
export const ic = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
// Die private Vorschau läuft in einem geschützten Rahmen ohne Home-Bildschirm, Offline-Modus und Mitteilungen.
export const PREVIEW = !!window.claude, IOS = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1), INSTALLED = navigator.standalone === true || matchMedia('(display-mode:standalone)').matches;
export const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'], DAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export const z = n => String(n).padStart(2, '0'), iso = (y, m, d) => `${y}-${z(m)}-${z(d)}`, toIso = d => iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
export const parts = s => s.split('-').map(Number), utc = s => { const [y, m, d] = parts(s); return Date.UTC(y, m - 1, d) / 864e5; }, add = (s, n) => new Date((utc(s) + n) * 864e5).toISOString().slice(0, 10);
export const daysIn = (y, m) => new Date(y, m, 0).getDate(), long = s => { const [y, m, d] = parts(s); return `${d}. ${MON[m - 1]} ${y}`; }, wday = s => DAYS[(utc(s) + 4) % 7];
export const mins = s => `${Math.floor(Math.round(s) / 60)}:${z(Math.round(s) % 60)}`, mb = b => b > 1e9 ? `${(b / 1e9).toFixed(1).replace('.', ',')} GB` : `${Math.max(b ? 1 : 0, Math.round(b / 1e6))} MB`;
let tt; export const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 3200); };
export function layer(html, cls = 'layer', label = '') { const d = document.createElement('div'); d.className = cls; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); if (label) d.setAttribute('aria-label', label); d.innerHTML = html; $('#layers').append(d); ziehen(d); return d; }
// Fenster von unten lassen sich am oberen Rand nach unten wegziehen. Das wirkt wie ein Tippen auf ihren eigenen Schließen-Knopf, samt Rückfrage.
const ZU = '[data-x],[data-zu],[data-a=zu],[data-n]';
function ziehen(l) {
  const griff = () => { const b = $('.sheet', l); b?.classList.toggle('ziehbar', !!$(ZU, b)); }; griff(); new MutationObserver(griff).observe(l, { childList: true });
  let s = null, y = 0, dy = 0;
  l.addEventListener('touchstart', e => { const b = e.target.closest?.('.sheet'); s = null; if (!b?.matches('.ziehbar') || e.touches.length > 1 || b.scrollTop > 0 || e.touches[0].clientY - b.getBoundingClientRect().top > 76) return; s = b; y = e.touches[0].clientY; dy = 0; s.style.transition = 'none'; }, { passive: true });
  l.addEventListener('touchmove', e => { if (!s) return; dy = Math.max(0, e.touches[0].clientY - y); if (dy > 4 && e.cancelable) e.preventDefault(); s.style.transform = dy > 4 ? `translateY(${dy}px)` : ''; }, { passive: false });
  const los = e => { if (!s) return; const b = s; s = null; b.style.transition = 'transform .2s'; b.style.transform = ''; if (e.type === 'touchend' && dy > 90) $(ZU, b)?.click(); };
  l.addEventListener('touchend', los); l.addEventListener('touchcancel', los);
}
// Ohne diesen Empfänger zeigt Safari beim Antippen keine Rückmeldung (:active).
document.addEventListener('touchstart', () => {}, { passive: true });
export const ask = ({ title, text = '', ok, no = 'Abbrechen', danger }) => new Promise(res => {
  const l = layer(`<div class="sheet"><h2>${esc(title)}</h2><p class="soft" style="margin-top:8px">${esc(text)}</p><div class="stack"><button class="btn ${danger ? 'danger' : 'main'}" data-y>${esc(ok)}</button>${no ? `<button class="btn" data-n>${esc(no)}</button>` : ''}</div></div>`, 'layer', title);
  const end = v => { l.remove(); res(v); }; $('[data-y]', l).onclick = () => end(true); if (no) $('[data-n]', l).onclick = () => end(false); l.onclick = e => { if (e.target === l && no) end(false); };
});
// Meldungen des Browsers sind englisch und technisch. Sie werden durch einen verständlichen Satz ersetzt.
export const words = e => e?.name === 'QuotaExceededError' ? 'Auf dem Gerät ist nicht genug Speicherplatz frei. Deine bisherigen Erinnerungen sind unverändert.' : e instanceof DOMException || e instanceof TypeError ? `Das Gerät hat den Vorgang abgebrochen. Bitte schließe die App einmal ganz und versuche es noch einmal. Bereits gespeicherte Erinnerungen bleiben erhalten. (${e.name})` : e?.message ?? String(e);
export const fail = (title, e) => { console.error(e); return ask({ title, text: words(e), ok: 'Verstanden', no: '' }); };
export function busy(title) { const l = layer(`<div class="sheet"><h2>${esc(title)}</h2><p class="big">0 %</p><progress max="1" value="0" style="width:100%"></progress><p class="soft small" style="margin-top:14px;text-align:center">Bitte lass die App geöffnet.</p></div>`, 'layer', title); return { set: p => { $('.big', l).textContent = `${Math.floor(p * 100)} %`; $('progress', l).value = p; }, end: () => l.remove() }; }
let downloads = null; const ready = (async () => { try { downloads = await window.claude?.use?.('downloads') ?? null; } catch { /* ohne Vorschau-Umgebung */ } })();
// Ergebnis: true = übergeben, false = abgebrochen, null = ungewiss (Teilen ging nicht, Ersatzweg über einen Download).
export async function deliver(blob, filename) {
  if (window.claude && !downloads) await Promise.race([ready, new Promise(r => setTimeout(r, 4000))]);
  if (downloads) {
    try { await downloads.save({ filename, data: blob }); return true; }
    catch (e) { if (e.code === 'declined') return false; throw new Error(e.code === 'too_large' ? 'Die Datei ist für die Vorschau zu groß. Wähle 720p oder einen kürzeren Zeitraum.' : e.code === 'rate_limited' ? 'Es ist noch ein anderes Speichern-Fenster offen. Bitte versuche es gleich noch einmal.' : 'Speichern ist in dieser Ansicht nicht möglich. Öffne die Vorschau bitte in der Claude-App oder in Safari. (' + (e.code ?? e.message) + ')'); }
  }
  const file = new File([blob], filename, { type: blob.type }); let sure = true;
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; console.warn(e); sure = null; } }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: filename }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); return sure;
}
export const today = () => toIso(new Date());
export const STEPS = `<ol><li>Öffne diese Seite in <b>Safari</b>.</li><li>Tippe auf das Teilen-Symbol (ein Quadrat mit Pfeil nach oben). Falls du es nicht siehst, tippe zuerst auf die drei Punkte.</li><li>Wähle <b>Zum Home-Bildschirm</b> und dann <b>Hinzufügen</b>.</li><li>Öffne die App ab jetzt nur noch über ihr neues Symbol.</li></ol>`;
export const names = list => list.map(x => /^\d{4}-\d\d-\d\d(~\d)?$/.test(x) ? long(x.slice(0, 10)) : `„${x}“`).join(', '), count = n => `${n} ${n === 1 ? 'Erinnerung' : 'Erinnerungen'}`;
// Bericht zum Abfotografieren. Enthält nur technische Angaben, keine Namen oder Aufnahmen.
export const device = () => `${/iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 ? 'iPad' : /iPhone/.test(navigator.userAgent) ? 'iPhone' : 'Gerät'}, Version ${(navigator.userAgent.match(/Version\/([\d.]+)/) ?? navigator.userAgent.match(/OS ([\d_]+)/))?.[1]?.replace(/_/g, '.') ?? 'unbekannt'}${/Safari\//.test(navigator.userAgent) ? ', Safari' : ', in einer App'}, Bild ${screen.width}×${screen.height}`;
