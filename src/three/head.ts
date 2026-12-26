import * as THREE from 'three';
import { clamp, lerp, rng, smooth } from '../sim/rng';
import { ball, merge, paint, surface, tube } from './geo';
import { mixHex, type Look } from './look';

/**
 * A sculpted head. The front of the face is a height field z(x, y), so every feature (sockets, nose,
 * lips, chin) is a soft bump, and hair and beards are shells of the same surface pushed outwards.
 * Units: 1 = half the height of the head. The face looks along +z.
 */
type Pts = Array<[number, number]>;
/** Smooth interpolation through descending-y control points. */
function profile(pts: Pts): (y: number) => number {
  const n = pts.length;
  const xs = pts.map((p) => -p[0]), ys = pts.map((p) => p[1]);
  const m = xs.map((_, i) => {
    if (i === 0 || i === n - 1) return 0;
    const d0 = (ys[i] - ys[i - 1]) / (xs[i] - xs[i - 1]), d1 = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
    return d0 * d1 <= 0 ? 0 : (2 * d0 * d1) / (d0 + d1);
  });
  m[0] = ((ys[1] - ys[0]) / (xs[1] - xs[0])) * 1.6;
  m[n - 1] = ((ys[n - 1] - ys[n - 2]) / (xs[n - 1] - xs[n - 2])) * 1.4;
  return (y) => {
    const x = clamp(-y, xs[0], xs[n - 1]);
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
export const G = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));

export interface HeadShape {
  W: (y: number) => number; F: (y: number) => number; B: (y: number) => number;
  front: (x: number, y: number) => number;
  top: number; bottom: number; look: Look;
}

export function headShape(k: Look): HeadShape {
  const w = k.faceW, top = 1.06, bottom = -1.03 - k.chinLen;
  const heavy = clamp((k.mass - 0.6) * 0.35, 0, 0.2);
  const jw = clamp(k.jaw, 0.87, 1.13), cw = clamp(k.chinW, 0.8, 1.24), yc = -0.78;
  const dome = (f: (y: number) => number, c: number, full: number, pow = 0.5) => {
    const chin = f(yc);
    return (y: number) => (y > c ? full * Math.sqrt(Math.max(0, 1 - ((y - c) / (top - c)) ** 2)) : y < yc ? chin * Math.max(0, 1 - ((yc - y) / (yc - bottom)) ** 2) ** pow : f(y));
  };
  const W = dome(profile([[0.42, 0.7 * w], [0.2, 0.7 * w], [0, 0.69 * w], [-0.26, 0.645 * w + heavy * 0.3], [-0.54, 0.575 * w * lerp(1, jw, 0.85) + heavy * 0.4],
    [yc, 0.465 * w * lerp(jw, cw, 0.62) + heavy * 0.38], [-0.9, 0.36 * cw]]), 0.42, 0.7 * w, 0.6);
  const F = dome(profile([[0.36, 0.775], [0.2, 0.775], [0, 0.755], [-0.3, 0.745], [-0.55, 0.745], [yc, 0.725], [-0.93, 0.66]]), 0.36, 0.775, 0.42);
  const B = dome(profile([[0.36, 0.88], [0.2, 0.87], [0, 0.82], [-0.3, 0.68], [-0.55, 0.5], [yc, 0.3], [-0.93, 0.12]]), 0.36, 0.88);
  const nb = -0.33 * k.noseLen, ew = 0.275 * k.eyeGap;
  const mw = 0.2 * k.mouthW, my = -0.575;
  const wr = clamp((k.age - 32) / 34, 0, 1);
  const front = (x: number, y: number) => {
    const ax = Math.abs(x);
    const base = F(y) * Math.max(0, 1 - Math.pow(Math.min(1, ax / Math.max(1e-4, W(y))), 2.35)) ** (1 / 2.35);
    let d = 0;
    // brow ridge and sockets
    d += 0.05 * k.brow * G(y, 0.2, 0.075) * G(ax, 0.23, 0.17);
    d -= 0.125 * G(ax, ew, 0.15) * G(y, 0.035, 0.1);
    d -= 0.05 * G(ax, 0.1, 0.06) * G(y, 0.05, 0.09);
    // nose
    const t = clamp((0.2 - y) / (0.2 - nb), 0, 1);
    const ridge = (0.055 + 0.235 * Math.pow(t, 1.35)) * k.noseH + 0.05 * k.noseHump * G(t, 0.42, 0.2);
    const nw = lerp(0.062, 0.088 * k.noseW, t);
    const under = smooth(nb - 0.075, nb - 0.005, y);
    d += ridge * Math.exp(-Math.pow(ax / nw, 2.1)) * under * smooth(0.36, 0.12, y);
    d += 0.045 * k.noseH * G(ax, 0, 0.085 * Math.sqrt(k.noseW)) * G(y, nb + 0.045 + 0.02 * k.noseTip, 0.055);
    d += 0.095 * G(ax, 0.1 * k.noseW, 0.045 + 0.012 * k.noseW) * G(y, nb + 0.035, 0.055);
    // cheeks, smile folds
    d += 0.035 * k.cheek * G(ax, 0.42, 0.14) * G(y, -0.12, 0.13);
    d -= (0.012 + 0.03 * wr) * G(ax, 0.2 + (nb - y) * 0.42, 0.035) * smooth(-0.62, -0.5, y) * smooth(nb + 0.03, nb - 0.06, y);
    d -= 0.03 * G(ax, 0.45, 0.14) * G(y, -0.45, 0.14) * (1 - clamp(k.mass, 0, 1));
    // muzzle and lips
    d += 0.035 * G(ax, 0, 0.24) * G(y, my, 0.16);
    const curveY = my + k.smile * 0.07 * Math.pow(ax / mw, 2) - 0.012 * (1 - Math.pow(ax / mw, 2));
    const m = smooth(mw * 1.18, mw * 0.55, ax);
    d += 0.05 * k.lipFull ** 0.6 * m * G(y, curveY + 0.042 * k.lipFull ** 0.7, 0.036 * k.lipFull ** 0.5);
    d += 0.06 * k.lipFull ** 0.6 * m * G(y, curveY - 0.052 * k.lipFull ** 0.7, 0.042 * k.lipFull ** 0.5);
    d -= 0.03 * smooth(mw * 1.25, mw * 0.8, ax) * G(y, curveY, 0.022);
    d -= 0.018 * G(ax, 0, 0.03) * G(y, (nb + my) / 2, 0.05);
    d -= 0.03 * G(ax, 0, 0.16) * G(y, -0.73, 0.05);
    // chin
    d += 0.06 * G(ax, 0, 0.17 * k.chinW) * G(y, -0.86, 0.1);
    if (k.cleft) d -= 0.035 * G(ax, 0, 0.025) * G(y, -0.87, 0.07);
    return base + d * smooth(0.0, 0.12, W(y) - ax);
  };
  return { W, F, B, front, top, bottom, look: k };
}

