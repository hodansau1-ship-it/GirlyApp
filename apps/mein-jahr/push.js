// Anmeldung für die tägliche Mitteilung. Übertragen werden nur technische Geräteadresse, Uhrzeit und Zeitzone.
import { PUSH_URL } from '../../config.js';
const reg = () => navigator.serviceWorker.ready, b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function call(path, body) {
  let r; try { r = await fetch(PUSH_URL + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}); } catch { throw new Error('Der Versanddienst ist gerade nicht erreichbar. Bist du mit dem Internet verbunden?'); }
  if (!r.ok) throw new Error('Der Versanddienst hat die Anfrage abgelehnt. Bitte versuche es später noch einmal.'); return r.json();
}
const sub = async () => 'serviceWorker' in navigator && 'PushManager' in self ? (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) ?? null : null;
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
export const active = async () => !!await sub() && Notification.permission === 'granted';
export async function on(time) {
  if (!('PushManager' in self)) throw new Error('Mitteilungen gehen auf diesem Gerät nur, wenn die App auf dem Home-Bildschirm liegt.');
  if (await Notification.requestPermission() !== 'granted') throw new Error('Mitteilungen sind nicht erlaubt. Du kannst das in den iOS-Einstellungen unter „Mitteilungen“ ändern.');
  const { key } = await call('/key'), s = await sub() ?? await (await reg()).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
  try { await call('/an', { endpoint: s.endpoint, time, zone: zone() }); } catch (e) { await s.unsubscribe().catch(() => {}); throw e; }
}
export async function update(time) { const s = await sub(); if (s) await call('/an', { endpoint: s.endpoint, time, zone: zone() }); }
export async function off() { const s = await sub(); if (!s) return; await s.unsubscribe(); await call('/aus', { endpoint: s.endpoint }).catch(() => {}); }
