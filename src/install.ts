/** Installing the game as an app, keeping its saves safe, and moving a game between devices as a file. */
import { bump } from './store';
interface Ask extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
let ask: Ask | null = null, done = false;
const ua = navigator.userAgent; export const ipad = /iPad|iPhone/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), chromium = /Chrome\/|Edg\//.test(ua), safari = !chromium && !ipad && /Safari\//.test(ua) && !/Firefox/.test(ua);
/** Already running as an app of its own. */
export const isApp = () => done || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as { standalone?: boolean }).standalone === true;
/** Ask the browser never to throw the saves away to make room. */
const protect = () => { try { void navigator.storage?.persist?.().catch(() => false); } catch { /* not offered here */ } };

export function setup(): void {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e as Ask; bump(); });
  addEventListener('appinstalled', () => { ask = null; done = true; protect(); bump(); });
  if (isApp() || chromium || ipad || safari) protect();
  if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => { /* plays on, only without the offline copy */ });
}
/** Opens the browser's own install window, or returns how to do it by hand. */
export async function install(): Promise<string | null> {
  if (ask) { const a = ask; ask = null; await a.prompt(); await a.userChoice; return null; }
  const carry = ' It starts empty there, so save your game to a file first and load that file in the app.';
  if (ipad) return `Tap Share, then Add to Home Screen.${carry}`;
  if (chromium) return 'Open the browser menu and choose Install. If it is installed already, open it from your apps.';
  if (safari) return `Open the File menu and choose Add to Dock.${carry}`;
  return `This browser may not install games. Use Chrome or Edge.${carry}`;
}
/** Hand the game over as a file: the share sheet on a tablet, a download elsewhere. */
export async function saveFile(json: string, name: string): Promise<void> {
  const f = new File([json], `${name}.json`, { type: 'application/json' });
  if (ipad && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } }
  const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