/** Rows are packed more densely over the features than over the crown. */
const rowY = (s: HeadShape, v: number) => {
  // v 0 = crown, 1 = chin
  if (v < 0.27) return 0.4 + (s.top - 0.4) * Math.cos((v / 0.27) * Math.PI / 2);
  if (v < 0.86) return lerp(0.4, -0.78, (v - 0.27) / 0.59);
  return -0.78 + (s.bottom + 0.78) * Math.sin(((v - 0.86) / 0.14) * Math.PI / 2);
};
/** Angle round the head, denser at the front. u 0..1 → 0 is the back. */
const colA = (u: number) => {
  const t = u * 2 - 1; // -1..1, 0 = front
  return Math.PI * (0.5 * t + 0.5 * Math.sign(t) * t * t);
};
function point(s: HeadShape, u: number, v: number, o: THREE.Vector3): void {
  const y = rowY(s, v), a = colA(u);
  const w = s.W(y);
  if (Math.abs(a) < Math.PI / 2) {
    const x = w * Math.sin(a) * 0.9999;
    o.set(x, y, Math.max(s.front(x, y), 0));
  } else {
    const x = w * Math.sin(a);
    o.set(x, y, s.B(y) * Math.cos(a));
  }
}

const skinTex = new Map<string, THREE.CanvasTexture>();
/** Skin, lips, blush, stubble, freckles and wrinkles, painted as seen from the front. */
function faceTexture(k: Look): THREE.CanvasTexture {
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const X = (x: number) => (x / 1.7 + 0.5) * S, Y = (y: number) => (0.5 - y / 2.3) * S, R = (d: number) => (d / 1.7) * S;
  g.fillStyle = k.skin; g.fillRect(0, 0, S, S);
  const r = rng(k.seed);
  const blob = (x: number, y: number, rx: number, ry: number, col: string, al: number) => {
    g.save(); g.translate(X(x), Y(y)); g.scale(1, ry / rx);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, R(rx));
    gr.addColorStop(0, col); gr.addColorStop(1, col + '00');
    g.globalAlpha = al; g.fillStyle = gr; g.fillRect(-R(rx), -R(rx), R(rx) * 2, R(rx) * 2); g.restore();
  };
  const warm = mixHex(k.skin, '#c4443a', 0.45), dark = mixHex(k.skin, '#3a1a12', 0.55), light = mixHex(k.skin, '#ffffff', 0.35);
  for (const sx of [-1, 1]) {
    blob(sx * 0.4, -0.2, 0.26, 0.2, warm, k.sex === 'W' ? 0.5 : 0.36);
    blob(sx * 0.27, 0.06, 0.22, 0.15, dark, 0.3);
    blob(sx * 0.3, -0.09, 0.17, 0.06, light, 0.25);
    blob(sx * 0.055 * k.noseW, -0.365 * k.noseLen, 0.045, 0.03, '#2a0f0a', 0.75);
  }
  blob(0, -0.27, 0.12, 0.12, warm, 0.42);
  blob(0, 0.45, 0.4, 0.22, light, 0.22);
  // stubble shadow
  if (k.sex === 'M' && k.age > 17) {
    const al = k.beard === 'stubble' ? 0.55 : k.beard === 'none' ? 0.13 : 0.3;
    g.save(); g.globalAlpha = al; g.fillStyle = mixHex(k.skin, k.hair, 0.62); g.filter = `blur(${S / 40}px)`;
    g.beginPath(); g.moveTo(X(-0.62), Y(-0.2)); g.quadraticCurveTo(X(-0.4), Y(-0.36), X(-0.24), Y(-0.45)); g.lineTo(X(0), Y(-0.42)); g.lineTo(X(0.24), Y(-0.45));
    g.quadraticCurveTo(X(0.4), Y(-0.36), X(0.62), Y(-0.2)); g.lineTo(X(0.55), Y(-1.1)); g.lineTo(X(-0.55), Y(-1.1)); g.fill(); g.restore();
  }
  // lips
  const mw = 0.2 * k.mouthW, my = -0.575, lf = Math.pow(k.lipFull, 0.75), cy = (x: number) => my + k.smile * 0.07 * (x / mw) ** 2 - 0.012 * (1 - (x / mw) ** 2);
  const lipPath = (up: boolean) => {
    g.beginPath(); g.moveTo(X(-mw * 1.04), Y(cy(-mw)));
    if (up) { g.quadraticCurveTo(X(-mw * 0.5), Y(my + 0.075 * lf), X(-mw * 0.18), Y(my + 0.085 * lf)); g.quadraticCurveTo(X(0), Y(my + 0.062 * lf), X(mw * 0.18), Y(my + 0.085 * lf)); g.quadraticCurveTo(X(mw * 0.5), Y(my + 0.075 * lf), X(mw * 1.04), Y(cy(mw))); }
    else g.bezierCurveTo(X(-mw * 0.55), Y(my - 0.13 * lf), X(mw * 0.55), Y(my - 0.13 * lf), X(mw * 1.04), Y(cy(mw)));
    g.quadraticCurveTo(X(0), Y(my - 0.024), X(-mw * 1.04), Y(cy(-mw)));
  };
  g.save(); g.filter = `blur(${S / 260}px)`;
  g.fillStyle = mixHex(k.lip, '#3c1512', 0.16); lipPath(true); g.fill();
  g.fillStyle = k.lip; lipPath(false); g.fill();
  g.strokeStyle = mixHex(k.lip, '#1e0806', 0.72); g.lineWidth = S / 130; g.lineCap = 'round';
  g.beginPath(); g.moveTo(X(-mw * 1.08), Y(cy(-mw * 1.04))); g.quadraticCurveTo(X(0), Y(2 * (my - 0.012) - cy(mw)), X(mw * 1.08), Y(cy(mw * 1.04))); g.stroke();
  g.restore();
  // freckles, mole
  if (k.freckles) { g.fillStyle = mixHex(k.skin, '#8a4a22', 0.6); for (let i = 0; i < 90 * k.freckles + 20; i++) { const a = r() * 6.28, q = Math.sqrt(r()); g.globalAlpha = 0.25 + r() * 0.4; g.beginPath(); g.arc(X(Math.cos(a) * q * 0.5), Y(-0.16 + Math.sin(a) * q * 0.17), 0.8 + r() * 1.5, 0, 7); g.fill(); } g.globalAlpha = 1; }
  if (k.mole) { g.fillStyle = mixHex(k.skin, '#2a120a', 0.7); g.beginPath(); g.arc(X(k.mole * 0.38), Y(-0.42 + Math.abs(k.mole) * 0.2), 3, 0, 7); g.fill(); }
  // age lines
  const wr = clamp((k.age - 33) / 30, 0, 1);
  if (wr > 0) {
    g.strokeStyle = dark; g.lineCap = 'round'; g.filter = `blur(${S / 400}px)`;
    const line = (p: number[], w: number, al: number) => { g.globalAlpha = al * wr; g.lineWidth = w; g.beginPath(); g.moveTo(X(p[0]), Y(p[1])); g.quadraticCurveTo(X(p[2]), Y(p[3]), X(p[4]), Y(p[5])); g.stroke(); };
    for (const y of [0.4, 0.49, 0.57]) line([-0.32, y, 0, y + 0.03, 0.32, y], 2.4, 0.55);
    for (const s of [-1, 1]) {
      line([s * 0.13, -0.36, s * 0.27, -0.46, s * 0.27, -0.6], 3.2, 0.7);
      for (const q of [-0.04, 0, 0.05]) line([s * 0.45, 0.03 + q, s * 0.5, 0.03 + q * 1.6, s * 0.56, 0.03 + q * 2.4], 1.8, 0.6);
      line([s * 0.17, -0.07, s * 0.28, -0.12, s * 0.38, -0.06], 2.4, 0.55);
      line([s * 0.045, 0.2, s * 0.05, 0.25, s * 0.04, 0.3], 2.2, 0.5);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const noise3 = (x: number, y: number, z: number) => Math.sin(x * 1.7 + Math.sin(y * 2.3) * 1.3) * Math.sin(y * 1.9 + Math.sin(z * 2.1) * 1.2) * Math.sin(z * 1.8 + Math.sin(x * 2.6));

/** The hairline round the head, from the forehead (0) over the ear (1.6) to the nape (3.14). */
const LINES: Record<'M' | 'W' | 'long', number[][]> = {
  M: [[-0.5, 0.63], [0, 0.6], [0.5, 0.62], [0.82, 0.46], [1.08, 0.18], [1.3, -0.06], [1.44, -0.12], [1.6, 0.08], [1.95, 0.1], [2.4, -0.4], [2.7, -0.5], [3.2, -0.5], [3.7, -0.5]],
  W: [[-0.5, 0.6], [0, 0.63], [0.5, 0.58], [0.85, 0.4], [1.15, 0.16], [1.4, 0.04], [1.6, 0.1], [1.95, 0.08], [2.4, -0.36], [2.7, -0.46], [3.2, -0.48], [3.7, -0.48]],
  long: [[-0.5, 0.6], [0, 0.63], [0.45, 0.58], [0.75, 0.42], [0.98, 0.12], [1.12, -0.25], [1.25, -0.52], [1.45, -0.62], [2, -0.62], [3.2, -0.62], [3.7, -0.62]],
};
function along(l: number[][], a: number): number { let i = 1; while (i < l.length - 3 && a > l[i + 1][0]) i++; const [p, q, r, s] = [l[i - 1], l[i], l[i + 1], l[i + 2]], h = r[0] - q[0], t = clamp((a - q[0]) / h, 0, 1), m0 = ((r[1] - p[1]) / (r[0] - p[0])) * h, m1 = ((s[1] - q[1]) / (s[0] - q[0])) * h, u = t * t, w = u * t; return (2 * w - 3 * u + 1) * q[1] + (w - 2 * u + t) * m0 + (3 * u - 2 * w) * r[1] + (w - u) * m1; }

/** Hair thickness (in head units) above the skin at a point of the head; negative hides the shell. */
export function hairField(s: { look: Look }): (p: THREE.Vector3, front: boolean) => number {
  const k = s.look, st = k.hairStyle, r = rng(k.seed + 5);
  const part = (r() < 0.5 ? -1 : 1) * 0.28, hl = 0.56 + r() * 0.07 + (k.sex === 'W' ? 0.02 : 0);
  const isLong = ['bob', 'long', 'waves'].includes(st), tight = ['bun', 'ponytail', 'braid', 'rows', 'puffs'].includes(st);
  const w = k.sex === 'W', style = r(), fringe = w && ((st === 'bob' && style < 0.6) || (st === 'long' && style < 0.35) || (st === 'pixie' && style < 0.5)), parted = w && !fringe && !['afro', 'rows', 'puffs'].includes(st), middle = style > 0.7 ? 0 : part * 0.8;
  return (p) => {
    const ax = Math.abs(p.x), a = Math.atan2(ax, p.z);
    // height of the hairline round the head: forehead, temple, over the ear, nape
    let line = along(LINES[isLong ? 'long' : k.sex], a) + (a < 1 ? (hl - 0.6) * smooth(1, 0.6, a) : 0);
    if (fringe) line = Math.min(line, lerp(0.33 + 0.02 * Math.sin(p.x * 26), line, smooth(0.5, 0.85, a)));
    if (st === 'receding') line = a < 1.1 ? lerp(hl + 0.32, 0.4, (a / 1.1) ** 2) + 0.12 * G(a, 0.75, 0.25) : line;
    const inside = smooth(line - 0.03, line + 0.1, p.y);
    if (inside <= 0) return -0.06;
    const topness = smooth(0.35, 0.95, p.y), frontness = clamp(p.z / 0.65, 0, 1);
    let t = 0.06;
    const strand = Math.sin(p.x * 44 + noise3(p.x * 3, p.y * 3, p.z * 3) * 3);
    switch (st) {
      case 'bald': return -0.06;
      case 'buzz': t = 0.028; break;
      case 'crop': t = 0.05 + 0.08 * topness + 0.012 * noise3(p.x * 14, p.y * 9, p.z * 9); break;
      case 'fade': t = lerp(0.018, 0.13, smooth(0.42, 0.72, p.y)) + 0.012 * noise3(p.x * 22, p.y * 22, p.z * 22); break;
      case 'receding': t = 0.05 + 0.01 * strand; break;
      case 'sidepart': { const d = p.x - part; t = 0.06 + 0.12 * topness * (0.55 + 0.45 * smooth(0, 0.3, Math.abs(d))) + 0.05 * frontness * topness - 0.06 * G(d, 0, 0.035) * smooth(0.4, 0.6, p.y) * smooth(-0.3, 0.2, p.z) + 0.007 * Math.sin((p.z + p.y) * 30 + p.x * 8); break; }
      case 'slick': t = 0.055 + 0.06 * topness + 0.009 * strand; break;
      case 'quiff': t = 0.045 + 0.1 * topness + 0.17 * topness * smooth(0.1, 0.6, p.z) + 0.012 * strand; break;
      case 'mop': t = 0.12 + 0.07 * topness + 0.02 * noise3(p.x * 9, p.y * 6, p.z * 9) + 0.008 * strand; break;
      case 'curly': t = 0.1 + 0.07 * topness + 0.055 * noise3(p.x * 9, p.y * 9, p.z * 9); break;
      case 'afro': t = 0.27 + 0.1 * topness + 0.025 * noise3(p.x * 12, p.y * 12, p.z * 12); break;
      case 'rows': t = 0.045 + 0.028 * Math.abs(Math.sin(p.x * 17)); break;
      case 'pixie': t = 0.075 + 0.08 * topness + 0.012 * strand; break;
      case 'bob': t = 0.1 + 0.05 * topness + 0.11 * smooth(0.2, -0.5, p.y) + 0.008 * Math.sin(a * 40); break;
      case 'waves': t = 0.1 + 0.05 * topness + 0.05 * smooth(0.3, -0.4, p.y) + 0.035 * Math.sin(p.y * 17 + a * 3); break;
      case 'long': t = 0.09 + 0.04 * topness + 0.06 * smooth(0.2, -0.5, p.y) + 0.008 * Math.sin(a * 40); break;
      default: t = 0.05 + 0.03 * topness + (tight ? 0.007 * Math.sin(p.x * 40 + p.z * 6) : 0);
    }
    if (parted) { const d = Math.abs(p.x - middle), up = smooth(0.3, 0.6, p.y) * smooth(-0.35, 0.05, p.z); t += (0.035 * smooth(0, 0.2, d) - 0.05 * G(d, 0, 0.028)) * up + 0.006 * Math.sin(p.y * 26 + ax * 16 + p.z * 8) * up; }
    return lerp(-0.06, t, inside);
  };
}

export function beardField(k: Look): ((x: number, y: number, a: number) => number) | null {
  const my = -0.575, mw = 0.2 * k.mouthW, nb = -0.36 * k.noseLen;
  const lf = k.lipFull ** 0.7;
  const open = (x: number, y: number) => smooth(0.75, 1.35, (x / (mw * 1.12)) ** 2 + ((y - my + 0.02) / (0.105 * lf)) ** 2);
  const stache = (x: number, y: number) => {
    const q = Math.abs(x) / (mw * 1.5), c = lerp(nb - 0.075, my + 0.01, q * q), h = 0.062 * (1 - 0.62 * q);
    return smooth(1, 0.8, q) * smooth(h * 1.35, h * 0.55, Math.abs(y - c)) * (1 - 0.25 * G(x, 0, 0.03));
  };
  const jaw = (x: number, y: number, a: number) => {
    const cheekLine = lerp(-0.62, 0.02, clamp((a - 0.42) / 0.95, 0, 1));
    return smooth(cheekLine + 0.05, cheekLine - 0.06, y) * smooth(1.75, 1.6, a);
  };
  const chin = (x: number, y: number) => smooth(0.25, 0.17, Math.abs(x)) * smooth(my - 0.06, my - 0.12, y);
  const n = (x: number, y: number) => 0.008 * Math.sin(x * 60 + y * 25);
  switch (k.beard) {
    case 'moustache': return (x, y) => -0.035 + 0.095 * stache(x, y) + n(x, y);
    case 'goatee': return (x, y) => -0.035 + 0.09 * Math.max(stache(x, y), chin(x, y) * open(x, y)) + n(x, y);
    case 'chops': return (x, y, a) => -0.035 + 0.095 * jaw(x, y, a) * smooth(0.5, 0.75, a) + n(x, y);
    case 'full': return (x, y, a) => -0.035 + 0.115 * Math.max(stache(x, y) * 0.8, open(x, y) * Math.max(jaw(x, y, a), chin(x, y))) + 0.05 * smooth(-0.7, -1, y) + n(x, y);
    default: return null;
  }
}

export const eyeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 0 });
export const partMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });
export const hairMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.02 });

