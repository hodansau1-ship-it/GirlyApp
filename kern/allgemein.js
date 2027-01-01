// Einstellungen, die für alle Apps gelten: Name, Farben, Darstellung, letztes Backup.
import { kern } from './speicher.js';
import { openData } from '../apps/mein-jahr/db.js';
export const G = { name: '', scheme: 'creme', mode: 'auto', willkommen: false, backup: null };
export const sichereG = () => kern.put('allgemein', { ...G });
let mj; export const jahrDaten = () => mj ??= openData().catch(e => { mj = null; throw e; });   // eine Verbindung für Kern und „Mein Jahr“
export async function ladeG() {
  let g = await kern.get('allgemein');
  if (!g) {   // Umstieg von „Mein Jahr“ 1.x: Name, Farben und Datum des letzten Backups übernehmen
    const d = await jahrDaten(), s = await d.getMeta('settings') ?? {}, da = await d.getMeta('welcomed');
    g = { name: s.name ?? '', scheme: s.scheme ?? 'creme', mode: s.mode ?? 'auto', willkommen: !!da, backup: await d.getMeta('backup') ?? null };
    Object.assign(G, g); if (da) await sichereG();
  }
  return Object.assign(G, g);
}
const dark = matchMedia('(prefers-color-scheme:dark)');
export function look() { const r = document.documentElement, host = r.dataset.theme; r.dataset.scheme = G.scheme; r.dataset.mode = G.mode === 'auto' ? (host || (dark.matches ? 'dark' : 'light')) : G.mode; }
dark.addEventListener('change', look); new MutationObserver(look).observe(document.documentElement, { attributeFilter: ['data-theme'] });
