import * as THREE from 'three';
import { merge, paint, surface } from './geo';

export const TILE = 6;
export const solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });
export const glassMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.25, envMapIntensity: 1 });
export const waterMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.9 });

/** Collects painted shapes and turns them into two or three meshes. */
export class Kit {
  solid: THREE.BufferGeometry[] = []; glass: THREE.BufferGeometry[] = []; water: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, c: string, to: 'solid' | 'glass' | 'water' = 'solid'): this { this[to].push(paint(g, c)); return this; }
  raw(g: THREE.BufferGeometry): this { this.solid.push(g); return this; }
  /** Box standing on y, centred on x and z. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: string, ry = 0): this {
    const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y + h / 2, z); return this.add(g, c);
  }
  pane(x: number, y: number, z: number, w: number, h: number, d: number, c = '#7fa9bb'): this { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y + h / 2, z); return this.add(g, c, 'glass'); }
  cyl(x: number, y: number, z: number, r: number, h: number, c: string, top = r, seg = 16): this { const g = new THREE.CylinderGeometry(top, r, h, seg); g.translate(x, y + h / 2, z); return this.add(g, c); }
  /** Rod between two points. */
  rod(a: [number, number, number], b: [number, number, number], r: number, c: string, seg = 7): this {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
    return this.add(g, c);
  }
  ball(x: number, y: number, z: number, r: number, c: string, sy = 1, seg = 12): this { const g = new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)); g.scale(1, sy, 1); g.translate(x, y, z); return this.add(g, c); }
  flat(x: number, y: number, z: number, w: number, d: number, c: string): this { return this.box(x, y - 0.12, z, w, 0.12, d, c); }
  water_(x: number, y: number, z: number, w: number, d: number, c = '#3fa9cf'): this { const g = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2); g.translate(x, y, z); return this.add(g, c, 'water'); }
  /** Pitched roof, ridge along x (or z), with tile courses. */
  gable(x: number, y: number, z: number, w: number, h: number, d: number, c: string, dark: string, over = 0.45, along: 'x' | 'z' = 'x', wall?: string): this {
    const W = along === 'x' ? w : d, D = along === 'x' ? d : w, list: THREE.BufferGeometry[] = [];
    const half = D / 2 + over, slope = Math.hypot(half, h + (h * over) / (D / 2)), rise = h / (D / 2), ang = Math.atan(rise), n = Math.max(4, Math.round(slope / 0.55));
    for (const s of [1, -1]) for (let i = 0; i < n; i++) {
      const g = new THREE.BoxGeometry(W + over * 2, 0.16, slope / n + 0.06), t = (i + 0.5) / n, hz = half * (1 - t);
      g.rotateX(s * (ang - 0.05)); g.translate(0, h - hz * rise + 0.08, s * hz);
      list.push(paint(g, i % 2 ? c : dark));
    }
    list.push(paint(new THREE.BoxGeometry(W + over * 2 + 0.1, 0.2, 0.32).translate(0, h + 0.18, 0), dark));
    if (wall) { const s = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, h)]); const g = new THREE.ExtrudeGeometry(s, { depth: W, bevelEnabled: false }); g.translate(0, 0, -W / 2); g.rotateY(Math.PI / 2); list.push(paint(g, wall)); }
    for (const g of list) { if (along === 'z') g.rotateY(Math.PI / 2); g.translate(x, y, z); this.solid.push(g); }
    return this;
  }
  /** Hipped roof. */
  hip(x: number, y: number, z: number, w: number, h: number, d: number, c: string, dark: string, over = 0.5): this {
    const n = Math.max(5, Math.round(h / 0.32)), W = w / 2 + over, D = d / 2 + over, m = Math.min(W, D);
    for (let i = 0; i < n; i++) {
      const t = i / n, u = (i + 1) / n, a = W - m * t * 0.96, b = D - m * t * 0.96, a2 = W - m * u * 0.96, b2 = D - m * u * 0.96;
      const g = new THREE.CylinderGeometry(1, 1, 1, 4, 1); void g;
      const v = (px: number, py: number, pz: number) => [px, py, pz];
      const y0 = h * t, y1 = h * u, P: number[] = [];
      const q = (A: number[], B: number[], C: number[], E: number[]) => P.push(...A, ...B, ...C, ...A, ...C, ...E);
      q(v(-a, y0, b), v(a, y0, b), v(a2, y1, b2), v(-a2, y1, b2)); q(v(a, y0, -b), v(-a, y0, -b), v(-a2, y1, -b2), v(a2, y1, -b2));
      q(v(a, y0, b), v(a, y0, -b), v(a2, y1, -b2), v(a2, y1, b2)); q(v(-a, y0, -b), v(-a, y0, b), v(-a2, y1, b2), v(-a2, y1, -b2));
      if (i === n - 1) q(v(-a2, y1, b2), v(a2, y1, b2), v(a2, y1, -b2), v(-a2, y1, -b2));
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); gg.computeVertexNormals(); gg.translate(x, y, z);
      this.add(gg, i % 2 ? dark : c);
    }
    return this.box(x, y - 0.14, z, w + over * 2, 0.16, d + over * 2, '#efe8da');
  }
  /** Half-cylinder vault along z. */
  vault(x: number, y: number, z: number, w: number, h: number, d: number, c: string, edge: string): this {
    this.raw(surface(18, 1, (u, v, o) => { const a = Math.PI * u; o.set(x + Math.cos(a) * (w / 2), y + Math.sin(a) * h, z + (0.5 - v) * d); }, () => new THREE.Color(c), false));
    for (const s of [1, -1]) {
      const sh = new THREE.Shape(); sh.absellipse(0, 0, w / 2, h, 0, Math.PI, false, 0); const g = new THREE.ShapeGeometry(sh, 18); if (s < 0) g.rotateY(Math.PI); g.translate(x, y, z + s * (d / 2 - 0.12)); this.add(g, '#86b2c4', 'glass');
      this.raw(surface(18, 4, (u, v, o) => { const a = Math.PI * u, q = v * Math.PI * 2; o.set(x + Math.cos(a) * (w / 2 + Math.cos(q) * 0.14), y + Math.sin(a) * (h + Math.cos(q) * 0.14), z + s * d / 2 + Math.sin(q) * 0.14 * s); }, () => new THREE.Color(edge), false));
    }
    return this;
  }
  /** Gently curved roof slab. */
  wave(x: number, y: number, z: number, w: number, d: number, amp: number, c: string, under: string, thick = 0.28, freq = 1): this {
    const f = (px: number, pz: number) => Math.sin((px / w + 0.5) * Math.PI * freq) * amp + Math.cos((pz / d) * Math.PI) * amp * 0.25;
    const side = (up: number, col: string) => surface(24, 6, (u, v, o) => { const px = (u - 0.5) * w, pz = (up > 0 ? v - 0.5 : 0.5 - v) * d; o.set(x + px, y + f(px, pz) + (up > 0 ? thick : 0), z + pz); }, () => new THREE.Color(col), false);
    this.raw(side(1, c)).raw(side(-1, under));
    const rim = (t: number): [number, number] => { const p = (t % 1) * 4, k = Math.floor(p), q = p - k; return k === 0 ? [-0.5 + q, 0.5] : k === 1 ? [0.5, 0.5 - q] : k === 2 ? [0.5 - q, -0.5] : [-0.5, -0.5 + q]; };
    this.raw(surface(96, 1, (u, v, o) => { const [a, b] = rim(u); o.set(x + a * w, y + f(a * w, b * d) + v * thick, z + b * d); }, () => new THREE.Color('#f4f3ee'), true));
    return this;
  }
  /** A row of windows on a wall that faces +z (ry turns it). */
  windows(x: number, y: number, z: number, w: number, n: number, ww: number, wh: number, frame: string, ry = 0, bars = true, arch = false): this {
    const list: Array<[THREE.BufferGeometry, string, 'solid' | 'glass']> = [];
    for (let i = 0; i < n; i++) {
      const px = -w / 2 + (w * (i + 0.5)) / n;
      list.push([new THREE.BoxGeometry(ww + 0.24, wh + 0.24, 0.12).translate(px, wh / 2, 0.02), frame, 'solid'], [new THREE.BoxGeometry(ww, wh, 0.1).translate(px, wh / 2, 0.06), '#5f8798', 'glass'], [new THREE.BoxGeometry(ww + 0.42, 0.12, 0.26).translate(px, -0.14, 0.1), frame, 'solid']);
      if (bars) list.push([new THREE.BoxGeometry(0.07, wh, 0.06).translate(px, wh / 2, 0.12), frame, 'solid'], [new THREE.BoxGeometry(ww, 0.07, 0.06).translate(px, wh * 0.6, 0.12), frame, 'solid']);
      if (arch) list.push([new THREE.CylinderGeometry(ww / 2 + 0.12, ww / 2 + 0.12, 0.12, 16, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2).translate(px, wh, 0.02), frame, 'solid'], [new THREE.CylinderGeometry(ww / 2, ww / 2, 0.1, 16, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2).translate(px, wh, 0.06), '#5f8798', 'glass']);
    }
    for (const [g, c, to] of list) { if (ry) g.rotateY(ry); g.translate(x, y, z); this.add(g, c, to); }
    return this;
  }
  door(x: number, z: number, w: number, h: number, c: string, frame: string, y = 0): this {
    return this.box(x, y, z + 0.02, w + 0.3, h + 0.16, 0.12, frame).box(x, y, z + 0.08, w, h, 0.1, c).box(x, y, z + 0.14, 0.06, h, 0.05, frame).box(x, y - 0.02, z + 0.5, w + 0.8, 0.14, 0.9, '#cfc8b8');
  }
  tree(x: number, z: number, s = 1, kind: 'round' | 'pine' | 'poplar' = 'round', c = '#5d8f45'): this {
    const y = 0;
    this.cyl(x, y, z, 0.17 * s, 1.5 * s, '#7a5a3c', 0.11 * s, 7);
    if (kind === 'pine') for (let i = 0; i < 4; i++) this.cyl(x, y + (0.9 + i * 0.85) * s, z, (1.45 - i * 0.32) * s, 1.3 * s, i % 2 ? c : shade(c, -0.06), 0.08 * s, 11);
    else if (kind === 'poplar') this.ball(x, y + 3.1 * s, z, 0.78 * s, c, 2.6, 11);
    else { this.ball(x, y + 2.35 * s, z, 1.18 * s, c, 0.92, 12).ball(x + 0.72 * s, y + 1.9 * s, z + 0.3 * s, 0.78 * s, shade(c, -0.05), 0.9, 10).ball(x - 0.66 * s, y + 2.05 * s, z - 0.25 * s, 0.82 * s, shade(c, 0.05), 0.9, 10); }
    return this;
  }
  fence(x0: number, z0: number, x1: number, z1: number, c: string, h = 1, step = 1.5, rails = 2): this {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / step)), a = Math.atan2(z1 - z0, x1 - x0);
    for (let i = 0; i <= n; i++) this.box(x0 + ((x1 - x0) * i) / n, 0, z0 + ((z1 - z0) * i) / n, 0.12, h, 0.12, c);
    for (let r = 0; r < rails; r++) this.box((x0 + x1) / 2, h * (0.88 - (r * 0.75) / rails), (z0 + z1) / 2, L, 0.08, 0.06, c, -a);
    return this;
  }
  flag(x: number, z: number, h: number, a: string, b: string, y = 0): this {
    this.cyl(x, y, z, 0.07, h, '#e8e4da', 0.05, 8).ball(x, y + h, z, 0.12, '#d8b24a');
    this.raw(surface(10, 3, (u, v, o) => o.set(x + 0.05 + u * 1.9, y + h - 0.15 - v * 1.15, z + Math.sin(u * 6) * 0.13 * u), (_p, _u, v) => new THREE.Color(v < 0.5 ? a : b), false));
    return this.raw(surface(10, 3, (u, v, o) => o.set(x + 0.05 + (1 - u) * 1.9, y + h - 0.15 - v * 1.15, z - 0.01 + Math.sin((1 - u) * 6) * 0.13 * (1 - u)), (_p, _u, v) => new THREE.Color(v < 0.5 ? a : b), false));
  }
  build(shadow = true): THREE.Group {
    const g = new THREE.Group();
    for (const [l, m] of [[this.solid, solidMat], [this.glass, glassMat], [this.water, waterMat]] as const) {
      if (!l.length) continue;
      const x = new THREE.Mesh(merge(l), m); x.castShadow = shadow && m !== waterMat; x.receiveShadow = true; g.add(x);
      for (const q of l) q.dispose();
    }
    return g;
  }
}
const tmp = new THREE.Color();
export function shade(c: string, by: number): string { tmp.set(c); const h = { h: 0, s: 0, l: 0 }; tmp.getHSL(h); tmp.setHSL(h.h, h.s, Math.min(1, Math.max(0, h.l + by))); return `#${tmp.getHexString()}`; }

