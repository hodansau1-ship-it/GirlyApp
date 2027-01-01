// Der Text zeigt nur, ob heute schon etwas eingetragen ist, nie den Satz selbst.
import { speicher } from '../../kern/speicher.js';
import { today } from '../../kern/ui.js';
const F = ['#fbe08f', '#fcc8a4', '#f9bccd', '#cfc0f2', '#a6dfd0', '#c9e5a8'];
export default {
  id: 'dankbarkeit', name: 'Dankbarkeitstagebuch', text: 'Jeden Tag ein Satz',
  css: ['kern/papier.css', 'apps/dankbarkeit/style.css'], lade: () => import('./app.js'),
  kachel: async () => { const s = speicher('dankbarkeit'); return await s.get(`tag/${today()}`) ? { text: 'Heute schon eingetragen' } : (await s.all('tag/')).length ? { text: 'Heute noch kein Satz' } : null; },
  ding: `<svg viewBox="0 0 110 135" preserveAspectRatio="xMidYMax" aria-hidden="true"><rect x="4" width="106" height="135" rx="8" fill="#9a86cf"/><path d="M12 4h90a4 4 0 0 1 4 4v119a4 4 0 0 1-4 4H12z" fill="#fffaf0"/><path d="M4 0h10v135H4a8 8 0 0 1-4-7V7a8 8 0 0 1 4-7z" fill="#7f6bb8"/><text x="53" y="32" font-family="Lettering" font-size="20" text-anchor="middle" fill="#3d3a30">Danke</text>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const y = 43 + i * 10.4; return `<path d="M27 ${y + .6}l72-.6-1 8.600-72 .6z" fill="${F[i % 6]}"/><path d="M31 ${y + 4.6}h${[52, 40, 58, 46, 34, 55, 43, 28][i]}" stroke="#3d3a30" stroke-width="1.300" stroke-linecap="round" opacity=".6"/>`; }).join('')}<path d="M88 0h10v24l-5-4.500-5 4.500z" fill="#ef7f9c"/></svg>`,
};
