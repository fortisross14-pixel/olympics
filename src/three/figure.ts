import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { clamp, smooth } from '../sim/rng';
import type { Rig, Wear } from './body';
import { buildHead } from './head';
import type { Look } from './look';

/** A sculpted body, prepared by tools/rig-body.py. Height 1, feet on the ground, facing +z, arms held away. */
export interface BodyData { pos: number[]; idx: number[]; k: number[]; w: number[]; arm: number[]; leg: number[]; joints: Record<string, [number, number, number]>; /** helpers that turn half as far as a joint: [name, the part above, the part below] */ half: Array<[string, string, string]>; crotch: number; pit: [number, number] }
const NAMES = ['hips', 'chest', 'head', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'legL', 'legR', 'shinL', 'shinR', 'footL', 'footR'] as const;
type Name = (typeof NAMES)[number];

/** One point of the surface with all it needs to be cut, moved and coloured. */
interface P { x: number; y: number; z: number; nx: number; ny: number; nz: number; arm: number; leg: number; k: number[]; w: number[] }
/** Positive inside the garment. The surface is cut exactly where it crosses zero, so hems are clean lines. */
type Edge = (p: P) => number;
export interface Garment { color: string; /** how far it stands off the skin, in body heights */ off: number | ((p: P) => number); /** 0 follows every muscle, 10 hangs smooth */ calm?: number; in: Edge[]; rough?: number }
type Tri = [P, P, P];