export interface HallOpts { h?: number; wall?: string; roof?: string; accent: string; doors?: number; floors?: number; seed?: number; tower?: boolean }
/** The body of a building in the style of its level. Front faces +z. */
export function hall(k: Kit, lv: number, x: number, z: number, w: number, d: number, o: HallOpts): number {
  const fl = o.floors ?? 1, front = z + d / 2, back = z - d / 2, L = x - w / 2, Rr = x + w / 2;
  const nx = Math.max(2, Math.round(w / 2.4)), nz = Math.max(1, Math.round(d / 2.6));
  const sides = (y: number, n: number, ww: number, hh: number, fr: string, bars = true, arch = false) => {
    k.windows(Rr, y, z, d - 1, n, ww, hh, fr, Math.PI / 2, bars, arch).windows(L, y, z, d - 1, n, ww, hh, fr, -Math.PI / 2, bars, arch);
  };
  if (lv <= 1) {
    const h = (o.h ?? 3) + (fl - 1) * 2.8, wall = o.wall ?? '#c98a62', roof = o.roof ?? '#a9523a';
    k.box(x, 0, z, w + 0.3, 0.45, d + 0.3, '#b9ae9c').box(x, 0.45, z, w, h - 0.45, d, wall).box(x, h - 0.2, z, w + 0.24, 0.24, d + 0.24, '#f0e8d8');
    for (const px of [L, Rr]) for (const pz of [front, back]) k.box(px, 0.3, pz, 0.42, h - 0.4, 0.42, '#ead9bf');
    for (let f = 0; f < fl; f++) { const y = 1 + f * 2.8; k.windows(x, y, front, w - 1, nx, 0.95, 1.35, '#f7f1e4', 0, true, f === 0 && fl === 1).windows(x, y, back, w - 1, nx, 0.95, 1.35, '#f7f1e4', Math.PI); sides(y, nz, 0.95, 1.35, '#f7f1e4'); }
    if (w / d > 1.7) k.gable(x, h, z, w, 1.9, d, roof, shade(roof, -0.045), 0.5, 'x', wall); else k.hip(x, h, z, w, 2.1, d, roof, shade(roof, -0.045));
    k.box(x + w * 0.28, h + 0.9, z - d * 0.1, 0.6, 1.9, 0.6, '#a65f45').box(x + w * 0.28, h + 2.75, z - d * 0.1, 0.78, 0.16, 0.78, '#e5d8c2');
    k.door(x, front, 1.35, 2.1, shade(o.accent, -0.05), '#f7f1e4');
    k.box(x, 2.6, front + 0.6, 2.5, 0.14, 1.3, roof).rod([x - 1.1, 0, front + 1.1], [x - 1.1, 2.6, front + 1.1], 0.07, '#f7f1e4').rod([x + 1.1, 0, front + 1.1], [x + 1.1, 2.6, front + 1.1], 0.07, '#f7f1e4');
    return h + 2;
  }
  if (lv === 2) {
    const h = (o.h ?? 3.8) + (fl - 1) * 3, wall = o.wall ?? '#eadfc6', trim = '#c9b48c';
    k.box(x, 0, z, w + 0.2, 0.6, d + 0.2, '#a89a80').box(x, 0.6, z, w, h - 0.6, d, wall);
    for (let i = 0; i <= nx; i++) for (const zz of [front, back]) k.box(L + (w * i) / nx, 0.3, zz, 0.42, h + 0.1, 0.34, shade(wall, 0.045));
    for (let i = 0; i <= nz; i++) for (const xx of [L, Rr]) k.box(xx, 0.3, back + (d * i) / nz, 0.34, h + 0.1, 0.42, shade(wall, 0.045));
    k.windows(x, 1.1, front, w, nx, 1, h - 2, '#6f5b3e', 0).windows(x, 1.1, back, w, nx, 1, h - 2, '#6f5b3e', Math.PI); sides(1.1, nz, 1, h - 2, '#6f5b3e');
    k.box(x, h, z, w + 0.7, 0.34, d + 0.7, trim).box(x, h + 0.34, z, w + 0.2, 0.55, d + 0.2, wall).box(x, h + 0.34, z, w - 0.6, 0.6, d - 0.6, '#7b7a70');
    const tw = Math.min(4, w * 0.3);
    k.box(x, 0, front + 0.35, tw, h + 1.6, 1, wall).box(x, h + 1.6, front + 0.35, tw * 0.72, 0.5, 0.9, trim).box(x, h + 2.1, front + 0.35, tw * 0.45, 0.4, 0.8, wall);
    for (const s of [-1, 0, 1]) k.box(x + s * tw * 0.24, 3.1, front + 0.88, 0.22, h - 1.9, 0.12, o.accent);
    k.door(x, front + 0.86, 1.5, 2.4, '#6a4326', trim);
    k.box(x - w * 0.27, h + 0.85, z, Math.min(3, w * 0.24), 0.5, d * 0.5, '#d9e2e0').box(x + w * 0.27, h + 0.85, z, Math.min(3, w * 0.24), 0.5, d * 0.5, '#d9e2e0');
    return h + 2;
  }
  if (lv === 3) {
    const f = Math.max(1, fl), fh = o.h ? o.h / f + 0.3 : 3.2, h = fh * f, wall = o.wall ?? '#c9785a';
    k.box(x, 0, z, w - 0.4, h, d - 0.4, wall);
    for (let i = 0; i < f; i++) {
      const y = i * fh;
      k.box(x, y, z, w + 0.1, 0.34, d + 0.1, '#dcd8cd').pane(x, y + 1.05, z, w - 0.2, fh - 1.75, d - 0.2, '#6b93a3');
      for (let j = 0; j <= nx * 2; j++) for (const zz of [front - 0.08, back + 0.08]) k.box(L + 0.1 + ((w - 0.2) * j) / (nx * 2), y + 1, zz, 0.1, fh - 1.65, 0.16, '#f2efe6');
      for (let j = 0; j <= nz * 2; j++) for (const xx of [L + 0.08, Rr - 0.08]) k.box(xx, y + 1, back + 0.1 + ((d - 0.2) * j) / (nz * 2), 0.16, fh - 1.65, 0.1, '#f2efe6');
    }
    k.box(x, h, z, w + 1.2, 0.36, d + 1.2, '#e9e5da').box(x, h + 0.36, z, w * 0.4, 1, d * 0.4, '#b9b5aa').box(x + w * 0.3, h + 0.36, z - d * 0.2, 1, 0.8, 1, '#9fa39f');
    k.box(x, 2.75, front + 1.2, Math.min(5, w * 0.5), 0.22, 2.6, o.accent);
    for (const s of [-1, 1]) k.rod([x + s * Math.min(2.1, w * 0.21), 0, front + 2.2], [x + s * Math.min(2.1, w * 0.21), 2.75, front + 2.2], 0.09, '#f2efe6');
    k.pane(x, 0.1, front + 0.02, 2.4, 2.5, 0.12, '#4d7484').box(x, 0.1, front + 0.08, 0.09, 2.5, 0.1, '#f2efe6');
    return h + 1.2;
  }
  if (lv === 4) {
    const h = (o.h ?? 3.6) + (fl - 1) * 2.6, wall = o.wall ?? '#f1efe9', n = Math.max(1, Math.round(w / 6));
    k.box(x, 0, z, w, 0.4, d, '#b8b8b4').box(x, 0.4, z, w - 0.3, h - 0.4, d - 0.3, wall);
    for (let i = 0; i < n; i++) k.vault(L + (w * (i + 0.5)) / n, h, z, w / n, 1.7, d + 0.7, '#e3e6e6', '#ffffff');
    k.box(x, h - 0.5, z, w + 0.1, 0.5, d + 0.1, o.accent);
    for (let i = 0; i < nx; i++) for (const s of [1, -1]) { const px = L + (w * (i + 0.5)) / nx; for (let q = 0; q < fl; q++) { const y = 1.8 + q * 2.6; const g = new THREE.CylinderGeometry(0.72, 0.72, 0.14, 20).rotateX(Math.PI / 2).translate(px, y, z + s * (d / 2 - 0.12)); k.add(g, o.accent); k.add(new THREE.CylinderGeometry(0.58, 0.58, 0.2, 20).rotateX(Math.PI / 2).translate(px, y, z + s * (d / 2 - 0.12)), '#4a7284', 'glass'); } }
    sides(1.2, nz, 1.3, h - 2.2, '#dfe2e2', false);
    k.pane(x, 0.2, front, 3, 2.7, 0.9, '#5c8fa3').box(x, 2.9, front + 0.6, 4.2, 0.26, 2.2, '#ffffff');
    return h + 1.8;
  }
  const h = (o.h ?? 4.2) + (fl - 1) * 2.7, wall = o.wall ?? '#f5f4f0';
  k.box(x, 0, z, w, 0.3, d, '#cfcfca').pane(x, 0.3, z, w - 0.7, h, d - 0.7, '#7fb0c2').box(x - w * 0.2, 0.3, z - d * 0.12, w * 0.45, h - 0.2, d * 0.6, wall);
  for (let i = 0; i < fl; i++) k.box(x, 0.3 + (h * (i + 1)) / fl - 0.3, z, w - 0.5, 0.22, d - 0.5, '#f5f4f0');
  const fins = Math.round(w / 0.75);
  for (let i = 0; i <= fins; i++) if (Math.abs(i / fins - 0.5) > 0.11) k.box(L + 0.2 + ((w - 0.4) * i) / fins, 0.3, front - 0.2, 0.13, h, 0.42, i % 7 === 3 ? o.accent : '#c79a63');
  for (let i = 0; i <= fins; i++) k.box(L + 0.2 + ((w - 0.4) * i) / fins, 0.3, back + 0.2, 0.13, h, 0.42, '#c79a63');
  for (let i = 0; i <= Math.round(d / 0.9); i++) for (const xx of [L + 0.2, Rr - 0.2]) k.box(xx, 0.3, back + 0.2 + ((d - 0.4) * i) / Math.round(d / 0.9), 0.42, h, 0.13, '#c79a63');
  k.wave(x, h + 0.25, z, w + 1.4, d + 1.4, 0.75, '#fbfbf8', '#c79a63');
  for (let i = 0; i < Math.floor(w / 3.2); i++) { const g = new THREE.BoxGeometry(2.3, 0.08, 1.4).rotateX(0.24).translate(L + 1.9 + i * 3.1, h + 1.55 + Math.sin(((L + 1.9 + i * 3.1 - x) / (w + 1.4) + 0.5) * Math.PI) * 0.35, z - d * 0.12); k.add(g, '#27405f', 'glass'); }
  k.box(x, 3, front + 0.7, Math.min(4.4, w * 0.4), 0.2, 2, o.accent);
  return h + 1.6;
}
