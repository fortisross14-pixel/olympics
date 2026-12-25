import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from '../sim/rng';
import { plantDepth, plantMat } from './textures';

/** Everything that grows: one shape per kind, drawn many times, all moving in the same wind. */
export type Plant = 'oak' | 'broad' | 'poplar' | 'pine' | 'blossom' | 'bush' | 'bloom' | 'tuft' | 'reed' | 'rock' | 'oakFar' | 'broadFar' | 'poplarFar' | 'pineFar';
type Sway = (x: number, y: number, z: number) => number;
const lump = (x: number, y: number, z: number, s: number) => Math.sin(x * 2.3 + s * 1.7) * Math.cos(z * 2.1 + s) * 0.6 + Math.sin(y * 3.1 + s * 2.3 + x) * 0.4;

function part(geo: THREE.BufferGeometry, color: string, sway: Sway, dark = 0.2): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo; for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
  const p = g.attributes.position, C = new Float32Array(p.count * 3), W = new Float32Array(p.count), c = new THREE.Color(color); g.computeBoundingBox(); const { min, max } = g.boundingBox!;
  // darker underneath, brighter on top
  for (let i = 0; i < p.count; i++) { const k = 1 - dark + (dark * 1.9 * (p.getY(i) - min.y)) / Math.max(0.01, max.y - min.y); C.set([c.r * k, c.g * k, c.b * k], i * 3); W[i] = sway(p.getX(i), p.getY(i), p.getZ(i)); }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('sway', new THREE.BufferAttribute(W, 1)); return g;
}
/** A leafy clump: a ball with dents and soft light. */
function clump(r: number, x: number, y: number, z: number, flat: number, seed: number, detail = 2): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const k = 1 + lump(v.x * 1.6, v.y * 1.6, v.z * 1.6, seed) * 0.17; n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, x + v.x * r * k, y + v.y * r * k * flat, z + v.z * r * k); }
  return g;
}
const join = (l: THREE.BufferGeometry[]) => { const g = mergeGeometries(l, false)!; for (const p of l) p.dispose(); return g; };
const trunk = (h: number, r0: number, r1: number, c: string, s: Sway) => part(new THREE.CylinderGeometry(r1, r0, h, 7).translate(0, h / 2, 0), c, s, 0.14);
function crown(h: number, greens: string[], main: [number, number], lobes: Array<[number, number, number, number]>, seed: number): THREE.BufferGeometry {
  const s: Sway = (_x, y) => Math.max(0, y - h * 0.4) * 0.45;
  return join([trunk(h, 0.26, 0.14, '#7d5c40', s), part(new THREE.CylinderGeometry(0.05, 0.1, 1, 5).rotateZ(0.8).translate(-0.35, h * 0.8, 0), '#7d5c40', s, 0.1), part(clump(main[0], 0, h + main[0] * 0.62, 0, main[1], seed), greens[0], s, 0.3), ...lobes.map(([x, y, z, r], i) => part(clump(r, x, h + main[0] * 0.62 + y, z, 0.82, seed + i + 3, 1), greens[(i + 1) % greens.length], s, 0.26))]);
}
function blades(n: number, h: number, colors: string[], spread: number, w: number, bend: number): THREE.BufferGeometry {
  return join(colors.map((c, k) => { const P: number[] = [], Q: number[] = []; for (let i = k; i < n; i += colors.length) { const a = i * 2.4, r = spread * Math.sqrt((i + 0.5) / n), x = Math.cos(a) * r, z = Math.sin(a) * r, t = h * (0.65 + ((i * 37) % 10) / 16), wx = Math.cos(a + 1.3) * w, wz = Math.sin(a + 1.3) * w; P.push(x - wx, 0, z - wz, x + wx, 0, z + wz, x + Math.cos(a) * t * bend, t, z + Math.sin(a) * t * bend); for (let j = 0; j < 3; j++) Q.push(0, 1, 0); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); return part(g, c, (_x, y) => y * 0.9, 0.3); }));
}
const low: Sway = (_x, y) => y * 0.35;
const MAKE: Record<Plant, () => THREE.BufferGeometry> = {
  oak: () => crown(1.9, ['#4f9440', '#66ab49', '#448539'], [1.5, 0.86], [[1.05, -0.25, 0.4, 0.95], [-1, -0.1, 0.35, 1], [0.1, -0.1, -1.05, 0.95], [0.2, 0.75, 0.15, 0.95], [-0.2, -0.3, 1.05, 0.8]], 1),
  broad: () => crown(1.6, ['#6fae4b', '#82bd57', '#5f9f45'], [1.35, 0.74], [[1.15, -0.05, 0.2, 0.9], [-1.1, 0.05, -0.3, 0.92], [0.1, 0.1, 1.05, 0.85], [0, 0.55, -0.35, 0.9]], 11),
  blossom: () => crown(1.4, ['#eda3bd', '#f7c6d6', '#e58fae'], [1.15, 0.78], [[0.85, -0.1, 0.25, 0.75], [-0.8, 0, 0.2, 0.75], [0.1, 0.5, -0.2, 0.75], [0, -0.1, -0.85, 0.7]], 21),
  poplar: () => { const s: Sway = (_x, y) => y * 0.16; return join([trunk(1.5, 0.2, 0.12, '#7d5c40', s), part(clump(1, 0, 2.9, 0, 2, 31), '#5f9f45', s, 0.34), part(clump(0.78, 0.18, 4.3, 0.1, 1.9, 33), '#74b04c', s, 0.24), part(clump(0.6, -0.3, 2.1, 0.45, 1.3, 35, 1), '#528f3f', s, 0.2)]); },
  pine: () => { const s: Sway = (_x, y) => y * 0.13; const l = [trunk(1.3, 0.22, 0.14, '#6f4f38', s)]; for (let i = 0; i < 5; i++) { const g = new THREE.ConeGeometry(1.6 - i * 0.28, 1.6 - i * 0.12, 11, 2, true), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const x = p.getX(j), z = p.getZ(j), k = 1 + 0.12 * Math.sin(Math.atan2(z, x) * 5 + i * 2); p.setX(j, x * k); p.setZ(j, z * k); } g.computeVertexNormals(); l.push(part(g.translate(0, 1.6 + i * 0.86, 0), ['#3b7a48', '#458851', '#356f42'][i % 3], s, 0.3)); } return join(l); },
  // the same trees for the hills: few faces, no shadow
  oakFar: () => { const s: Sway = () => 0; return join([part(new THREE.CylinderGeometry(0.14, 0.26, 1.9, 4, 1, true).translate(0, 0.95, 0), '#7d5c40', s), part(clump(1.75, 0, 2.95, 0, 0.9, 1, 1), '#5a9f44', s, 0.34), part(clump(1, 0.9, 2.7, 0.6, 0.8, 4, 0), '#4f9440', s, 0.26)]); },
  broadFar: () => { const s: Sway = () => 0; return join([part(new THREE.CylinderGeometry(0.14, 0.26, 1.6, 4, 1, true).translate(0, 0.8, 0), '#7d5c40', s), part(clump(1.75, 0, 2.5, 0, 0.72, 11, 1), '#76b450', s, 0.32), part(clump(0.9, -1, 2.6, 0.3, 0.8, 14, 0), '#5f9f45', s, 0.24)]); },
  poplarFar: () => part(clump(1, 0, 3.2, 0, 2.6, 31, 1), '#66a748', () => 0, 0.32),
  pineFar: () => join([0, 1, 2].map((i) => part(new THREE.ConeGeometry(1.6 - i * 0.4, 2.3, 7, 1, true).translate(0, 1.9 + i * 1.35, 0), ['#3b7a48', '#458851', '#356f42'][i], () => 0, 0.3))),
  bush: () => join([part(clump(0.72, 0, 0.42, 0, 0.8, 3, 1), '#569a43', low, 0.32), part(clump(0.52, 0.6, 0.32, 0.2, 0.8, 5, 1), '#70b14f', low, 0.3), part(clump(0.48, -0.5, 0.3, 0.38, 0.8, 8, 1), '#4a8a3c', low, 0.3)]),
  bloom: () => { const l = [part(clump(0.42, 0, 0.18, 0, 0.6, 11, 1), '#5fa748', low, 0.3)], c = ['#ff6f9a', '#ffffff', '#ffd23d', '#f2598a', '#a77be0']; for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.1 + (i % 4) * 0.12; l.push(part(new THREE.OctahedronGeometry(0.1, 0).translate(Math.cos(a) * r, 0.52 - r * 0.55, Math.sin(a) * r), c[i % 5], low, 0.06)); } return join(l); },
  tuft: () => blades(16, 0.42, ['#b4e070', '#94cc5a'], 0.42, 0.05, 0.4),
  reed: () => blades(22, 1.9, ['#8fb052', '#a9b765'], 0.8, 0.05, 0.14),
  rock: () => { const g = new THREE.IcosahedronGeometry(0.62, 1), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + lump(v.x * 3, v.y * 3, v.z * 3, 3) * 0.24; p.setXYZ(i, v.x * k, v.y * k * 0.7 + 0.14, v.z * k); } const f = g.index ? g.toNonIndexed() : g; f.computeVertexNormals(); return part(f, '#a79f8f', () => 0, 0.2); },
};
const shapes = new Map<Plant, THREE.BufferGeometry>();
export const shapeOf = (p: Plant): THREE.BufferGeometry => { let g = shapes.get(p); if (!g) shapes.set(p, (g = MAKE[p]())); return g; };
/** Leaves change with the season, blossom and rocks do not. */
export const leaf = plantMat(), blade = plantMat(true), still = plantMat(), depth = plantDepth();
export interface Seat { x: number; y?: number; z: number; s: number; a: number; tint?: number }
export function plantMesh(p: Plant, at: Seat[], shadow = true): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(shapeOf(p), p === 'tuft' || p === 'reed' ? blade : p === 'rock' || p === 'bloom' || p === 'blossom' || p === 'pine' || p === 'pineFar' ? still : leaf, at.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), r = rng(at.length + p.length), c = new THREE.Color();
  at.forEach((s, i) => { m4.compose(new THREE.Vector3(s.x, s.y ?? 0, s.z), q.setFromAxisAngle(up, s.a), new THREE.Vector3(s.s, s.s * (0.92 + r() * 0.2), s.s)); m.setMatrixAt(i, m4); const k = 0.9 + r() * 0.2; m.setColorAt(i, c.setRGB(k * (1 + (r() - 0.5) * 0.12), k, k * 0.95)); });
  m.customDepthMaterial = depth; m.castShadow = shadow && p !== 'tuft'; m.receiveShadow = p !== 'tuft'; m.computeBoundingSphere(); return m;
}
