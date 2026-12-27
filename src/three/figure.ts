import * as THREE from 'three';
import { clamp, lerp, smooth } from '../sim/rng';
import type { Outfit, Rig, Wear } from './body';
import { buildHead } from './head';
import { mixHex, type Look } from './look';
import { buildFace, type FaceData, type Seat } from './face';
import { cut, denser, split, type Edge, type P, type Tri } from './cut';

/** A sculpted body, prepared by tools/rig-body.py. Height 1, feet on the ground, facing +z, arms held away. */
export interface BodyData { pos: number[]; idx: number[]; /** the same points with fewer triangles: for people in a scene, and for people seen from far away */ mid?: number[]; low: number[]; k: number[]; w: number[]; arm: number[]; leg: number[]; joints: Record<string, [number, number, number]>; /** helpers that turn half as far as a joint: [name, the part above, the part below] */ half: Array<[string, string, string]>; crotch: number; pit: [number, number]; woman: boolean; /** cartoon bodies: how big the head is, and how much lower the neck ends at the front */ head?: number; tilt?: number }
const NAMES = ['hips', 'chest', 'head', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'legL', 'legR', 'shinL', 'shinR', 'footL', 'footR'] as const;
type Name = (typeof NAMES)[number];

export interface Garment {
  color: string; in: Edge[];
  /** how far it stands off the skin, in body heights */
  off: number | ((p: P) => number);
  /** 0 follows every muscle, 10 lies smooth */
  calm?: number;
  /** 0 clings, 1 hangs straight from the widest place down */
  hang?: number;
  /** stripes and panels in another colour */
  marks?: Array<{ color: string; in: Edge[] }>;
  /** how much cloth beyond the hem takes part in the smoothing */
  spare?: number;
}
/** How wide the trunk, the arms and the legs are along their length, and how wide cloth hanging over them would be. */
interface Girth { at: (t: number) => { x: number; z: number; r: number; hang: number } }
interface Shape { /** by detail: far away, in a scene, close */ tris: [Tri[], Tri[], Tri[]]; arm: Girth; leg: Girth; /** how far the skin of the neck is from its joint, by direction and height above it */ neck: (az: number, h: number) => number; /** how high the shoulder is this far out from the neck */ ridge: (x: number) => number; trunk: (y: number) => { z: number; w: number; f: number; b: number; W: number; F: number; B: number } }
const shapes = new Map<BodyData, Shape>();
/** The tightest straight-sided cover over a row of heights, like cloth pulled over bumps. */
function over(v: number[]): number[] { const h: number[] = []; for (let i = 0; i < v.length; i++) { while (h.length > 1) { const a = h[h.length - 2], b = h[h.length - 1]; if ((v[b] - v[a]) * (i - a) <= (v[i] - v[a]) * (b - a)) h.pop(); else break; } h.push(i); } const o = v.slice(); for (let j = 1; j < h.length; j++) for (let i = h[j - 1]; i <= h[j]; i++) o[i] = v[h[j - 1]] + ((v[h[j]] - v[h[j - 1]]) * (i - h[j - 1])) / Math.max(1, h[j] - h[j - 1]); return o; }
const look = (v: number[], f: number) => { const c = clamp(f, 0, v.length - 1), i = Math.min(v.length - 2, Math.floor(c)); return v[i] + (v[i + 1] - v[i]) * (c - i); };
function shapeOf(d: BodyData): Shape {
  let s = shapes.get(d); if (s) return s;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3)); g.setIndex(d.idx); g.computeVertexNormals(); const n = g.attributes.normal;
  const p: P[] = d.arm.map((_, i) => ({ x: d.pos[i * 3], y: d.pos[i * 3 + 1], z: d.pos[i * 3 + 2], nx: n.getX(i), ny: n.getY(i), nz: n.getZ(i), arm: d.arm[i], leg: d.leg[i], k: d.k.slice(i * 4, i * 4 + 4), w: d.w.slice(i * 4, i * 4 + 4) }));
  const thin = d.woman ? 0.035 : 0.043, ny = d.joints.head[1]; if (!d.head) for (const o of p) if (Math.abs(o.x) < 0.1 && o.arm < 0) { const f = smooth(ny - 0.035, ny + 0.012, o.y), dz = o.z - d.joints.head[2], m = Math.hypot(o.x, dz); if (f && m > thin) { const k = 1 + (thin / m - 1) * f; o.x *= k; o.z = d.joints.head[2] + dz * k; } }
  const tris = [d.low, d.mid ?? d.idx, d.idx].map((l) => { const o: Tri[] = []; for (let i = 0; i < l.length; i += 3) o.push([p[l[i]], p[l[i + 1]], p[l[i + 2]]]); return o; }) as Shape['tris']; g.dispose();
  // limbs: middle line and widest reach, in steps of a tenth of a bone, on the left side
  const limb = (key: 'arm' | 'leg', a: Name, b: Name, c: Name): Girth => {
    const X: number[] = [], Z: number[] = [], R: number[] = [], A = d.joints[a], B = d.joints[b], C = d.joints[c];
    for (let i = 0; i <= 20; i++) { const t = i / 10, q = p.filter((o) => Math.abs(o[key] - t) < 0.09 && o.x > 0 && (key === 'arm' || o.arm < 0)), u = t < 1 ? t : t - 1, f = t < 1 ? A : B, e = t < 1 ? B : C, line = f.map((v, j) => v + (e[j] - v) * u); if (q.length < 4) { X.push(line[0]); Z.push(line[2]); R.push(R[i - 1] ?? 0.04); continue; } const cx = (Math.min(...q.map((o) => o.x)) + Math.max(...q.map((o) => o.x))) / 2, cz = (Math.min(...q.map((o) => o.z)) + Math.max(...q.map((o) => o.z))) / 2; X.push(cx); Z.push(cz); R.push((Math.max(...q.map((o) => o.z)) - Math.min(...q.map((o) => o.z))) / 2); }
    const from = key === 'arm' ? 2 : 4, hang = R.slice(); over(R.slice(from, 21)).forEach((v, i) => (hang[i + from] = v)); const calf = Math.max(...R.slice(13, 17)) * 0.93; for (let i = 14; i <= 20; i++) hang[i] = Math.max(hang[i], calf);
    return { at: (t) => ({ x: look(X, t * 10), z: look(Z, t * 10), r: look(R, t * 10), hang: look(hang, t * 10) }) };
  };
  // trunk: from the crotch to the armpit
  const y0 = d.crotch, y1 = d.pit[1], N = 16, W: number[] = [], F: number[] = [], Bk: number[] = [], M = d.joints.chest[2]; for (let i = 0; i <= N; i++) { const y = y0 + ((y1 - y0) * i) / N, q = p.filter((o) => Math.abs(o.y - y) < 0.014 && o.arm < 0 && Math.abs(o.x) < d.pit[0] * 1.6); W.push(Math.max(...q.map((o) => Math.abs(o.x)))); F.push(Math.max(...q.map((o) => o.z)) - M); Bk.push(M - Math.min(...q.map((o) => o.z))); }
  const [Wo, Fo, Bo] = [over(W), over(F), over(Bk)], pick = (y: number) => ((y - y0) / (y1 - y0)) * N;
  // neck: rays from the middle outwards
  const nk = d.joints.head, near = tris[2].filter((t) => t.some((o) => o.arm < 0 && Math.abs(o.x) < 0.14 && Math.abs(o.y - nk[1] - 0.02) < 0.06)), A = 36, U = 12, ring = new Float32Array((U + 1) * A), ray = new THREE.Ray(), hit = new THREE.Vector3(), tv = near.map((t) => t.map((o) => new THREE.Vector3(o.x, o.y, o.z)));
  for (let i = 0; i <= U; i++) for (let j = 0; j < A; j++) { const az = (j / A) * Math.PI * 2; ray.origin.set(0, nk[1] - 0.02 + (0.075 * i) / U, nk[2]); ray.direction.set(Math.sin(az), 0, Math.cos(az)); let m = 0; for (const [a, b, c] of tv) if (ray.intersectTriangle(a, b, c, false, hit)) m = Math.max(m, hit.distanceTo(ray.origin)); const under = i ? ring[(i - 1) * A + j] : 9; ring[i * A + j] = Math.min(m || (i ? under : thin), under * 1.008); }
  const neck = (az: number, h: number) => { const f = clamp(((h + 0.02) / 0.075) * U, 0, U - 0.001), i = Math.floor(f), g2 = ((az / (Math.PI * 2) + 1) % 1) * A, j = Math.floor(g2), v = (a: number, b: number) => ring[a * A + (b % A)], t = g2 - j; return (v(i, j) * (1 - t) + v(i, j + 1) * t) * (1 - f + i) + (v(i + 1, j) * (1 - t) + v(i + 1, j + 1) * t) * (f - i); };
  // the blank head is gone: what is left of its chin goes back into the neck
  // big shoulders climb above the start of the neck: how high, so they are not taken for a leftover chin
  const climb = d.head ? clamp(Math.max(-1, ...p.filter((o) => Math.abs(Math.abs(o.x) - 0.1) < 0.008 && o.arm > -0.595).map((o) => o.y)) - nk[1] + 0.038, 0, 0.075) : 0;
  for (const o of p) { const h = o.y - nk[1], dz = o.z - nk[2], r = Math.hypot(o.x, dz); if (o.arm < 0 && h > (d.head ? 0 : -0.01) && h < 0.07 && r < (d.head ? 0.22 : 0.12) && Math.abs(o.x) < 0.14) { const az = Math.atan2(o.x, dz), to = neck(az, h) + Math.max(0, climb - h) * 2.2 * smooth(0.5, -0.1, Math.cos(az)); if (r > to + 0.0004) { o.x *= to / r; o.z = nk[2] + (dz * to) / r; } const f = smooth(-0.006, 0.013, h), m = new THREE.Vector3(o.nx, o.ny, o.nz).lerp(new THREE.Vector3(o.x, 0, o.z - nk[2]).normalize(), f).normalize(); o.nx = m.x; o.ny = m.y; o.nz = m.z; } }
  const top = p.filter((o) => o.arm < 0.4 && o.y > nk[1] - 0.06 && Math.abs(o.z - nk[2]) < 0.035), ridge = (x: number) => { const l = top.filter((o) => Math.abs(Math.abs(o.x) - x) < 0.012).map((o) => o.y); return l.length ? Math.min(Math.max(...l), nk[1] + 0.06) : nk[1] + 0.006; };
  s = { tris, neck, ridge, arm: limb('arm', 'armL', 'foreL', 'handL'), leg: limb('leg', 'legL', 'shinL', 'footL'), trunk: (y) => { const i = pick(y); return { z: M, w: look(W, i), f: look(F, i), b: look(Bk, i), W: look(Wo, i), F: look(Fo, i), B: look(Bo, i) }; } }; shapes.set(d, s); return s;
}
/** Let the cloth fall straight: push a point outwards to where hanging cloth would be. */
function drape(S: Shape, d: BodyData, p: P, a: number): THREE.Vector3 {
  const o = new THREE.Vector3(p.x, p.y, p.z), s = Math.sign(p.x) || 1;
  const limb = (g: Girth, t: number, k: number) => { if (k <= 0) return; const c = g.at(t), dx = p.x - s * c.x, dz = p.z - c.z, r = Math.hypot(dx, dz) || 1e-6, to = Math.max(r, c.hang) / r; o.x += dx * (to - 1) * k; o.z += dz * (to - 1) * k; };
  if (p.arm > 0) limb(S.arm, p.arm, 0.55 * a * smooth(0.15, 0.5, p.arm));
  else {
    const L = smooth(0.12, 0.5, p.leg), T = (1 - L) * a * (1 - smooth(d.pit[1] - 0.01, d.pit[1] + 0.05, p.y)); limb(S.leg, p.leg, a * L);
    if (T > 0) { const c = S.trunk(p.y), dz = p.z - c.z; o.x += p.x * (c.W / c.w - 1) * T; const D = dz > 0 ? c.F : c.B, full = D * Math.max(0, 1 - Math.min(1, Math.abs(o.x) / c.W) ** 3.2) ** (1 / 3.2) * 0.94, to = Math.max(Math.abs(dz) * (D / (dz > 0 ? c.f : c.b)), full); if (Math.abs(p.nz) > 0.15) o.z += (Math.sign(dz) * to - dz) * T * smooth(0.15, 0.5, Math.abs(p.nz)); }
  }
  return o;
}
/** Collects everything a person wears into one mesh, coloured point by point: one thing to draw instead of ten. */
class Sewn {
  pos: number[] = []; nor: number[] = []; col: number[] = []; k: number[] = []; w: number[] = []; idx: number[] = [];
  point(a: THREE.Vector3, n: THREE.Vector3, c: THREE.Color, k: number[], w: number[]): number { this.pos.push(a.x, a.y, a.z); this.nor.push(n.x, n.y, n.z); this.col.push(c.r, c.g, c.b); this.k.push(...k); this.w.push(...w); return this.pos.length / 3 - 1; }
  /** A finished rigid piece, moving with one joint. */
  piece(g: THREE.BufferGeometry, color: string, joint: number): void { const n = this.pos.length / 3, a = g.attributes.position, b = g.attributes.normal, c = new THREE.Color(color), i = g.index; for (let j = 0; j < a.count; j++) this.point(new THREE.Vector3().fromBufferAttribute(a, j), new THREE.Vector3().fromBufferAttribute(b, j), c, [joint, 0, 0, 0], [1, 0, 0, 0]); if (i) for (let j = 0; j < i.count; j++) this.idx.push(n + i.getX(j)); else for (let j = 0; j < a.count; j++) this.idx.push(n + j); g.dispose(); }
  build(): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.k, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.w, 4)); g.setIndex(this.idx); return g; }
}
/** Cloth from a piece of surface a little larger than the garment: lifted, hung and smoothed, ready for its hems to be cut. */
function weave(l: Tri[], off: Garment['off'], hold: number, calm: number, put: ((p: P) => THREE.Vector3) | null): Tri[] {
  const id = new Map<P, number>(), v: P[] = [], idx: number[] = []; for (const t of l) for (const p of t) { let i = id.get(p); if (i === undefined) { id.set(p, (i = v.length)); v.push(p); } idx.push(i); }
  const near = v.map(() => new Set<number>()), edge = new Map<number, number>(), key = (a: number, b: number) => Math.min(a, b) * 65536 + Math.max(a, b); for (let i = 0; i < idx.length; i += 3) for (const [a, b] of [[idx[i], idx[i + 1]], [idx[i + 1], idx[i + 2]], [idx[i + 2], idx[i]]]) { near[a].add(b); near[b].add(a); const k = key(a, b); edge.set(k, (edge.get(k) ?? 0) + 1); }
  const hem = new Set<number>(); for (const [k, n] of edge) if (n === 1) { hem.add(k % 65536); hem.add(Math.floor(k / 65536)); } const nb = near.map((n, i) => (hem.has(i) ? [...n].filter((j) => hem.has(j)) : [...n]));
  // position, and how far along the arm and the leg, all smoothed together so that hems stay level
  const n = v.length, O = v.map((p) => (typeof off === 'number' ? off : off(p))); let q = new Float64Array(n * 5); v.forEach((p, i) => { const a = put ? put(p) : p; q[i * 5] = a.x + p.nx * O[i]; q[i * 5 + 1] = a.y + p.ny * O[i]; q[i * 5 + 2] = a.z + p.nz * O[i]; q[i * 5 + 3] = p.arm; q[i * 5 + 4] = p.leg; });
  for (let step = 0; step < calm * 2; step++) { const o = new Float64Array(q), f = step % 2 ? -0.53 : 0.5; for (let i = 0; i < n; i++) { const m = nb[i].length; if (m) for (let c = 0; c < 5; c++) { let t = 0; for (const j of nb[i]) t += q[j * 5 + c]; o[i * 5 + c] += (t / m - q[i * 5 + c]) * f; } } q = o; }
  // never inside the body
  v.forEach((p, i) => { const h = (q[i * 5] - p.x) * p.nx + (q[i * 5 + 1] - p.y) * p.ny + (q[i * 5 + 2] - p.z) * p.nz, least = O[i] * hold; if (h < least) { q[i * 5] += p.nx * (least - h); q[i * 5 + 1] += p.ny * (least - h); q[i * 5 + 2] += p.nz * (least - h); } });
  const N = new Float64Array(n * 3); for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 5, idx[i + 1] * 5, idx[i + 2] * 5], ux = q[b] - q[a], uy = q[b + 1] - q[a + 1], uz = q[b + 2] - q[a + 2], wx = q[c] - q[a], wy = q[c + 1] - q[a + 1], wz = q[c + 2] - q[a + 2], x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; for (const j of [idx[i], idx[i + 1], idx[i + 2]]) { N[j * 3] += x; N[j * 3 + 1] += y; N[j * 3 + 2] += z; } }
  const made = v.map((p, i): P => { const m = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; return { x: q[i * 5], y: q[i * 5 + 1], z: q[i * 5 + 2], nx: N[i * 3] / m, ny: N[i * 3 + 1] / m, nz: N[i * 3 + 2] / m, arm: q[i * 5 + 3], leg: q[i * 5 + 4], k: p.k, w: p.w }; }), out: Tri[] = []; for (let i = 0; i < idx.length; i += 3) out.push([made[idx[i]], made[idx[i + 1]], made[idx[i + 2]]]); return out;
}
/** Put finished pieces into the mesh. `sink` tucks them under what is worn on top; `rim` gives the hems some thickness. */
function lay(out: Sewn, parts: Array<[Tri[], string]>, rim: number, sink: (p: P) => number): void {
  const edge = new Map<P, Map<P, number>>(), low = new Map<P, number>(), depth = (p: P) => { let v = low.get(p); if (v === undefined) low.set(p, (v = sink(p))); return v; };
  if (rim) for (const [l] of parts) for (const t of l) for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3]; let m = edge.get(a); if (!m) edge.set(a, (m = new Map())); m.set(b, 1); }
  for (const [l, color] of parts) {
    const c = new THREE.Color(color), at = [new Map<P, number>(), new Map<P, number>()], put = (p: P, d: 0 | 1) => { let j = at[d].get(p); if (j === undefined) { const s = depth(p) + d * rim; at[d].set(p, (j = out.point(new THREE.Vector3(p.x - p.nx * s, p.y - p.ny * s, p.z - p.nz * s), new THREE.Vector3(p.nx, p.ny, p.nz), c, p.k, p.w))); } return j; };
    for (const t of l) { for (const p of t) out.idx.push(put(p, 0)); if (rim) for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3]; if (!edge.get(b)?.has(a)) out.idx.push(put(b, 0), put(a, 0), put(a, 1), put(b, 0), put(a, 1), put(b, 1)); } }
  }
}

