import * as THREE from 'three';
import type { BuildingId } from '../data/sports';
import { TONE } from '../data/tones';
import { BUILDINGS } from '../data/buildings';
import { rng } from '../sim/rng';
import type { Pose } from './anim';
import { surface } from './geo';
import { Kit, TILE, hall, shade } from './kit';

/** Where people can train at a building: local metres, facing angle, and what they do there. */
export interface Spot { x: number; z: number; ry: number; pose: Pose; y?: number; path?: 'oval' | 'lane' | 'bank' | 'boat' | 'paddock'; pair?: boolean; sport?: string }
export interface Style { accent: string; trim: string; seed: number; /** the colour of this kind of building */ tone?: string }
const col = (c: string) => new THREE.Color(c);

/** A flat ring in the shape of a running track. */
export function oval(k: Kit, sx: number, r0: number, r1: number, y: number, c: string, bank = 0, y1 = 0, seg = 96): void {
  k.raw(surface(seg, 1, (u, v, o) => {
    const r = v < 0.5 ? r0 : r1, [px, pz] = ovalAt(u, sx, r); o.set(px, y + (v < 0.5 ? 0 : y1 + bank), pz);
  }, () => col(c)));
}
/** Point on the oval: u runs 0..1 anticlockwise; `sx` is half the straight. */
export function ovalAt(u: number, sx: number, r: number): [number, number, number] {
  const s = sx * 2, arc = Math.PI * r, L = 2 * s + 2 * arc, ref = Math.PI * ((r) + 0); void ref;
  let d = (((u % 1) + 1) % 1) * L;
  if (d < s) return [-sx + d, r, 0];
  d -= s; if (d < arc) { const a = d / r; return [sx + Math.sin(a) * r, Math.cos(a) * r, a]; }
  d -= arc; if (d < s) return [sx - d, -r, Math.PI];
  d -= s; const a = d / r; return [-sx - Math.sin(a) * r, -Math.cos(a) * r, Math.PI + a];
}
function stand(k: Kit, x: number, z: number, w: number, rows: number, lv: number, st: Style, ry = 0): void {
  const q = new Kit();
  for (let i = 0; i < rows; i++) { q.box(0, 0, -i * 0.8, w, 0.45 + i * 0.42, 0.8, i % 2 ? '#cfc6b4' : '#dcd4c3'); if (lv >= 3) for (let s = 0; s < w / 0.62 - 1; s++) q.box(-w / 2 + 0.6 + s * 0.62, 0.45 + i * 0.42, -i * 0.8 - 0.1, 0.42, 0.34, 0.4, (s + i) % 9 === 0 ? st.trim : st.accent); else q.box(0, 0.45 + i * 0.42, -i * 0.8 - 0.05, w - 0.3, 0.1, 0.45, '#a9784d'); }
  const back = -rows * 0.8 + 0.3, H = rows * 0.42 + 2.7;
  if (lv === 1) { for (let i = 0; i <= 4; i++) q.rod([-w / 2 + 0.2 + ((w - 0.4) * i) / 4, 0, 0.3], [-w / 2 + 0.2 + ((w - 0.4) * i) / 4, H - 0.5, 0.3], 0.07, '#f3ecdd'); q.box(0, 0, back, w, H, 0.2, '#cfa377').gable(0, H - 0.6, back / 2, w, 1, rows * 0.8 + 0.6, st.tone ?? '#a9523a', shade(st.tone ?? '#a9523a', -0.06), 0.3).flag(-w / 2 + 0.4, back / 2, 1.8, st.accent, st.trim, H + 0.3).flag(w / 2 - 0.4, back / 2, 1.8, st.accent, st.trim, H + 0.3); }
  else if (lv === 2) { q.box(0, 0, back, w, H + 0.2, 0.4, '#eadfc6').box(0, H, back / 2 + 0.4, w + 0.6, 0.3, rows * 0.8 + 1.8, '#c9b48c'); for (const s of [-1, 1]) q.box(s * (w / 2 + 0.6), 0, back / 2, 1.2, H + 1.6, rows * 0.8 + 0.6, '#eadfc6').box(s * (w / 2 + 0.6), H + 0.2, back / 2 + rows * 0.4 + 0.35, 0.5, 1, 0.1, st.accent); }
  else if (lv === 3) { q.box(0, 0, back, w, H, 0.4, '#d5d1c6'); q.box(0, H, back / 2 + 1, w + 1, 0.26, rows * 0.8 + 3, '#efece3'); for (let i = 0; i <= 5; i++) q.rod([-w / 2 + (w * i) / 5, 0, back - 0.6], [-w / 2 + (w * i) / 5, H, 1.2], 0.1, '#8d9290'); }
  else { q.wave(0, H + 0.5, back / 2 + 1, w + 1.6, rows * 0.8 + 3.4, 0.9, '#fbfbf8', '#dfe5e6', 0.2); for (let i = 0; i <= 6; i++) { const px = -w / 2 + (w * i) / 6; q.rod([px, 0, back - 0.4], [px, H + 2.4, back - 1.2], 0.13, '#ffffff').rod([px, H + 2.4, back - 1.2], [px, H + 0.6 + Math.sin((i / 6) * Math.PI) * 0.8, 1.4], 0.05, '#c7ced0'); } }
  for (const g of [...q.solid, ...q.glass]) { g.rotateY(ry); g.translate(x, 0, z); }
  k.solid.push(...q.solid); k.glass.push(...q.glass);
}
function lights(k: Kit, x: number, z: number, h: number, a: number): void {
  k.rod([x, 0, z], [x, h, z], 0.12, '#b9c0c2').box(x, h, z, 1.8, 1, 0.24, '#dfe5e6', a); for (let i = 0; i < 6; i++) { const g = new THREE.BoxGeometry(0.42, 0.34, 0.1).translate(-0.6 + (i % 3) * 0.6, 0.28 + Math.floor(i / 3) * 0.44, 0.14).rotateY(a).translate(x, h, z); k.add(g, '#fff7d8'); }
}
const sign = (k: Kit, x: number, z: number, c: string) => k.rod([x - 0.7, 0, z], [x - 0.7, 1.3, z], 0.05, '#e9e2d2').rod([x + 0.7, 0, z], [x + 0.7, 1.3, z], 0.05, '#e9e2d2').box(x, 0.7, z, 1.7, 0.6, 0.08, c);

