import * as THREE from 'three';
import { shapeOf, type Plant } from './flora';
import { merge, paint, surface } from './geo';
import { patNo, withPattern, type Pat } from './textures';

export const TILE = 6;
export const solidMat = withPattern(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 }));
export const glassMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, metalness: 0.3, envMapIntensity: 1.2 });
export const waterMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.9 });

/** What a plain colour is probably made of, unless the builder says so. */
const guesses = new Map<string, Pat>();
function guess(c: string): Pat {
  let p = guesses.get(c); if (p) return p; const h = new THREE.Color(c).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
  p = h.l > 0.93 ? 'none' : h.h > 0.2 && h.h < 0.42 && h.s > 0.22 && h.l < 0.62 ? 'grass' : h.h > 0.055 && h.h < 0.115 && h.s > 0.22 && h.l > 0.25 && h.l < 0.68 ? 'plank' : h.s < 0.3 && h.l > 0.45 ? 'plaster' : 'none'; guesses.set(c, p); return p;
}
export function mark(g: THREE.BufferGeometry, p: Pat): THREE.BufferGeometry { const n = patNo(p); if (n) g.setAttribute('pat', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(n), 1)); return g; }

/** Collects painted shapes and turns them into two or three meshes. */
export class Kit {
  solid: THREE.BufferGeometry[] = []; glass: THREE.BufferGeometry[] = []; water: THREE.BufferGeometry[] = []; private now: Pat | null = null;
  /** Everything after this is made of `p`; without one, colours decide. */
  as(p: Pat | null = null): this { this.now = p; return this; }
  add(g: THREE.BufferGeometry, c: string, to: 'solid' | 'glass' | 'water' = 'solid'): this { const q = paint(g, c); if (to === 'solid') mark(q, this.now ?? guess(c)); this[to].push(q); return this; }
  raw(g: THREE.BufferGeometry, p?: Pat): this { this.solid.push(p ? mark(g, p) : g); return this; }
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
  /** Pitched roof, ridge along x (or z), with tiles, bargeboards and a ridge. */
  gable(x: number, y: number, z: number, w: number, h: number, d: number, c: string, dark: string, over = 0.45, along: 'x' | 'z' = 'x', wall?: string, of: Pat = 'tile', board = '#f2eadb'): this {
    const W = along === 'x' ? w : d, D = along === 'x' ? d : w, list: THREE.BufferGeometry[] = [], put = (g: THREE.BufferGeometry, col: string, p: Pat = 'none') => list.push(mark(paint(g, col), p));
    const half = D / 2 + over, rise = h / (D / 2), ang = Math.atan(rise), slope = half / Math.cos(ang);
    for (const s of [1, -1]) {
      const at = (t: number, up: number) => [h - half * t * rise + up, s * half * t] as const;
      { const [py, pz] = at(0.5, 0.1); put(new THREE.BoxGeometry(W + over * 2, 0.2, slope).rotateX(s * ang).translate(0, py, pz), c, of); }
      for (const e of [-1, 1]) { const [py, pz] = at(0.5, 0.08); put(new THREE.BoxGeometry(0.16, 0.36, slope + 0.05).rotateX(s * ang).translate(e * (W / 2 + over + 0.05), py, pz), board); }
      { const [py, pz] = at(1, 0.02); put(new THREE.BoxGeometry(W + over * 2 + 0.2, 0.2, 0.14).translate(0, py, pz), board); }
    }
    put(new THREE.CylinderGeometry(0.16, 0.16, W + over * 2 + 0.2, 8).rotateZ(Math.PI / 2).translate(0, h + 0.2, 0), dark);
    if (wall) { const s = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, h)]); const g = new THREE.ExtrudeGeometry(s, { depth: W, bevelEnabled: false }); g.translate(0, 0, -W / 2); g.rotateY(Math.PI / 2); list.push(mark(paint(g, wall), this.now ?? 'plaster')); }
    for (const g of list) { if (along === 'z') g.rotateY(Math.PI / 2); g.translate(x, y, z); this.solid.push(g); }
    return this;
  }
  /** Hipped roof with a ridge, capped hips and a gutter. */
  hip(x: number, y: number, z: number, w: number, h: number, d: number, c: string, dark: string, over = 0.5, of: Pat = 'tile'): this {
    const W = w / 2 + over, D = d / 2 + over, m = Math.min(W, D), a = W - m, b = D - m, P: number[] = [];
    const E = [[-W, 0, D], [W, 0, D], [W, 0, -D], [-W, 0, -D]], T = a >= b ? [[-a, h, 0], [a, h, 0], [a, h, 0], [-a, h, 0]] : [[0, h, b], [0, h, b], [0, h, -b], [0, h, -b]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; P.push(...E[i], ...E[j], ...T[j]); if (T[i].some((v, k) => v !== T[j][k])) P.push(...E[i], ...T[j], ...T[i]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.computeVertexNormals(); g.translate(x, y, z); const old = this.now; this.as(of).add(g, c).as('none');
    for (let i = 0; i < 4; i++) this.rod([x + E[i][0], y + 0.02, z + E[i][2]], [x + T[i][0], y + h + 0.02, z + T[i][2]], 0.11, dark, 6);
    if (a > b) this.rod([x - a, y + h, z], [x + a, y + h, z], 0.13, dark, 6); else if (b > a) this.rod([x, y + h, z - b], [x, y + h, z + b], 0.13, dark, 6);
    this.box(x, y - 0.18, z, w + over * 2 + 0.1, 0.2, d + over * 2 + 0.1, '#efe8da').as(old); return this;
  }
  /** Bushes, flowers and trees baked into a building. */
  plant(p: Plant, x: number, y: number, z: number, s = 1, a = 0): this { const g = shapeOf(p).clone(); g.deleteAttribute('sway'); g.scale(s, s, s); if (a) g.rotateY(a); g.translate(x, y, z); this.solid.push(g); return this; }
  /** A trough of flowers. */
  planter(x: number, z: number, w: number, c = '#c98a62', y = 0, d = 0.7, h = 0.5): this { this.box(x, y, z, w, h, d, c).box(x, y + h - 0.08, z, w - 0.14, 0.12, d - 0.14, '#5b4230'); const n = Math.max(1, Math.round(w / 0.75)); for (let i = 0; i < n; i++) this.plant('bloom', x + ((i + 0.5) / n - 0.5) * (w - 0.2), y + h - 0.12, z, 0.85, i * 2); return this; }
  /** Striped cloth over a window or a door, facing +z. */
  awning(x: number, y: number, z: number, w: number, a: string, b: string, out = 1, drop = 0.55): this {
    const n = Math.max(4, Math.round(w / 0.36)), ang = Math.atan2(drop, out), L = Math.hypot(drop, out); this.as('none');
    for (let i = 0; i < n; i++) { const px = x - w / 2 + (w * (i + 0.5)) / n, c = i % 2 ? a : b; this.add(new THREE.BoxGeometry(w / n, 0.05, L).rotateX(ang).translate(px, y - drop / 2, z + out / 2), c).box(px, y - drop - 0.2, z + out, w / n, 0.22, 0.05, c); }
    return this.as();
  }
  lantern(x: number, y: number, z: number): this { return this.as('none').box(x, y + 0.16, z - 0.1, 0.06, 0.06, 0.24, '#2f3a36').box(x, y - 0.2, z + 0.06, 0.2, 0.32, 0.2, '#ffe9a8').box(x, y + 0.12, z + 0.06, 0.28, 0.07, 0.28, '#2f3a36').as(); }
  /** Half-cylinder vault along z. */
  vault(x: number, y: number, z: number, w: number, h: number, d: number, c: string, edge: string): this {
    this.raw(surface(18, 1, (u, v, o) => { const a = Math.PI * u; o.set(x + Math.cos(a) * (w / 2), y + Math.sin(a) * h, z + (0.5 - v) * d); }, () => new THREE.Color(c), false));
    for (let i = 1; i < d / 1.5; i++) this.raw(surface(18, 1, (u, v, o) => { const a = Math.PI * u; o.set(x + Math.cos(a) * (w / 2 + 0.05), y + Math.sin(a) * (h + 0.05), z - d / 2 + i * 1.5 + (0.5 - v) * 0.14); }, () => new THREE.Color(edge), false));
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
    this.raw(side(1, c), 'metal').raw(side(-1, under), 'plank');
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
    return this.plant(kind === 'pine' ? 'pine' : kind === 'poplar' ? 'poplar' : c.length % 2 && s > 1 ? 'oak' : 'broad', x, 0, z, s * 0.78, x * 3 + z);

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

export interface HallOpts { h?: number; wall?: string; roof?: string; accent: string; /** the colour of this kind of building: its roof, in every age */ tone?: string; doors?: number; floors?: number; seed?: number; tower?: boolean; /** what the walls of the first age are made of */ of?: Pat }
/** The body of a building in the style of its level. Front faces +z. */
export function hall(k: Kit, lv: number, x: number, z: number, w: number, d: number, o: HallOpts): number {
  const fl = o.floors ?? 1, front = z + d / 2, back = z - d / 2, L = x - w / 2, Rr = x + w / 2;
  const nx = Math.max(2, Math.round(w / 2.4)), nz = Math.max(1, Math.round(d / 2.6));
  const sides = (y: number, n: number, ww: number, hh: number, fr: string, bars = true, arch = false) => {
    k.windows(Rr, y, z, d - 1, n, ww, hh, fr, Math.PI / 2, bars, arch).windows(L, y, z, d - 1, n, ww, hh, fr, -Math.PI / 2, bars, arch);
  };
  const cols = (n: number, W: number) => Array.from({ length: n }, (_, i) => x - W / 2 + (W * (i + 0.5)) / n);
  if (lv <= 1) {
    // brick, quoins, shutters and a tiled roof with dormers
    const h = (o.h ?? 3) + (fl - 1) * 2.8, wall = o.wall ?? '#cf8f68', roof = o.tone ? blend(o.tone, '#8a6a58', 0.12) : o.roof ?? '#c0573a', dark = shade(roof, -0.09), of = o.of ?? 'brick', W = w - 1, cream = '#f7f1e4';
    k.as('stone').box(x, 0, z, w + 0.36, 0.62, d + 0.36, '#c9bfae').as(of).box(x, 0.62, z, w, h - 0.62, d, wall).as('none').box(x, 0.6, z, w + 0.44, 0.1, d + 0.44, '#e6dcc9').box(x, h - 0.3, z, w + 0.2, 0.2, d + 0.2, cream).box(x, h - 0.12, z, w + 0.46, 0.16, d + 0.46, cream);
    for (const px of [L, Rr]) for (const pz of [front, back]) for (let i = 0; i < (h - 1) / 0.5; i++) { const a = i % 2 ? 0.62 : 0.4, b = i % 2 ? 0.4 : 0.62; k.box(px - Math.sign(px - x) * (a / 2 - 0.05), 0.7 + i * 0.5, pz - Math.sign(pz - z) * (b / 2 - 0.05), a, 0.42, b, '#ecdfc6'); }
    for (let f = 0; f < fl; f++) {
      const y = 1.05 + f * 2.8, arch = f === 0 && fl === 1; k.windows(x, y, front, W, nx, 0.95, 1.3, cream, 0, true, arch).windows(x, y, back, W, nx, 0.95, 1.3, cream, Math.PI); sides(y, nz, 0.95, 1.3, cream);
      for (const px of cols(nx, W)) { if (Math.abs(px - x) < 1 && f === 0) continue; for (const e of [-1, 1]) for (const [zz, sg] of [[front, 1], [back, -1]] as const) { k.as('plank').box(px + e * 0.84, y - 0.02, zz + sg * 0.06, 0.4, 1.36, 0.08, o.accent); } if (f || nx > 3) k.planter(px, front + 0.3, 1.15, '#8a5b3c', y - 0.44, 0.34, 0.28); }
      if (f) k.as('none').box(x, y - 0.75, z, w + 0.16, 0.16, d + 0.16, cream);
    }
    k.as(of); if (w / d > 1.7) k.gable(x, h, z, w, 2.1, d, roof, dark, 0.55, 'x', wall); else k.hip(x, h, z, w, 2.4, d, roof, dark, 0.6); k.as();
    // dormers look out of the front slope
    if (w > 6.5) for (const e of w > 11 ? [-0.28, 0, 0.28] : [-0.22, 0.22]) { const px = x + w * e, zz = front - d * 0.2; k.as('plaster').box(px, h + 0.4, zz, 1.3, 1.25, 1.5, cream).as().pane(px, h + 0.72, zz + 0.76, 0.75, 0.72, 0.06).box(px, h + 0.72, zz + 0.8, 0.06, 0.72, 0.05, cream).gable(px, h + 1.6, zz, 1.4, 0.6, 1.7, roof, dark, 0.14, 'z', cream); }
    for (const e of w > 9 ? [-0.34, 0.34] : [0.3]) { const cx = x + w * e, cz = z - d * 0.2; k.as('brick').box(cx, h + 0.4, cz, 0.85, 2.6, 0.7, '#b56a4c').as('none').box(cx, h + 2.95, cz, 1.05, 0.18, 0.9, '#e5d8c2'); for (const q of [-0.2, 0.2]) k.cyl(cx + q, h + 3.1, cz, 0.13, 0.42, '#c0704e', 0.11, 8); }
    // porch
    k.as('stone').box(x, 0, front + 0.95, 3.2, 0.18, 1.9, '#d8cfbe').box(x, 0.18, front + 0.7, 2.8, 0.18, 1.4, '#d8cfbe').as(); k.door(x, front, 1.35, 2.1, shade(o.accent, -0.05), cream, 0.34); k.box(x, 2.16, front + 0.1, 1.2, 0.34, 0.08, '#8fb6c4');
    for (const e of [-1, 1]) k.as('none').cyl(x + e * 1.15, 0.36, front + 1.2, 0.13, 2.4, cream, 0.1, 10).box(x + e * 1.15, 0.36, front + 1.2, 0.36, 0.16, 0.36, cream).box(x + e * 1.15, 2.66, front + 1.2, 0.34, 0.12, 0.34, cream).as().lantern(x + e * 0.98, 2, front + 0.14);
    k.gable(x, 2.78, front + 0.65, 2.8, 0.85, 1.5, roof, dark, 0.2, 'z', cream);
    for (const e of [-1, 1]) { k.plant('bush', x + e * (w / 2 - 0.4), 0, front + 0.85, 0.95, e).plant('bush', x + e * (w / 2 + 0.75), 0, back + d * 0.35, 0.9, 1); }
    // ivy climbs one corner
    for (let i = 0; i < 9; i++) k.plant('bush', Rr + 0.02, 0.2 + i * 0.32, back + 0.7 + Math.sin(i * 2.4) * 0.5, 0.5 - i * 0.022, i);
    return h + 2.3;
  }
  if (lv === 2) {
    // the thirties: cream walls, stepped tops, striped awnings
    const h = (o.h ?? 3.8) + (fl - 1) * 3, wall = o.wall ?? '#f0e4ca', trim = '#d3b681', fr = '#5f4a34';
    k.as('stone').box(x, 0, z, w + 0.3, 0.75, d + 0.3, '#b8a78a').as('plaster').box(x, 0.75, z, w, h - 0.75, d, wall).as('none').box(x, 0.75, z, w + 0.36, 0.1, d + 0.36, trim);
    for (let i = 0; i <= nx; i++) for (const zz of [front, back]) k.as('plaster').box(L + (w * i) / nx, 0.3, zz, 0.46, h + 0.5, 0.4, shade(wall, 0.045)).as('none').box(L + (w * i) / nx, h + 0.8, zz, 0.3, 0.22, 0.3, trim);
    for (let i = 0; i <= nz; i++) for (const xx of [L, Rr]) k.as('plaster').box(xx, 0.3, back + (d * i) / nz, 0.4, h + 0.5, 0.46, shade(wall, 0.045));
    k.as(); for (let f = 0; f < fl; f++) { const y = 1.15 + f * 3, wh = (h - 2) / fl - (fl > 1 ? 0.5 : 0); k.windows(x, y, front, w, nx, 1.05, wh, fr, 0).windows(x, y, back, w, nx, 1.05, wh, fr, Math.PI); sides(y, nz, 1.05, wh, fr); if (f === 0) for (const px of cols(nx, w)) if (Math.abs(px - x) > Math.min(4, w * 0.3) / 2 + 0.4) k.awning(px, y + wh + 0.18, front + 0.08, 1.7, o.accent, '#fbf6ea', 0.85, 0.5); }
    k.as('none').box(x, h, z, w + 0.8, 0.3, d + 0.8, trim).box(x, h + 0.3, z, w + 0.5, 0.12, d + 0.5, '#fbf3df').as('plaster').box(x, h + 0.42, z, w + 0.2, 0.55, d + 0.2, wall).as('pave').box(x, h + 0.42, z, w - 0.5, 0.6, d - 0.5, o.tone ? blend(o.tone, '#d8d2c0', 0.22) : '#9a978a').as();
    const tw = Math.min(4.2, w * 0.32);
    k.as('plaster').box(x, 0, front + 0.35, tw, h + 1.7, 1.1, wall).box(x, h + 1.7, front + 0.35, tw * 0.74, 0.5, 0.95, wall).box(x, h + 2.2, front + 0.35, tw * 0.48, 0.45, 0.82, wall).as('none').box(x, h + 1.66, front + 0.35, tw + 0.16, 0.14, 1.24, trim).box(x, h + 2.16, front + 0.35, tw * 0.74 + 0.12, 0.1, 1.06, trim).box(x, h + 2.62, front + 0.35, tw * 0.48 + 0.1, 0.1, 0.92, trim);
    for (const s of [-1, 0, 1]) k.box(x + s * tw * 0.24, 3.35, front + 0.92, 0.24, h - 2.1, 0.12, o.accent).box(x + s * tw * 0.24, h + 1.2, front + 0.92, 0.36, 0.18, 0.16, trim);
    k.as('stone').box(x, 0, front + 1.5, tw + 0.8, 0.16, 1.7, '#d8cbb0').box(x, 0.16, front + 1.2, tw + 0.2, 0.14, 1.1, '#d8cbb0').as(); k.door(x, front + 0.9, 1.7, 2.4, '#7a4c2c', trim, 0.28).lantern(x - 1.25, 2.1, front + 1.02).lantern(x + 1.25, 2.1, front + 1.02).box(x, 2.95, front + 1.6, tw * 0.9, 0.18, 1.5, trim);
    // glass lanterns let light into the hall
    for (const e of w > 8 ? [-0.29, 0.29] : [0]) { const gw = Math.min(3, w * 0.24), gd = d * 0.5; k.box(x + w * e, h + 1, z, gw + 0.2, 0.25, gd + 0.2, '#e9e2d0').add(new THREE.CylinderGeometry(0.05, gw * 0.62, 0.8, 4, 1).rotateY(Math.PI / 4).scale(1, 1, gd / gw).translate(x + w * e, h + 1.62, z), '#9cc3cf', 'glass'); }
    for (const e of [-1, 1]) k.planter(x + e * (tw / 2 + 1.2), front + 0.75, 1.5, '#d8cbb0').plant('bush', x + e * (w / 2 - 0.5), 0, front + 0.8, 0.9, e);
    return h + 2;
  }
  if (lv === 3) {
    // the sixties: brick, ribbons of glass, thin white edges
    const f = Math.max(1, fl), fh = o.h ? o.h / f + 0.3 : 3.2, h = fh * f, wall = o.wall ?? '#c8755a', brick = new THREE.Color(wall).getHSL({ h: 0, s: 0, l: 0 }).l < 0.62;
    k.as(brick ? 'brick' : 'plaster').box(x, 0, z, w - 0.4, h, d - 0.4, wall).box(L + 0.2, 0, z, 0.5, h + 0.9, d + 0.5, wall).box(Rr - 0.2, 0, z, 0.5, h + 0.9, d + 0.5, wall).as();
    for (let i = 0; i < f; i++) {
      const y = i * fh;
      k.as('none').box(x, y, z, w + 0.1, 0.36, d + 0.12, '#e6e2d6').as().pane(x, y + 1.05, z, w - 0.8, fh - 1.75, d - 0.2, '#6b9db0');
      for (let j = 1; j < nx * 2; j++) for (const zz of [front - 0.08, back + 0.08]) k.box(L + 0.1 + ((w - 0.2) * j) / (nx * 2), y + 1, zz, 0.09, fh - 1.65, 0.18, '#f7f5ee');
      k.box(x, y + 0.96, z, w - 0.6, 0.1, d - 0.06, '#f7f5ee').box(x, y + fh - 0.72, z, w - 0.6, 0.12, d + 0.02, '#f7f5ee'); for (let j = 0; j < nx * 2; j++) if ((j * 5 + i) % 4 === 0) k.box(L + 0.1 + ((w - 0.2) * (j + 0.5)) / (nx * 2), y + 0.4, front - 0.12, (w - 0.2) / (nx * 2) - 0.1, 0.55, 0.1, o.accent);
    }
    k.as('none').box(x, h, z, w + 1.2, 0.3, d + 1.2, '#f1eee4').box(x, h + 0.02, z, w + 1.3, 0.1, d + 1.3, '#c9c4b6').as('pave').box(x, h + 0.3, z, w - 0.4, 0.06, d - 0.4, o.tone ? blend(o.tone, '#d8d6cc', 0.18) : '#a7a59b').as();
    k.as('metal').box(x + w * 0.05, h + 0.36, z - d * 0.12, w * 0.32, 1.05, d * 0.36, '#c4c6c1').as('none').cyl(x - w * 0.3, h + 0.36, z - d * 0.1, 0.5, 1, '#d9d9d2', 0.5, 14).cyl(x - w * 0.3, h + 1.36, z - d * 0.1, 0.62, 0.12, '#aeb2ad', 0.62, 14).box(x + w * 0.34, h + 0.36, z + d * 0.1, 0.9, 0.7, 0.9, '#9fa39f').as();
    const cw = Math.min(5.4, w * 0.55);
    k.as('none').box(x, 2.75, front + 1.3, cw, 0.2, 2.9, '#fbfaf5').box(x, 2.72, front + 2.7, cw + 0.05, 0.28, 0.14, o.accent).as(); for (const s of [-1, 1]) k.rod([x + s * cw * 0.42, 0, front + 2.3], [x + s * cw * 0.34, 2.75, front + 2.3], 0.08, '#f2efe6').rod([x + s * cw * 0.3, 0, front + 2.3], [x + s * cw * 0.34, 2.75, front + 2.3], 0.08, '#f2efe6');
    k.as('pave').box(x, 0, front + 1.4, cw + 0.8, 0.12, 2.9, '#d5d1c6').as().pane(x, 0.12, front + 0.02, 2.8, 2.5, 0.14, '#6aa0b2'); for (const e of [-0.7, 0, 0.7]) k.box(x + e, 0.12, front + 0.1, 0.09, 2.5, 0.1, '#f7f5ee');
    for (const e of [-1, 1]) k.planter(x + e * (cw / 2 + 1), front + 0.7, 1.7, '#d9d5ca', 0, 0.9, 0.42).plant('bush', x + e * (w / 2 + 0.7), 0, z, 0.9, e);
    return h + 1.2;
  }
  if (lv === 4) {
    // the nineties: silver vaults, coloured steel, a glass front door
    const h = (o.h ?? 3.6) + (fl - 1) * 2.6, wall = o.wall ?? '#f4f2ec', n = Math.max(1, Math.round(w / 6)), steel = shade(o.accent, 0.02);
    k.as('stone').box(x, 0, z, w + 0.1, 0.5, d + 0.1, '#b9bab4').as('metal').box(x, 0.5, z, w - 0.3, h - 0.5, d - 0.3, wall).as();
    for (let i = 0; i < n; i++) k.vault(L + (w * (i + 0.5)) / n, h, z, w / n, 1.8, d + 0.9, blend('#e4eaeb', o.tone ?? o.accent, i % 2 ? 0.62 : 0.8), '#ffffff');
    k.as('none').box(x, h - 0.45, z, w + 0.14, 0.5, d + 0.14, o.accent).box(x, h - 0.62, z, w + 0.1, 0.12, d + 0.1, '#ffffff'); for (let i = 0; i <= n; i++) { const px = L + (w * i) / n; for (const zz of [front + 0.42, back - 0.42]) k.rod([px, 0, zz], [px, h + 0.1, zz], 0.13, steel, 10).ball(px, h + 0.15, zz, 0.2, steel, 1, 10); }
    k.as(); for (const px of cols(nx, w)) for (const s of [1, -1]) for (let q = 0; q < fl; q++) { const y = 1.85 + q * 2.6, zz = z + s * (d / 2 - 0.12); k.add(new THREE.CylinderGeometry(0.74, 0.74, 0.16, 22).rotateX(Math.PI / 2).translate(px, y, zz), '#ffffff'); k.add(new THREE.CylinderGeometry(0.6, 0.6, 0.22, 22).rotateX(Math.PI / 2).translate(px, y, zz), '#5a92a8', 'glass'); k.box(px, y - 0.6, zz, 0.06, 1.2, 0.26, '#ffffff'); }
    sides(1.3, nz, 1.4, h - 2.3, '#ffffff', false);
    k.as('pave').box(x, 0, front + 1.5, 5, 0.14, 2.6, '#d8d8d2').as().pane(x, 0.14, front + 0.2, 3.4, 3, 1.4, '#79b3c8'); for (const e of [-1.7, -0.55, 0.55, 1.7]) k.box(x + e, 0.14, front + 0.92, 0.08, 3, 0.1, '#ffffff');
    k.as('none').box(x, 3.14, front + 0.9, 4.6, 0.2, 2.8, '#ffffff').box(x, 3.1, front + 2.25, 4.6, 0.3, 0.12, o.accent).as(); for (const e of [-1, 1]) k.rod([x + e * 2.1, 3.3, front + 2.1], [x + e * 1.4, h + 0.6, front - 0.1], 0.04, '#c7ced0').rod([x + e * 2.1, 0, front + 2.1], [x + e * 2.1, 3.14, front + 2.1], 0.08, '#ffffff').planter(x + e * 3.6, front + 0.9, 1.6, '#e6e6e0', 0, 0.8, 0.45);
    return h + 1.8;
  }
  // today: glass behind timber, a floating white roof, plants on top
  const h = (o.h ?? 4.2) + (fl - 1) * 2.7, wall = o.wall ?? '#f7f6f1', wood = '#cf9c5e';
  k.as('stone').box(x, 0, z, w, 0.3, d, '#cfcfca').as('plaster').box(x - w * 0.2, 0.3, z - d * 0.12, w * 0.45, h - 0.2, d * 0.6, wall).as().pane(x, 0.3, z, w - 0.7, h, d - 0.7, '#86bccf');
  for (let i = 0; i < fl; i++) k.box(x, 0.3 + (h * (i + 1)) / fl - 0.3, z, w - 0.5, 0.24, d - 0.5, '#f5f4f0');
  k.as('plank'); const fins = Math.round(w / 0.62), many = Math.round(d / 0.75);
  for (let i = 0; i <= fins; i++) if (Math.abs(i / fins - 0.5) > 0.13) k.box(L + 0.2 + ((w - 0.4) * i) / fins, 0.3, front - 0.2, 0.13, h, 0.46, i % 8 === 3 ? o.accent : wood);
  for (let i = 0; i <= fins; i++) k.box(L + 0.2 + ((w - 0.4) * i) / fins, 0.3, back + 0.2, 0.13, h, 0.46, wood);
  for (let i = 0; i <= many; i++) for (const xx of [L + 0.2, Rr - 0.2]) k.box(xx, 0.3, back + 0.2 + ((d - 0.4) * i) / many, 0.46, h, 0.13, wood);
  k.as(); k.wave(x, h + 0.25, z, w + 1.8, d + 1.8, 0.75, o.tone ? blend('#fdfdfa', o.tone, 0.66) : '#fdfdfa', wood);
  const top = (px: number, pz: number) => h + 0.53 + Math.sin(((px - x) / (w + 1.8) + 0.5) * Math.PI) * 0.75 + Math.cos(((pz - z) / (d + 1.8)) * Math.PI) * 0.19;
  for (let i = 0; i < Math.floor(w / 2.6); i++) { const px = L + 1.6 + i * 2.5, pz = z - d * 0.16; if (px > Rr - 1) break; k.box(px, top(px, pz) + 0.02, pz, 2.2, 0.1, 1.5, '#dfe3e4').add(new THREE.BoxGeometry(2.1, 0.06, 1.4).rotateX(0.22).translate(px, top(px, pz) + 0.3, pz), '#27456b', 'glass'); }
  for (let i = 0; i < Math.floor(w / 2); i++) { const px = L + 1 + i * 2, pz = z + d * 0.22; k.plant(i % 2 ? 'bush' : 'bloom', px, top(px, pz) - 0.08, pz, i % 2 ? 0.7 : 1, i); }
  k.as('pave').box(x, 0, front + 1.4, Math.min(7, w * 0.7), 0.12, 2.6, '#dcd9d0').as().pane(x, 0.3, front - 0.1, w * 0.24, 2.9, 0.5, '#a6d3e0').box(x, 3.2, front + 0.8, Math.min(5, w * 0.45), 0.2, 2.3, o.accent); for (const e of [-1, 1]) k.planter(x + e * Math.min(3, w * 0.32), front + 1.1, 1.3, '#efece4', 0, 1.1, 0.5).plant('broad', x + e * Math.min(3, w * 0.32), 0.4, front + 1.1, 0.42, e);
  return h + 1.6;
}
export function blend(a: string, b: string, t: number): string { return `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`; }
