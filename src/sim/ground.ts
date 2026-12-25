import { BUILDINGS, LAND } from '../data/buildings';
import type { Building, Game } from './types';

/** The grounds: where the gate is, which buildings the roads reach, and how pleasant it is around them. */
export const sizeOf = (b: Pick<Building, 'b' | 'r'>) => { const d = BUILDINGS[b.b]; return b.r ? { w: d.d, d: d.w } : { w: d.w, d: d.d }; };
export const tile = (x: number, z: number, paved = false) => x + z * 64 + (paved ? 4096 : 0);
export const tx = (t: number) => t & 63, tz = (t: number) => (t & 4095) >> 6, isPaved = (t: number) => t >= 4096;
/** Everybody comes in here, in the middle of the south side. */
export const gate = (land: number): [number, number] => [Math.floor(LAND[land].w / 2), LAND[land].d - 1];
const nets = new WeakMap<number[], { land: number; on: Set<number> }>();
/** Road tiles that can be walked to from the gate. */
export function network(g: Game): Set<number> {
  const old = nets.get(g.roads); if (old && old.land === g.land) return old.on;
  const all = new Set(g.roads.map((t) => t & 4095)), [gx, gz] = gate(g.land), on = new Set<number>(), open = [[gx, gz], [gx - 1, gz]].map(([x, z]) => tile(x, z)).filter((t) => all.has(t)); open.forEach((t) => on.add(t));
  while (open.length) { const t = open.pop()!; for (const d of [1, -1, 64, -64]) { const n = t + d; if ((d === 1 && tx(t) === 63) || (d === -1 && tx(t) === 0) || n < 0 || n > 4095 || !all.has(n) || on.has(n)) continue; on.add(n); open.push(n); } }
  nets.set(g.roads, { land: g.land, on }); return on;
}
/** The tiles right outside a building. */
export function around4(b: Pick<Building, 'b' | 'r' | 'x' | 'z'>): Array<[number, number]> {
  const s = sizeOf(b), o: Array<[number, number]> = []; for (let i = 0; i < s.w; i++) o.push([b.x + i, b.z + s.d], [b.x + i, b.z - 1]); for (let i = 0; i < s.d; i++) o.push([b.x + s.w, b.z + i], [b.x - 1, b.z + i]);
  return o.filter(([x, z]) => x >= 0 && z >= 0 && x < 64 && z < 64);
}
/** Can people and deliveries reach it from the gate? */
export const linked = (g: Game, b: Building): boolean => { const n = network(g); return n.size > 0 && around4(b).some(([x, z]) => n.has(tile(x, z))); };
/** How pleasant the surroundings of a building are, 0 to 1: gardens, trees and benches within two plots. */
export function grounds(g: Game, b: Building): number {
  const s = sizeOf(b); let n = 0;
  for (const o of g.buildings) { const c = BUILDINGS[o.b].charm; if (!c || !o.lv) continue; const q = sizeOf(o), gx = Math.max(o.x - (b.x + s.w), b.x - (o.x + q.w)), gz = Math.max(o.z - (b.z + s.d), b.z - (o.z + q.d)), far = Math.max(gx, gz); if (far <= 1) n += c; else if (far <= 3) n += c * 0.5; }
  return Math.min(1, n / 12);
}
/** The cheapest road from the gate, or from a road that is already there, to a building's door. Null when there is no way through. */
export function roadTo(g: Game, b: Building): number[] | null {
  const L = LAND[g.land], W = L.w, D = L.d, wall = new Uint8Array(W * D), old = new Set(g.roads.map((t) => t & 4095)); for (const o of g.buildings) { const s = sizeOf(o); for (let z = o.z; z < o.z + s.d; z++) for (let x = o.x; x < o.x + s.w; x++) if (x < W && z < D) wall[z * W + x] = 1; }
  const [gx, gz] = gate(g.land), dist = new Float32Array(W * D).fill(1e9), prev = new Int32Array(W * D).fill(-1), start = gz * W + gx, open = [start]; if (wall[start]) return null; dist[start] = 0;
  const s = sizeOf(b), doors = around4(b).filter(([x, z]) => x < W && z < D && !wall[z * W + x]);
  while (open.length) { let k = 0; for (let i = 1; i < open.length; i++) if (dist[open[i]] < dist[open[k]]) k = i; const c = open.splice(k, 1)[0], cx = c % W, cz = Math.floor(c / W); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= D) continue; const n = nz * W + nx; if (wall[n]) continue; const turn = prev[c] >= 0 && (c % W) - (prev[c] % W) !== dx ? 0.15 : 0, d = dist[c] + (old.has(tile(nx, nz)) ? 0.12 : 1) + turn; if (d < dist[n]) { if (dist[n] > 1e8) open.push(n); dist[n] = d; prev[n] = c; } } }
  // the front door first: a detour of two tiles is worth it
  const best = doors.map(([x, z]) => ({ n: z * W + x, v: dist[z * W + x] + (z === b.z + s.d ? Math.abs(x + 0.5 - b.x - s.w / 2) * 0.1 : 2) })).sort((p, q) => p.v - q.v)[0]; if (!best || best.v > 1e8) return null;
  const out: number[] = []; for (let c = best.n; c >= 0; c = prev[c]) { const t = tile(c % W, Math.floor(c / W)); if (!old.has(t)) out.push(t); if (c === start) break; } return out;
}