type Maker = (k: Kit, lv: number, w: number, d: number, s: Style) => Spot[];
const M: Record<BuildingId, Maker> = {
  track(k, lv, w, d, s) {
    const cinder = ['', '#b9694a', '#b4593c', '#a94f3a', '#c4452f', '#c4452f'][lv], inner = 4.7, lanes = 6, lw = 0.72, sx = 8.4, z0 = 2.1;
    const q = new Kit(); q.flat(0, 0.1, 0, 0.1, 0.1, '#6fa04f');
    for (let i = 0; i < 8; i++) q.box(-sx + 1.05 + i * 2.1, 0, 0, 2.1, 0.1, inner * 2, i % 2 ? '#7bb055' : '#70a44d');
    for (const e of [-1, 1]) q.add(new THREE.CylinderGeometry(inner, inner, 0.1, 40, 1, false, e > 0 ? 0 : Math.PI, Math.PI).translate(e * sx, 0.05, 0), '#74a950');
    oval(q, sx, inner, inner + lanes * lw + 0.3, 0.12, cinder);
    for (let i = 0; i <= lanes; i++) oval(q, sx, inner + i * lw + 0.1, inner + i * lw + 0.17, 0.135, lv < 3 ? '#e2cdb6' : '#f6f1ea');
    q.box(sx * 0.86, 0.02, inner + lanes * lw * 0.5 + 0.13, 0.12, 0.125, lanes * lw, '#fbfaf6');
    // long jump runway, sand, throwing circle
    q.box(-2.6, 0.02, -2.6, 9, 0.1, 1, cinder).box(3.8, 0.02, -2.6, 3.4, 0.1, 1.9, '#ead9ae').box(2, 0.03, -2.6, 0.2, 0.1, 1, '#fff');
    q.cyl(-6.8, 0.02, 1.6, 1, 0.1, '#d8d3c6', 1, 24); for (let i = 1; i < 4; i++) q.box(-6.8 + i * 3.1, 0.03, 1.6, 0.08, 0.09, 1 + i * 0.9, '#f6f1ea');
    if (lv >= 2) for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + 0.5 + i * 0.52; q.rod([-6.8 + Math.cos(a) * 1.7, 0, 1.6 + Math.sin(a) * 1.7], [-6.8 + Math.cos(a) * 1.7, 2.6, 1.6 + Math.sin(a) * 1.7], 0.05, '#cfd4d4'); }
    for (const g of q.solid) g.translate(0, 0, z0); k.solid.push(...q.solid);
    stand(k, 0, -d / 2 + 2 + (lv > 2 ? 2.2 : 1.3), [0, 11, 17, 21, 25, 28][lv], [0, 4, 5, 6, 7, 7][lv], lv, s);
    if (lv >= 3) for (const [x, z] of [[-w / 2 + 1, -d / 2 + 1.5], [w / 2 - 1, -d / 2 + 1.5], [-w / 2 + 0.8, d / 2 - 1], [w / 2 - 0.8, d / 2 - 1]]) lights(k, x, z, 9, Math.atan2(-x, -z));
    if (lv < 3) k.fence(-w / 2 + 0.4, d / 2 - 0.2, w / 2 - 0.4, d / 2 - 0.2, '#f3ecdd', 0.8, 1.8, 1);
    // manual scoreboard
    k.box(w / 2 - 3.4, 0, -d / 2 + 2.6, 0.2, 3.6, 0.2, '#6a4a30').box(w / 2 - 1, 0, -d / 2 + 2.6, 0.2, 3.6, 0.2, '#6a4a30').box(w / 2 - 2.2, 1.4, -d / 2 + 2.7, 3, 2.2, 0.16, '#163d33'); for (let i = 0; i < 6; i++) k.box(w / 2 - 3.2 + (i % 3) * 1, 1.65 + Math.floor(i / 3) * 0.95, -d / 2 + 2.8, 0.62, 0.62, 0.06, '#f4f6f0');
    const R = (i: number): Spot => ({ x: 0, z: z0, ry: 0, pose: 'run', path: 'oval', y: 0.13 + i * 0 });
    return [R(0), R(1), { x: -6.8, z: z0 + 1.6, ry: Math.PI / 2, pose: 'discus', y: 0.13 }, R(2), { x: 0.2, z: z0 - 2.6, ry: Math.PI / 2, pose: 'leap', path: 'lane', y: 0.12 }, R(3), { x: 5.4, z: z0 + 2, ry: 2.4, pose: 'stretch', y: 0.1 }, R(4)];
  },
  gym(k, lv, w, d, s) {
    hall(k, lv, 0, -1.2, w - 1.4, d - 4.4, { accent: s.accent, tone: s.tone, wall: lv === 1 ? '#b9694c' : undefined, h: 3.2 });
    k.box(0, 0, d / 2 - 1.9, w - 1.4, 0.14, 2.9, lv < 3 ? '#b98f62' : '#8d9599');
    for (const x of [-4.2, 4.2]) { k.rod([x - 0.8, 0.9, d / 2 - 2.9], [x + 0.8, 0.9, d / 2 - 2.9], 0.05, '#555b60'); for (const e of [-1, 1]) k.add(new THREE.CylinderGeometry(lv < 3 ? 0.24 : 0.36, lv < 3 ? 0.24 : 0.36, 0.2, 16).rotateZ(Math.PI / 2).translate(x + e * 0.8, 0.9, d / 2 - 2.9), lv < 3 ? '#33373b' : s.accent); k.box(x - 0.5, 0.14, d / 2 - 2.9, 0.1, 0.75, 0.3, '#7a5a3c').box(x + 0.5, 0.14, d / 2 - 2.9, 0.1, 0.75, 0.3, '#7a5a3c'); }
    return [{ x: -2.2, z: d / 2 - 1.6, ry: 0, pose: 'press', y: 0.14 }, { x: 2, z: d / 2 - 1.7, ry: 0.3, pose: 'grapple', y: 0.14, pair: true, sport: 'wrestling' }, { x: 0, z: d / 2 - 1.3, ry: 0, pose: 'press', y: 0.14 }, { x: 4.4, z: d / 2 - 1.2, ry: -0.4, pose: 'push', y: 0.14 }];
  },
  pool(k, lv, w, d, s) {
    const deck = ['', '#cdb089', '#e2d8c2', '#d9d6cc', '#dfe3e3', '#e9e6dd'][lv], tile = ['', '#e9dfc9', '#f3efe4', '#f3f5f4', '#ffffff', '#ffffff'][lv], pw = w - 5, pd = 6.4, pz = d / 2 - pd / 2 - 0.8;
    k.box(0, 0, 0.9, w - 0.8, 0.22, d - 2.4, deck);
    k.box(0, 0.2, pz - pd / 2 - 0.18, pw + 0.7, 0.22, 0.36, tile).box(0, 0.2, pz + pd / 2 + 0.18, pw + 0.7, 0.22, 0.36, tile).box(-pw / 2 - 0.18, 0.2, pz, 0.36, 0.22, pd, tile).box(pw / 2 + 0.18, 0.2, pz, 0.36, 0.22, pd, tile);
    k.box(0, 0.02, pz, pw, 0.21, pd, '#3d9cc0'); for (let i = 0; i < 5; i++) k.box(0, 0.03, pz - pd / 2 + (pd * (i + 0.5)) / 5, pw - 1.4, 0.215, 0.12, '#23688c');
    k.water_(0, 0.34, pz, pw, pd, '#5cc0dd');
    for (let i = 1; i < 5; i++) for (let j = 0; j < pw / 0.5; j++) k.box(-pw / 2 + 0.25 + j * 0.5, 0.33, pz - pd / 2 + (pd * i) / 5, 0.36, 0.1, 0.1, j % 4 < 2 ? s.accent : '#ffffff');
    for (let i = 0; i < 5; i++) k.box(-pw / 2 - 0.55, 0.22, pz - pd / 2 + (pd * (i + 0.5)) / 5, 0.6, 0.42, 0.62, lv < 3 ? '#a9784d' : '#f4f6f0');
    if (lv === 1) { for (let i = 0; i < 9; i++) { const x = -w / 2 + 2.2 + i * ((w - 4.4) / 8); k.box(x, 0.2, -d / 2 + 1.5, 2, 2.4, 1.8, i % 2 ? '#f3ecdd' : s.accent).gable(x, 2.6, -d / 2 + 1.5, 2, 0.8, 1.8, s.tone ?? '#a9523a', shade(s.tone ?? '#a9523a', -0.06), 0.16, 'z', i % 2 ? '#f3ecdd' : s.accent).box(x, 0.2, -d / 2 + 2.42, 0.8, 1.9, 0.08, '#8a6242'); } }
    else hall(k, lv, 0, -d / 2 + 1.9, w - 1, 3, { accent: s.accent, tone: s.tone, h: 3.2 });
    if (lv >= 2) { const x = w / 2 - 1.5; k.box(x + 0.4, 0.2, pz, 0.5, 4, 1.3, '#f1efe9').box(x - 0.3, 2.2, pz, 2, 0.16, 1.1, '#f1efe9').box(x - 0.3, 4.2, pz, 2.2, 0.16, 1.2, '#f1efe9').rod([x + 0.75, 0.2, pz - 0.7], [x + 0.75, 4.2, pz - 0.7], 0.05, '#a7afb0'); }
    if (lv >= 5) { for (let i = 0; i <= 4; i++) { const x = -w / 2 + 1 + i * ((w - 2) / 4); k.rod([x, 0.2, d / 2 - 0.5], [x, 5.2, d / 2 - 0.8], 0.09, '#ffffff'); } }
    const L = (i: number): Spot => ({ x: 0, z: pz - pd / 2 + (pd * (i + 0.5)) / 5, ry: Math.PI / 2, pose: 'swim', path: 'lane', y: 0.3 });
    return [L(2), L(1), L(3), { x: -pw / 2 - 1.3, z: pz + 1.5, ry: 1.2, pose: 'stretch', y: 0.22 }, L(0), L(4)];
  },
  combat(k, lv, w, d, s) {
    hall(k, lv, 0, -2.2, w - 1.2, d - 6.2, { accent: s.accent, tone: s.tone, wall: lv === 1 ? '#e6d9bd' : undefined, h: 3.2 });
    k.box(0, 0, d / 2 - 2.6, w - 1.2, 0.14, 4.6, lv < 3 ? '#c9b48f' : '#cdd2d2');
    // boxing ring
    const x = -4.6, z = d / 2 - 2.6; k.box(x, 0.1, z, 4, 0.55, 4, s.accent).box(x, 0.65, z, 3.8, 0.06, 3.8, '#ece5d4'); for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod([x + a * 1.8, 0.6, z + b * 1.8], [x + a * 1.8, 1.95, z + b * 1.8], 0.08, a * b > 0 ? s.trim : '#f4f6f0'); for (const h of [1.05, 1.4, 1.75]) for (const a of [-1, 1]) k.rod([x - 1.8, h, z + a * 1.8], [x + 1.8, h, z + a * 1.8], 0.035, '#f4f6f0').rod([x + a * 1.8, h, z - 1.8], [x + a * 1.8, h, z + 1.8], 0.035, '#f4f6f0');
    // fencing piste
    k.box(3.4, 0.1, d / 2 - 3.6, 8.4, 0.08, 1.4, lv < 3 ? '#8a6242' : '#55606a').box(3.4, 0.11, d / 2 - 3.6, 0.1, 0.08, 1.4, '#fff').box(1.6, 0.11, d / 2 - 3.6, 0.08, 0.08, 1.4, '#fff').box(5.2, 0.11, d / 2 - 3.6, 0.08, 0.08, 1.4, '#fff');
    k.box(4.6, 0.1, d / 2 - 1.4, 3.8, 0.09, 2, '#d9b64a').box(4.6, 0.11, d / 2 - 1.4, 3, 0.09, 1.3, '#4f8a62');
    return [{ x: 2.3, z: d / 2 - 3.6, ry: Math.PI / 2, pose: 'fence', y: 0.18, pair: true, sport: 'fencing' }, { x: x - 0.5, z, ry: Math.PI / 2, pose: 'box', y: 0.71, pair: true, sport: 'boxing' }, { x: 4, z: d / 2 - 1.4, ry: Math.PI / 2, pose: 'judo', y: 0.2, pair: true, sport: 'judo' }, { x: 6.8, z: d / 2 - 1.2, ry: -0.8, pose: 'stretch', y: 0.14 }];
  },
  tennis(k, lv, w, d, s) {
    const c = ['', '#7bb055', '#c4643f', '#bf5d3a', '#3f8a5a', '#2f6fae'][lv], out = ['', '#6fa04f', '#a8553a', '#4f8a55', '#2f6f4a', '#2f7f5c'][lv];
    k.box(0, 0, 0, w - 0.8, 0.12, d - 0.8, out);
    for (const x of [-4.2, 4.2]) {
      k.box(x, 0.02, 0, 6.2, 0.12, d - 2.2, c); const L = '#ffffff', y = 0.03, D = d - 2.6;
      for (const e of [-1, 1]) k.box(x + e * 2.9, y, 0, 0.08, 0.12, D, L).box(x + e * 2.2, y, 0, 0.07, 0.12, D, L).box(x, y, (e * D) / 2, 5.88, 0.12, 0.1, L).box(x, y, e * D * 0.27, 4.4, 0.12, 0.07, L);
      k.box(x, y, 0, 0.07, 0.12, D * 0.54, L).box(x, 0.12, 0, 6.4, 0.78, 0.04, '#eef1ee').box(x, 0.86, 0, 6.4, 0.08, 0.07, '#ffffff'); for (const e of [-1, 1]) k.cyl(x + e * 3.2, 0, 0, 0.06, 1, '#5a4a3a');
    }
    k.box(0, 0.1, 0, 0.7, 1.5, 0.6, lv < 4 ? '#8a6242' : '#e9eef0').box(0, 1.6, -0.25, 0.7, 0.7, 0.1, lv < 4 ? '#8a6242' : '#e9eef0');
    for (const e of [-1, 1]) for (let i = 0; i <= 8; i++) k.rod([-w / 2 + 0.5 + ((w - 1) * i) / 8, 0, e * (d / 2 - 0.5)], [-w / 2 + 0.5 + ((w - 1) * i) / 8, lv < 2 ? 1 : 2.4, e * (d / 2 - 0.5)], 0.04, lv < 3 ? '#e9e2d2' : '#2f4a42');
    for (const e of [-1, 1]) k.box(0, lv < 2 ? 0.9 : 1.5, e * (d / 2 - 0.5), w - 1, lv < 2 ? 0.06 : 0.85, 0.03, lv < 2 ? '#e9e2d2' : lv < 4 ? '#2d5c48' : s.accent);
    return [{ x: -4.2, z: 3.6, ry: Math.PI, pose: 'swing', y: 0.14, pair: false }, { x: 4.2, z: -3.4, ry: 0, pose: 'swing', y: 0.14 }, { x: -4.2, z: -3.8, ry: 0, pose: 'swing', y: 0.14 }, { x: 4.2, z: 3.8, ry: Math.PI, pose: 'swing', y: 0.14 }];
  },
  range(k, lv, w, d, s) {
    k.box(0, 0, 0, w - 0.8, 0.1, d - 0.8, '#7bab55'); for (let i = 0; i < 3; i++) k.box(-3.4 + i * 3.4, 0.02, -1, 2.2, 0.1, d - 6, '#86b65e');
    k.raw(surface(24, 6, (u, v, o) => o.set((0.5 - u) * (w - 0.8), Math.sin(v * Math.PI) * 2.3 * (0.86 + 0.14 * Math.sin(u * 9)), -d / 2 + 2.6 - v * 2.3), () => col('#6c9a4c'), false));
    for (let i = 0; i < 3; i++) { const x = -3.4 + i * 3.4, z = -d / 2 + 3.4; k.rod([x - 0.5, 0, z + 0.2], [x, 1.9, z], 0.05, '#8a6242').rod([x + 0.5, 0, z + 0.2], [x, 1.9, z], 0.05, '#8a6242').rod([x, 0, z - 0.7], [x, 1.9, z], 0.05, '#8a6242'); ['#f4f6f0', '#2b2f33', '#3a86b8', '#cf3f35', '#efc53f'].forEach((c, j) => k.add(new THREE.CylinderGeometry(0.75 - j * 0.15, 0.75 - j * 0.15, 0.1 + j * 0.02, 22).rotateX(Math.PI / 2 - 0.1).translate(x, 1.25, z + 0.12), c)); }
    const z = d / 2 - 2.6; k.box(0, 0.05, z, w - 1.4, 0.12, 3.6, lv < 3 ? '#b98f62' : '#cfcfca');
    for (const x of [-w / 2 + 1, 0, w / 2 - 1]) for (const e of [-1, 1]) k.rod([x, 0, z + e * 1.6], [x, 2.7, z + e * 1.6], 0.08, lv < 3 ? '#8a6242' : '#eef1ee');
    if (lv < 3) k.gable(0, 2.7, z, w - 1.4, 1, 3.4, s.tone ?? '#a9523a', shade(s.tone ?? '#a9523a', -0.06), 0.3); else if (lv < 5) k.box(0, 2.7, z, w - 0.8, 0.3, 4.2, '#eef1ee').box(0, 2.75, z + 2.1, w - 0.8, 0.5, 0.1, s.accent); else k.wave(0, 2.8, z, w - 0.6, 4.4, 0.6, '#fbfbf8', '#c79a63');
    return [{ x: -3.4, z: z - 1, ry: Math.PI, pose: 'aim', y: 0.17, sport: 'shooting' }, { x: 0, z: z - 1, ry: Math.PI, pose: 'bow', y: 0.17, sport: 'archery' }, { x: 3.4, z: z - 1, ry: Math.PI, pose: 'aim', y: 0.17 }];
  },
  boathouse(k, lv, w, d, s) {
    hall(k, lv, 0, 1.2, w - 2, d - 5, { accent: s.accent, tone: s.tone, wall: lv === 1 ? '#dfe6dc' : undefined, roof: '#4f7363', h: 3.2 });
    k.box(-3, 0, -d / 2 + 0.6, 4, 0.16, 4, '#a9784d').box(4, 0.1, -d / 2 - 2.6, 1.8, 0.14, 7.6, '#b98f62'); for (let i = 0; i < 3; i++) for (const e of [-1, 1]) k.rod([4 + e * 0.85, -0.6, -d / 2 + 0.4 - i * 2.8], [4 + e * 0.85, 0.55, -d / 2 + 0.4 - i * 2.8], 0.09, '#7a5a3c');
    for (let i = 0; i < 3; i++) { const g = new THREE.SphereGeometry(0.28, 12, 8); g.scale(10, 0.8, 1); g.translate(-3.4, 0.75 + i * 0.62, d / 2 - 0.9); k.add(g, [s.accent, '#f4f0e4', s.trim][i]); } for (const x of [-5.2, -1.6]) k.box(x, 0, d / 2 - 0.9, 0.12, 2.3, 0.8, '#7a5a3c');
    return [{ x: 0, z: -d / 2 - 6.5, ry: Math.PI / 2, pose: 'row', path: 'boat', y: 0 }, { x: 0, z: -d / 2 - 6.5, ry: Math.PI / 2, pose: 'row', path: 'boat', y: 0 }, { x: 4, z: -d / 2 - 1, ry: 3, pose: 'stretch', y: 0.24 }];
  },
  velodrome(k, lv, w, d, s) {
    const wood = ['', '#b8916a', '#c4a57c', '#b9b4a6', '#c99a62', '#d8a868'][lv], sx = 7, r0 = 3.6, r1 = 6.9;
    k.box(0, 0, 0, w - 1.4, 0.06, d - 1.4, '#b9b2a2');
    for (let i = 0; i < 4; i++) k.box(-sx + 1.75 + i * 3.5, 0.02, 0, 3.5, 0.1, r0 * 2, i % 2 ? '#7bb055' : '#70a44d'); for (const e of [-1, 1]) k.add(new THREE.CylinderGeometry(r0, r0, 0.1, 32, 1, false, e > 0 ? 0 : Math.PI, Math.PI).translate(e * sx, 0.07, 0), '#74a950');
    const bank = (u: number, v: number, o: THREE.Vector3) => { const [x, z] = ovalAt(u, sx, r0 + (r1 - r0) * v), t = Math.max(0, Math.min(1, (Math.abs(x) - 3) / 6)); o.set(x, 0.14 + v * v * (0.6 + t * 1.5), z); };
    k.raw(surface(120, 10, bank, (_p, u, v) => col(v > 0.09 && v < 0.19 ? '#2b2f33' : v > 0.29 && v < 0.39 ? '#c4452f' : v < 0.1 ? '#5aa9cf' : Math.floor(u * 60) % 2 ? wood : shade(wood, -0.03))));
    k.raw(surface(120, 1, (u, v, o) => { bank(u, 1, o); o.y = v < 0.5 ? o.y + 0.75 : 0; }, () => col('#e9e4d6')));
    k.raw(surface(120, 1, (u, v, o) => { bank(u, 1, o); o.y = v < 0.5 ? 0 : o.y + 0.75; }, () => col(s.accent)));
    if (lv >= 4) { for (let i = 0; i <= 5; i++) { const x = -w / 2 + 2 + ((w - 4) * i) / 5; k.rod([x, 0, -d / 2 + 0.8], [x, 5.5, -d / 2 + 1.4], 0.12, '#fff').rod([x, 5.5, -d / 2 + 1.4], [x, 6.3, -d / 2 + 5], 0.08, '#fff'); } k.wave(0, 5.8, -d / 2 + 3.2, w - 2, 5, 0.8, '#fbfbf8', '#c79a63'); }
    else k.box(0, 0, -d / 2 + 0.9, 6, 3.2, 1.3, lv === 1 ? '#c98a62' : '#eadfc6').box(0, 3.2, -d / 2 + 1.2, 6.8, 0.2, 2.4, s.tone ?? '#a9523a').windows(0, 1.5, -d / 2 + 1.55, 5.6, 4, 0.9, 1.1, '#f7f1e4');
    return [0, 1, 2, 3].map((i) => ({ x: 0, z: 0, ry: 0, pose: 'cycle' as Pose, path: 'bank' as const, y: 0.2 + i * 0 }));
  },
  gymhall(k, lv, w, d, s) {
    hall(k, lv, 0, -2, w - 1.2, d - 5.8, { accent: s.accent, tone: s.tone, h: 3.4 });
    const z = d / 2 - 2.5; k.box(0, 0, z, w - 1.4, 0.16, 4.4, lv < 3 ? '#caa46f' : '#3f78ad');
    for (const e of [-1, 1]) k.rod([-5.6 + e * 1.4, 0.1, z], [-5.6 + e * 1.4, 4, z], 0.07, '#d9dcdc'); k.rod([-7, 4, z], [-4.2, 4, z], 0.07, '#d9dcdc'); for (const e of [-0.26, 0.26]) k.rod([-5.6 + e, 4, z], [-5.6 + e, 2.65, z], 0.02, '#e9e2d2').add(new THREE.TorusGeometry(0.11, 0.025, 6, 14).translate(-5.6 + e, 2.55, z), '#a9784d');
    k.box(0, 0.7, z, 1.8, 0.5, 0.5, '#a9784d').rod([-0.7, 0.1, z], [-0.7, 0.7, z], 0.05, '#888').rod([0.7, 0.1, z], [0.7, 0.7, z], 0.05, '#888');
    for (const e of [-0.24, 0.24]) k.rod([4.2, 1.7, z + e], [7, 1.7, z + e], 0.045, '#d9b98a').rod([4.6, 0.1, z + e], [4.6, 1.7, z + e], 0.04, '#99a').rod([6.6, 0.1, z + e], [6.6, 1.7, z + e], 0.04, '#99a');
    return [{ x: -5.6, z, ry: 0, pose: 'rings', y: 0.75 }, { x: 2.4, z: z + 0.6, ry: 0, pose: 'handstand', y: 0.16 }, { x: -2.4, z: z + 0.8, ry: 0.4, pose: 'stretch', y: 0.16 }];
  },
  stables(k, lv, w, d, s) {
    hall(k, lv, 0, -d / 2 + 2.9, w - 2, 4.2, { accent: s.accent, tone: s.tone, wall: lv === 1 ? '#efe6d2' : undefined, roof: '#7c4a34', h: 3 });
    const z = 2.6; k.box(0, 0, z, w - 2, 0.08, d - 7.6, '#d3b98a').fence(-w / 2 + 1, -2.6 + 0.8, w / 2 - 1, -1.8, '#fbf7ec').fence(-w / 2 + 1, d / 2 - 0.8, w / 2 - 1, d / 2 - 0.8, '#fbf7ec').fence(-w / 2 + 1, -1.8, -w / 2 + 1, d / 2 - 0.8, '#fbf7ec').fence(w / 2 - 1, -1.8, w / 2 - 1, d / 2 - 0.8, '#fbf7ec');
    for (const [x, zz, a] of [[-5, 1, 0], [4.5, 4.6, 0], [0, 5.2, 0.6]] as const) { const q = new Kit(); for (const e of [-1, 1]) q.box(e * 1.5, 0, 0, 0.3, 1.4, 0.5, '#f4f6f0'); for (let i = 0; i < 3; i++) q.rod([-1.4, 0.35 + i * 0.32, 0], [1.4, 0.35 + i * 0.32, 0], 0.06, i % 2 ? '#f4f6f0' : s.accent); for (const g of q.solid) { g.rotateY(a + Math.PI / 2); g.translate(x, 0, zz); } k.solid.push(...q.solid); }
    k.cyl(-w / 2 + 3, 0, d / 2 - 2.6, 0.7, 0.8, '#d9bf6a', 0.7, 14).cyl(-w / 2 + 4.4, 0, d / 2 - 2.2, 0.6, 0.7, '#cfb35c', 0.6, 14);
    return [{ x: 0, z, ry: 0, pose: 'ride', path: 'paddock', y: 0.08 }, { x: 0, z, ry: 0, pose: 'ride', path: 'paddock', y: 0.08 }];
  },
  pitch(k, lv, w, d, s) {
    const pd = d - 3.4, z = 1; for (let i = 0; i < 10; i++) k.box(-(w - 1.6) / 2 + (w - 1.6) * ((i + 0.5) / 10), 0, z, (w - 1.6) / 10, 0.1, pd + 0.6, i % 2 ? '#7bb055' : '#6da34a');
    const L = '#f8f9f4', y = 0.02, W = w - 3; for (const e of [-1, 1]) k.box(0, y, z + (e * pd) / 2, W, 0.1, 0.1, L).box((e * W) / 2, y, z, 0.1, 0.1, pd, L).box(e * (W / 2 - 3.4), y, z, 0.1, 0.1, 7.6, L).box(e * (W / 2 - 1.7), y, z + 3.8, 3.4, 0.1, 0.1, L).box(e * (W / 2 - 1.7), y, z - 3.8, 3.4, 0.1, 0.1, L);
    k.box(0, y, z, 0.1, 0.1, pd, L).add(new THREE.RingGeometry(1.9, 2, 40).rotateX(-Math.PI / 2).translate(0, 0.125, z), L);
    for (const e of [-1, 1]) { const x = (e * W) / 2; k.rod([x, 0, z - 1.7], [x, 1.7, z - 1.7], 0.06, '#fff').rod([x, 0, z + 1.7], [x, 1.7, z + 1.7], 0.06, '#fff').rod([x, 1.7, z - 1.7], [x, 1.7, z + 1.7], 0.06, '#fff'); for (let i = 0; i <= 7; i++) k.rod([x, 1.7, z - 1.7 + i * 0.485], [x + e * 0.9, 0.05, z - 1.7 + i * 0.485], 0.012, '#eef1ee', 4); }
    stand(k, 0, -d / 2 + 2, [0, 9, 13, 18, 22, 24][lv], 3, lv, s);
    if (lv >= 3) for (const x of [-w / 2 + 0.8, w / 2 - 0.8]) lights(k, x, -d / 2 + 0.9, 8, Math.atan2(-x, 6));
    return [{ x: -3, z: z + 1, ry: Math.PI / 2, pose: 'kick', y: 0.1 }, { x: 2.4, z: z - 2, ry: -1.3, pose: 'jog', y: 0.1 }, { x: 5, z: z + 2.6, ry: -2, pose: 'kick', y: 0.1 }];
  },
  wall(k, _lv, w, _d, s) {
    k.box(0, 0, 1.4, w - 1, 0.24, 7.4, '#3c4650'); const cols = ['#e0632f', '#2c6fb0', '#e0aa2c', '#4d9a4a', '#c0569a'];
    k.box(-2.7, 0, -2.8, 5, 8, 1.6, '#e9e4d8').box(2.7, 0, -2.8, 5, 6.2, 2.2, '#cfd6d8').box(0, 7.9, -2.8, 11, 0.3, 3, s.accent); const r = rng(77);
    for (let i = 0; i < 74; i++) { const left = i % 2 === 0, x = (left ? -5 : 0.4) + r() * 4.6, y = 0.5 + r() * (left ? 7 : 5.4); k.ball(x, y, left ? -1.98 : -1.68, 0.09 + r() * 0.13, cols[Math.floor(r() * 5)], 0.8, 7); }
    k.box(1.6, 2.4, -1.4, 2, 1.4, 1, '#2c6fb0').box(3.8, 3.8, -1.3, 1.5, 1.1, 0.9, '#e0aa2c');
    return [{ x: -3.4, z: -1.72, ry: Math.PI, pose: 'climb', y: 2.4 }, { x: -1.4, z: -1.72, ry: Math.PI, pose: 'climb', y: 4.2 }, { x: 2.6, z: 2, ry: Math.PI, pose: 'stretch', y: 0.24 }];
  },
  // ---------- annexes: open-air places that belong to a venue ----------
  throws(k, lv, w, d, s) { void lv;
    const T = s.tone ?? '#d4572f'; k.box(0, 0, 0, w - 0.8, 0.1, d - 0.8, '#74a950'); for (let i = 0; i < 5; i++) k.box(-w / 2 + 1.5 + i * 2.25, 0.01, 0, 1.1, 0.1, d - 0.9, '#7fb558');
    const cx = -w / 2 + 2.6, cz = d / 2 - 2.8; k.as('pave').cyl(cx, 0.02, cz, 1.9, 0.12, '#cfc6b4', 1.9, 28).as('none').cyl(cx, 0.05, cz, 1.25, 0.12, '#e6e0d2', 1.25, 28);
    for (let i = 0; i < 7; i++) { const a = Math.PI * 0.42 + (i / 6) * Math.PI * 1.32, x = cx + Math.cos(a) * 2.2, z = cz + Math.sin(a) * 2.2; k.rod([x, 0, z], [x, 3.4, z], 0.07, '#f3ecdd', 8); if (i) { const b = Math.PI * 0.42 + ((i - 1) / 6) * Math.PI * 1.32, X = cx + Math.cos(b) * 2.2, Z = cz + Math.sin(b) * 2.2; for (const h of [0.5, 1.1, 1.7, 2.3, 2.9, 3.35]) k.rod([x, h, z], [X, h, Z], 0.022, '#e9e2d2', 5); for (let j = 1; j < 4; j++) k.rod([x + ((X - x) * j) / 4, 0.1, z + ((Z - z) * j) / 4], [x + ((X - x) * j) / 4, 3.35, z + ((Z - z) * j) / 4], 0.022, '#e9e2d2', 5); } }
    for (const e of [-0.34, 0.34]) { const a = -Math.PI / 4 + e; k.rod([cx + Math.cos(a) * 1.4, 0.13, cz + Math.sin(a) * 1.4], [cx + Math.cos(a) * 9.6, 0.13, cz + Math.sin(a) * 9.6], 0.05, '#ffffff', 5); }
    for (let i = 1; i < 4; i++) { const R = 3 + i * 2; for (let j = 0; j < 8; j++) { const p = -Math.PI / 4 - 0.34 + (j / 8) * 0.68, q = p + 0.085; k.rod([cx + Math.cos(p) * R, 0.13, cz + Math.sin(p) * R], [cx + Math.cos(q) * R, 0.13, cz + Math.sin(q) * R], 0.04, '#ffffff', 5); } const a = -Math.PI / 4 + 0.42; k.box(cx + Math.cos(a) * R, 0.1, cz + Math.sin(a) * R, 0.7, 0.5, 0.1, T, -0.6); }
    k.box(-w / 2 + 2.4, 0, -d / 2 + 1.9, 3, 1.9, 2, '#e9dcc0').gable(-w / 2 + 2.4, 1.9, -d / 2 + 1.9, 3, 1, 2, T, shade(T, -0.08), 0.3).box(-w / 2 + 2.4, 0.05, -d / 2 + 2.93, 0.9, 1.5, 0.08, '#8a6242');
    k.box(w / 2 - 1.5, 0, d / 2 - 1.4, 1.5, 0.75, 0.4, '#a9784d'); for (let i = 0; i < 4; i++) k.add(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 16).rotateX(Math.PI / 2 - 0.3).translate(w / 2 - 2 + i * 0.34, 0.95, d / 2 - 1.4), i % 2 ? '#2d3136' : '#c9a13c'); k.plant('bush', w / 2 - 1.2, 0, -d / 2 + 1.2, 0.7).plant('bloom', -w / 2 + 4.7, 0, -d / 2 + 1.4, 0.8);
    return [{ x: cx, z: cz, ry: Math.PI * 0.75, pose: 'discus', y: 0.17 }, { x: w / 2 - 3, z: d / 2 - 2.6, ry: Math.PI * 0.9, pose: 'throw', y: 0.1 }, { x: 0.5, z: d / 2 - 1.6, ry: 2.4, pose: 'stretch', y: 0.1 }];
  },
  jumps(k, _lv, w, d, s) {
    const T = s.tone ?? '#d4572f', c = '#c4603f'; k.box(0, 0, 0, w - 0.6, 0.1, d - 0.6, '#74a950').box(-3.2, 0.02, 1.1, 9.6, 0.12, 1.3, c); for (const e of [-1, 1]) k.box(-3.2, 0.025, 1.1 + e * 0.6, 9.6, 0.125, 0.07, '#fff');
    k.box(0.9, 0.03, 1.1, 0.24, 0.13, 1.3, '#fff').box(3.7, 0.0, 1.1, 5, 0.2, 2.5, '#f1ead9').box(3.7, 0.05, 1.1, 4.6, 0.19, 2.1, '#ecd9a6'); for (let i = 0; i < 6; i++) k.box(1.9 + i * 0.75, 0.1, 1.1 + ((i % 3) - 1) * 0.45, 0.4, 0.17, 0.5, '#e2cb92', i);
    k.box(5.6, 0.06, -1.5, 3, 0.75, 1.9, T).box(5.6, 0.78, -1.5, 2.9, 0.1, 1.8, shade(T, 0.12)); for (const e of [-1, 1]) k.rod([3.9, 0, -1.5 + e * 1.15], [3.9, 3.1, -1.5 + e * 1.15], 0.06, '#f4f6f0'); k.rod([3.9, 2, -2.6], [3.9, 2, -0.4], 0.04, '#e0aa2c'); k.box(-0.5, 0.02, -1.5, 7.6, 0.12, 1.1, c);
    k.box(-w / 2 + 1.7, 0, -1.6, 2, 0.45, 0.6, '#a9784d').box(-w / 2 + 1.7, 0.45, -1.86, 2, 0.5, 0.08, '#a9784d').planter(-5, -2.2, 1.8, '#c98a62').flag(w / 2 - 0.7, 2.3, 3.6, s.accent, s.trim);
    return [{ x: -0.6, z: 1.1, ry: Math.PI / 2, pose: 'leap', path: 'lane', y: 0.14 }, { x: 1.4, z: -1.5, ry: Math.PI / 2, pose: 'jog', y: 0.14 }, { x: -5.4, z: -1, ry: 0.4, pose: 'stretch', y: 0.1 }];
  },
  straight(k, _lv, w, d, s) {
    const T = s.tone ?? '#d4572f', L = w - 2; k.box(0, 0, 0, w - 0.6, 0.1, d - 0.6, '#74a950').box(0, 0.02, 0.9, L, 0.13, 3.3, '#c4502f'); for (let i = 0; i < 5; i++) k.box(0, 0.03, -0.72 + i * 0.81, L, 0.13, 0.07, '#fff'); k.box(-L / 2 + 1.4, 0.035, 0.9, 0.12, 0.13, 3.2, '#fff').box(L / 2 - 1.6, 0.035, 0.9, 0.2, 0.13, 3.2, '#fff');
    for (let i = 0; i < 4; i++) k.box(-L / 2 + 0.9, 0.1, -0.32 + i * 0.81, 0.5, 0.24, 0.3, '#2d3136'); for (let i = 0; i < 4; i++) { const x = -4.5 + i * 3.6; for (const e of [-1, 1]) k.rod([x, 0.14, 2.12 + e * 0.32], [x, 0.98, 2.12 + e * 0.32], 0.035, '#f4f6f0'); k.box(x, 0.92, 2.12, 0.07, 0.16, 0.74, i % 2 ? T : '#ffffff'); }
    for (const e of [-1, 1]) k.rod([L / 2 - 1.6, 0, 0.9 + e * 1.8], [L / 2 - 1.6, 3.6, 0.9 + e * 1.8], 0.09, '#f4f6f0'); k.box(L / 2 - 1.6, 3, 0.9, 0.18, 0.75, 3.7, T).box(L / 2 - 1.6, 3.2, 0.9, 0.24, 0.32, 2.6, '#fff');
    for (let i = 0; i < 3; i++) { const x = -7 + i * 6; k.box(x, 0, -2, 4.6, 0.4, 0.55, '#cfa377').box(x, 0, -2.45, 4.6, 0.75, 0.4, '#b98f62'); } k.awning(0, 2.7, -2.62, 5.4, T, '#fff', 1.4); for (const e of [-1, 1]) k.rod([e * 2.6, 0, -1.4], [e * 2.6, 2.3, -1.4], 0.06, '#f3ecdd').rod([e * 2.6, 0, -2.6], [e * 2.6, 2.75, -2.6], 0.06, '#f3ecdd');
    const R = (i: number): Spot => ({ x: 0, z: -0.32 + i * 0.81, ry: Math.PI / 2, pose: 'sprint', path: 'lane', y: 0.15 }); return [R(1), R(0), { x: -L / 2 + 1.6, z: 1.3, ry: Math.PI / 2, pose: 'crouch', y: 0.15 }, { x: 5, z: -1.4, ry: 0.2, pose: 'stretch', y: 0.1 }];
  },
  lanes(k, _lv, w, _d, s) {
    const T = s.tone ?? '#1b9ad1', pw = w - 3, pd = 3, z = 0.9; k.box(0, 0, 0, w - 0.6, 0.2, 5.4, '#e6dcc6').box(0, 0.1, z, pw + 0.7, 0.24, pd + 0.7, '#ffffff').box(0, 0.14, z, pw, 0.22, pd, '#3d9cc0'); for (let i = 0; i < 3; i++) k.box(0, 0.15, z - 1 + i, pw - 1.2, 0.222, 0.12, '#23688c'); k.water_(0, 0.42, z, pw, pd, '#5cc0dd');
    for (let i = 1; i < 3; i++) for (let j = 0; j < pw / 0.5; j++) k.box(-pw / 2 + 0.25 + j * 0.5, 0.41, z - pd / 2 + i, 0.36, 0.1, 0.1, j % 4 < 2 ? s.accent : '#fff'); for (let i = 0; i < 3; i++) k.box(-pw / 2 - 0.75, 0.2, z - 1 + i, 0.6, 0.45, 0.6, T);
    for (let i = 0; i < 5; i++) { const x = -5 + i * 2.5; k.box(x, 0.2, -2, 1.9, 2.1, 1.1, i % 2 ? '#fff' : T).gable(x, 2.3, -2, 1.9, 0.7, 1.1, i % 2 ? T : '#f3ecdd', shade(T, -0.08), 0.12, 'z', i % 2 ? '#fff' : T).box(x, 0.2, -1.42, 0.75, 1.6, 0.06, '#8a6242'); } k.planter(w / 2 - 1.5, -1.8, 1.4, '#c98a62', 0.2);
    const L = (i: number): Spot => ({ x: 0, z: z - 1 + i, ry: Math.PI / 2, pose: 'swim', path: 'lane', y: 0.38 }); return [L(1), L(0), L(2), { x: -w / 2 + 1.2, z: -1, ry: 0.6, pose: 'stretch', y: 0.2 }];
  },
  piste(k, _lv, w, d, s) {
    const T = s.tone ?? '#c22f55'; k.as('pave').box(0, 0, 0, w - 0.7, 0.14, d - 0.7, '#d9ccb0').as(); for (const [z, c] of [[1.4, '#55606a'], [-0.5, '#8a6242']] as const) { k.box(0, 0.08, z, 9.2, 0.1, 1.35, c); for (const x of [-2, 0, 2, -4.5, 4.5]) k.box(x, 0.09, z, 0.08, 0.1, 1.35, '#fff'); }
    k.box(0, 0.1, -2.35, w - 1.6, 2.5, 0.2, '#efe4cb').box(0, 2.6, -2.35, w - 1.2, 0.18, 0.5, T); for (let i = 0; i < 4; i++) { const x = -3.9 + i * 2.6; k.as('none').add(new THREE.CylinderGeometry(0.52, 0.52, 0.08, 24).rotateX(Math.PI / 2).translate(x, 1.65, -2.2), i % 2 ? T : '#d8b24a'); for (const e of [-1, 1]) k.rod([x - e * 0.6, 1, -2.12], [x + e * 0.6, 2.3, -2.12], 0.03, '#eef2f3', 5); k.as(); }
    for (const e of [-1, 1]) k.planter(e * (w / 2 - 1), 2.1, 1, '#c98a62', 0.1).lantern(e * (w / 2 - 0.9), 2.1, -2.1); return [{ x: 0, z: 1.4, ry: Math.PI / 2, pose: 'fence', y: 0.18, pair: true, sport: 'fencing' }, { x: 0, z: -0.5, ry: Math.PI / 2, pose: 'fence', y: 0.18, pair: true, sport: 'fencing' }];
  },
  ring(k, _lv, w, d, s) {
    const T = s.tone ?? '#c22f55', x = -2.7; k.as('pave').box(0, 0, 0, w - 0.7, 0.14, d - 0.7, '#cfc2a6').as().box(x, 0.1, 0, 4.4, 0.6, 4.4, T).box(x, 0.7, 0, 4.2, 0.06, 4.2, '#ece5d4'); for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod([x + a * 1.95, 0.65, b * 1.95], [x + a * 1.95, 2.05, b * 1.95], 0.09, a * b > 0 ? '#c4452f' : '#2f5f9e'); for (const h of [1.1, 1.5, 1.9]) for (const a of [-1, 1]) k.rod([x - 1.95, h, a * 1.95], [x + 1.95, h, a * 1.95], 0.04, '#f4f6f0').rod([x + a * 1.95, h, -1.95], [x + a * 1.95, h, 1.95], 0.04, '#f4f6f0');
    k.rod([0.7, 0, -1.9], [0.7, 3.1, -1.9], 0.1, '#7a5a3c').rod([5.1, 0, -1.9], [5.1, 3.1, -1.9], 0.1, '#7a5a3c').rod([0.5, 3.1, -1.9], [5.3, 3.1, -1.9], 0.1, '#7a5a3c'); for (let i = 0; i < 3; i++) { const q = 1.6 + i * 1.3; k.rod([q, 3.1, -1.9], [q, 2.5, -1.9], 0.03, '#444').cyl(q, 1.1, -1.9, 0.3, 1.4, i % 2 ? T : '#6b4530', 0.3, 16); } k.box(3.4, 0.14, 1.9, 2.6, 0.4, 0.5, '#a9784d').cyl(5, 0.14, 1.8, 0.26, 0.5, '#8d9290', 0.3, 14);
    return [{ x: x - 0.5, z: 0, ry: Math.PI / 2, pose: 'box', y: 0.77, pair: true, sport: 'boxing' }, { x: 1.6, z: -1.1, ry: Math.PI, pose: 'box', y: 0.14, sport: 'boxing' }, { x: 4.2, z: -1.1, ry: Math.PI, pose: 'box', y: 0.14, sport: 'boxing' }];
  },
  mats(k, _lv, w, d, s) {
    const T = s.tone ?? '#7b4bb3'; k.box(0, 0, 0, w - 0.7, 0.2, d - 0.7, '#b98f62'); for (const [x, c] of [[-2.7, '#d9b64a'], [2.7, '#cf5f43']] as const) k.box(x, 0.12, 0.4, 4.5, 0.16, 3.7, c).as('none').cyl(x, 0.14, 0.4, 1.6, 0.15, '#f1ead6', 1.6, 32).cyl(x, 0.145, 0.4, 1.35, 0.15, c === '#d9b64a' ? '#4f8a62' : '#3f6fa8', 1.35, 32).as();
    for (const e of [-1, 0, 1]) for (const z of [-2.1, 2.4]) k.rod([e * 5.2, 0, z], [e * 5.2, 3.3, z], 0.09, '#f3ecdd'); k.gable(0, 3.3, -1.75, 10.8, 0.7, 1.5, T, shade(T, -0.08), 0.35); for (const z of [2.4]) k.rod([-5.2, 3.3, z], [5.2, 3.3, z], 0.07, '#f3ecdd'); for (let i = 0; i < 9; i++) k.add(new THREE.ConeGeometry(0.22, 0.5, 3).rotateX(Math.PI).translate(-4.8 + i * 1.2, 3.02, 2.4), [T, '#ffffff', s.accent][i % 3]);
    return [{ x: -2.7, z: 0.4, ry: Math.PI / 2, pose: 'grapple', y: 0.29, pair: true, sport: 'wrestling' }, { x: 2.7, z: 0.4, ry: Math.PI / 2, pose: 'judo', y: 0.29, pair: true, sport: 'judo' }, { x: 2.7, z: 1.2, ry: 2, pose: 'push', y: 0.29, sport: 'wrestling' }];
  },
  stand(k, lv, w, d, s) {
    k.as('pave').box(0, 0, 0, w - 0.7, 0.1, d - 0.7, '#d9ccb0').as(); stand(k, 0, d / 2 - 1.9, w - 3.4, 4, Math.max(1, lv), s); for (const e of [-1, 1]) { k.flag(e * (w / 2 - 0.9), 1.4, 5.4, s.accent, s.trim); k.box(e * (w / 2 - 1.1), 0, -1.2, 1.3, 2.1, 1.3, s.tone ?? '#ab8427').box(e * (w / 2 - 1.1), 1, -0.5, 0.9, 0.7, 0.1, '#2f3a36').hip(e * (w / 2 - 1.1), 2.1, -1.2, 1.3, 0.8, 1.3, '#f3ecdd', '#d9ccb0', 0.25); }
    return [];
  },
  academy(k, lv, w, d, s) {
    hall(k, lv, 0, -1.8, w - 1.6, d - 6, { accent: s.accent, tone: s.tone, wall: lv === 1 ? '#c98262' : undefined, h: 3.6, floors: lv > 2 ? 2 : 1, tower: lv < 4 });
    k.box(-4.4, 0, d / 2 - 2.6, 6, 0.1, 3.4, '#74a950').rod([-6.8, 0, d / 2 - 1.6], [-6.8, 2, d / 2 - 1.6], 0.07, '#fff').rod([-6.8, 0, d / 2 - 3.6], [-6.8, 2, d / 2 - 3.6], 0.07, '#fff').rod([-6.8, 2, d / 2 - 1.6], [-6.8, 2, d / 2 - 3.6], 0.07, '#fff').ball(-3.6, 0.32, d / 2 - 2.4, 0.24, '#fff');
    for (const x of [2.6, 5.4]) k.box(x, 0, d / 2 - 1.7, 2, 0.42, 0.5, '#a9784d').box(x, 0.42, d / 2 - 1.95, 2, 0.45, 0.08, '#a9784d'); k.box(4, 0, d / 2 - 3.2, 2.2, 1.7, 0.1, '#6a4a30').box(4, 0.55, d / 2 - 3.12, 1.95, 1.05, 0.06, '#23493c').box(3.7, 1, d / 2 - 3.06, 0.9, 0.07, 0.03, '#fff').box(4.1, 0.8, d / 2 - 3.06, 1.1, 0.07, 0.03, '#fff');
    return [];
  },
  dorm(k, lv, w, d, s) {
    hall(k, lv, 0, -0.8, w - 2, d - 4.4, { accent: s.accent, tone: s.tone, floors: 2, wall: ['', '#d9b98a', '#efe3cb', '#b9705a', '#f1efe9', undefined][lv] as string | undefined, h: lv === 2 ? 3.4 : 3 });
    if (lv >= 2 && lv <= 4) for (let i = 0; i < 3; i++) if (i !== 1) k.box(-3.2 + i * 3.2, 3.3, d / 2 - 2.6, 1.9, 0.14, 1, '#f4f0e4').box(-3.2 + i * 3.2, 3.4, d / 2 - 2.15, 1.9, 0.6, 0.06, s.accent);
    k.rod([-4.4, 0, d / 2 - 1], [-4.4, 1.7, d / 2 - 1], 0.05, '#8a6242').rod([-1.6, 0, d / 2 - 1], [-1.6, 1.7, d / 2 - 1], 0.05, '#8a6242').rod([-4.4, 1.6, d / 2 - 1], [-1.6, 1.6, d / 2 - 1], 0.015, '#eee'); ['#f4f6f0', s.accent, '#f4f6f0', s.trim].forEach((c, i) => k.box(-4 + i * 0.62, 1, d / 2 - 1, 0.44, 0.58, 0.03, c));
    k.tree(4.5, d / 2 - 1.1, 0.8, 'round', '#6d9c4e');
    return [{ x: 2, z: d / 2 - 1, ry: 0.4, pose: 'idle' }, { x: 3.2, z: d / 2 - 1.3, ry: -1, pose: 'idle' }];
  },
  hq(k, lv, w, d, s) {
    const top = hall(k, lv, 0, -1.4, w - 2, d - 5, { accent: s.accent, tone: s.tone, floors: 2, wall: ['', '#c98a62', '#f0e6cf', '#d8c9a8', undefined, undefined][lv] as string | undefined });
    k.box(0, 0, d / 2 - 1.5, 5, 0.08, 3.6, '#d8cdb6').cyl(0, 0, d / 2 - 1.4, 1.3, 0.4, '#e6dcc6', 1.2, 24).cyl(0, 0.3, d / 2 - 1.4, 1.05, 0.12, '#5fb2cf', 1.05, 24).cyl(0, 0.3, d / 2 - 1.4, 0.16, 0.9, '#e6dcc6', 0.12).ball(0, 1.3, d / 2 - 1.4, 0.24, '#d8b24a');
    k.flag(-5.6, d / 2 - 1.2, 6, s.accent, s.trim).flag(5, d / 2 - 1.2, 6, s.accent, s.trim);
    if (lv <= 2) { k.box(0, top - 0.6, -1.4, 1.8, 2.2, 1.8, lv === 1 ? '#f0e8d8' : '#eadfc6').hip(0, top + 1.6, -1.4, 1.8, 1.5, 1.8, '#5f8270', '#527363', 0.3); for (const e of [0, 1]) k.add(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 20).rotateX(Math.PI / 2).translate(0, top + 0.7, -1.4 + 0.92), e ? '#fff' : '#f8f5ea'); k.box(0, top + 0.68, -0.42, 0.06, 0.36, 0.04, '#222').box(0.12, top + 0.68, -0.42, 0.26, 0.06, 0.04, '#222'); }
    return [{ x: -2.6, z: d / 2 - 1.2, ry: 0.6, pose: 'idle' }];
  },
  canteen(k, lv, w, d, s) {
    hall(k, lv, 0, -2, w - 1.6, d - 6, { accent: s.tone ?? '#d0772f', tone: s.tone, wall: lv === 1 ? '#f0e0bd' : undefined, h: 3 });
    for (const [x, z, c] of [[-3.3, d / 2 - 2.6, s.accent], [0.2, d / 2 - 1.7, '#d0772f'], [3.4, d / 2 - 2.7, s.trim]] as const) { k.cyl(x, 0, z, 0.06, 2.4, '#e9e2d2').cyl(x, 0.75, z, 0.75, 0.07, '#d9b98a', 0.75, 18).cyl(x, 2.1, z, 1.5, 0.6, c, 0.05, 10); for (let i = 0; i < 3; i++) { const a = i * 2.1; k.cyl(x + Math.cos(a) * 1.15, 0, z + Math.sin(a) * 1.15, 0.24, 0.48, '#a9784d', 0.24, 10); } }
    k.box(-w / 2 + 1.4, 0, d / 2 - 1, 1, 1.2, 0.08, '#2f3a36');
    return [{ x: -3.3 + 1.15, z: d / 2 - 2.6, ry: -Math.PI / 2, pose: 'sit' }, { x: 0.2 - 1.05, z: d / 2 - 1.7, ry: Math.PI / 2, pose: 'sit' }];
  },
  clinic(k, lv, w, d, s) {
    const h = hall(k, lv, 0, -1, w - 1.6, d - 4.4, { accent: s.tone ?? '#3f9a7a', tone: s.tone, wall: lv <= 2 ? '#f2f0e8' : lv === 3 ? '#e6ebe8' : undefined, roof: '#6c8f86', h: 3.4 }); void s;
    k.box(3.6, 0, d / 2 - 1.3, 0.14, 2.6, 0.14, '#dfe5e6').box(3.6, 2.2, d / 2 - 1.3, 1.5, 1.5, 0.16, '#3f9a7a').box(3.6, 2.5, d / 2 - 1.2, 0.95, 0.3, 0.1, '#fff').box(3.6, 2.42 - 0.02, d / 2 - 1.2, 0.3, 0.95, 0.1, '#fff'); void h;
    k.box(-3.2, 0, d / 2 - 1.4, 1.8, 0.45, 0.5, '#a9784d').box(-3.2, 0.45, d / 2 - 1.62, 1.8, 0.5, 0.08, '#a9784d');
    return [];
  },
  lab(k, lv, w, d, s) {
    hall(k, Math.max(3, lv), -0.6, -0.6, w - 3, d - 4.6, { accent: s.tone ?? '#6a57b0', tone: s.tone, wall: lv <= 3 ? '#dfe4e4' : undefined, h: 3.6 });
    k.add(new THREE.SphereGeometry(1.6, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(3.2, 1.6, 2.6), '#eef3f4').cyl(3.2, 0, 2.6, 1.6, 1.6, '#cfd6d8', 1.6, 20).box(3.2, 2, 3.9, 0.3, 1.4, 0.9, '#33414a');
    k.rod([-4, 4, -2], [-4, 7.6, -2], 0.06, '#c7ced0').rod([-4.6, 6.6, -2], [-3.4, 6.6, -2], 0.04, '#c7ced0').ball(-4, 7.6, -2, 0.12, '#cf3f35'); void s;
    return [];
  },
  scouts(k, lv, w, d, s) {
    hall(k, lv, 0, -0.5, w - 3.4, d - 2, { accent: s.tone ?? '#b0863a', tone: s.tone, wall: lv === 1 ? '#a8b48a' : undefined, h: 2.7 });
    k.box(w / 2 - 1.5, 0, 1, 1.7, 2.3, 0.12, '#8a6242').box(w / 2 - 1.5, 0.85, 1.08, 1.5, 1.3, 0.05, '#e6d9b8'); for (let i = 0; i < 7; i++) k.box(w / 2 - 2.05 + (i % 4) * 0.36, 1 + (i % 3) * 0.36, 1.12, 0.24, 0.24, 0.03, [s.accent, '#c4452f', '#e0aa2c'][i % 3]);
    k.flag(-w / 2 + 1.1, 1.5, 4, '#b0863a', '#f4f0e4');
    return [];
  },
  press(k, lv, w, d, s) {
    hall(k, Math.max(2, lv), 0, -1, w - 1.8, d - 4.8, { accent: s.tone ?? '#c4452f', tone: s.tone, floors: lv > 3 ? 2 : 1, h: 3.6 });
    k.rod([-3.6, 4, -2.4], [-3.6, 9, -2.4], 0.08, '#c4452f'); for (let i = 0; i < 4; i++) k.box(-3.6, 5 + i, -2.4, 1 - i * 0.2, 0.06, 0.06, '#f4f6f0');
    if (lv >= 4) k.add(new THREE.SphereGeometry(1.2, 18, 8, 0, Math.PI * 2, 0, 0.9).rotateX(2.4).translate(3, 6.6, -1), '#eef1ee');
    k.box(3.2, 0, d / 2 - 1.2, 0.14, 3.4, 0.14, '#6a4a30').box(3.2, 1.6, d / 2 - 1.12, 3.2, 1.7, 0.12, s.accent).box(3.2, 1.85, d / 2 - 1.04, 2.4, 0.26, 0.05, '#fff').box(3.2, 2.45, d / 2 - 1.04, 1.7, 0.5, 0.05, s.trim);
    return [];
  },
  museum(k, lv, w, d, s) {
    const wall = lv >= 4 ? '#f3f1ea' : '#ece2cb', z = -0.9, W = w - 2.4, D = d - 5, h = 4.6;
    for (let i = 0; i < 4; i++) k.box(0, i * 0.2, z + 0.2 * (3 - i) * 0 + (3 - i) * 0.18, W + 1.6 - i * 0.3 + (3 - i) * 0.2, 0.2, D + 1.8 + (3 - i) * 0.55, shade('#d8cdb6', i * 0.02));
    k.box(0, 0.8, z - 0.5, W - 1, h - 0.8, D - 1.4, wall); const n = 8; for (let i = 0; i < n; i++) { const x = -W / 2 + 0.5 + ((W - 1) * i) / (n - 1), zz = z + D / 2 + 0.2; k.cyl(x, 0.8, zz, 0.36, h - 1.2, '#f6efdf', 0.29, 16).box(x, 0.8, zz, 0.86, 0.18, 0.86, '#f6efdf').box(x, h - 0.4, zz, 0.86, 0.24, 0.86, '#f6efdf'); }
    k.box(0, h - 0.16, z + 0.2, W + 0.6, 0.7, D + 1.2, '#f1e8d4').box(0, h + 0.1, z + D / 2 + 0.82, W - 1, 0.26, 0.06, s.accent).gable(0, h + 0.54, z + 0.2, W + 0.6, 1.8, D + 1.2, s.tone ?? '#a9523a', shade(s.tone ?? '#a9523a', -0.06), 0.2, 'x', '#efe5cf');
    k.gable(0, h + 0.54, z + D / 2 + 0.3, 6.4, 1.7, 2, s.tone ?? '#a9523a', shade(s.tone ?? '#a9523a', -0.06), 0.15, 'z', '#f6efdf').cyl(0, h + 1.05, z + D / 2 + 1.36, 0.42, 0.08, '#d8b24a', 0.42, 20).door(0, z + D / 2 - 1.18, 1.8, 2.8, '#5a3a26', '#d8b24a', 0.8);
    return [{ x: 3, z: d / 2 - 0.8, ry: 2.8, pose: 'idle' }];
  },
  garden(k, _lv, _w, _d, s) {
    k.as('grass').box(0, 0, 0, 5.6, 0.12, 5.6, '#86bd58').as('cobble').box(0, 0.02, 0, 1.3, 0.12, 5.6, '#d9c9a4').box(0, 0.02, 0, 5.6, 0.12, 1.3, '#d9c9a4').cyl(0, 0, 0, 1.75, 0.15, '#d9c9a4', 1.75, 28).as('none').cyl(0, 0.1, 0, 1.1, 0.5, '#efe6d2', 1, 24).cyl(0, 0.5, 0, 0.85, 0.12, '#62c3dc', 0.85, 24).cyl(0, 0.5, 0, 0.12, 0.8, '#efe6d2').cyl(0, 1.2, 0, 0.14, 0.14, '#efe6d2', 0.42, 16).ball(0, 1.5, 0, 0.16, '#d8b24a').as();
    const r = rng(s.seed + 5); for (const a of [-1, 1]) for (const b of [-1, 1]) { k.as('leaf').box(a * 1.75, 0.1, b * 2.6, 1.9, 0.5, 0.34, '#4f8d3e').box(a * 2.6, 0.1, b * 1.75, 0.34, 0.5, 1.9, '#4f8d3e').as(); for (let i = 0; i < 4; i++) k.plant('bloom', a * (1.15 + (i % 2) * 0.75 + r() * 0.2), 0.1, b * (1.15 + Math.floor(i / 2) * 0.75 + r() * 0.2), 0.95, i); k.plant('bush', a * 2.6, 0.35, b * 2.6, 0.6, a); }
    return [];
  },
  study(k, lv, w, d, s) {
    hall(k, Math.max(1, lv), -1.2, -0.6, w - 4, d - 2.6, { accent: s.accent, tone: s.tone, floors: lv > 3 ? 2 : 1, h: 3.2 });
    // the instruments are kept outside: a rain gauge, a board full of numbers and a bench to argue on
    k.box(4.4, 0, 1.2, 0.12, 2.2, 0.12, '#6a4a30').box(4.4, 1.1, 1.26, 1.9, 1.2, 0.08, '#2f4a42').box(4.1, 1.7, 1.32, 0.9, 0.06, 0.03, '#e9efe9').box(4.3, 1.5, 1.32, 1.2, 0.06, 0.03, '#e9efe9').box(4, 1.3, 1.32, 0.7, 0.06, 0.03, '#e9efe9').cyl(4.6, 0, -1.2, 0.09, 1.5, '#cfd4d4').cyl(4.6, 1.5, -1.2, 0.34, 0.4, '#b9c4c6', 0.42, 14);
    if (lv >= 3) k.add(new THREE.SphereGeometry(0.9, 16, 8, 0, Math.PI * 2, 0, 1).rotateX(2.4).translate(3.6, 3.9, -1), '#eef1ee').rod([3.6, 0, -1], [3.6, 3.6, -1], 0.08, '#b9c4c6');
    return [];
  },
  tree(k) { k.tree(0, 0, 1.7, 'round', '#6c9c48'); return []; },
  hedge(k) { k.as('leaf').box(0, 0, 0, 5.6, 1.1, 1.1, '#4f8d3e').box(0, 1.06, 0, 5.5, 0.14, 0.95, '#6fae4c').as(); return []; },
  flowers(k, _lv, _w, _d, s) {
    k.as('stone').cyl(0, 0, 0, 2.6, 0.3, '#d8cbb0', 2.5, 28).as('speck').cyl(0, 0.1, 0, 2.25, 0.24, '#7a5b3e', 2.25, 28).as(); const r = rng(s.seed + 11);
    k.plant('bush', 0, 0.3, 0, 1.05).plant('bloom', 0, 0.95, 0, 1); for (let ring = 1; ring < 3; ring++) for (let i = 0; i < ring * 5; i++) { const a = (i / (ring * 5)) * 6.283 + ring; k.plant('bloom', Math.cos(a) * ring * 0.86, 0.26, Math.sin(a) * ring * 0.86, 0.95 + r() * 0.2, a * 3); }
    return [];
  },
  bench(k) {
    k.as('cobble').box(0, 0, 0.1, 4.8, 0.06, 2.4, '#d2c5a6').as('none'); for (const x of [-1.1, 1.1]) k.box(x, 0, 0, 0.12, 0.6, 0.12, '#2f4a42').box(x, 0, -0.5, 0.12, 1.3, 0.12, '#2f4a42').box(x, 0.54, -0.2, 0.12, 0.08, 0.86, '#2f4a42').box(x, 0.86, -0.12, 0.14, 0.07, 0.7, '#b98a55'); k.as('plank'); for (let i = 0; i < 3; i++) k.box(0, 0.6, -0.32 + i * 0.25, 2.8, 0.08, 0.2, '#c08d56'); for (let i = 0; i < 2; i++) k.box(0, 0.88 + i * 0.26, -0.46, 2.8, 0.18, 0.07, '#c08d56'); k.as();
    k.planter(2.05, -0.1, 0.9, '#c98a62').plant('broad', -2.6, 0, -0.9, 0.62); return [];
  },
  lamp(k) { k.as('none').cyl(0, 0, 0, 0.36, 0.24, '#24362f', 0.3, 12).cyl(0, 0.24, 0, 0.22, 0.6, '#24362f', 0.1, 12).rod([0, 0.6, 0], [0, 4.3, 0], 0.075, '#24362f').rod([-0.66, 3.9, 0], [0.66, 3.9, 0], 0.05, '#24362f'); for (const [x, y] of [[-0.66, 3.98], [0.66, 3.98], [0, 4.35]]) k.cyl(x, y, 0, 0.12, 0.08, '#24362f', 0.17, 10).cyl(x, y + 0.08, 0, 0.17, 0.42, '#fff0bd', 0.24, 10).cyl(x, y + 0.5, 0, 0.3, 0.2, '#24362f', 0.04, 10); for (const e of [-1, 1]) k.ball(e * 0.5, 3.1, 0, 0.3, '#5fa748', 0.8, 9).ball(e * 0.5, 3.02, 0.16, 0.13, '#ff6f9a').ball(e * 0.62, 3.1, -0.12, 0.12, '#ffd23d'); k.as(); return []; },
  flags(k, _lv, _w, _d, s) { for (const x of [-1.7, 0, 1.7]) k.cyl(x, 0, 0, 0.26, 0.2, '#d8cdb6', 0.2, 12).flag(x, 0, x ? 5.2 : 6.4, x ? s.trim : s.accent, x ? s.accent : s.trim); return []; },
  fountain(k) {
    k.as('cobble').cyl(0, 0, 0, 5.6, 0.1, '#dccfb0', 5.6, 48).as('stone').cyl(0, 0.05, 0, 3.75, 0.75, '#efe5d0', 3.65, 44).as('none').cyl(0, 0.78, 0, 3.85, 0.12, '#fbf5e6', 3.85, 44).cyl(0, 0.5, 0, 3.35, 0.42, '#54bcd6', 3.35, 44).cyl(0, 0.3, 0, 0.6, 1.9, '#efe5d0', 0.36, 16).cyl(0, 2, 0, 0.5, 0.35, '#f6eedb', 1.65, 32).cyl(0, 2.24, 0, 1.46, 0.14, '#7fd4e6', 1.46, 32).cyl(0, 2.2, 0, 0.24, 1, '#efe5d0', 0.14, 12).cyl(0, 3.1, 0, 0.2, 0.18, '#f6eedb', 0.7, 24).ball(0, 3.5, 0, 0.3, '#d8b24a');
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, p = [0, 0.35, 0.7, 1].map((t) => new THREE.Vector3(Math.cos(a) * (1.4 + t * 1.2), 2.4 + Math.sin(t * 2.3) * 0.55 - t * 1.6, Math.sin(a) * (1.4 + t * 1.2))); for (let j = 0; j < 3; j++) k.rod(p[j].toArray(), p[j + 1].toArray(), 0.05, '#e6f8fc', 5); k.ball(p[3].x, 0.95, p[3].z, 0.2, '#ffffff', 0.4, 8); }
    k.as(); for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; k.cyl(Math.cos(a) * 4.8, 0.1, Math.sin(a) * 4.8, 0.45, 0.5, '#c98a62', 0.6, 14).plant('bloom', Math.cos(a) * 4.8, 0.55, Math.sin(a) * 4.8, 1.2, i); }
    return [{ x: 4.5, z: 2, ry: 4, pose: 'idle' }];
  },
  pond(k, _lv, _w, _d, s) {
    const r = rng(s.seed + 3); k.as('speck').add(new THREE.CylinderGeometry(5, 5.2, 0.1, 44).scale(1, 1, 0.8).translate(0, 0.03, 0), '#e0cd9c').as('none').add(new THREE.CylinderGeometry(4.45, 4.45, 0.1, 44).scale(1, 1, 0.78).translate(0, 0.06, 0), '#7fdcda').add(new THREE.CylinderGeometry(3.9, 3.9, 0.1, 44).scale(1, 1, 0.76).translate(0, 0.075, 0), '#46b4cc').add(new THREE.CylinderGeometry(2.8, 2.8, 0.1, 36).scale(1, 1, 0.72).translate(0.2, 0.09, 0), '#2f97b8').as();
    for (let i = 0; i < 18; i++) { const a = r() * 6.283; k.plant('rock', Math.cos(a) * 4.85, 0, Math.sin(a) * 3.85, 0.35 + r() * 0.5, a); } for (const [x, z] of [[-3.7, 1.9], [-4.1, 0.9], [3.6, -2]]) k.plant('reed', x, 0, z, 0.75, x); k.plant('bush', 4.3, 0, 2.4, 0.9).plant('bloom', -4.6, 0, -2.2, 1.2).plant('bloom', 3.4, 0, 3.2, 1.1);
    k.as('none'); for (let i = 0; i < 9; i++) { const x = 0.3 + r() * 2.7, z = -2 + r() * 1.7; k.cyl(x, 0.13, z, 0.36, 0.05, '#5fa94c', 0.36, 10); if (i % 3 === 0) k.ball(x, 0.24, z, 0.14, '#ff9ac0', 0.7, 7); }
    for (const [x, z, a] of [[-0.6, 0.4, 0.4], [0.6, 1.1, 1.2]]) { const q = new Kit(); q.as('none').ball(0, 0.2, 0, 0.34, '#ffffff', 0.7, 10).ball(-0.26, 0.32, 0, 0.16, '#f1eee4', 0.8, 8).rod([0.24, 0.25, 0], [0.36, 0.66, 0], 0.07, '#ffffff').ball(0.38, 0.7, 0, 0.13, '#ffffff', 1, 8).box(0.54, 0.64, 0, 0.18, 0.06, 0.09, '#f09a2e'); for (const g of q.solid) { g.rotateY(a); g.translate(x, 0.1, z); } k.solid.push(...q.solid); }
    k.as(); return [];
  },
  statue(k) { k.as('cobble').box(0, 0, 0, 5.2, 0.1, 5.2, '#dccfb0').as('stone').cyl(0, 0.1, 0, 1.9, 0.2, '#d8cbb0', 1.8, 28).box(0, 0.3, 0, 1.7, 0.25, 1.7, '#efe5d0').box(0, 0.55, 0, 1.35, 1.5, 1.35, '#f6eedb').as('none').box(0, 2.05, 0, 1.6, 0.18, 1.6, '#efe5d0').box(0, 0.9, 0.69, 0.9, 0.5, 0.04, '#b98a3a').as(); for (const a of [-1, 1]) for (const b of [-1, 1]) k.planter(a * 1.95, b * 1.95, 0.95, '#efe5d0', 0.1, 0.95, 0.4); return []; },
};