/** Sits in a joint and turns half as far as the limb does, so the skin there bends instead of pinching. */
class Half extends THREE.Bone {
  private q = new THREE.Quaternion();
  constructor(private limb: THREE.Object3D, private back: THREE.Quaternion, private first: THREE.Quaternion) { super(); }
  override updateMatrixWorld(force?: boolean): void { this.q.copy(this.first).multiply(this.limb.quaternion).multiply(this.back); this.quaternion.identity().slerp(this.q, 0.5); super.updateMatrixWorld(force); }
  override updateWorldMatrix(up: boolean, down: boolean): void { this.q.copy(this.first).multiply(this.limb.quaternion).multiply(this.back); this.quaternion.identity().slerp(this.q, 0.5); super.updateWorldMatrix(up, down); }
}
const DOWN = new THREE.Vector3(0, -1, 0);
const clothMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
/** Pale skin looks like chalk in bright light on a big smooth body: give it some blood. */
export const alive = (k: Look): Look => { const c = new THREE.Color(k.skin), l = c.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace).l; return { ...k, skin: mixHex(k.skin, '#d9966f', 0.42 * smooth(0.62, 0.86, l)) }; };
export function buildFigure(d: BodyData, look: Look, kit: Kit, detail: 0 | 1 | 2 = 2, face?: FaceData): Rig {
  const k = alive(look);
  const H = k.height, S = shapeOf(d), J = (n: Name) => new THREE.Vector3(...d.joints[n]), bone = Object.fromEntries(NAMES.map((n) => [n, new THREE.Bone()])) as Record<Name, THREE.Bone>;
  // --- joints at rest: standing, arms and legs straight down, like the athletes the game already animates ---
  const len = (a: Name, b: Name) => J(a).distanceTo(J(b)), foot = J('footL').y, hipY = foot + len('shinL', 'footL') + len('legL', 'shinL');
  const put = (n: Name, up: Name | null, x: number, y: number, z: number) => { bone[n].position.set(x, y, z).multiplyScalar(H); if (up) bone[up].add(bone[n]); };
  const hipZ = J('hips').z; put('hips', null, 0, hipY, 0); put('chest', 'hips', 0, J('chest').y - J('legL').y, J('chest').z - hipZ);
  const roomy = d.head ? Math.max(...[0.5, 1, 1.5].map((t) => { const down = t < 1 ? len('armL', 'foreL') * t : len('armL', 'foreL') + len('foreL', 'handL') * (t - 1), y = J('armL').y - down; return (S.trunk(clamp(y, d.crotch, d.pit[1])).w + S.arm.at(t).r * 0.9 - d.joints.armL[0]) / down; }), 0.05) : 0;
  const away = Object.fromEntries((['L', 'R'] as const).map((s) => { const g = new THREE.Group(), broad = S.trunk(d.crotch + 0.05).w / d.joints.armL[0]; g.rotation.z = (s === 'L' ? 1 : -1) * (roomy ? clamp(roomy, 0.05, 0.3) : clamp(0.045 + (broad - 0.72) * 0.3, 0.04, 0.1)); return [s, g]; })) as Record<'L' | 'R', THREE.Group>;
  const rel = (n: Name, up: Name) => J(n).sub(J(up)); { const h = rel('head', 'chest'); put('head', 'chest', 0, h.y, h.z); }
  for (const s of ['L', 'R'] as const) {
    const a = rel(`arm${s}`, 'chest'); away[s].position.set(a.x, a.y, a.z).multiplyScalar(H); bone.chest.add(away[s]); away[s].add(bone[`arm${s}`]); put(`fore${s}`, `arm${s}`, 0, -len(`arm${s}`, `fore${s}`), 0); put(`hand${s}`, `fore${s}`, 0, -len(`fore${s}`, `hand${s}`), 0);
    put(`leg${s}`, 'hips', J(`leg${s}`).x, 0, J(`leg${s}`).z - hipZ); put(`shin${s}`, `leg${s}`, 0, -len(`leg${s}`, `shin${s}`), 0); put(`foot${s}`, `shin${s}`, 0, -len(`shin${s}`, `foot${s}`), 0);
  }
  // --- where each joint was, and which way it pointed, when the body was sculpted ---
  const turn = NAMES.map((n) => { const s = n.slice(-1), next = n.startsWith('arm') ? `fore${s}` : n.startsWith('fore') ? `hand${s}` : n.startsWith('leg') ? `shin${s}` : n.startsWith('shin') ? `foot${s}` : null, q = new THREE.Quaternion(), m = n.startsWith('hand') ? [J(`fore${s}` as Name), J(n)] : next ? [J(n), J(next as Name)] : null; if (m) q.setFromUnitVectors(DOWN, m[1].clone().sub(m[0]).normalize()); return q; }), one = new THREE.Vector3(1, 1, 1);
  const bind = NAMES.map((n, i) => new THREE.Matrix4().compose(J(n).multiplyScalar(H), turn[i], one).invert()), all: THREE.Bone[] = NAMES.map((n) => bone[n]);
  for (const [, up, low] of d.half) { const a = NAMES.indexOf(up as Name), b = NAMES.indexOf(low as Name), h = new Half(all[b], turn[a].clone().invert().multiply(turn[b]).invert(), low.startsWith('arm') ? away[low.slice(-1) as 'L' | 'R'].quaternion : new THREE.Quaternion()); h.position.copy(low.startsWith('arm') ? away[low.slice(-1) as 'L' | 'R'].position : all[b].position); all[a].add(h); all.push(h); bind.push(new THREE.Matrix4().compose(J(low as Name).multiplyScalar(H), turn[a], one).invert()); }
  const root = new THREE.Group(); root.add(bone.hips); const sk = new THREE.Skeleton(all, bind), unit = new THREE.Matrix4().makeScale(H, H, H), out = new Sewn(), low = detail === 0, { clothes } = kit, shoes = kit.shoes;
  // --- the body up to the neck, tucked in under the cloth and left out where nothing of it shows ---
  const nk = d.joints.head, neck: Edge = (p) => nk[1] + 0.036 + 0.014 * smooth(0.02, -0.04, p.z - nk[2]) - p.y + (d.tilt ?? 0.35) * (nk[2] - p.z), top = d.joints.chest[1] + 0.03, base = cut(S.tris[detail], neck), fine = (l: Tri[]) => denser(l, (p) => p.arm < 0.1 && p.y > top && (Math.abs(p.x) < 0.075 || Math.hypot(p.x, p.y - nk[1], p.z - nk[2]) < 0.13), [0.026, 0.017, 0.012][detail]), inside = (c: Garment, p: P) => { let m = 1; for (const f of c.in) { m = Math.min(m, f(p)); if (m < -0.1) return m; } return m; };
  const under = (p: P, from: number) => { let m = -1; for (let i = from; i < clothes.length; i++) m = Math.max(m, inside(clothes[i], p)); if (kit.skirt && p.arm < 0) m = Math.max(m, Math.min(d.joints.hips[1] + 0.045 - p.y, (kit.skirt.to * 2 - 0.06 - p.leg) * 0.24)); return m; };
  const tuck = (from: number) => (p: P) => Math.max(0.008 * smooth(0.001, 0.012, under(p, from)), shoes ? 0.016 * smooth(2.0, 2.14, p.leg) : 0), shown = (l: Tri[], from: number) => l.filter((t) => !t.every((p) => under(p, from) > 0.02 || (shoes && p.leg > 2.2) || (kit.gloves && p.arm > 1.98)));
  lay(out, [[shown(base, 0), k.skin]], 0, (p) => tuck(0)(p) + (face ? 0.014 * smooth(0.013, 0.003, neck(p)) : 0)); // the top of the neck slips inside the head
  clothes.forEach((c, i) => {
    let l = shown(base, i + 1).filter((t) => !t.every((p) => inside(c, p) < -(c.spare ?? 0.016))); if (!l.length) return; l = fine(weave(l, c.off, c.hang ? 0.35 : 0.75, Math.round((c.calm ?? 0) * (low ? 0.4 : 1)), c.hang ? (p) => drape(S, d, p, c.hang!) : null)); for (const f of c.in) l = cut(l, f);
    const parts: Array<[Tri[], string]> = []; for (const m of c.marks ?? []) { let yes = l; const no: Tri[] = []; for (const f of m.in) { const [a, b] = split(yes, f); yes = a; no.push(...b); } parts.push([yes, m.color]); l = no; } parts.unshift([l, c.color]);
    lay(out, parts, low ? 0 : 0.007, tuck(i + 1));
  });
  for (const s of ['L', 'R'] as const) {
    if (shoes) { for (const [g, c] of shoe(d, s, shoes, low)) out.piece(g, c, NAMES.indexOf(`foot${s}`)); }
    if (kit.gloves) { const h = d.joints[`hand${s}`], f = d.joints[`fore${s}`], u = new THREE.Vector3(h[0] - f[0], h[1] - f[1], h[2] - f[2]).normalize(), sg = s === 'L' ? 1 : -1, q = new THREE.Quaternion().setFromUnitVectors(DOWN, u), T = (g: THREE.BufferGeometry, x: number, y: number, z: number) => g.translate(x, y, z).applyQuaternion(q).translate(...h), n = low ? 8 : 14; for (const g of [T(new THREE.SphereGeometry(0.044, n, n * 0.7).scale(0.95, 1.15, 1.1), 0, -0.042, 0.004), T(new THREE.SphereGeometry(0.017, n, n * 0.7).scale(1, 1.4, 1), -sg * 0.024, -0.03, 0.036)]) out.piece(g, kit.gloves, NAMES.indexOf(`hand${s}`)); out.piece(T(new THREE.CylinderGeometry(0.024, 0.027, 0.03, n), 0, 0.002, 0), '#f0e9dc', NAMES.indexOf(`hand${s}`)); }
  }
  if (kit.band) band2(out, S, d, kit.band, low);
  if (kit.skirt) skirt(out, S, d, kit.skirt, low);
  const m = new THREE.SkinnedMesh(out.build(), clothMat); m.bind(sk, unit); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m);
  // --- head, its neck laid on this one ---
  const R = d.head ? d.head * H : (face ? 0.131 : 0.137) * (1 + (H / 1.78 - 1) * 0.4), hz = d.head ? 0.3 : face ? 0.2 : 0.16, u = R / H, seat: Seat = { z: -hz, r: (az, y) => S.neck(az, 0.93 * u + 0.032 + y * u) / u };
  const hd = face ? buildFace(face, k, detail, seat) : buildHead(k, detail); hd.scale.setScalar(R); hd.position.set(0, R * 0.93 + 0.032 * H, R * hz); bone.head.add(hd);
  return { root, ...(bone as unknown as Omit<Rig, 'root' | 'hipY' | 'scale' | 'look'>), hipY: hipY * H, scale: 1, look };
}

