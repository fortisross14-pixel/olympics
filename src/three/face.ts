import * as THREE from 'three';
import { clamp, lerp, rng, smooth } from '../sim/rng';
import { cut, mix, type P, type Tri } from './cut';
import { ball, merge, paint, surface, tube } from './geo';
import { G, eyeMat, hairField, hairMat } from './head';
import { mixHex, type Look } from './look';

/** A sculpted head, prepared by tools/rig-head.py: crown at y 1.06, chin at -1.03, looking along +z. */
export interface FaceData {
  pos: number[]; idx: number[]; /** the same points with fewer triangles, for people seen from far away */ low: number[]; /** 1 in the open, less in the folds */ ao: number[]; /** two eyeballs: middle and size */ eyes: Array<[number, number, number, number]>;
  marks: { nose: number; tip: number; mouth: number; under: number; chin: number; /** half the width of the mouth */ lips: number; /** 1 for a sculpt that is already plump */ full?: number; /** 1 for a sculpt with full lips */ pout?: number; /** middle x, y, z, half height, half depth */ ear: number[] };
  /** how far the skin is from the middle in every direction, ears left out */ skull: { na: number; ne: number; r: number[] };
}
/** The neck the head is put on, in head units: how far its skin is from a line up the middle (at depth z), for every direction and height. */
export interface Seat { z: number; r: (az: number, y: number) => number }
const MID = new THREE.Vector3(0, 0.1, -0.05), DOWN = Math.PI * 0.93;

/**
 * The same sculpt becomes many people: every part of the face moves by how much this person differs from the average.
 * All of it is smooth, so skin, eyes, brows, hair and beard can go through the same change and stay together.
 */