const mix = (a: P, b: P, t: number): P => {
  const l = (u: number, v: number) => u + (v - u) * t, w = new Map<number, number>();
  a.k.forEach((k, i) => w.set(k, (w.get(k) ?? 0) + a.w[i] * (1 - t))); b.k.forEach((k, i) => w.set(k, (w.get(k) ?? 0) + b.w[i] * t));
  const top = [...w].sort((p, q) => q[1] - p[1]).slice(0, 4), sum = top.reduce((n, q) => n + q[1], 0) || 1; while (top.length < 4) top.push([0, 0]);
  return { x: l(a.x, b.x), y: l(a.y, b.y), z: l(a.z, b.z), nx: l(a.nx, b.nx), ny: l(a.ny, b.ny), nz: l(a.nz, b.nz), arm: l(a.arm, b.arm), leg: l(a.leg, b.leg), k: top.map((q) => q[0]), w: top.map((q) => q[1] / sum) };
};
/** Keep the part of the surface where the edge is positive. */
function cut(l: Tri[], f: Edge): Tri[] {
  const out: Tri[] = [], made = new Map<P, Map<P, P>>();
  const between = (a: P, b: P, fa: number, fb: number) => { let m = made.get(a); if (!m) made.set(a, (m = new Map())); let q = m.get(b); if (!q) { q = mix(a, b, fa / (fa - fb)); m.set(b, q); let n = made.get(b); if (!n) made.set(b, (n = new Map())); n.set(a, q); } return q; };
  for (const t of l) {
    const v = t.map(f), poly: P[] = [];
    if (v.every((q) => q >= 0)) { out.push(t); continue; } if (v.every((q) => q < 0)) continue;
    for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (v[i] >= 0) poly.push(t[i]); if (v[i] >= 0 !== v[j] >= 0) poly.push(between(t[i], t[j], v[i], v[j])); }
    for (let i = 2; i < poly.length; i++) out.push([poly[0], poly[i - 1], poly[i]]);
  }
  return out;
}
interface Shape { data: BodyData; tris: Tri[] }
const shapes = new Map<BodyData, Shape>();
function shapeOf(d: BodyData): Shape {
  let s = shapes.get(d); if (s) return s;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3)); g.setIndex(d.idx); g.computeVertexNormals(); const n = g.attributes.normal;
  const p: P[] = d.arm.map((_, i) => ({ x: d.pos[i * 3], y: d.pos[i * 3 + 1], z: d.pos[i * 3 + 2], nx: n.getX(i), ny: n.getY(i), nz: n.getZ(i), arm: d.arm[i], leg: d.leg[i], k: d.k.slice(i * 4, i * 4 + 4), w: d.w.slice(i * 4, i * 4 + 4) }));
  const tris: Tri[] = []; for (let i = 0; i < d.idx.length; i += 3) tris.push([p[d.idx[i]], p[d.idx[i + 1]], p[d.idx[i + 2]]]); g.dispose();
  s = { data: d, tris }; shapes.set(d, s); return s;
}
/** Triangles to a mesh the joints can move. `calm` smooths the cloth, `off` lifts it from the skin; a thin rim closes the hems. */
function skin(l: Tri[], off: Garment['off'], calm: number, rim: number): THREE.BufferGeometry {
  const id = new Map<P, number>(), v: P[] = [], idx: number[] = []; for (const t of l) for (const p of t) { let i = id.get(p); if (i === undefined) { id.set(p, (i = v.length)); v.push(p); } idx.push(i); }
  const nb = v.map(() => new Set<number>()), edge = new Map<string, [number, number, number]>(); for (let i = 0; i < idx.length; i += 3) for (const [a, b] of [[idx[i], idx[i + 1]], [idx[i + 1], idx[i + 2]], [idx[i + 2], idx[i]]]) { nb[a].add(b); nb[b].add(a); const k = a < b ? `${a},${b}` : `${b},${a}`, e = edge.get(k); if (e) e[2]++; else edge.set(k, [a, b, 1]); }
  const open = [...edge.values()].filter((e) => e[2] === 1), hem = new Set(open.flatMap((e) => [e[0], e[1]])), O = v.map((p) => (typeof off === 'number' ? off : off(p)));
  // smoothing may sink the cloth into the body: push it back out, but leave the hollows between the muscles bridged
  const keep = () => q.forEach((a, i) => { const p = v[i], h = (a.x - p.x) * p.nx + (a.y - p.y) * p.ny + (a.z - p.z) * p.nz, least = O[i] * 0.55; if (h < least) { a.x += p.nx * (least - h); a.y += p.ny * (least - h); a.z += p.nz * (least - h); } });
  let q = v.map((p, i) => new THREE.Vector3(p.x + p.nx * O[i], p.y + p.ny * O[i], p.z + p.nz * O[i]));
  for (let n = 1; n <= calm; n++) { q = q.map((a, i) => { const ring = hem.has(i) ? [...nb[i]].filter((j) => hem.has(j)) : [...nb[i]]; if (!ring.length) return a; const m = new THREE.Vector3(); for (const j of ring) m.add(q[j]); m.divideScalar(ring.length); return a.clone().lerp(m, 0.6); }); if (n % 6 === 0 || n > calm - 2) keep(); }
  const pos: number[] = [], k: number[] = [], w: number[] = []; const push = (a: THREE.Vector3, p: P) => { pos.push(a.x, a.y, a.z); k.push(...p.k); w.push(...p.w); return pos.length / 3 - 1; }; q.forEach((a, i) => push(a, v[i]));
  if (rim) { const down = new Map<number, number>(), at = (i: number) => { let j = down.get(i); if (j === undefined) { const p = v[i], d = O[i] + rim; down.set(i, (j = push(new THREE.Vector3(q[i].x - p.nx * d, q[i].y - p.ny * d, q[i].z - p.nz * d), p))); } return j; }; for (const [a, b] of open) idx.push(b, a, at(a), b, at(a), at(b)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(k, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** Sits in a joint and turns half as far as the limb does, so the skin there bends instead of pinching. */
class Half extends THREE.Bone {
  private q = new THREE.Quaternion();
  constructor(private limb: THREE.Object3D, private back: THREE.Quaternion) { super(); }
  override updateMatrixWorld(force?: boolean): void { this.q.copy(this.limb.quaternion).multiply(this.back); this.quaternion.identity().slerp(this.q, 0.5); super.updateMatrixWorld(force); }
  override updateWorldMatrix(up: boolean, down: boolean): void { this.q.copy(this.limb.quaternion).multiply(this.back); this.quaternion.identity().slerp(this.q, 0.5); super.updateWorldMatrix(up, down); }
}
const DOWN = new THREE.Vector3(0, -1, 0);
export function buildFigure(d: BodyData, k: Look, clothes: Garment[], shoes: { color: string; sole: string } | null, detail: 0 | 1 | 2 = 2): Rig {
  const H = k.height, S = shapeOf(d), J = (n: Name) => new THREE.Vector3(...d.joints[n]), bone = Object.fromEntries(NAMES.map((n) => [n, new THREE.Bone()])) as Record<Name, THREE.Bone>;
  // --- joints at rest: standing, arms and legs straight down, like the athletes the game already animates ---
  const len = (a: Name, b: Name) => J(a).distanceTo(J(b)), foot = J('footL').y, hipY = foot + len('shinL', 'footL') + len('legL', 'shinL');
  const put = (n: Name, up: Name | null, x: number, y: number, z: number) => { bone[n].position.set(x, y, z).multiplyScalar(H); if (up) bone[up].add(bone[n]); };
  const hipZ = J('hips').z; put('hips', null, 0, hipY, 0); put('chest', 'hips', 0, J('chest').y - J('legL').y, J('chest').z - hipZ);
  const rel = (n: Name, up: Name) => J(n).sub(J(up)); { const h = rel('head', 'chest'); put('head', 'chest', 0, h.y, h.z); }
  for (const s of ['L', 'R'] as const) {
    const a = rel(`arm${s}`, 'chest'); put(`arm${s}`, 'chest', a.x, a.y, a.z); put(`fore${s}`, `arm${s}`, 0, -len(`arm${s}`, `fore${s}`), 0); put(`hand${s}`, `fore${s}`, 0, -len(`fore${s}`, `hand${s}`), 0);
    put(`leg${s}`, 'hips', J(`leg${s}`).x, 0, J(`leg${s}`).z - hipZ); put(`shin${s}`, `leg${s}`, 0, -len(`leg${s}`, `shin${s}`), 0); put(`foot${s}`, `shin${s}`, 0, -len(`shin${s}`, `foot${s}`), 0);
  }
  // --- where each joint was, and which way it pointed, when the body was sculpted ---
  const turn = NAMES.map((n) => { const s = n.slice(-1), next = n.startsWith('arm') ? `fore${s}` : n.startsWith('fore') ? `hand${s}` : n.startsWith('leg') ? `shin${s}` : n.startsWith('shin') ? `foot${s}` : null, q = new THREE.Quaternion(), m = n.startsWith('hand') ? [J(`fore${s}` as Name), J(n)] : next ? [J(n), J(next as Name)] : null; if (m) q.setFromUnitVectors(DOWN, m[1].clone().sub(m[0]).normalize()); return q; }), one = new THREE.Vector3(1, 1, 1);
  const bind = NAMES.map((n, i) => new THREE.Matrix4().compose(J(n).multiplyScalar(H), turn[i], one).invert()), all: THREE.Bone[] = NAMES.map((n) => bone[n]);
  for (const [, up, low] of d.half) { const a = NAMES.indexOf(up as Name), b = NAMES.indexOf(low as Name), h = new Half(all[b], turn[a].clone().invert().multiply(turn[b]).invert()); h.position.copy(all[b].position); all[a].add(h); all.push(h); bind.push(new THREE.Matrix4().compose(J(low as Name).multiplyScalar(H), turn[a], one).invert()); }
  const root = new THREE.Group(); root.add(bone.hips); const sk = new THREE.Skeleton(all, bind), unit = new THREE.Matrix4().makeScale(H, H, H);
  const wear = (g: THREE.BufferGeometry, color: string, rough = 0.82, both = false) => { const m = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ color, roughness: rough, side: both ? THREE.DoubleSide : THREE.FrontSide })); m.bind(sk, unit); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m); return m; };
  // --- the body, up to the neck, and only where no cloth covers it ---
  const nk = d.joints.head, neck: Edge = (p) => nk[1] + 0.036 - p.y - 0.35 * (nk[2] - p.z) * -1, under = (p: P, from: number, by = 0.02) => clothes.some((c, i) => i >= from && Math.min(...c.in.map((f) => f(p))) > by) || (!!shoes && p.leg > 2.08);
  const bare = cut(S.tris, neck).filter((t) => !t.every((p) => under(p, 0))); wear(skin(bare, 0, 0, 0), k.skin, 0.7);
  clothes.forEach((c, i) => { let l = cut(S.tris, neck); for (const f of c.in) l = cut(l, f); l = l.filter((t) => !t.every((p) => under(p, i + 1, 0.007))); if (l.length) wear(skin(l, c.off, c.calm ?? 0, 0.004), c.color, c.rough ?? 0.88, true); });
  // --- shoes: the foot wrapped tight, on a flat sole ---
  if (shoes) for (const s of ['L', 'R'] as const) {
    const at = d.joints[`foot${s}`], sg = s === 'L' ? 1 : -1, pts: THREE.Vector3[] = []; for (const t of S.tris) for (const p of t) if (p.leg > 1.9 && p.x * sg > 0) pts.push(new THREE.Vector3((at[0] + (p.x + p.nx * 0.002 - at[0]) * 0.88 - at[0]) * H, Math.max(p.y + p.ny * 0.003, 0.004) * H - at[1] * H, ((p.z + p.nz * 0.002 - at[2]) * 0.93) * H));
    const sole = pts.filter((p) => p.y < (0.03 - at[1]) * H).flatMap((p) => [new THREE.Vector3(p.x * 1.0, (0.012 - at[1]) * H, p.z), new THREE.Vector3(p.x, -at[1] * H, p.z)]);
    for (const [l, c] of [[pts, shoes.color], [sole, shoes.sole]] as const) { const m = new THREE.Mesh(new ConvexGeometry(l as THREE.Vector3[]), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 })); m.castShadow = true; if (c === shoes.sole) m.scale.set(1.04, 1, 1.02); bone[`foot${s}`].add(m); }
  }
  // --- head: still the game's own, until the sculpted faces arrive ---
  const R = 0.137 * (1 + (H / 1.78 - 1) * 0.4), hd = buildHead(k, detail); hd.scale.setScalar(R); hd.position.set(0, R * 0.93 + 0.032 * H, R * 0.16); bone.head.add(hd);
  return { root, ...(bone as unknown as Omit<Rig, 'root' | 'hipY' | 'scale' | 'look'>), hipY: hipY * H, scale: 1, look: k };
}

