import { clamp } from '../sim/rng';

/** One point of the surface with all it needs to be cut, moved and coloured. */
export interface P { x: number; y: number; z: number; nx: number; ny: number; nz: number; arm: number; leg: number; k: number[]; w: number[] }
/** Positive inside the garment. The surface is cut exactly where it crosses zero, so hems are clean lines. */
export type Edge = (p: P) => number;
export type Tri = [P, P, P];

export const mix = (a: P, b: P, t: number): P => {
  const l = (u: number, v: number) => u + (v - u) * t, w = new Map<number, number>();
  a.k.forEach((k, i) => w.set(k, (w.get(k) ?? 0) + a.w[i] * (1 - t))); b.k.forEach((k, i) => w.set(k, (w.get(k) ?? 0) + b.w[i] * t));
  const top = [...w].sort((p, q) => q[1] - p[1]).slice(0, 4), sum = top.reduce((n, q) => n + q[1], 0) || 1; while (top.length < 4) top.push([0, 0]);
  return { x: l(a.x, b.x), y: l(a.y, b.y), z: l(a.z, b.z), nx: l(a.nx, b.nx), ny: l(a.ny, b.ny), nz: l(a.nz, b.nz), arm: l(a.arm, b.arm), leg: l(a.leg, b.leg), k: top.map((q) => q[0]), w: top.map((q) => q[1] / sum) };
};
/** Split the surface along an edge: the part inside, and the part outside. Both share the points on the line. */
export function split(l: Tri[], f: Edge): [Tri[], Tri[]] {
  const yes: Tri[] = [], no: Tri[] = [], made = new Map<P, Map<P, P>>(), val = new Map<P, number>();
  const at = (p: P) => { let v = val.get(p); if (v === undefined) val.set(p, (v = f(p) || 1e-9)); return v; };
  const between = (a: P, b: P) => { let q = made.get(a)?.get(b); if (!q) { const fa = at(a), fb = at(b); q = mix(a, b, clamp(fa / (fa - fb), 0.02, 0.98)); for (const [u, v] of [[a, b], [b, a]]) { let m = made.get(u); if (!m) made.set(u, (m = new Map())); m.set(v, q); } } return q; };
  for (const t of l) {
    const v = t.map(at), n = v.filter((q) => q > 0).length; if (n === 3) { yes.push(t); continue; } if (!n) { no.push(t); continue; }
    const Y: P[] = [], N: P[] = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; (v[i] > 0 ? Y : N).push(t[i]); if (v[i] > 0 !== v[j] > 0) { const q = between(t[i], t[j]); Y.push(q); N.push(q); } }
    for (const [poly, out] of [[Y, yes], [N, no]] as const) for (let i = 2; i < poly.length; i++) out.push([poly[0], poly[i - 1], poly[i]]);
  }
  return [yes, no];
}
export const cut = (l: Tri[], f: Edge) => split(l, f)[0];
/** Split every edge longer than `most` between points that pass the test, so that small shapes cut out there have smooth lines. No cracks: both sides of an edge get the same new point. */
export function denser(l: Tri[], test: (p: P) => boolean, most: number, times = 3): Tri[] {
  const val = new Map<P, boolean>(), ok = (p: P) => { let v = val.get(p); if (v === undefined) val.set(p, (v = test(p))); return v; }, made = new Map<P, Map<P, P | null>>();
  const half = (a: P, b: P): P | null => { let q = made.get(a)?.get(b); if (q === undefined) { q = ok(a) && ok(b) && Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > most ? mix(a, b, 0.5) : null; for (const [u, v] of [[a, b], [b, a]]) { let m = made.get(u); if (!m) made.set(u, (m = new Map())); m.set(v, q); } } return q; };
  for (let i = 0; i < times; i++) { let more = false; l = l.flatMap((t): Tri[] => { const h = [half(t[0], t[1]), half(t[1], t[2]), half(t[2], t[0])], n = h.filter(Boolean).length; if (!n) return [t]; more = true; if (n === 3) return [[t[0], h[0]!, h[2]!], [h[0]!, t[1], h[1]!], [h[2]!, h[1]!, t[2]], [h[0]!, h[1]!, h[2]!]];
    const k = n === 1 ? h.findIndex(Boolean) : h.findIndex((q) => !q), a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3]; if (n === 1) return [[a, h[k]!, c], [h[k]!, b, c]]; const p = h[(k + 1) % 3]!, q = h[(k + 2) % 3]!; return [[p, c, q], [a, b, p], [a, p, q]]; }); if (!more) break; }
  return l;
}
