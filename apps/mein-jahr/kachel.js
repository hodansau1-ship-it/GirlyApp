import { jahrDaten } from '../../kern/allgemein.js';
import { today, esc } from '../../kern/ui.js';
export const SYMBOL = `<svg class="icon" viewBox="0 0 180 180" role="img" aria-label="App-Symbol"><defs><linearGradient id="ig" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="#fdf4e8"/><stop offset="1" stop-color="#e6b3ab"/></linearGradient></defs><rect width="180" height="180" rx="40" fill="url(#ig)"/>${Array.from({ length: 12 }, (_, i) => `<rect x="85" y="27" width="10" height="25" rx="5" fill="${i < 9 ? '#b9706f' : '#fffaf4'}" transform="rotate(${i * 30} 90 90)"/>`).join('')}<path d="M90 114s-25-14.500-25-31.500a13.200 13.200 0 0 1 25-6 13.200 13.200 0 0 1 25 6C115 99.500 90 114 90 114z" fill="#fffaf4"/></svg>`;
let url = '';
export default {
  id: 'mein-jahr', name: 'Mein Jahr', css: ['apps/mein-jahr/style.css'],
  lade: () => import('./app.js'),
  // Neuestes Foto im Bilderrahmen, dazu ein Satz zum heutigen Tag
  async kachel() {
    const d = await jahrDaten(), s = await d.getMeta('settings'), e = await d.latest(), name = s?.appName || 'Mein Jahr'; URL.revokeObjectURL(url); url = '';
    if (!e) return { name, text: 'Jeden Tag ein kleiner Moment', ding: `<span class="rahmen">${SYMBOL}</span>` };
    url = URL.createObjectURL(e.thumb); const i = new Image(); i.src = url; const quer = await i.decode().then(() => i.naturalWidth > i.naturalHeight, () => false);
    return { name, foto: true, text: e.date === today() ? 'Heute ist festgehalten' : 'Heute noch kein Moment', ding: `<span class="rahmen ${quer ? 'quer' : ''}"><img src="${esc(url)}" alt=""></span>` };
  },
};
