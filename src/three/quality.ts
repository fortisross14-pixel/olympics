/** Picture quality: chosen by hand, or lowered step by step when frames arrive too slowly. */
export type Quality = 'auto' | 'high' | 'low';
const RATIO = [0.7, 1, 1.35, 1.75];
const BASE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 2 : 3;
let mode: Quality = 'auto', level = BASE, sum = 0, n = 0, rest = 2;
try { const m = localStorage.getItem('wos-quality'); if (m === 'high' || m === 'low') mode = m; } catch { /* private mode */ }
export const quality = () => mode;
export function setQuality(m: Quality): void { mode = m; level = BASE; rest = 2; try { localStorage.setItem('wos-quality', m); } catch { /* fine */ } }
const now = () => (mode === 'high' ? 3 : mode === 'low' ? 0 : level);
export const sharp = () => Math.min(devicePixelRatio || 1, RATIO[now()]);
export const shadows = () => now() > 0;
/** Give every frame's length; a second and a half of slow frames costs one step. */
export function measure(dt: number): void {
  if (mode !== 'auto' || dt > 0.4) return; if (rest > 0) { rest -= dt; return; }
  sum += dt; n++; if (sum < 1.5) return; const avg = sum / n; sum = n = 0; if (avg > 1 / 32 && level > 0) { level--; rest = 1.5; }
}
/** The tablet could not keep up with the memory this takes: one step lighter. */
export function lighter(): void { if (level > 0) level--; rest = 2; }
/** Bring a renderer in line; true if its size must be set again. */
export function tune(r: { getPixelRatio(): number; setPixelRatio(v: number): void; shadowMap: { enabled: boolean } }): boolean { if (r.getPixelRatio() === sharp()) return false; r.setPixelRatio(sharp()); return true; }
