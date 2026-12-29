import type { PointerEvent as RPointer } from 'react';
import { bond } from '../sim/bond';
import { drop, worksFor } from '../sim/place';
import { S, act, ui } from '../store';
import { live } from '../three/live';
import { sfx } from '../audio';
import { beside } from './talent';

/** Pick an athlete up, from the row of faces or from the grass, and put them down on a building. */
export function carryFrom(id: number, pointer: number, x: number, y: number): void {
  const c = live.campus; if (!c || !S.g) return; let over = c.hang(id, x, y); sfx.click(); ui({ carry: { id, over }, work: null, panel: null });
  const off = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', stop); };
  const move = (e: PointerEvent) => { if (e.pointerId !== pointer) return; e.preventDefault(); const n = c.hang(id, e.clientX, e.clientY); if (n !== over) { over = n; ui({ carry: { id, over } }); } };
  const stop = (e: PointerEvent) => { if (e.pointerId !== pointer) return; off(); c.letGo(false); ui({ carry: null }); };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== pointer) return; off(); const g = S.g, b = g?.buildings.find((q) => q.id === over); if (!g || !b || g.modals.length || g.games || document.elementFromPoint(e.clientX, e.clientY)?.closest('.dock, .bench, .goal, .top')) { c.letGo(false); return ui({ carry: null }); }
    const why = act((q) => { const a = q.athletes.find((z) => z.id === id); return a ? drop(q, a, q.buildings.find((z) => z.id === over)!) : 'Gone'; });
    c.letGo(!why); if (why) sfx.bad(); else { answer(id, over!); navigator.vibrate?.(10); } ui({ carry: null, work: why ? null : { id, b: over } });
  };
  window.addEventListener('pointermove', move, { passive: false }); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', stop);
}
/** What putting them there brings, at once: a number, a name, and a sound that is higher the better it was. */
let hits = 0;
function answer(id: number, b: number): void {
  const g = S.g!, a = g.athletes.find((x) => x.id === id)!, w = worksFor(g, a)[a.block], k = bond(g, a), stars = (a.block === 'rest' ? 0 : w.arrows) as 0 | 1 | 2 | 3, n = ++hits;
  sfx.put(stars, k.k >= 0.12); live.campus?.bounce(b, 0.5 + stars * 0.25); ui({ hit: { n, b, who: id, up: a.block === 'rest' ? null : w.up, stars, note: k.k >= 0.05 ? beside(g, a, k) : '', color: w.color } }); setTimeout(() => { if (S.ui.hit?.n === n) ui({ hit: null }); }, 2300);
}
/** On a face in the row: a tap opens the athlete, sideways slides the row, and pulling a face up off the row picks them up. */
export function pull(e: RPointer<HTMLElement>, id: number): void {
  if (e.button !== 0) return; const x0 = e.clientX, y0 = e.clientY, p = e.pointerId, touch = e.pointerType === 'touch', row = e.currentTarget.parentElement!, from = row.scrollLeft; let slid = false;
  const quiet = () => { const f = (c: Event) => { c.stopPropagation(); c.preventDefault(); }; window.addEventListener('click', f, { capture: true, once: true }); setTimeout(() => window.removeEventListener('click', f, true), 350); };
  const off = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', off); }, end = (q: PointerEvent) => { if (q.pointerId !== p) return; off(); if (slid) quiet(); };
  const move = (q: PointerEvent) => {
    if (q.pointerId !== p) return; const dx = q.clientX - x0, dy = q.clientY - y0, long = row.scrollWidth > row.clientWidth + 2;
    if (dy < (Math.abs(dx) > -dy * 2 ? -34 : -12) || (!long && Math.hypot(dx, dy) > 16)) { off(); if (!touch) window.addEventListener('pointerup', quiet, { once: true, capture: true }); try { (e.target as HTMLElement).releasePointerCapture(p); } catch { /* not held */ } return carryFrom(id, p, q.clientX, q.clientY); }
    if (long && Math.abs(dx) > 6) { slid = true; row.scrollLeft = from - dx; }
  };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', off);
}
