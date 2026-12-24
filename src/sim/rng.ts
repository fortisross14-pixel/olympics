/** Small seeded random generator (mulberry32). */
export type Rng = () => number;
/** One step: the next state and a number in 0..1. */
export function roll(s: number): [number, number] {
  const t = (s + 0x6d2b79f5) >>> 0;
  let r = Math.imul(t ^ (t >>> 15), t | 1);
  r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
  return [t, ((r ^ (r >>> 14)) >>> 0) / 4294967296];
}
export function rng(seed: number): Rng {
  let t = seed >>> 0;
  return () => { const [s, v] = roll(t); t = s; return v; };
}
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export function gauss(r: Rng): number {
  return Math.sqrt(-2 * Math.log(1 - r() * 0.999999)) * Math.cos(6.283185307 * r());
}
export const pick = <T,>(r: Rng, a: readonly T[]): T => a[Math.floor(r() * a.length)];
export function weighted<T>(r: Rng, items: readonly T[], w: (t: T) => number): T {
  let sum = 0;
  for (const i of items) sum += Math.max(0, w(i));
  let x = r() * sum;
  for (const i of items) {
    x -= Math.max(0, w(i));
    if (x <= 0) return i;
  }
  return items[items.length - 1];
}
export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** Piecewise-linear interpolation through [x, y] points. */
export function curve(pts: ReadonlyArray<readonly [number, number]>, x: number): number {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return pts[pts.length - 1][1];
}
export const shuffle = <T,>(r: Rng, l: T[]): T[] => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
