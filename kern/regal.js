// Startseite als Regal: Jede App ist ein Gegenstand, ihr Name steht auf dem Brett darunter.
// Bis fünf Apps stehen zwei Gegenstände auf einem Brett, darüber rücken sie enger zusammen (drei je Brett).
import { esc } from './ui.js';
const PFLANZE = '<svg viewBox="0 0 110 135" preserveAspectRatio="xMidYMax" aria-hidden="true"><g fill="none" stroke="#5d7f58" stroke-width="4" stroke-linecap="round"><path d="M55 90C53 55 42 40 28 32M55 90c0-40 3-55 7-74M55 90c2-30 14-42 27-46"/></g><g fill="#6f9868"><path d="M28 32C11 34 9 20 11 13c13 0 20 8 17 19zM62 18C50 13 52 3 57 0c10 2 12 10 5 18zM82 44c2-14 12-16 17-14 0 11-7 17-17 14zM48 60c-16 3-21-6-21-13 11-2 19 3 21 13zM59 52c3-11 13-12 18-11 0 10-8 14-18 11z"/></g><path d="M27 92h56l-7 43H34z" fill="#e99a86"/><path d="M23 86h64v14H23z" fill="#f2ae9b"/></svg>';
// Aufteilung auf die Bretter. null ist ein freier Platz: im ersten steht die Pflanze, weitere bleiben leer.
export function bretter(liste) {
  const n = liste.length, aus = [], rest = [...liste]; if (n > 5) aus.push(rest.splice(0, 2)); else if (n % 2) aus.push([rest.shift(), null]);
  for (const je = n > 5 ? 3 : 2; rest.length;) { const r = rest.splice(0, je); while (r.length < je) r.push(null); aus.push(r); } return aus;
}
// liste: [{ id, name, text, ding, foto }]
export function regal(liste) {
  let pflanze = PFLANZE; const platz = a => { if (!a) { const p = pflanze; pflanze = ''; return `<div class="platz"><span class="ding">${p}</span></div>`; }
    return `<button class="kachel ${a.foto ? 'foto' : ''}" data-app="${a.id}"><span class="ding">${a.ding}</span><b ${a.name.length > 15 ? 'class="lang"' : ''}>${esc(a.name)}</b><small>${esc(a.text)}</small></button>`; };
  return `<div class="kacheln ${liste.length > 5 ? 'eng' : ''}">${bretter(liste).map(r => `<div class="brett" style="--je:${r.length}">${r.map(platz).join('')}</div>`).join('')}</div>`;
}