function reshape(f: FaceData, k: Look, seat?: Seat): (p: THREE.Vector3) => THREE.Vector3 {
  const m = f.marks, M = k.sex === 'M', e = f.eyes[1], ex = Math.abs(e[0]), ey = e[1];
  const jaw = clamp(k.jaw - (M ? 1.05 : 0.93), -0.17, 0.17) * (M ? 0.8 : 0.5), chinW = clamp(k.chinW - (M ? 1.08 : 0.9), -0.24, 0.24) * (M ? 1 : 0.6), chinL = clamp(k.chinLen - (M ? 0.02 : -0.015), -0.025, 0.07) * (M ? 1.4 : 0.9);
  const noseW = clamp(k.noseW - (M ? 1.12 : 0.95), -0.36, 0.5), noseH = clamp(k.noseH - 1, -0.36, 0.4), noseL = clamp(k.noseLen - (M ? 1.02 : 0.93), -0.17, 0.17), lips = clamp(k.lipFull - (M ? 0.95 : 1.2) - (m.pout ?? 0) * 0.45, -0.45, 0.85) * (M ? 1 : 0.7);
  const covered = ['bob', 'long', 'waves'].includes(k.hairStyle), heavy = clamp((k.mass - 0.42) * 1.1, -0.35, 0.8) * (1 - 0.7 * (m.full ?? 0)), smile = clamp(k.smile, -0.1, 0.6), brow = clamp(k.brow - (M ? 1.05 : 0.35), -0.7, 0.7), cheek = clamp(k.cheek - 1, -0.6, 0.7), wide = clamp(k.faceW - (M ? 1 : 0.955), -0.1, 0.1), eyeS = clamp(k.eyeSize / (M ? 0.98 : 1.1) - 1, -0.16, 0.16), gap = clamp(k.eyeGap - 1, -0.1, 0.1) * 0.7;
  return (p) => {
    let { x, y, z } = p; const ax = Math.abs(x), s = Math.sign(x), front = smooth(-0.15, 0.35, z), low = smooth(-0.1, -0.62, y), neck = smooth(m.chin + 0.1, m.chin - 0.12, y - 0.25 * Math.max(0, z)) * smooth(0.45, 0.1, z);
    // eyes: bigger, further apart, tilted
    const ge = G(ax, ex, 0.2) * G(y, ey, 0.17) * front; let dx = s * gap * ge + (x - s * ex) * eyeS * ge, dy = (y - ey) * eyeS * ge * 1.4 + (ax - ex) * (k.eyeTilt - 0.02) * 1.1 * ge, dz = 0;
    // nose
    const gn = G(ax, 0, 0.17) * smooth(m.nose - 0.1, m.nose + 0.03, y) * smooth(ey + 0.1, m.nose + 0.1, y) * front; dx += x * noseW * 0.95 * gn; dz += (noseH * 0.13 + 0.03 * (noseW > 0.15 ? -1 : 0)) * gn * smooth(ey + 0.05, m.tip, y); dy -= noseL * 0.32 * G(ax, 0, 0.2) * G(y, m.nose + 0.03, 0.15) * front;
    dz += 0.05 * k.noseHump * G(ax, 0, 0.075) * G(y, lerp(ey, m.tip, 0.42), 0.1) * front; dy += 0.05 * (k.noseTip - (M ? 0 : 0.4)) * G(ax, 0, 0.1) * G(y, m.tip, 0.09) * front;
    // mouth
    const gm = smooth(m.lips * 1.5, m.lips * 0.7, ax) * front, t = y - m.mouth; dy += t * lips * 0.42 * gm * G(t, 0, 0.13); dz += lips * 0.055 * gm * G(t, 0, 0.1); dx += x * (k.mouthW - 1) * 0.8 * G(t, 0, 0.16) * smooth(m.lips * 2, m.lips, ax) * front;
    dy += (smile + 0.02) * 0.085 * G(ax, m.lips, 0.13) * G(t, 0, 0.11) * front;
    // brow, cheeks, jaw, chin
    dz += brow * 0.045 * G(ax, 0.26, 0.24) * G(y, ey + 0.13, 0.09) * front; dz += cheek * 0.05 * G(ax, 0.43, 0.15) * G(y, m.tip + 0.02, 0.16) * front; dx += s * cheek * 0.035 * G(ax, 0.52, 0.14) * G(y, m.tip, 0.17) * front;
    const side = low * (1 - neck); dx += x * (jaw + heavy * 0.2) * side; dz += heavy * 0.05 * G(ax, 0.38, 0.2) * G(y, m.mouth + 0.04, 0.2) * front; dx += x * chinW * 0.5 * G(y, m.chin + 0.1, 0.17) * smooth(0.36, 0.12, ax) * front;
    dy -= chinL * smooth(m.under + 0.03, m.chin + 0.05, y) * (1 - neck) + heavy * 0.1 * G(ax, 0.2, 0.22) * smooth(m.chin + 0.12, m.chin - 0.05, y) * smooth(0.75, 0.25, z) * (1 - neck); dx += x * wide;
    // ears turn and grow about where they are fixed
    const q = m.ear, w = smooth(q[0] - 0.1, q[0] - 0.01, ax) * smooth(q[3] * 1.5, q[3] * 1.02, Math.abs(y - q[1])) * smooth(q[4] * 2, q[4] * 1.1, Math.abs(z - q[2])); dy += (y - q[1]) * (k.ear - 1) * w; dz += (z - q[2]) * (k.ear - 1) * w; dx += s * (ax - q[0] + 0.07) * (k.ear - 1) * w;
    if (covered) { const u = smooth(q[0] - 0.13, q[0] - 0.02, ax) * smooth(q[3] * 1.5, q[3] * 1.05, Math.abs(y - q[1])) * smooth(q[4] * 2, q[4] * 1.2, Math.abs(z - q[2])); dx -= s * Math.max(0, ax + s * dx - q[0] + 0.12) * u; }
    // the end of the neck lies on the neck of the body
    if (seat) { const e = -1.16 - 0.2 * Math.max(-0.75, z), w = smooth(e + 0.36 + 0.16 * (m.full ?? 0), e + 0.14 + 0.08 * (m.full ?? 0), y); if (w > 0) { const X = x + dx, Z = z + dz - seat.z, r = Math.hypot(X, Z) || 1e-6, to = lerp(1, (seat.r(Math.atan2(X, Z), y + dy) + 0.009) / r, w); dx = X * to - x; dz = Z * to + seat.z - z; } }
    return p.set(x + dx, y + dy, z + dz);
  };
}

