import type * as THREE from 'three';
/**
 * Tablets take the 3D away when memory runs short, when the app sleeps, or when too many views are open.
 * Nothing is thrown when that happens: the picture simply turns blank. So look for it, and draw again.
 */
export const health = { again: 0, why: '' };
const at: number[] = [];
/** May we draw everything again now? After four times in a minute the player is asked first. */
export function mayRetry(): boolean { const t = Date.now(); while (at.length && t - at[0] > 60000) at.shift(); return at.length < 4; }
/** Remember one more restart; true if the last one was so recent that a lighter picture is wise. */
export function noteRetry(why: string): boolean { const t = Date.now(), soon = at.length > 0 && t - at[at.length - 1] < 25000; at.push(t); health.again++; health.why = why; return soon; }
export const freshStart = (): void => { at.length = 0; };

const px = new Uint8Array(4);
/** Straight after drawing: is every one of nine far-apart points exactly the same colour? A real picture never is. */
export function isBlank(r: THREE.WebGLRenderer): boolean {
  const g = r.getContext(), w = g.drawingBufferWidth, h = g.drawingBufferHeight; if (w < 60 || h < 60) return false; let first = -1;
  for (let i = 0; i < 9; i++) { g.readPixels(Math.floor(w * (0.14 + 0.36 * (i % 3))), Math.floor(h * (0.14 + 0.36 * Math.floor(i / 3))), 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); const v = (px[0] << 16) | (px[1] << 8) | px[2]; if (first < 0) first = v; else if (v !== first) return false; }
  return true;
}
/** Looks for a blank picture soon after a start, and then now and again. */
export class Watch {
  private next = 1.2; private bad = 0; private t = 0;
  /** Look again soon: the app has just come back to the front. */
  soon(): void { this.next = this.t + 0.4; }
  /** Call right after drawing. A word when the picture is gone, else null. */
  look(r: THREE.WebGLRenderer, dt: number): string | null {
    if (r.getContext().isContextLost()) return 'taken away'; this.t += dt; if (this.t < this.next) return null;
    if (isBlank(r)) { this.next = this.t + 0.5; return ++this.bad >= 3 ? 'blank' : null; }
    this.bad = 0; this.next = this.t + 8; return null;
  }
}
/** Give a 3D view back to the browser now, not whenever it gets round to it. */
export function giveBack(r: THREE.WebGLRenderer): void { const c = r.domElement; r.dispose(); try { r.forceContextLoss(); } catch { /* gone already */ } c.width = c.height = 1; }