/** A giant sign on the roof tells from far away what a house is for. Drawn around x = 0, standing on y = 0, facing +z. */
const EMBLEM: Partial<Record<BuildingId, (k: Kit, tone: string) => void>> = {
  gym(k) { for (const e of [-1, 1]) k.box(e * 0.9, 0, 0, 0.22, 1.1, 0.3, '#5b6066'); k.rod([-2.1, 1.25, 0], [2.1, 1.25, 0], 0.1, '#e9edee', 10); for (const e of [-1, 1]) for (const [x, r, c] of [[1.5, 0.95, '#2d3136'], [1.78, 0.75, '#c4452f']] as const) k.add(new THREE.CylinderGeometry(r, r, 0.24, 24).rotateZ(Math.PI / 2).translate(e * x, 1.25, 0), c); },
  combat(k, t) { k.add(new THREE.CylinderGeometry(1.05, 1.05, 0.22, 28).rotateX(Math.PI / 2).translate(0, 1.35, 0), '#f4efe2').add(new THREE.CylinderGeometry(0.82, 0.82, 0.28, 28).rotateX(Math.PI / 2).translate(0, 1.35, 0), t); for (const e of [-1, 1]) k.rod([-e * 1.25, 0.15, 0.24], [e * 1.35, 2.85, 0.24], 0.07, '#eef2f3', 8).rod([-e * 1.05, 0.72, 0.24], [-e * 0.62, 0.32, 0.24], 0.09, '#d8b24a', 8).ball(-e * 1.3, 0.1, 0.24, 0.15, '#d8b24a'); },
  canteen(k, t) { k.cyl(0, 0.05, 0, 0.95, 1.15, '#d5dadb', 1.02, 28).cyl(0, 1.2, 0, 1.12, 0.14, '#f4f6f6', 1.12, 28).add(new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1).translate(0, 1.32, 0), t).ball(0, 1.9, 0, 0.18, '#2d3136'); for (const e of [-1, 1]) k.add(new THREE.TorusGeometry(0.24, 0.07, 8, 18).translate(e * 1.18, 0.85, 0), '#2d3136'); },
  scouts(k, t) { for (const a of [0, 2.1, 4.2]) k.rod([Math.cos(a) * 0.75, 0, Math.sin(a) * 0.75], [0, 1.3, 0], 0.07, '#7a5a3c'); k.rod([-0.95, 1.05, 0], [0.55, 1.75, 0], 0.24, '#d8b24a', 16).rod([0.45, 1.7, 0], [1.4, 2.14, 0], 0.34, t, 16).rod([1.36, 2.12, 0], [1.48, 2.18, 0], 0.4, '#f4efe2', 16); },
  study(k) { k.add(new THREE.CylinderGeometry(1.1, 1.1, 0.3, 32).rotateX(Math.PI / 2).translate(0, 1.2, 0), '#c9a13c').add(new THREE.CylinderGeometry(0.92, 0.92, 0.36, 32).rotateX(Math.PI / 2).translate(0, 1.2, 0), '#ffffff').box(0, 2.3, 0, 0.26, 0.34, 0.2, '#c9a13c').rod([0, 1.2, 0.22], [0.5, 1.7, 0.22], 0.05, '#c4452f').rod([0, 1.2, 0.22], [0, 1.85, 0.22], 0.05, '#2d3136'); for (let i = 0; i < 12; i++) k.box(Math.sin((i * Math.PI) / 6) * 0.76, 1.15 + Math.cos((i * Math.PI) / 6) * 0.76, 0.19, 0.07, 0.1, 0.03, '#2d3136'); },
  dorm(k) { const m = new THREE.Shape(); m.absarc(0, 0, 1.1, 0.9, Math.PI * 2 - 0.9, false); m.absarc(0.62, 0, 0.88, Math.PI * 2 - 1.55, 1.55, true); k.rod([0, 0, 0], [0, 0.7, 0], 0.08, '#e9e2d2').add(new THREE.ExtrudeGeometry(m, { depth: 0.24, bevelEnabled: false, curveSegments: 20 }).rotateZ(0.35).translate(0.1, 1.6, -0.12), '#ffd75a').ball(0.85, 1.95, 0, 0.16, '#ffffff').ball(0.62, 1.4, 0, 0.1, '#ffffff'); },
  clinic(k, t) { k.box(0, 0, 0, 2.1, 2.1, 0.5, '#ffffff').box(0, 0.8, 0, 1.6, 0.5, 0.62, t).box(0, 0.25, 0, 0.5, 1.6, 0.62, t); },
  lab(k, t) { k.ball(0, 1.45, 0, 0.36, '#ffd75a', 1, 16); for (let i = 0; i < 3; i++) k.add(new THREE.TorusGeometry(1.25, 0.06, 8, 40).scale(1, 0.4, 1).rotateZ((i * Math.PI) / 3).translate(0, 1.45, 0), i === 1 ? '#ffffff' : t); for (const [x, y] of [[1.25, 1.45], [-0.62, 2.52], [-0.62, 0.38]] as const) k.ball(x, y, 0.05, 0.17, '#e2483a'); k.rod([0, 0, -0.1], [0, 1.2, -0.1], 0.07, '#c7ced0'); },
  press(k, t) { k.rod([0, 0, 0], [0, 1.1, 0], 0.1, '#5b6066').add(new THREE.CylinderGeometry(0.95, 0.26, 1.7, 24, 1).rotateZ(-Math.PI / 2 + 0.25).translate(0.35, 1.6, 0), '#ffffff').add(new THREE.CylinderGeometry(1.02, 0.92, 0.2, 24, 1).rotateZ(-Math.PI / 2 + 0.25).translate(1.2, 1.82, 0), t).box(-0.65, 0.95, 0, 0.5, 0.8, 0.5, t); },
  museum(k) { k.box(0, 0, 0, 1, 0.3, 1, '#5a3a26').cyl(0, 0.3, 0, 0.16, 0.7, '#e0b53c', 0.12, 14).add(new THREE.LatheGeometry([[0.12, 0.95], [0.55, 1.15], [0.82, 1.6], [0.9, 2.3], [0.8, 2.3], [0.7, 1.6], [0.1, 1.1]].map(([x, y]) => new THREE.Vector2(x, y)), 26), '#e0b53c'); for (const e of [-1, 1]) k.add(new THREE.TorusGeometry(0.36, 0.07, 8, 20).translate(e * 1.02, 1.85, 0), '#e0b53c'); },
  gymhall(k, t) { for (const e of [-1, 1]) k.rod([e * 1.2, 0, 0], [e * 1.2, 2.7, 0], 0.09, '#ffffff').rod([e * 0.5, 2.7, 0], [e * 0.5, 1.75, 0], 0.04, '#ffffff').add(new THREE.TorusGeometry(0.4, 0.09, 10, 24).translate(e * 0.5, 1.35, 0), t); k.rod([-1.2, 2.7, 0], [1.2, 2.7, 0], 0.09, '#ffffff'); },
  boathouse(k, t) { for (const e of [-1, 1]) k.rod([-e * 1.2, 0.1, e * 0.08], [e * 1.05, 2.4, e * 0.08], 0.08, '#e8d3a8', 8).add(new THREE.BoxGeometry(0.46, 0.95, 0.1).rotateZ(-e * 0.77).translate(e * 1.28, 2.66, e * 0.08), t).add(new THREE.BoxGeometry(0.46, 0.2, 0.12).rotateZ(-e * 0.77).translate(e * 1.3, 2.68, e * 0.08), '#ffffff'); },
  academy(k, t) { k.box(0, 0.2, 0, 1.3, 0.8, 1.1, t).add(new THREE.BoxGeometry(2.7, 0.18, 2.7).rotateY(Math.PI / 4).rotateX(0.42).translate(0, 1.35, 0), '#23333d').ball(0, 1.5, 0.05, 0.16, '#e0b53c').rod([0, 1.5, 0], [1.35, 1.2, 0.62], 0.05, '#e0b53c').rod([1.35, 1.2, 0.62], [1.4, 0.3, 0.7], 0.06, '#e0b53c').cyl(1.4, 0, 0.7, 0.16, 0.4, '#e0b53c', 0.08, 10); },
  stables(k) { k.rod([0, -0.2, 0], [0, 0.6, 0], 0.1, '#7a5a3c').add(new THREE.TorusGeometry(0.95, 0.2, 10, 30, Math.PI * 1.55).scale(0.92, 1.12, 1).rotateZ(-Math.PI * 0.275 - Math.PI / 2 + Math.PI / 2).translate(0, 1.5, 0), '#c9ced0'); },
};
/** Buildings that stand on their own forecourt. */
const COURT: BuildingId[] = ['academy', 'dorm', 'hq', 'canteen', 'clinic', 'lab', 'scouts', 'press', 'museum', 'study', 'gym', 'combat', 'gymhall', 'boathouse'];
export interface Built { group: THREE.Group; spots: Spot[] }
export function makeBuilding(id: BuildingId, lv: number, wip: number, st: Style): Built {
  const d = BUILDINGS[id], W = d.w * TILE, D = d.d * TILE, k = new Kit();
  let spots: Spot[] = [];
  if (lv > 0) { if (COURT.includes(id)) k.as(lv === 1 ? 'speck' : lv === 4 ? 'cobble' : 'pave').box(0, 0, 0, W - 0.9, 0.06, D - 0.9, ['', '#dcc79a', '#ddd0b4', '#cfccc0', '#c9c9c3', '#dedbd1'][Math.min(5, lv)]).as(); spots = M[id](k, Math.min(5, lv), W, D, { ...st, tone: TONE[id] }); crown(k, id); }
  if (wip > 0) scaffold(k, W, D, lv === 0, st);
  const group = k.build();
  return { group, spots };
}
export function makeKit(id: BuildingId, st: Style): Kit { const d = BUILDINGS[id], k = new Kit(); M[id](k, 1, d.w * TILE, d.d * TILE, { ...st, tone: TONE[id] }); return k; }
/** Set the giant sign on the highest point of the main roof. */
function crown(k: Kit, id: BuildingId): void {
  const f = EMBLEM[id]; if (!f) return; const X = id === 'study' ? -1.2 : 0, Z = id === 'stables' ? -BUILDINGS[id].d * TILE / 2 + 2.9 : id === 'boathouse' ? 1.2 : -1.2; let top = 0;
  // look straight down: the highest face under the middle of the sign
  for (const g of [...k.solid, ...k.glass]) { const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, at = (i: number) => (ix ? ix.getX(i) : i); for (let i = 0; i < n; i += 3) { const a = at(i), b = at(i + 1), c = at(i + 2), ax = p.getX(a) - X, az = p.getZ(a) - Z, bx = p.getX(b) - X, bz = p.getZ(b) - Z, cx = p.getX(c) - X, cz = p.getZ(c) - Z, D = (bx - ax) * (cz - az) - (cx - ax) * (bz - az); if (Math.abs(D) < 1e-6) continue; const u = (bx * cz - cx * bz) / D, v = (cx * az - ax * cz) / D, w = 1 - u - v; if (u < -0.001 || v < -0.001 || w < -0.001) continue; top = Math.max(top, u * p.getY(a) + v * p.getY(b) + w * p.getY(c)); } }
  const q = new Kit(); q.as('none'); f(q, TONE[id]); for (const g of q.solid) { g.scale(1.12, 1.12, 1.12); g.translate(X, top - 0.12, Z); } k.solid.push(...q.solid);
}
export const spotsOf = (id: BuildingId, lv: number, st: Style): Spot[] => { const d = BUILDINGS[id]; return M[id](new Kit(), Math.max(1, lv), d.w * TILE, d.d * TILE, st); };
function scaffold(k: Kit, w: number, d: number, fresh: boolean, s: Style): void {
  if (fresh) {
    k.box(0, 0, 0, w - 1, 0.1, d - 1, '#b89468').box(0, 0.05, 0, w * 0.66, 0.35, d * 0.55, '#cfc8b8'); for (let i = 0; i <= 3; i++) for (const e of [-1, 1]) k.rod([-w * 0.3 + (w * 0.6 * i) / 3, 0.3, e * d * 0.24], [-w * 0.3 + (w * 0.6 * i) / 3, 2.6, e * d * 0.24], 0.1, '#a9784d'); for (const e of [-1, 1]) k.rod([-w * 0.3, 2.6, e * d * 0.24], [w * 0.3, 2.6, e * d * 0.24], 0.08, '#a9784d');
    k.box(w * 0.36, 0, d * 0.34, 1.8, 0.7, 1.1, '#b9694a').box(w * 0.36, 0.7, d * 0.34, 1.2, 0.4, 0.9, '#c27a58');
  }
  const x = -w * 0.38, z = -d * 0.3, H = fresh ? 7 : 10; k.box(x, 0, z, 1.4, 0.4, 1.4, '#8d9290').rod([x, 0, z], [x, H, z], 0.16, '#e0aa2c').rod([x - 1.6, H - 0.4, z], [x + w * 0.55, H - 0.4, z], 0.12, '#e0aa2c').rod([x, H + 0.9, z], [x + w * 0.5, H - 0.3, z], 0.03, '#555').rod([x, H - 0.4, z], [x, H + 0.9, z], 0.1, '#e0aa2c').box(x - 1.4, H - 1.2, z, 0.8, 0.8, 0.8, '#8d9290').rod([x + w * 0.45, H - 0.4, z], [x + w * 0.45, 3.4, z], 0.025, '#444').box(x + w * 0.45, 2.9, z, 1.2, 0.5, 0.5, '#a9784d');
  k.fence(-w / 2 + 0.4, d / 2 - 0.4, w / 2 - 0.4, d / 2 - 0.4, s.accent, 0.9, 1.5, 2);
}
