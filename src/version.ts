/** Which version this is, whether there is a newer one, and how to get it. */
import { bump, saveNow } from './store';
declare const __BUILD__: { n: number; at: string };
export interface Build { n: number; at: string }
export const BUILD: Build = __BUILD__;
export const news: { next: Build | null; busy: boolean } = { next: null, busy: false };
export const day = (b: Build) => new Date(b.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const HOME = import.meta.env.BASE_URL;
let asked = 0;
/** Ask the site which version is the newest. 'offline' when it does not answer. */
export async function look(): Promise<'newest' | 'newer' | 'offline'> {
  asked = Date.now();
  try {
    const r = await fetch(`${HOME}version.json?${asked}`, { cache: 'no-store', signal: AbortSignal.timeout(8000) }); if (!r.ok) return 'offline';
    const b = (await r.json()) as Build; if (typeof b.n !== 'number') return 'offline';
    const newer = b.at > BUILD.at; news.next = newer ? b : null; bump(); return newer ? 'newer' : 'newest';
  } catch { return 'offline'; }
}
/** Looks by itself when the game opens or wakes, at most every ten minutes. */
export const lookQuietly = () => { if (import.meta.env.PROD && Date.now() - asked > 600000) void look(); };
/** Save, fetch the new version and start it. False when the game could not be saved first: then nothing is touched. */
export async function update(playing: boolean): Promise<boolean> {
  if (news.busy) return true; news.busy = true; bump();
  if (playing && !(await saveNow())) { news.busy = false; bump(); return false; }
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) { await Promise.race([reg.update(), new Promise((ok) => setTimeout(ok, 8000))]); const w = reg.installing ?? reg.waiting; if (w) await Promise.race([new Promise<void>((ok) => { const f = () => { if (w.state === 'activated' || w.state === 'redundant') ok(); }; w.addEventListener('statechange', f); f(); }), new Promise((ok) => setTimeout(ok, 25000))]); }
    await fetch(HOME, { cache: 'reload' });
  } catch { /* the page itself is always asked from the internet first */ }
  location.reload(); return true;
}