// ---------- clothes ----------
/** Trunk and legs only: hands hang as low as the shorts. */
const noArm: Edge = (p) => (0.02 - p.arm) * 0.17;
const legTo = (t: number): Edge => (p) => (t - p.leg) * 0.24, armTo = (t: number): Edge => (p) => (t - p.arm) * 0.17, below = (y: number, rise = 0): Edge => (p) => y + rise * p.z - p.y, above = (y: number): Edge => (p) => p.y - y;
/** Outside a rounded hole at the neck: deeper in front than behind. */
const collar = (d: BodyData, wide: number, front: number, back = 0.02): Edge => (p) => { const y0 = d.joints.head[1] + 0.012, z = p.z - d.joints.chest[2], deep = back + (front - back) * smooth(-0.02, 0.05, z); return Math.hypot(p.x / wide, Math.min(0, p.y - y0) / deep) * wide - wide * (p.y > y0 + 0.02 ? 2 : 1); };
/** Inside the armholes. */
const sleeveless = (d: BodyData, w: number): Edge => (p) => { const up = clamp((p.y - d.pit[1] + 0.03) / 0.1, 0, 1); return d.pit[0] + 0.03 * (1 - up) - (d.pit[0] - w) * up ** 0.7 - Math.abs(p.x); };
export type Kit = { clothes: Garment[]; shoes: { color: string; sole: string } | null };
export const KITS: Record<'speedo' | 'track' | 'suit', (d: BodyData, w: Pick<Wear, 'main' | 'trim'>) => Kit> = {
  speedo: (d, w) => ({ shoes: null, clothes: [{ color: w.main, off: 0.0022, rough: 0.55, in: [noArm, below(d.joints.hips[1] + 0.012, 0.1), (p) => p.y - d.crotch + 0.006 - Math.max(0, Math.abs(p.x) - 0.016) * 0.62] }] }),
  track: (d, w) => ({ shoes: { color: w.trim, sole: '#f4f4f0' }, clothes: [
    { color: w.main, off: 0.0055, calm: 8, in: [noArm, above(d.joints.chest[1] - 0.006), collar(d, 0.052, 0.1), sleeveless(d, 0.088)] },
    { color: w.trim, off: (p) => 0.0105 + 0.014 * clamp(p.leg, 0, 1), calm: 12, in: [noArm, below(d.joints.chest[1] + 0.012), legTo(0.42)] },
    { color: '#f7f6f2', off: 0.0035, calm: 2, in: [(p) => (p.leg - 1.72) * 0.18, legTo(2.1)] }] }),
  suit: (d) => ({ shoes: { color: '#1d1714', sole: '#0f0c0a' }, clothes: [
    { color: '#20242c', off: 0.0035, calm: 2, in: [(p) => (p.leg - 1.72) * 0.18, legTo(2.1)] },
    { color: '#f5f3ee', off: 0.007, calm: 24, in: [above(d.joints.chest[1]), armTo(2.14), collar(d, 0.03, 0.012, 0.002)] },
    { color: '#8c2f24', off: 0.0135, calm: 14, in: [above(d.joints.chest[1] + 0.085), (p) => p.z - 0.02, (p) => 0.0125 - Math.abs(p.x), below(d.joints.head[1] - 0.012)] },
    { color: '#2b3444', off: (p) => 0.011 + 0.016 * smooth(0.5, 1.8, p.leg), calm: 60, in: [noArm, below(d.joints.chest[1] + 0.02), legTo(2.06)] },
    { color: '#2f3a4c', off: (p) => (p.arm > 0 ? 0.014 + 0.006 * smooth(0.8, 1.8, p.arm) : 0.018) + 0.008 * smooth(0, 0.25, p.leg), calm: 60, in: [(p) => (p.arm > 0.02 ? 1 : p.y - d.crotch - 0.012), armTo(2.06), collar(d, 0.036, 0.02, 0.006), (p) => (p.z > 0.005 ? Math.abs(p.x) - clamp((p.y - d.joints.chest[1] - 0.07) * 0.22, 0, 0.06) + Math.max(0, d.joints.chest[1] + 0.07 - p.y) * 4 : 1)] }] }),
};