const paints = new Map<string, THREE.CanvasTexture>(); let board: HTMLCanvasElement | null = null;
/** Everything that is colour and not shape, painted as seen from the front: lips, warmth, stubble, freckles, lines. */
function skinPaint(f: FaceData, k: Look, size: number): THREE.CanvasTexture {
  const S = 512, c = (board ??= document.createElement('canvas')); c.width = c.height = S; const g = c.getContext('2d')!, m = f.marks, e = f.eyes[1], ex = Math.abs(e[0]), ey = e[1], r = rng(k.seed);
  const X = (x: number) => (x / 1.7 + 0.5) * S, Y = (y: number) => (0.5 - y / 2.3) * S, R = (d: number) => (d / 1.7) * S; g.fillStyle = k.skin; g.fillRect(0, 0, S, S);
  const blob = (x: number, y: number, rx: number, ry: number, col: string, al: number) => { g.save(); g.translate(X(x), Y(y)); g.scale(1, (ry / rx) * (1.7 / 2.3)); const q = g.createRadialGradient(0, 0, 0, 0, 0, R(rx)); q.addColorStop(0, col); q.addColorStop(1, col + '00'); g.globalAlpha = al; g.fillStyle = q; g.fillRect(-R(rx), -R(rx), R(rx) * 2, R(rx) * 2); g.restore(); };
  const warm = mixHex(k.skin, '#c4443a', 0.42), dark = mixHex(k.skin, '#3a1a12', 0.5), light = mixHex(k.skin, '#ffffff', 0.3), W = k.sex === 'W';
  for (const s of [-1, 1]) { blob(s * 0.4, m.tip - 0.02, 0.28, 0.24, warm, W ? 0.5 : 0.4); blob(s * ex, ey + 0.05, 0.25, 0.18, dark, W ? 0.34 : 0.24); }
  blob(0, m.tip, 0.15, 0.14, warm, 0.45); blob(0, m.chin + 0.12, 0.2, 0.14, warm, 0.22); blob(0, 0.55, 0.45, 0.3, light, 0.2);
  const w = m.lips, my = m.mouth, fat = 1 + 0.3 * (m.pout ?? 0), up = (m.nose - m.mouth) * 0.52 * fat, dn = (m.mouth - m.under) * 0.72 * fat;
  const lip = (h: number, bow: number) => { g.beginPath(); g.moveTo(X(-w), Y(my)); g.bezierCurveTo(X(-w * 0.62), Y(my + h * 0.72), X(-w * 0.34), Y(my + h * 1.06), X(-w * 0.17), Y(my + h)); g.quadraticCurveTo(X(0), Y(my + h * bow), X(w * 0.17), Y(my + h)); g.bezierCurveTo(X(w * 0.34), Y(my + h * 1.06), X(w * 0.62), Y(my + h * 0.72), X(w), Y(my)); g.quadraticCurveTo(X(0), Y(my - 0.008), X(-w), Y(my)); };
  g.save(); g.filter = `blur(${S / 230}px)`; g.fillStyle = mixHex(k.lip, '#3c1512', 0.14); lip(up, 0.72); g.fill(); g.fillStyle = k.lip; lip(-dn, 1.0); g.fill();
  g.strokeStyle = mixHex(k.lip, '#1e0806', 0.6); g.lineWidth = S / 170; g.lineCap = 'round'; g.beginPath(); g.moveTo(X(-w * 1.03), Y(my)); g.quadraticCurveTo(X(0), Y(my - 0.01), X(w * 1.03), Y(my)); g.stroke(); g.restore();
  if (k.freckles) { g.fillStyle = mixHex(k.skin, '#8a4a22', 0.6); for (let i = 0; i < 90 * k.freckles + 20; i++) { const a = r() * 6.28, q = Math.sqrt(r()); g.globalAlpha = 0.25 + r() * 0.4; g.beginPath(); g.arc(X(Math.cos(a) * q * 0.5), Y(m.tip + 0.08 + Math.sin(a) * q * 0.17), 0.8 + r() * 1.4, 0, 7); g.fill(); } g.globalAlpha = 1; }
  if (k.mole) { g.fillStyle = mixHex(k.skin, '#2a120a', 0.7); g.beginPath(); g.arc(X(k.mole * 0.38), Y(-0.42 + Math.abs(k.mole) * 0.2), 2.6, 0, 7); g.fill(); }
  const old = clamp((k.age - 33) / 30, 0, 1); if (old > 0) {
    g.strokeStyle = dark; g.lineCap = 'round'; g.filter = `blur(${S / 400}px)`; const line = (p: number[], t: number, al: number) => { g.globalAlpha = al * old; g.lineWidth = t; g.beginPath(); g.moveTo(X(p[0]), Y(p[1])); g.quadraticCurveTo(X(p[2]), Y(p[3]), X(p[4]), Y(p[5])); g.stroke(); };
    for (const y of [0.42, 0.51, 0.6]) line([-0.34, y, 0, y + 0.03, 0.34, y], 2.2, 0.5); for (const s of [-1, 1]) { line([s * 0.17, m.nose + 0.04, s * 0.33, m.nose - 0.05, s * 0.36, m.mouth - 0.02], 3, 0.6); for (const q of [-0.04, 0, 0.05]) line([s * (ex + 0.19), ey + q, s * (ex + 0.24), ey + q * 1.6, s * (ex + 0.29), ey + q * 2.4], 1.7, 0.55); line([s * (ex - 0.13), ey - 0.13, s * ex, ey - 0.18, s * (ex + 0.12), ey - 0.12], 2.2, 0.5); }
  }
  // on the campus a face is a few dots tall: keep no more than can be seen
  const o = document.createElement('canvas'); o.width = o.height = size; const q = o.getContext('2d')!; q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, size, size);
  const t = new THREE.CanvasTexture(o); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = size > 128 ? 4 : 1; return t;
}