export interface HeadParts { group: THREE.Group; dispose: () => void }

export function buildHead(k: Look, detail: 0 | 1 | 2 = 2, opts: { bronze?: boolean } = {}): THREE.Group {
  const s = headShape(k), g = new THREE.Group();
  const nu = [30, 52, 84][detail], nv = [26, 46, 74][detail];
  // skin
  const skin = surface(nu, nv, (u, v, o) => point(s, u, v, o));
  const pos = skin.attributes.position, uv = skin.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 1.7 + 0.5, pos.getY(i) / 2.3 + 0.5);
  const key = JSON.stringify(k);
  let tex = skinTex.get(key);
  if (!tex) {
    if (skinTex.size > 90) { const first = skinTex.keys().next().value!; skinTex.get(first)!.dispose(); skinTex.delete(first); }
    skinTex.set(key, (tex = faceTexture(k)));
  }
  const skinMesh = new THREE.Mesh(skin, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62 }));
  g.add(skinMesh);

  // ears
  const soft: THREE.BufferGeometry[] = [];
  const inner = mixHex(k.skin, '#8a3a2a', 0.35);
  for (const sx of [-1, 1]) {
    const e = merge([ball(0.17, k.skin, 0, 0, 0, 0.42, 1.12, 0.72), ball(0.1, inner, 0.055, 0.015, 0.02, 0.35, 1.1, 0.72), ball(0.07, k.skin, 0.01, -0.15, 0.015, 0.6, 0.9, 0.9)]);
    e.scale(k.ear, k.ear, k.ear);
    e.rotateY(0.45); e.rotateZ(-0.12);
    if (sx < 0) { e.scale(-1, 1, 1); flip(e); }
    e.translate(sx * (s.W(-0.05) - 0.01), -0.06, -0.06);
    soft.push(e);
  }
  // eyes: ball with coloured rings, lids as shells
  const eyes: THREE.BufferGeometry[] = [];
  const ew = 0.275 * k.eyeGap, R = 0.118 * k.eyeSize;
  const ring = (a: number) => (a < 0.27 ? '#0b0908' : a < 0.62 ? k.eye : a < 0.7 ? mixHex(k.eye, '#0b0908', 0.65) : '#f4f0ea');
  const lidCol = new THREE.Color(mixHex(k.skin, '#7a3a2a', 0.16)), lash = new THREE.Color(mixHex('#1a100c', k.hair, k.sex === 'W' ? 0.05 : 0.35));
  for (const sx of [-1, 1]) {
    const z = s.front(ew, 0.035) - 0.018, y = 0.035;
    const angs = [0, 0.27, 0.271, 0.45, 0.62, 0.621, 0.7, 0.701, 1.1, 1.6];
    const eye = surface(20, angs.length - 1, (u, v, o) => {
      const a = angs[Math.round(v * (angs.length - 1))], t = u * 6.28318;
      o.set(Math.sin(a) * Math.cos(t) * R, Math.sin(a) * Math.sin(t) * R, Math.cos(a) * R * (a < 0.7 ? 1.03 : 1));
    }, (_p, _u, v) => new THREE.Color(ring(angs[Math.floor(v * (angs.length - 1))] + 0.001)));
    eye.rotateY(sx * 0.05);
    eye.translate(sx * ew, y, z);
    eyes.push(eye, ball(R * 0.13, '#ffffff', sx * ew + R * 0.24, y + R * 0.3, z + R * 0.95, 1, 1, 0.5, 6));
    // lids: skin-coloured shells that leave an almond opening
    const open = lerp(0.72, 0.2, k.lid), low = 0.46;
    const lid = (up: boolean) => surface(18, 7, (u, v, o) => {
      const az = lerp(1.45, -1.45, u); // across
      const taper = Math.cos((az / 1.45) * (Math.PI / 2)) ** 0.62;
      const tilt = Math.sin(az) * sx * k.eyeTilt * 1.4;
      const edge = up ? open * taper + tilt : -low * taper + tilt;
      const el = lerp(edge, up ? 1.5 : -1.5, up ? v : 1 - v);
      const rr = R * (up ? 1.13 : 1.09) * (v === (up ? 0 : 1) ? 0.985 : 1);
      o.set(Math.sin(az) * Math.cos(el * 0.96) * rr * 1.03, Math.sin(el) * rr, Math.cos(az) * Math.cos(el) * rr);
    }, (_p, _u, v) => (up && v < 0.15 ? lash : lidCol), false);
    for (const L of [lid(true), lid(false)]) {
      L.translate(sx * ew, y, z);
      soft.push(L);
    }
  }
  // brows
  const browCol = mixHex(k.hair, '#1a120e', 0.35), bp: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const pts = [0.09, 0.19, 0.31, 0.43].map((x, i) => {
      const y = 0.205 + [-0.012, 0.024, 0.044, 0.02][i] + (i - 1.4) * 0.016 * k.browTilt + (k.sex === 'W' ? 0.02 : 0);
      return new THREE.Vector3(sx * x * k.eyeGap, y, s.front(x * k.eyeGap, y) + 0.004);
    });
    bp.push(tube(pts, (t) => (0.034 * (1 - t * 0.55) * Math.min(1, t * 9 + 0.5)) * k.browThick, browCol, detail ? 14 : 8, 7, 1));
  }
  // hair shell
  const hf = hairField(s), hc = new THREE.Color(k.hair), hd = new THREE.Color(mixHex(k.hair, '#000000', 0.1)), hp: THREE.BufferGeometry[] = [];
  if (k.hairStyle !== 'bald') {
    const c = new THREE.Vector3(0, 0.1, -0.05), d = new THREE.Vector3(), q = new THREE.Vector3();
    hp.push(surface(nu, nv, (u, v, o) => {
      point(s, u, v, o);
      const t = hf(o, true);
      d.copy(o).sub(c); d.y *= 0.8; d.normalize();
      o.addScaledVector(d, t);
    }, (_p, u, v) => { point(s, u, v, q); if (hf(q, true) > -0.055) return Math.sin(u * 150) > 0 ? hc : hd;
      for (const [a, b] of [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]) { point(s, clamp(u + a / nu, 0, 1), clamp(v + b / nv, 0, 1), q); if (hf(q, true) > -0.055) return hd; }
      return null; }));
    const back = (y: number, pts: number[][], rad: (t: number) => number, seg = 16) => hp.push(tube(pts.map(([a, b, z]) => new THREE.Vector3(a, b + y, z)), rad, k.hair, seg, 10));
    if (k.hairStyle === 'bun') hp.push(ball(0.3, k.hair, 0, 0.55, -0.92, 1, 0.92, 0.85), paint(new THREE.TorusGeometry(0.17, 0.05, 8, 16).rotateX(1.0).translate(0, 0.42, -0.78), hd));
    if (k.hairStyle === 'ponytail') back(0, [[0, 0.45, -0.8], [0, 0.5, -1.12], [0.03, 0.05, -1.25], [0, -0.55, -1.05]], (t) => 0.17 * Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.18)) + 0.03);
    if (k.hairStyle === 'braid') back(0, [[0, 0.25, -0.86], [0, -0.2, -1.02], [0, -0.8, -0.9], [0, -1.35, -0.8]], (t) => 0.12 * (1 - t * 0.5) * (0.8 + 0.25 * Math.abs(Math.sin(t * 22))), 34);
    if (k.hairStyle === 'puffs') for (const sx of [-1, 1]) hp.push(ball(0.33, k.hair, sx * 0.55, 0.75, -0.35));
    if (k.hairStyle === 'long') hp.push(surface(24, 8, (u, v, o) => {
      const a = lerp(1.75, Math.PI * 2 - 1.75, u), y = lerp(0.1, -1.4, v), w = 0.8 + 0.05 * Math.sin(v * 3);
      o.set(Math.sin(a) * w * 0.98, y, Math.cos(a) * w * (1.02 - 0.12 * v) + 0.0);
    }, (_p, u) => (Math.sin(u * 90) > 0 ? hc : hd), false));
  }
  // beard
  const bf = beardField(k);
  const beardHair = mixHex(k.hair, '#3a1e10', 0.15);
  if (bf) {
    const bc = new THREE.Color(beardHair), bd = new THREE.Color(mixHex(beardHair, '#000000', 0.2)), c = new THREE.Vector3(0, -0.35, 0.1), d = new THREE.Vector3(), q = new THREE.Vector3();
    hp.push(surface(nu, nv, (u, v, o) => {
      point(s, u, v, o);
      const a = Math.abs(colA(u)), t = a > 1.9 || o.y > 0.1 ? -0.05 : bf(o.x, o.y, a);
      d.copy(o).sub(c).normalize();
      o.addScaledVector(d, t);
    }, (_p, u, v) => { point(s, u, v, q); const a = Math.abs(colA(u)); return a > 1.9 || q.y > 0.1 || bf(q.x, q.y, a) < -0.032 ? null : Math.sin(u * 260 + v * 40) > 0 ? bc : bd; }));
  }
  if (k.beard === 'handlebar') for (const sx of [-1, 1]) {
    const y = -0.47 * lerp(1, k.noseLen, 0.6), q = (x: number, dy: number, out: number) => new THREE.Vector3(sx * x, y + dy, s.front(Math.min(x, 0.3), y) + out);
    hp.push(tube([q(0, 0.02, 0.0), q(0.1, 0.0, 0.035), q(0.22, -0.045, 0.02), q(0.33, -0.02, 0.0), q(0.385, 0.06, 0.0)], (t) => 0.056 * (1 - t) ** 0.7 + 0.006, beardHair, 18, 8, 1));
  }
  const add = (list: THREE.BufferGeometry[], m: THREE.Material) => { if (list.length) g.add(new THREE.Mesh(merge(list), m)); };
  add(soft, partMat); add(eyes, eyeMat); add([...hp, ...bp], hairMat);
  if (opts.bronze) {
    const b = new THREE.MeshStandardMaterial({ color: '#9a6a34', metalness: 0.75, roughness: 0.38 });
    g.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = b; });
  }
  g.traverse((o) => { o.castShadow = true; });
  return g;
}

function flip(g: THREE.BufferGeometry): void {
  for (const n of ['position', 'normal', 'color', 'uv'] as const) {
    const at = g.attributes[n] as THREE.BufferAttribute;
    if (!at) continue;
    const a = at.array as Float32Array, z = at.itemSize;
    for (let t = 0; t < at.count; t += 3) for (let e = 0; e < z; e++) { const i = (t + 1) * z + e, j = (t + 2) * z + e, q = a[i]; a[i] = a[j]; a[j] = q; }
  }
}