/** A shoe on its sole, as long and as wide as the foot in it and pointing the same way. */
function shoe(d: BodyData, s: 'L' | 'R', c: NonNullable<Kit['shoes']>, low: boolean): Array<[THREE.BufferGeometry, string]> {
  const sg = s === 'L' ? 1 : -1, at = d.joints[`foot${s}`], q: Array<[number, number]> = []; for (let i = 0; i < d.leg.length; i++) if (d.pos[i * 3 + 1] < 0.035 && d.pos[i * 3] * sg > 0) q.push([d.pos[i * 3], d.pos[i * 3 + 2]]);
  let z0 = 9, z1 = -9; for (const [, z] of q) { z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const mid = (a: number, b: number) => { const l = q.filter(([, z]) => z >= a && z <= b).map((o) => o[0]); return (Math.min(...l) + Math.max(...l)) / 2; }, L0 = z1 - z0, back = mid(z0, z0 + L0 * 0.25), front = mid(z1 - L0 * 0.4, z1 - L0 * 0.1), turn = Math.atan2(front - back, L0 * 0.62);
  const wide = q.map(([x, z]) => Math.abs((x - back) * Math.cos(turn) - (z - z0) * Math.sin(turn))).sort((a, b) => a - b)[Math.floor(q.length * 0.93)], L = L0 / Math.cos(turn) + 0.012, W = wide * 1.12, H = Math.min(at[1] * 0.92, 0.062);
  const prof = (l: Array<[number, number]>, t: number) => { let i = 1; while (i < l.length - 1 && t > l[i][0]) i++; const [a, u] = l[i - 1], [b, v] = l[i]; return u + (v - u) * smooth(0, 1, (t - a) / (b - a)); };
  const half: Array<[number, number]> = [[0, 0.36], [0.05, 0.74], [0.2, 0.86], [0.45, 0.84], [0.7, 1], [0.88, 0.82], [0.97, 0.45], [1, 0.12]], top: Array<[number, number]> = [[0, 0.72], [0.05, 0.98], [0.3, 1], [0.5, 0.66], [0.72, 0.42], [0.9, 0.33], [1, 0.16]];
  const NZ = low ? 8 : 16, NA = low ? 8 : 14, make = (body: boolean) => {
    const pos: number[] = [], idx: number[] = []; for (let i = 0; i <= NZ; i++) { const t = 0.5 - 0.5 * Math.cos((i / NZ) * Math.PI), w = W * prof(half, t) * (body ? 1 : 1.07), h = body ? H * prof(top, t) : 0.012, z = (t - 0.5) * L * (body ? 1 : 1.03) + 0.5 * L - 0.006; for (let j = 0; j <= NA; j++) { const a = (j / NA) * Math.PI * 2, S = Math.sin(a), C = Math.cos(a), e = body ? 0.75 : 0.35; pos.push(Math.sign(S) * Math.abs(S) ** e * w * (body && C > 0 ? 1 - 0.18 * C * smooth(0.6, 0.3, t) : 1), (body ? 0.009 : 0) + (C > 0 ? C ** e * h : 0), z); } }
    for (let i = 0; i < NZ; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } for (const [r, f] of [[0, 1], [NZ, 0]]) for (let j = 1; j < NA - 1; j++) { const a = r * (NA + 1); idx.push(...(f ? [a, a + j + 1, a + j] : [a, a + j, a + j + 1])); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g.rotateY(turn).translate(back, 0, z0); };
  return [[make(true), c.color], [make(false), c.sole]];
}
/** A shirt collar: up round the neck and folded back down, open at the throat. */
function band2(out: Sewn, S: Shape, d: BodyData, { color, tie, coat }: NonNullable<Kit['band']>, low: boolean): void {
  const n = low ? 12 : 28, chest = NAMES.indexOf('chest'), head = NAMES.indexOf('head'), nk = d.joints.head;
  const ring = (color: string, rows: number[][], a0: number, at: (az: number, h: number, off: number) => [number, number]) => { const c = new THREE.Color(color), g0 = out.pos.length / 3, pos: THREE.Vector3[] = [], idx: number[] = [];
    for (const [h, off] of rows) for (let j = 0; j <= n; j++) { const az = lerp(a0, Math.PI * 2 - a0, j / n), [y, r] = at(az, h, off); pos.push(new THREE.Vector3(Math.sin(az) * r, nk[1] + y, nk[2] + Math.cos(az) * r)); }
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry().setFromPoints(pos); g.setIndex(idx); g.computeVertexNormals(); const nn = g.attributes.normal; pos.forEach((p, i) => out.point(p, new THREE.Vector3().fromBufferAttribute(nn, i), c, [chest, head, 0, 0], [0.7, 0.3, 0, 0])); for (const i of idx) out.idx.push(g0 + i); g.dispose(); };
  ring(color, [[-0.004, 0.0035], [0.012, 0.0045], [0.013, 0.0065], [-0.007, 0.0115]], 0.1, (az, h, off) => { const f = Math.max(0, Math.cos(az)), y = h + 0.007 * Math.max(0, -Math.cos(az)) - 0.012 * f - (h < -0.005 ? 0.007 * f ** 8 : 0); return [y, S.neck(az, y) + (off > 0.006 ? lerp(h < 0 ? 0.002 : 0.0055, off, smooth(-0.35, 0.3, Math.cos(az))) : off)]; });
  if (coat) ring(coat, [[0.002, 0.005], [0.008, 0.0075], [0.007, 0.0115], [-0.017, 0.0195]], 1.2, (az, h, off) => { const f = smooth(-0.35, 0.36, Math.cos(az)), y = h - 0.012 * f; return [y, S.neck(az, y) + off * (1 - 0.3 * f)]; });
  if (tie) { const y = -0.013, k = new THREE.CylinderGeometry(0.0105, 0.0065, 0.022, low ? 5 : 10).scale(1, 1, 0.62).rotateX(-0.25); k.translate(0, nk[1] + y, nk[2] + S.neck(0, y) + 0.0075); out.piece(k, tie, chest); }
}
/** A skirt: one bell around both legs, following each of them half way. */
function skirt(out: Sewn, S: Shape, d: BodyData, k: NonNullable<Kit['skirt']>, low: boolean): void {
  const n = low ? 14 : 28, rows = low ? 4 : 8, y0 = k.pleats || k.high ? d.joints.chest[1] + 0.012 : d.joints.hips[1] + 0.05, lift = k.high ? (low ? 0.024 : 0.018) : k.pleats ? 0.009 : 0.004, y1 = d.joints.legL[1] - (d.joints.legL[1] - d.joints.footL[1]) * k.to, c = new THREE.Color(k.color), hips = NAMES.indexOf('hips'), g0 = out.pos.length / 3, hipAt = d.crotch + 0.03, pts: THREE.Vector3[] = [];
  let w0 = 0, f0 = 0, b0 = 0; for (let i = 0; i <= rows; i++) { const y = y0 + ((y1 - y0) * i) / rows, t = S.trunk(Math.max(y, hipAt)), slim = k.pleats || k.high ? 1 : 1 - 0.035 * smooth(d.crotch - 0.012, d.crotch + 0.02, y), thigh = S.leg.at(clamp((hipAt - y) / 0.24, 0, 0.6)), fall = Math.max(0, hipAt - y); w0 = Math.max(w0, t.w, y < hipAt ? (thigh.x + thigh.r) * 0.86 : 0); f0 = Math.max(f0, t.f); b0 = Math.max(b0, t.b); for (let j = 0; j <= n; j++) { const a = (j / n) * Math.PI * 2, sn = Math.sin(a), cs = Math.cos(a), pleat = 1 + (k.pleats ? (j % 2 ? 0.035 : -0.015) * smooth(0.2, 1, i / rows) : 0), w = (w0 + lift) * slim + fall * k.flare; pts.push(new THREE.Vector3(Math.sign(sn) * Math.abs(sn) ** 1 * w * pleat, y, t.z + Math.sign(cs) * Math.abs(cs) ** 0.9 * (((cs > 0 ? f0 : b0) + lift) * slim + fall * k.flare) * pleat)); } }
  const idx: number[] = []; for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry().setFromPoints(pts); g.setIndex(idx); g.computeVertexNormals(); const nn = g.attributes.normal;
  pts.forEach((p, i) => { const f = smooth(hipAt + 0.02, hipAt - 0.12, p.y) * 0.75, l = clamp(0.5 + p.x / 0.09, 0, 1); out.point(p, new THREE.Vector3().fromBufferAttribute(nn, i), c, [hips, NAMES.indexOf('legL'), NAMES.indexOf('legR'), 0], [1 - f, f * l, f * (1 - l), 0]); }); for (const i of idx) out.idx.push(g0 + i); g.dispose();
}

// ---------- clothes ----------
/** Trunk and legs only: hands hang as low as the shorts. */
const noArm: Edge = (p) => (0.004 - p.arm) * 0.17;
const legTo = (t: number): Edge => (p) => (t - p.leg) * 0.24, legFrom = (t: number): Edge => (p) => (p.leg - t) * 0.24, armTo = (t: number): Edge => (p) => (t - p.arm) * 0.17, armFrom = (t: number): Edge => (p) => (p.arm - t) * 0.17;
const below = (y: number, rise = 0): Edge => (p) => y + rise * p.z - p.y, above = (y: number): Edge => (p) => p.y - y, aboveT = (y: number): Edge => (p) => (p.arm > 0 ? 1 : p.y - y);
/** Outside a rounded hole at the neck: `front` and `back` say how deep. Never climbs the neck. */
const collar = (d: BodyData, wide: number, front: number, back = 0.02): Edge => {
  // a smooth oval around the neck, hanging down as a U in front; never climbs the neck of big shoulders
  const k = d.joints.armL[0] / 0.134, y0 = d.joints.head[1] + 0.006, zc = d.joints.head[2], S = shapeOf(d), R = S.neck(Math.PI / 2, 0.02), side = Math.max(0.02, wide * k * 0.92 - R), a = R + side, b = S.neck(Math.PI, 0.02) + side, cap = Math.max(S.ridge(a) + 0.006, y0 + 0.004);
  return (p) => { const z = p.z - zc, t = smooth(-0.03, 0.03, z), deep = back + (front - back) * t, low = Math.max(0, y0 - p.y) / deep, out = Math.hypot(p.x / a, z > 0 ? 0 : z / b); return Math.min((Math.hypot(out, low) - 1) * Math.max(0.012, Math.min(deep, a * 0.6)), lerp(cap, Math.min(cap, y0 - 0.008), smooth(-0.02, 0.012, z) * (1 - smooth(a * 0.95, a * 1.25, Math.abs(p.x)))) - p.y); };
};
/** Inside the armholes. `w` is how far out the straps reach, as part of the shoulder width. */
const sleeveless = (d: BodyData, w = 0.66): Edge => (p) => { const up = clamp((p.y - d.pit[1] + 0.03) / 0.1, 0, 1), s = d.joints.armL[0] * w; return d.pit[0] + 0.03 * (1 - up) - (d.pit[0] - s) * up ** 0.7 - Math.abs(p.x); };
/** Above the leg line of briefs and swimsuits. */
const legLine = (d: BodyData, rise = 0.62): Edge => (p) => p.y - d.crotch + 0.006 - Math.max(0, Math.abs(p.x) - 0.016) * rise * Math.min(1, 0.056 / d.joints.legL[0]);
/** Outside a V down the front that ends at height y. */
const vee = (from: number, y: number, open: number, extra = 0): Edge => (p) => Math.max(Math.abs(p.x) - Math.max(0, (p.y - y) * open) - extra, (from + 0.004 - p.z) * 1.5, (y - p.y) * 0.5);
/** Between two heights: two edges, so a band thinner than a triangle still comes out whole. */
const band = (a: number, b: number): Edge[] => [above(a), below(b)];

export interface Kit { clothes: Garment[]; /** a standing collar, folded over */ band?: { color: string; tie?: string; coat?: string }; shoes: { color: string; sole: string } | null; gloves?: string; skirt?: { color: string; /** 1 is the ankle */ to: number; flare: number; pleats?: boolean; /** worn over the shirt, from the waist */ high?: boolean } }
/** Everything the athletes of an outfit put on, from the skin outwards. */
export function dress(d: BodyData, wear: Wear): Kit {
  const woman = d.woman, /** everything before this depth is the front of the chest and the throat */ front = d.joints.head[2] + 0.012;
  const { main, trim, outfit: o } = wear, old = wear.year < 1928, mid = wear.year < 1972, white = '#f4f2ec', dark = '#22262e', waist = d.joints.chest[1], hipY = d.joints.hips[1], pit = d.pit[1], chest = (pit + d.joints.armL[1]) / 2 - 0.01;
  const over = (p: P) => 0.0085 + 0.014 * clamp(p.leg, 0, 1), stripe = (c: string) => ({ color: c, in: [noArm, ...band(chest - 0.05, chest - 0.022)] });
  const singlet = (color: string, marks?: Garment['marks']): Garment => ({ color, off: 0.006, calm: 8, hang: 0.45, marks, in: [noArm, above(waist - 0.012), collar(d, woman ? 0.056 : 0.06, woman ? 0.075 : 0.09, 0.03), sleeveless(d)] });
  const tee = (color: string, to = 0.5, marks?: Garment['marks'], out = false): Garment => ({ color, off: (p) => (p.arm < 0 && out ? 0.0125 : 0.0075) + 0.009 * smooth(0.1, 0.5, p.arm), calm: 8, hang: 0.7, marks, in: [aboveT(out ? d.crotch + 0.03 : waist - 0.012), armTo(to), collar(d, 0.05, 0.03, 0.012)] });
  const jersey = (color: string, marks?: Garment['marks'], out = true): Garment => ({ color, off: (p) => (p.arm < 0 ? (out ? 0.013 : 0.01) : 0.006) + 0.002 * smooth(0.1, 1, p.arm), calm: 12, hang: 0.85, marks, in: [aboveT(out ? d.crotch + 0.035 : waist - 0.012), armTo(1.95), collar(d, 0.045, 0.014, 0.004)] });
  const shorts = (color: string, to = 0.42, marks?: Garment['marks'], loose = 1): Garment => ({ color, off: (p) => (loose ? over(p) : 0.0045), calm: loose ? 10 : 4, hang: loose ? 0.6 : 0.35, marks, in: [noArm, below(waist + 0.012), legTo(to)] });
  const trousers = (color: string, to = 1.98, wide = 1): Garment => ({ color, off: (p) => 0.0082 + 0.007 * wide * smooth(0.3, 1.8, p.leg), calm: 14, hang: wide ? 0.95 : 0.3, in: [noArm, below(waist + 0.02), legTo(to)] });
  const brief = (color: string): Garment => ({ color, off: 0.0024, in: [noArm, below(hipY + 0.012, 0.1), legLine(d)] });
  const socks = (from: number, color: string, off = 0.0035): Garment => ({ color, off, calm: 2, in: [legFrom(from), legTo(2.12)] });
  const belt = (color: string, y = waist + 0.004, h = 0.013, off = 0.013, hang = 0.6): Garment => ({ color, off, calm: 12, hang, spare: 0.07, in: [noArm, ...band(y - h, y + h)] });
  const suitW = (color: string, sleeve = false, marks?: Garment['marks']): Garment => ({ color, off: 0.003, calm: 2, marks, in: sleeve ? [armTo(1.94), (p) => (p.arm > 0 ? 1 : legLine(d, 0.75)(p)), collar(d, 0.052, 0.045)] : [noArm, collar(d, 0.056, 0.075, 0.07), sleeveless(d, 0.6), legLine(d, 0.75)] });
  const jacket = (color: string, open: number, lapel: string, hem = d.crotch + 0.012): Garment[] => [{ color, off: (p) => (p.arm > 0.02 ? 0.006 : 0.0115) + 0.004 * smooth(0, 0.25, p.leg), calm: 14, hang: 1, in: [aboveT(hem), armTo(1.97), collar(d, 0.04, 0.012, 0.004), vee(front, open, 0.24)], marks: [{ color: lapel, in: [noArm, (p) => p.y - open + 0.012, (p) => Math.min(0.016 - vee(front, open, 0.24)(p), p.z - front)] }] }];
  const shirt = (color: string): Garment => ({ color, off: 0.0055, calm: 8, in: [above(waist), armTo(2.06), collar(d, 0.036, 0.006, 0.001)] }), tie = (color: string): Garment => ({ color, off: 0.011, calm: 6, in: [above(waist + 0.06), (p) => p.z - front - 0.004, (p) => 0.0115 - Math.abs(p.x) - 0.004 * smooth(d.joints.head[1] - 0.05, d.joints.head[1] - 0.02, p.y), below(d.joints.head[1] - 0.004)] });
  const pair = (color: string, sole = '#f2f0ea') => ({ color, sole });
  switch (o) {
    case 'track': return old ? { shoes: pair('#4a3020', '#241a14'), clothes: [socks(1.55, dark), tee(white, 0.55, [stripe(main)]), shorts(main, 0.86)] }
      : { shoes: mid ? pair('#2b2b30', '#17171a') : pair(trim, '#f4f4f0'), clothes: [socks(mid ? 1.72 : 1.8, white), ...(woman && !mid ? [shorts(trim, 0.2, undefined, 0), singlet(main)] : [singlet(main, mid ? [stripe(trim)] : undefined), shorts(mid ? white : trim, mid ? 0.42 : 0.36)])] };
    case 'swim': return { shoes: null, clothes: old ? [{ ...tee(main, 0.25), off: 0.004, hang: 0.2, calm: 3 }, shorts(main, 0.6, undefined, 0)] : woman ? [suitW(main, false, mid ? undefined : [{ color: trim, in: [(p) => Math.abs(p.x) - 0.062 * (d.joints.armL[0] / 0.134), below(pit)] }])] : [mid ? { ...brief(main), in: [noArm, below(waist - 0.008), legLine(d, 0.3)] } : brief(main)] };
    case 'lift': return { shoes: pair(dark, '#17171a'), clothes: [socks(1.7, white), singlet(main), shorts(main, 0.5, undefined, 0), belt('#6a4326', waist + 0.004, 0.02, 0.0085, 0.4)] };
    case 'fence': return { shoes: pair('#3a3a40', '#1d1d20'), clothes: [{ ...socks(1, white, 0.004), calm: 4 }, { ...trousers('#f5f4ef', 1.12, 0.6) }, { ...jersey('#f5f4ef'), in: [aboveT(d.crotch + 0.02), armTo(1.95), collar(d, 0.03, 0.004, 0.001)] }, { color: '#d9c9a6', off: 0.004, calm: 2, in: [armFrom(1.8)] }] };
    case 'judo': return { shoes: null, clothes: [...(woman ? [tee(white, 0.3)] : []), trousers('#f7f6f1', 1.8, 1.6), { ...jacket('#f7f6f1', waist + 0.05, '#e4e1d6', d.crotch - 0.04)[0], calm: 12, in: [(p) => (p.arm > 0 ? 1 : 0.24 - p.leg), armTo(1.75), collar(d, 0.045, 0.012, 0.004), vee(front, waist + 0.05, 0.3)] }, belt('#1b1b1f', waist + 0.004, 0.013, 0.0165, 1)] };
    case 'box': return { shoes: pair(dark, '#17171a'), gloves: '#a5301f', clothes: [socks(1.55, white), ...(woman || !mid ? [singlet(main)] : []), shorts(main, 0.52), belt(trim, waist + 0.002, 0.012, 0.0155, 0.55)] };
    case 'whites': { const s = pair(white, '#e2ded2'); return woman ? { shoes: s, clothes: [socks(old ? 0.9 : 1.8, white), old ? jersey(white, undefined, false) : tee(white, 0.42, [stripe(main)]), shorts(white, 0.2, undefined, 0)], skirt: { color: white, to: old ? 0.86 : mid ? 0.42 : 0.26, flare: old ? 0.13 : 0.22, pleats: true } } : { shoes: s, clothes: old ? [socks(1.75, white), jersey(white, undefined, false), trousers(white)] : [socks(1.75, white), shorts(white, 0.5), tee(white, 0.5, [stripe(main)], true)] }; }
    case 'jacket': return { band: { color: '#f7f4ec', tie: trim, coat: main }, shoes: pair('#2b2420', '#17120f'), clothes: [socks(1.8, dark), shirt('#f7f4ec'), tie(trim), ...(woman && mid ? [] : [trousers('#efe9da')]), ...jacket(main, waist + 0.06, trim, woman && mid ? hipY + 0.008 : undefined)], skirt: woman && mid ? { color: '#efe9da', to: old ? 0.9 : 0.6, flare: 0.09 } : undefined };
    case 'suit': return { band: { color: '#f5f3ee', tie: '#8c2f24', coat: '#2f3a4c' }, shoes: pair('#1d1714', '#0f0c0a'), clothes: [socks(1.8, dark), shirt('#f5f3ee'), tie('#8c2f24'), ...(woman ? [] : [trousers('#2a3341')]), ...jacket('#2f3a4c', waist + 0.06, '#27313f', woman ? hipY + 0.008 : undefined)], skirt: woman ? { color: '#2a3341', to: 0.55, flare: 0.02 } : undefined };
    case 'ride': return { band: { color: '#f7f4ec', tie: '#ece6d6', coat: old ? '#7a2420' : main }, shoes: pair('#17150f', '#0f0d09'), clothes: [{ ...trousers('#efe8d8', 1.2, 0) }, { ...socks(1.08, '#17150f', 0.015), calm: 6 }, shirt('#f7f4ec'), tie('#f7f4ec'), ...jacket(old ? '#7a2420' : main, waist + 0.09, old ? '#5e1b18' : trim)] };
    case 'football': return { shoes: pair(dark, '#17171a'), clothes: [socks(1.12, main, 0.005), shorts(old ? white : trim, old ? 0.85 : wear.year > 1995 ? 0.72 : 0.5), tee(main, old ? 0.95 : 0.55, [stripe(trim)], true)] };
    case 'coach': return { shoes: pair('#2b2420', '#17120f'), clothes: old ? [socks(1.8, dark), { ...jersey('#efe9da', undefined, false), off: 0.0065, ...(woman ? { hang: 0.4 } : {}) }, ...(woman ? [] : [{ ...trousers('#5b5348'), hang: 0.85 }])] : [socks(1.8, dark), trousers('#2c313b'), jersey(main, [stripe(trim)])], skirt: old && woman ? { color: '#5b5348', to: 0.88, flare: 0.14, high: true } : undefined };
    case 'gym': return woman ? { shoes: null, clothes: [suitW(main, !mid, [{ color: trim, in: mid ? [below(-1)] : [(p) => Math.abs(p.x) - 0.062 * (d.joints.armL[0] / 0.134) - (p.arm > 0 ? 1 : 0), above(waist - 0.03)] }])] } : { shoes: pair(white, '#e2ded2'), clothes: [socks(1.85, white), singlet(white, [stripe(main)]), trousers(white, 1.98, 0.25)] };
    case 'wet': return { shoes: pair('#f0533a', '#f4f4f0'), clothes: [{ color: '#1f2a36', off: 0.0045, calm: 4, marks: [{ color: main, in: [...band(chest - 0.07, chest - 0.01)] }], in: [noArm, legTo(0.55), collar(d, 0.056, 0.05, 0.03), sleeveless(d, 0.7)] }] };
  }
}
export type { Outfit };