interface Ready { tris: Tri[]; low: Tri[]; at: Map<P, number> }
const ready = new Map<FaceData, Ready>();
function open(f: FaceData): Ready {
  let q = ready.get(f); if (q) return q; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(f.pos, 3)); g.setIndex(f.idx); g.computeVertexNormals(); const n = g.attributes.normal, at = new Map<P, number>();
  const p = f.ao.map((_, i): P => { const o = { x: f.pos[i * 3], y: f.pos[i * 3 + 1], z: f.pos[i * 3 + 2], nx: n.getX(i), ny: n.getY(i), nz: n.getZ(i), arm: f.ao[i], leg: 0, k: [2], w: [1] }; at.set(o, i); return o; }), [tris, low] = [f.idx, f.low].map((l) => { const o: Tri[] = []; for (let i = 0; i < l.length; i += 3) o.push([p[l[i]], p[l[i + 1]], p[l[i + 2]]]); return o; });
  ready.set(f, (q = { tris, low, at })); return q;
}
/** Each triangle becomes four, for small crisp shapes on a coarse surface. */
function finer(l: Tri[]): Tri[] { const made = new Map<P, Map<P, P>>(), half = (a: P, b: P) => { let q = made.get(a)?.get(b); if (!q) { q = mix(a, b, 0.5); for (const [u, v] of [[a, b], [b, a]]) { let m = made.get(u); if (!m) made.set(u, (m = new Map())); m.set(v, q); } } return q; }; return l.flatMap(([a, b, c]): Tri[] => { const d = half(a, b), e = half(b, c), g = half(c, a); return [[a, d, g], [d, b, e], [g, e, c], [d, e, g]]; }); }
function mesh(l: Tri[], place: (p: P, o: THREE.Vector3) => void, tint: (p: P, c: THREE.Color) => void, uv?: (p: P) => [number, number]): THREE.BufferGeometry {
  const at = new Map<P, number>(), pos: number[] = [], col: number[] = [], U: number[] = [], idx: number[] = [], v = new THREE.Vector3(), c = new THREE.Color();
  for (const t of l) for (const p of t) { let i = at.get(p); if (i === undefined) { at.set(p, (i = at.size)); place(p, v); pos.push(v.x, v.y, v.z); tint(p, c); col.push(c.r, c.g, c.b); U.push(...(uv ? uv(p) : [0, 0])); } idx.push(i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** How thick the beard is at a point of the face; below zero there is none. Every shape is a distance from its own edge, so it thins out towards it. */
function beardOn(f: FaceData, kind: Look['beard']): ((x: number, y: number, a: number, z: number) => number) | null {
  const m = f.marks, w = m.lips, top = m.mouth + (m.nose - m.mouth) * 0.5, thick = (d: number, t: number) => lerp(-0.045, t, smooth(-0.035, 0.05, d));
  const stache = (x: number, y: number) => { const q = Math.abs(x) / (w * 1.12), c = lerp((top + m.nose) / 2 - 0.004, m.mouth + 0.015, q ** 2.2), h = 0.05 * (1 - 0.35 * q); return Math.min(h - Math.abs(y - c), (1 - q) * 0.12); };
  const round = (x: number, y: number) => (Math.hypot(x / (w * 1.04), (y - m.mouth + 0.012) / 0.115) - 1) * 0.1;
  const jaw = (y: number, a: number) => Math.min((lerp(m.mouth - 0.02, 0.06, smooth(0.3, 1.45, a) * 0.6 + clamp((a - 0.35) / 1.05, 0, 1) * 0.4) - y) * 0.8, (1.66 - a) * 0.5, y - lerp(-1.16, -0.68, smooth(0.4, 1.55, a)));
  const chin = (x: number, y: number, z: number) => Math.min(w * 0.95 - Math.abs(x), y + 1.14, m.mouth + 0.02 - y, (z - 0.3) * 0.6), fore = (y: number, z: number) => z - lerp(-1, 0.16, smooth(-0.8, -1.02, y)), n = (x: number, y: number) => 0.004 * Math.sin(x * 55 + y * 21);
  switch (kind) {
    case 'moustache': return (x, y) => thick(stache(x, y), 0.055) + n(x, y);
    case 'goatee': return (x, y, _a, z) => thick(Math.max(stache(x, y), Math.min(round(x, y), chin(x, y, z))), 0.05 + 0.03 * smooth(-0.7, -0.95, y)) + n(x, y);
    case 'chops': return (x, y, a, z) => thick(Math.min(jaw(y, a), fore(y, z), (a - 0.72) * 0.4), 0.06) + n(x, y);
    case 'full': return (x, y, a, z) => thick(Math.max(stache(x, y), Math.min(round(x, y), Math.max(Math.min(jaw(y, a), fore(y, z)), chin(x, y, z)))), 0.045 + 0.06 * smooth(-0.62, -0.95, y) * smooth(1.2, 0.4, a)) + n(x, y);
    default: return null;
  }
}

export function buildFace(f: FaceData, k: Look, detail: 0 | 1 | 2 = 2, seat?: Seat): THREE.Group {
  const g = new THREE.Group(), warp = reshape(f, k, seat), m = f.marks, { tris, low } = open(f), [E0, E1] = f.eyes, ex = Math.abs(E1[0]), ey = E1[1], W = k.sex === 'W';
  // --- skin ---
  const key = detail + JSON.stringify(k); let tex = paints.get(key); if (!tex) { if (paints.size > 120) { const a = paints.keys().next().value!; paints.get(a)!.dispose(); paints.delete(a); } paints.set(key, (tex = skinPaint(f, k, [128, 256, 512][detail]))); }
  const neck = cut(detail ? tris : low, (p) => p.y + 1.16 + 0.2 * Math.max(-0.75, p.z)), lash = new THREE.Color(mixHex('#2a1a14', k.hair, 0.3)), fold = new THREE.Color(mixHex('#a8604a', k.skin, 0.35)), one = new THREE.Color('#ffffff'), shadow = W || k.age < 18 ? 0 : k.beard === 'stubble' ? 0.6 : k.beard === 'none' ? 0.16 : 0.3, grey = new THREE.Color(mixHex('#8d8580', k.hair, 0.35)), full = beardOn(f, 'full')!;
  const tone = new THREE.Color(), rim = (p: P) => { const [x, y, z, r] = p.x < 0 ? E0 : E1, d = Math.hypot(p.x - x, p.y - y, p.z - z); return smooth(r * 1.1, r * 1.02, d) * (p.z > z ? 1 : 0); };
  const near = (p: P) => { const [x, y, z, r] = p.x < 0 ? E0 : E1; return p.z > z ? smooth(r * 1.5, r * 1.15, Math.hypot(p.x - x, p.y - y, p.z - z)) : 0; };
  const skin = mesh(neck, (p, o) => warp(o.set(p.x, p.y, p.z)), (p, c) => { if (p.arm < 0) return void c.copy(lash); c.copy(one).lerp(fold, (1 - smooth(0.1, 0.85, p.arm)) * 0.75 * (1 - 0.85 * near(p))); if (shadow) { const a = Math.abs(Math.atan2(p.x, p.z + 0.05)), b = p.y < 0.1 && Math.abs(p.x) < m.ear[0] - 0.04 ? smooth(-0.05, 0.05, full(p.x, p.y, a, p.z)) : 0; c.lerp(tone.copy(c).multiply(grey), b * shadow); } const l = rim(p) * (p.y > (p.x < 0 ? E0 : E1)[1] ? 1 : 0.35); if (l > 0) c.lerp(lash, l * (W ? 0.95 : 0.8)); },
    (p) => { const b = smooth(-0.12, -0.42, p.z); return [lerp(p.x, Math.sign(p.x) * 0.84, b) / 1.7 + 0.5, lerp(p.y, Math.max(p.y, 1.02), smooth(-0.42, -0.56, p.z)) / 2.3 + 0.5]; });
  if (seat) { const a = skin.attributes.position, n = skin.attributes.normal, o = new THREE.Vector3(), q = new THREE.Vector3(); for (let i = 0; i < a.count; i++) { const y = a.getY(i), z = a.getZ(i), w = smooth(-0.86, -1.07, y + 0.2 * z); if (w <= 0) continue; o.fromBufferAttribute(n, i).lerp(q.set(a.getX(i), 0, z - seat.z).normalize(), w).normalize(); n.setXYZ(i, o.x, o.y, o.z); } }
  g.add(new THREE.Mesh(skin, new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.7 })));
  // --- eyes: the ball sits where the sculptor left it, the iris is ours ---
  const eyes: THREE.BufferGeometry[] = [], v = new THREE.Vector3(), I = Math.max(0.43, Math.min(0.56, Math.asin(Math.min(1, 0.078 / E1[3])))), ring = (a: number) => (a < 0.17 ? '#0b0908' : a < I * 0.84 ? k.eye : a < I ? mixHex(k.eye, '#0b0908', 0.6) : '#efe9e2');
  for (const [x, y, z, r] of f.eyes) { warp(v.set(x, y, z + r)); const c = new THREE.Vector3(v.x, v.y, v.z - r), A = [0, 0.17, 0.171, I * 0.84, I * 0.841, I, I + 0.001, 0.8, 1.05, 1.35]; const e = surface(detail ? 22 : 9, A.length - 1, (u, w, o) => { const a = A[Math.round(w * (A.length - 1))], t = u * 6.28318, q = r * (1 - 0.09 * smooth(0.7, 1.25, a)); o.set(Math.sin(a) * Math.cos(t) * q, Math.sin(a) * Math.sin(t) * q, Math.cos(a) * q); }, (_p, _u, w) => new THREE.Color(ring(A[Math.floor(w * (A.length - 1))] + 0.001))); e.rotateY(-Math.sign(x) * 0.03); e.translate(c.x, c.y, c.z); eyes.push(e, ball(r * 0.075, '#ffffff', c.x + r * 0.16, c.y + r * 0.17, c.z + r * 0.965, 1, 1, 0.4, 6)); }
  // --- eyebrows: a patch of the face itself, raised a little ---
  const hc = new THREE.Color(k.hair), hair: THREE.BufferGeometry[] = [], bw = Math.max(0.55, k.browThick * (W ? 0.8 : 1)), arch = (q: number) => ey + 0.152 + (W ? 0.02 : 0) + 0.05 * Math.sin(q ** 1.15 * Math.PI * 0.86) + (k.browTilt - 0.25) * 0.03 * (q - 0.4);
  const inner = 0.115, len = 0.37, bf = (p: P) => { const q = (Math.abs(p.x) - inner) / len, h = (0.042 * bw * Math.min(1, 0.55 + q * 2.2) * (1 - 0.72 * clamp(q, 0, 1) ** 1.6)); return p.z < 0.2 ? -1 : Math.min(h - Math.abs(p.y - arch(clamp(q, 0, 1))), (q + 0.01) * len, (1 - q) * len); };
  let patch = tris.filter((t) => t.some((p) => p.z > 0.2 && p.y > ey && p.y < ey + 0.4 && Math.abs(p.x) < 0.62)); if (detail) patch = finer(patch); if (detail) patch = finer(patch); patch = cut(patch, bf); const browC = new THREE.Color(mixHex(k.hair, '#1a120e', 0.3));
  const plain = (q: THREE.BufferGeometry) => q.toNonIndexed(); if (patch.length) hair.push(plain(mesh(patch, (p, o) => { const t = 0.006 + 0.022 * smooth(0, 0.03, bf(p)); warp(o.set(p.x, p.y, p.z)); o.x += p.nx * t; o.y += p.ny * t; o.z += p.nz * t; }, (_p, c) => c.copy(browC))));
  // --- hair and beard grow on the skull ---
  const { na, ne, r: sk } = f.skull, get = (i: number, j: number) => sk[clamp(i, 0, ne - 1) * na + ((j % na) + na) % na];
  const point = (az: number, el: number, o: THREE.Vector3) => { const i = ((Math.PI / 2 - el) / DOWN) * ne - 0.5, j = (az / (Math.PI * 2)) * na, a = Math.floor(i), b = Math.floor(j), s = i - a, t = j - b, d = lerp(lerp(get(a, b), get(a, b + 1), t), lerp(get(a + 1, b), get(a + 1, b + 1), t), s), h = Math.cos(el) * d; return o.set(Math.sin(az) * h, Math.sin(el) * d, Math.cos(az) * h).add(MID); };
  const grow = (field: (p: THREE.Vector3, a: number) => number, c0: THREE.Vector3, tint: (p: THREE.Vector3, az: number, t: number, c: THREE.Color) => void, a0: number, a1: number, e0: number, e1: number, fine = 1) => {
    const nu = Math.round([26, 56, 96][detail] * fine * ((a1 - a0) / 6.283)), nv = Math.round([26, 48, 84][detail] * fine * ((e0 - e1) / 2.9)), rows: P[][] = [], o = new THREE.Vector3(), d = new THREE.Vector3(), at = new Map<P, [number, number]>();
    for (let j = 0; j <= nv; j++) { const row: P[] = []; for (let i = 0; i <= nu; i++) { const az = lerp(a0, a1, i / nu), el = lerp(e0, e1, j / nv); point(az, el, o); const t = field(o, Math.abs(((az + Math.PI) % (Math.PI * 2)) - Math.PI)); d.copy(o).sub(c0); d.y *= 0.85; d.normalize(); const p: P = { x: o.x, y: o.y, z: o.z, nx: d.x, ny: d.y, nz: d.z, arm: t, leg: az, k: [2], w: [1] }; at.set(p, [az, el]); row.push(p); } rows.push(row); }
    if (a1 - a0 > 6.28) for (const r of rows) r[nu] = r[0]; const l: Tri[] = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const [a, b, c, e] = [rows[j][i], rows[j][i + 1], rows[j + 1][i], rows[j + 1][i + 1]]; l.push([a, c, b], [b, c, e]); }
    hair.push(plain(mesh(cut(l, (p) => p.arm + 0.022), (p, q) => { q.set(p.x, p.y, p.z); warp(q); q.x += p.nx * p.arm; q.y += p.ny * p.arm; q.z += p.nz * p.arm; }, (p, c) => tint(o.set(p.x, p.y, p.z), p.leg, p.arm, c))));
  };
  const strands = (base: THREE.Color) => (p: THREE.Vector3, az: number, t: number, c: THREE.Color) => { const n = Math.sin(p.x * 31 + Math.sin(p.z * 5) * 2) * 0.5 + Math.sin(az * 23 + p.y * 3) * 0.5; c.copy(base).multiplyScalar((0.94 + 0.12 * n) * lerp(0.72, 1, smooth(0, 0.07, t))); };
  if (k.hairStyle !== 'bald') {
    const hf = hairField({ look: k }); const short = !['bob', 'long', 'waves'].includes(k.hairStyle); grow((p, a) => { const t = hf(p, true); const q = m.ear, by = short ? smooth(q[3] * 1.5, q[3] * 0.8, Math.abs(p.y - q[1])) * smooth(q[4] * 2, q[4] * 1.1, Math.abs(p.z - q[2])) : 0, u = lerp(t, Math.min(t, 0.012), by); return short && a > 1.7 ? lerp(-0.06, u, smooth(-0.52, -0.16, p.y)) : u; }, new THREE.Vector3(0, 0.1, -0.05), strands(hc), 0, Math.PI * 2, Math.PI / 2, -1.0);
    const hd = new THREE.Color(mixHex(k.hair, '#000000', 0.12)), z0 = -0.12, back = (pts: number[][], rad: (t: number) => number, seg = 16) => hair.push(tube(pts.map(([a, b, z]) => new THREE.Vector3(a, b, z + z0)), rad, k.hair, seg, 10));
    if (k.hairStyle === 'bun') hair.push(ball(0.3, k.hair, 0, 0.55, -0.92 + z0, 1, 0.92, 0.85), paint(new THREE.TorusGeometry(0.17, 0.05, 8, 16).rotateX(1.0).translate(0, 0.42, -0.78 + z0), hd));
    if (k.hairStyle === 'ponytail') back([[0, 0.45, -0.8], [0, 0.5, -1.12], [0.03, 0.05, -1.25], [0, -0.55, -1.05]], (t) => 0.17 * Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.18)) + 0.03);
    if (k.hairStyle === 'braid') back([[0, 0.25, -0.86], [0, -0.2, -1.02], [0, -0.8, -0.9], [0, -1.35, -0.8]], (t) => 0.12 * (1 - t * 0.5) * (0.8 + 0.25 * Math.abs(Math.sin(t * 22))), 34);
    if (k.hairStyle === 'puffs') for (const s of [-1, 1]) hair.push(ball(0.33, k.hair, s * 0.55, 0.75, -0.4));
    if (k.hairStyle === 'long') { const o1 = new THREE.Vector3(), hf1 = hairField({ look: { ...k, hairStyle: 'long' } });
      hair.push(surface([24, 34, 64][detail], [6, 8, 14][detail], (u, w, o) => { // one closed lock of hair: down the outside, back up the inside
        const out = u < 0.5, q = out ? u * 2 : (1 - u) * 2, a0 = lerp(1.45, 1.95, smooth(0.1, 0.8, w)), az = lerp(a0, Math.PI * 2 - a0, q), y = lerp(0.12, -1.5 - 0.035 * Math.sin(q * 19 + k.seed), w), el = Math.max(-0.62, Math.atan2(y - 0.1, 0.85)); point(az, el, o1); const h0 = Math.hypot(o1.x, o1.z + 0.05) + Math.max(0.02, hf1(o1, true)) + lerp(-0.12, 0.014, smooth(0.02, 0.28, w)), h = Math.min(h0, 0.93) * lerp(1, 0.9, smooth(0.45, 1, w)), th = 0.15 * Math.sin(Math.PI * clamp(q, 0.02, 0.98)) ** 0.4 * (1 - 0.7 * w), r = (out ? h : h - th) + 0.008 * Math.sin(az * 34);
        o.set(Math.sin(az) * r, y, Math.cos(az) * r * lerp(1, 0.94, w) - 0.05); }, (p, _u, w) => { const c = new THREE.Color(); strands(hc)(p, Math.atan2(p.x, p.z), 0.1, c); return c.multiplyScalar(lerp(1, 0.86, w)); }, true)); }
  }
  const bc = mixHex(k.hair, '#3a1e10', 0.15), beard = beardOn(f, k.beard);
  if (beard) grow((p, a) => (p.y > 0.12 ? -0.05 : beard(p.x, p.y, a, p.z)), new THREE.Vector3(0, -0.35, 0.1), strands(new THREE.Color(bc)), -1.75, 1.75, 0.2, -1.3, k.beard === 'full' || k.beard === 'chops' ? [3, 2.3, 1.9][detail] : [5, 3.2, 2.2][detail]);
  if (k.beard === 'handlebar') { const y = lerp(m.nose, m.mouth, 0.42), face = (x: number, dy: number, out: number) => { let z = -9; for (let near = 1; z < 0 && near < 5; near++) for (const t of tris) for (const p of t) if (p.z > 0 && Math.abs(p.x - x) < 0.05 * near && Math.abs(p.y - (y + dy)) < 0.045 * near) z = Math.max(z, p.z); return new THREE.Vector3(x, y + dy, z + out); }; for (const s of [-1, 1]) hair.push(tube([[0, 0.015, 0.0], [0.11, 0.0, 0.03], [0.24, -0.05, 0.02], [0.35, -0.025, 0.01], [0.41, 0.06, 0.02]].map(([a, b, c]) => { const q = warp(face(a, b, c)); q.x *= s; return q; }), (t) => 0.058 * (1 - t) ** 0.7 + 0.006, bc, 18, 8, 1)); }
  g.add(new THREE.Mesh(merge(eyes), eyeMat)); if (hair.length) g.add(new THREE.Mesh(merge(hair), hairMat)); g.traverse((o) => { o.castShadow = true; }); return g;
}
