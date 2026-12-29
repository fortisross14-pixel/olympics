import * as THREE from 'three';
import { clamp, lerp, smooth } from '../sim/rng';
import { ball, merge, paint, surface } from './geo';
import { buildHead, partMat } from './head';
import { mixHex, type Look } from './look';

/** What a person is wearing. Colours come from the nation's kit. */
export type Outfit = 'track' | 'swim' | 'lift' | 'fence' | 'judo' | 'box' | 'whites' | 'jacket' | 'ride' | 'football' | 'suit' | 'coach' | 'gym' | 'wet';
export interface Wear { outfit: Outfit; main: string; trim: string; year: number }

/** Joints of the rig. Rotations are set by the animation code; rest pose is standing, arms down. */
export interface Rig {
  root: THREE.Group;
  /** moves up and down and tilts with the whole body */
  hips: THREE.Group; chest: THREE.Group; head: THREE.Group;
  armL: THREE.Group; armR: THREE.Group; foreL: THREE.Group; foreR: THREE.Group; handL: THREE.Group; handR: THREE.Group;
  legL: THREE.Group; legR: THREE.Group; shinL: THREE.Group; shinR: THREE.Group; footL: THREE.Group; footR: THREE.Group;
  hipY: number; scale: number; look: Look;
}

type RadiusFn = (t: number) => number;
/** A limb hanging down from y=0 to y=-len. Colour bands: [from, to, colour] in 0..1 of the length. */
function limb(len: number, rad: RadiusFn, skin: string, bands: Array<[number, number, string, number]>, seg = 14, squash = 1, bend = 0): THREE.BufferGeometry {
  const at = (t: number) => { let r = rad(t); for (const [a, b, , g] of bands) if (t >= a && t <= b) r += g; return r; };
  const cuts = new Set<number>([0, 1]);
  for (let i = 0; i <= 12; i++) cuts.add(i / 12);
  for (const [a, b] of bands) { cuts.add(a); cuts.add(clamp(a - 0.001, 0, 1)); cuts.add(b); cuts.add(clamp(b + 0.001, 0, 1)); }
  const ts = [...cuts].sort((a, b) => a - b), rows = ts.length + 7, r0 = at(0), r1 = at(1);
  // rounded caps above and below
  const row = (j: number): [number, number, number] => {
    if (j < 4) { const a = (j / 4) * Math.PI / 2; return [Math.cos(a) * r0, Math.sin(a) * r0, 0]; }
    if (j >= 4 + ts.length) { const a = ((j - 3 - ts.length) / 4) * Math.PI / 2; return [-len - Math.sin(a) * r1, Math.cos(a) * r1, 1]; }
    const t = ts[j - 4]; return [-len * t, at(t), t];
  };
  const cols = new Map<string, THREE.Color>();
  const C = (h: string) => { let c = cols.get(h); if (!c) cols.set(h, (c = new THREE.Color(h))); return c; };
  return surface(seg, rows, (u, v, o) => {
    const [y, r, t] = row(Math.round(v * rows)), a = u * Math.PI * 2;
    o.set(Math.sin(a) * r, y, Math.cos(a) * r * squash + bend * Math.sin(t * Math.PI));
  }, (_p, _u, v) => {
    const j = Math.floor(v * rows), t = (row(j)[2] + row(j + 1)[2]) / 2;
    for (const [a, b, c] of bands) if (t >= a - 0.0006 && t <= b + 0.0006) return C(c);
    return C(skin);
  });
}

type Maker = (k: Look, wear: Wear, detail: 0 | 1 | 2) => Rig;
let maker: Maker | null = null;
/** The sculpted people (people.ts) take over from the simple figures below once they are loaded. */
export const useMaker = (f: Maker): void => { maker = f; };
export function buildPerson(k: Look, wear: Wear, detail: 0 | 1 | 2 = 1): Rig {
  if (maker) return maker(k, wear, detail);
  const H = k.height, W = k.sex === 'W', m = k.mass;
  const old = wear.year < 1928, mid = wear.year < 1972;
  const skin = k.skin, shade = mixHex(skin, '#7a3a2a', 0.08);
  const { main, trim } = wear;
  const o = wear.outfit;
  // proportions: a slightly large head keeps the face readable from the campus camera
  const headR = 0.137 * lerp(1, H / 1.78, 0.4);
  const legLen = H * 0.475, thighL = legLen * 0.5, shinL = legLen * 0.46, footH = legLen * 0.04 + 0.03;
  const torsoL = H * 0.3, armL = H * 0.165, foreL = H * 0.145;
  const muscle = clamp(m, 0, 1.2), shoulder = (W ? 0.165 : 0.198) * (H / 1.78) + 0.03 * muscle;
  const waist = (W ? 0.112 : 0.128) + 0.055 * muscle, hip = (W ? 0.152 : 0.142) + 0.045 * muscle, chestR = (W ? 0.148 : 0.172) + 0.048 * muscle;
  const seg = [10, 14, 20][detail];
  const root = new THREE.Group(), hips = new THREE.Group(), chest = new THREE.Group(), head = new THREE.Group();
  const J = () => new THREE.Group();
  const rig: Rig = { root, hips, chest, head, armL: J(), armR: J(), foreL: J(), foreR: J(), handL: J(), handR: J(), legL: J(), legR: J(), shinL: J(), shinR: J(), footL: J(), footR: J(), hipY: thighL + shinL + footH, scale: 1, look: k };
  const mesh = (list: THREE.BufferGeometry[], parent: THREE.Object3D) => {
    const x = new THREE.Mesh(merge(list), partMat); x.castShadow = true; x.receiveShadow = true; parent.add(x); return x;
  };

  // --- what is covered ---
  const white = '#f4f2ec', dark = '#22262e';
  type Dress = { top: 'none' | 'singlet' | 'tee' | 'long' | 'suit' | 'swimW'; topC: string; bottom: 'brief' | 'shorts' | 'long' | 'knee' | 'none'; botC: string; sock: number; sockC: string; shoe: string; stripe?: string; gloves?: string; belt?: string };
  const D: Dress = ({
    track: old ? { top: 'tee', topC: white, bottom: 'knee', botC: main, sock: 0.55, sockC: dark, shoe: '#4a3020', stripe: main }
      : { top: 'singlet', topC: main, bottom: 'shorts', botC: mid ? white : trim, sock: mid ? 0.72 : 0.8, sockC: white, shoe: mid ? '#2b2b30' : '#f0533a', stripe: mid ? trim : undefined },
    swim: { top: W || old ? 'swimW' : 'none', topC: main, bottom: old ? 'knee' : 'brief', botC: main, sock: 1, sockC: skin, shoe: skin },
    lift: { top: 'singlet', topC: main, bottom: 'shorts', botC: main, sock: 0.7, sockC: white, shoe: dark, belt: '#6a4326' },
    fence: { top: 'long', topC: '#f5f4ef', bottom: 'knee', botC: '#f5f4ef', sock: 0.04, sockC: white, shoe: '#3a3a40', gloves: '#d9c9a6' },
    judo: { top: 'long', topC: '#f7f6f1', bottom: 'long', botC: '#f7f6f1', sock: 1, sockC: skin, shoe: skin, belt: '#1b1b1f' },
    box: { top: W || !mid ? 'singlet' : 'none', topC: main, bottom: 'shorts', botC: main, sock: 0.55, sockC: white, shoe: dark, gloves: '#a5301f', belt: trim },
    whites: { top: old ? 'long' : 'tee', topC: white, bottom: old && !W ? 'long' : 'shorts', botC: white, sock: 0.75, sockC: white, shoe: white, stripe: old ? undefined : main },
    jacket: { top: 'long', topC: main, bottom: 'long', botC: '#efe9da', sock: 1, sockC: dark, shoe: '#2b2420' },
    ride: { top: 'long', topC: old ? '#7a2420' : main, bottom: 'long', botC: '#efe8d8', sock: 0.02, sockC: '#17150f', shoe: '#17150f' },
    football: { top: 'tee', topC: main, bottom: old ? 'knee' : 'shorts', botC: old ? white : trim, sock: 0.12, sockC: main, shoe: dark, stripe: trim },
    suit: { top: 'long', topC: '#2f3a4c', bottom: 'long', botC: '#2a3341', sock: 1, sockC: dark, shoe: '#1c1614' },
    coach: { top: 'long', topC: old ? '#efe9da' : main, bottom: 'long', botC: old ? '#5b5348' : '#2c313b', sock: 1, sockC: dark, shoe: '#2b2420', stripe: old ? undefined : trim },
    gym: { top: W ? 'suit' : 'singlet', topC: W ? main : white, bottom: W ? 'brief' : 'long', botC: W ? main : white, sock: W ? 1 : 0.95, sockC: white, shoe: W ? skin : white, stripe: trim },
    wet: { top: 'suit', topC: '#1f2a36', bottom: 'shorts', botC: '#1f2a36', sock: 1, sockC: skin, shoe: '#f0533a', stripe: main },
  } as Record<Outfit, Dress>)[o];

  // --- pelvis and torso as one lathe-like body, split at the waist ---
  const cT = new THREE.Color(D.top === 'none' ? skin : D.topC), cB = new THREE.Color(D.bottom === 'none' ? skin : D.botC), cS = new THREE.Color(skin), cSt = new THREE.Color(D.stripe ?? D.topC), cBelt = new THREE.Color(D.belt ?? D.botC);
  const pelvis = surface(seg + 4, 9, (u, v, p) => {
    const a = u * Math.PI * 2, y = lerp(0.115, -0.1, v);
    const w = v < 0.45 ? lerp(waist * 0.93, hip, smooth(0, 0.45, v)) : hip * Math.sqrt(Math.max(0, 1 - ((v - 0.45) / 0.57) ** 2.4));
    p.set(Math.sin(a) * w, y, Math.cos(a) * w * (0.72 + (Math.cos(a) < 0 ? 0.16 * smooth(0.1, 0.5, v) : 0)));
  }, (_p, _u, v) => (D.belt && v < 0.24 ? cBelt : D.bottom === 'none' ? cS : D.top === 'long' && o !== 'judo' && v < 0.35 ? cT : cB));
  mesh([pelvis], hips);
  // jackets hang over the hips
  if (o === 'jacket' || o === 'suit' || o === 'fence' || o === 'judo' || (o === 'coach' && !old)) {
    const len = o === 'fence' ? 0.1 : o === 'judo' ? 0.18 : 0.075, w0 = waist + 0.018, hem = surface(seg + 10, 6, (u, v, p) => {
      const a = u * Math.PI * 2, w = lerp(w0, hip + (o === 'judo' ? 0.034 : 0.03), smooth(0, 0.8, v)), e = 2.3, S = Math.sin(a), C = Math.cos(a), q = (Math.abs(S) ** e + Math.abs(C) ** e) ** (-1 / e);
      p.set(S * w * q, 0.12 - v * (len + 0.1), C * w * lerp(0.78, 1.04, smooth(0, 0.7, v)) * q);
    }, (_p, _u, v) => new THREE.Color(o === 'judo' && v < 0.42 && v > 0.16 ? D.belt! : v > 0.95 && o === 'jacket' ? D.stripe ?? D.topC : D.topC));
    const m = new THREE.Mesh(hem, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })); m.castShadow = true; hips.add(m);
  }
  hips.position.y = rig.hipY;
  const cloth = D.top === 'none' ? 0 : D.top === 'long' ? 0.012 : 0.004;
  const bust = W ? 0.034 : 0;
  const tRows = [20, 26, 34][detail];
  const neckR = 0.052 + 0.014 * muscle + (W ? -0.006 : 0.004);
  const torsoAt = (u: number, v: number, p: THREE.Vector3) => {
    const a = u * Math.PI * 2, y = lerp(torsoL + 0.035, -0.02, v), t = clamp(y / torsoL, 0, 1.12);
    const body = t < 0.62 ? lerp(waist, chestR, smooth(0, 0.62, t)) : t < 0.84 ? lerp(chestR, shoulder * 0.93, smooth(0.62, 0.84, t)) : lerp(shoulder * 0.93, neckR, smooth(0.82, 1.04, t) ** 0.75);
    const dep = (t < 0.8 ? 0.7 : lerp(0.7, 0.95, (t - 0.8) / 0.2)) * (t > 0.7 ? lerp(1, chestR / shoulder, smooth(0.7, 0.85, t) * (1 - smooth(0.9, 1, t))) : 1);
    const s = Math.sin(a), c = Math.cos(a);
    const e = 2.35, q = (Math.abs(s) ** e + Math.abs(c) ** e) ** (-1 / e); // squarer than an ellipse
    let z = c * body * dep * q, x = s * body * q;
    if (c > 0) { // chest, or bust
      const pec = Math.exp(-(((t - 0.66) / (W ? 0.13 : 0.15)) ** 2)) * Math.exp(-(((Math.abs(x) - chestR * 0.42) / (chestR * 0.36)) ** 2));
      z += pec * (bust || 0.013 + 0.01 * muscle);
      if (m > 0.75) z += (m - 0.75) * 0.16 * Math.exp(-(((t - 0.25) / 0.25) ** 2)) * c;
    } else z -= 0.012 * Math.exp(-(((t - 0.7) / 0.2) ** 2)) * Math.exp(-(((Math.abs(x) - 0.07) / 0.05) ** 2));
    if (t < 0.9) { x += s * cloth; z += c * cloth; }
    p.set(x, y, z);
  };
  const torsoCol = (p: THREE.Vector3): THREE.Color => {
    const t = p.y / torsoL, ax = Math.abs(p.x);
    if (D.top === 'none') return cS;
    const neck = p.z > 0 ? (D.top === 'singlet' || D.top === 'swimW' ? 0.8 : o === 'judo' ? 0.7 + ax * 1.6 : 0.95) : 0.96;
    if (t > neck && ax < 0.062 + (t < 0.93 ? 0.02 : 0.045)) return cS;
    if (t > 1.0) return cS;
    if ((D.top === 'singlet' || D.top === 'swimW') && t > 0.74 && ax > shoulder * 0.62 - 0.004) return cS;
    if (o === 'suit' && p.z > 0 && t > 0.45 && ax < 0.035 + (t - 0.45) * 0.06) return ax < 0.014 && t < 0.93 ? new THREE.Color('#8c2f24') : new THREE.Color('#f5f3ee');
    if (o === 'jacket' && p.z > 0) { const v = 0.018 + (t - 0.42) * 0.075; if (t > 0.42 && ax < v) return ax < 0.012 && t < 0.93 ? cSt : new THREE.Color('#f7f4ec'); if (t > 0.4 && ax < v + 0.014) return cSt; if (ax > 0.06 && ax < 0.1 && t > 0.6 && t < 0.67 && p.x > 0) return cSt; }
    if (D.stripe && t > 0.52 && t < 0.63) return cSt;
    return cT;
  };
  const torso = surface(seg + 10, tRows, torsoAt);
  chest.position.y = 0.1;
  hips.add(chest);
  const neckLen = 0.042 * (H / 1.78) + 0.006;
  const neck = limb(neckLen + 0.05, (t) => lerp(neckR * 0.98, neckR * 1.12, t), skin, [], seg);
  neck.translate(0, torsoL + neckLen + 0.02, -0.004);
  mesh([neck], chest);
  const TS = detail === 0 ? 48 : detail === 1 ? 128 : 224, px = new Uint8Array(TS * TS * 4), pp = new THREE.Vector3(), tc = new THREE.Color();
  for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) {
    torsoAt((i + 0.5) / TS, (j + 0.5) / TS, pp);
    tc.copy(torsoCol(pp)).convertLinearToSRGB();
    const q = (j * TS + i) * 4; px[q] = tc.r * 255; px[q + 1] = tc.g * 255; px[q + 2] = tc.b * 255; px[q + 3] = 255;
  }
  if (detail) { // soften the edges of straps and collars
    const src = px.slice(), K = [1, 2, 1];
    for (let j = 1; j < TS - 1; j++) for (let i = 0; i < TS; i++) for (let c = 0; c < 3; c++) { let t = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) t += K[a + 1] * K[b + 1] * src[((j + b) * TS + ((i + a + TS) % TS)) * 4 + c]; px[(j * TS + i) * 4 + c] = t / 16; }
  }
  const tex = new THREE.DataTexture(px, TS, TS); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const tm = new THREE.Mesh(torso, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 })); tm.castShadow = tm.receiveShadow = true; chest.add(tm);

  // --- head ---
  head.position.set(0, torsoL + neckLen, 0.004);
  const hd = buildHead(k, detail);
  hd.scale.setScalar(headR);
  hd.position.set(0, headR * 0.93, headR * 0.2);
  head.add(hd);
  chest.add(head);

  // --- arms ---
  const ua = (W ? 0.041 : 0.049) + 0.017 * muscle, fa = (W ? 0.034 : 0.041) + 0.011 * muscle, wr = W ? 0.024 : 0.028;
  const sleeve = D.top === 'long' ? 1 : D.top === 'tee' ? 0.55 : o === 'swim' && old ? 0.35 : 0;
  for (const s of [-1, 1] as const) {
    const A = s < 0 ? rig.armR : rig.armL, F = s < 0 ? rig.foreR : rig.foreL, Hn = s < 0 ? rig.handR : rig.handL;
    A.position.set(s * (shoulder * 0.86 + ua * 0.06), torsoL * 0.835, 0);
    chest.add(A);
    mesh([limb(armL, (t) => ua * (1.0 - 0.17 * t + 0.1 * smooth(0, 0.3, t) * (1 - smooth(0.3, 0.8, t)) + 0.12 * Math.sin(t * Math.PI) * (0.4 + muscle)), skin, sleeve ? [[0, sleeve, D.topC, D.top === 'long' ? 0.006 : 0.007 ]] : [], seg)], A);
    F.position.y = -armL; A.add(F);
    mesh([limb(foreL, (t) => lerp(fa, wr, t ** 1.2) + 0.007 * Math.sin(Math.min(1, t * 1.8) * Math.PI), skin, D.top === 'long' ? [[0, 0.93, D.topC, 0.009]] : [], seg)], F);
    Hn.position.y = -foreL - 0.012; F.add(Hn);
    const glove = D.gloves, hc = glove ?? skin;
    mesh(o === 'box' ? [ball(0.074, hc, 0, -0.05, 0.008, 0.95, 1.1, 1.05), ball(0.034, hc, -s * 0.05, -0.03, 0.03), limb(0.03, () => 0.04, '#f0e9dc', [], 10)]
      : [ball(0.04, hc, 0, -0.042, 0, 0.5, 1.12, 0.92, 12), ball(0.033, hc, 0, -0.088, 0.006, 0.48, 1.1, 0.95, 12), ball(0.0155, hc, -s * 0.006, -0.05, 0.038, 0.9, 2, 0.95, 8)], Hn);
  }

  // --- legs ---
  const th = (W ? 0.077 : 0.08) + 0.03 * muscle, kn = 0.05 + 0.011 * muscle, cf = 0.05 + 0.014 * muscle, an = W ? 0.03 : 0.034;
  const cover = D.bottom === 'long' ? 1 : D.bottom === 'knee' ? 0.88 : D.bottom === 'shorts' ? (mid && !old ? 0.42 : wear.year > 1995 && (o === 'football') ? 0.75 : o === 'lift' || o === 'wet' ? 0.6 : 0.4) : 0.04;
  const loose = D.bottom === 'shorts' && o !== 'lift' && o !== 'wet' ? 0.016 : D.bottom === 'knee' ? 0.012 : o === 'judo' ? 0.022 : D.bottom === 'long' ? 0.009 : 0.002;
  for (const s of [-1, 1] as const) {
    const L = s < 0 ? rig.legR : rig.legL, S = s < 0 ? rig.shinR : rig.shinL, Ft = s < 0 ? rig.footR : rig.footL;
    L.position.set(s * hip * 0.53, -0.012, 0);
    hips.add(L);
    mesh([limb(thighL, (t) => lerp(th, kn, t ** 0.85) + 0.008 * Math.sin(t * Math.PI), skin, D.bottom === 'none' ? [] : [[0, cover, D.botC, loose]], seg, 1.04)], L);
    S.position.y = -thighL; L.add(S);
    const bands: Array<[number, number, string, number]> = [];
    if (D.bottom === 'long') bands.push([0, o === 'ride' ? 0.18 : 0.96, D.botC, o === 'judo' ? 0.024 : o === 'ride' || o === 'gym' ? 0.004 : 0.014]);
    if (D.sock < 0.98 && (D.bottom !== 'long' || o === 'ride')) bands.push([Math.max(D.sock, o === 'ride' ? 0.19 : 0), 1, D.sockC, o === 'ride' ? 0.012 : 0.005]);
    mesh([limb(shinL, (t) => lerp(kn * 0.96, an, t) + (cf - an) * 0.55 * Math.sin(Math.min(1, t * 1.55) * Math.PI) ** 1.2, skin, bands, seg, 1, -0.008)], S);
    Ft.position.y = -shinL; S.add(Ft);
    const shoe = D.shoe, bare = shoe === skin;
    const f = [ball(0.043, shoe, 0, -0.022, 0.0, 0.92, 0.9, 1.1, 12), ball(0.045, shoe, 0, -0.032, 0.075, 0.95, 0.62, 1.75, 14)];
    if (!bare) f.push(paint(new THREE.CapsuleGeometry(0.041, 0.13, 4, 10).rotateX(Math.PI / 2).scale(1, 0.32, 1).translate(0, -footH + 0.013, 0.045), wear.year > 1975 && o !== 'suit' ? '#f2f0ea' : '#241a14'));
    mesh(f, Ft);
  }
  root.add(hips);
  return rig;
}

export function disposePerson(r: Rig): void {
  r.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const mt = m.material as THREE.MeshStandardMaterial; if (mt !== partMat && mt.map instanceof THREE.DataTexture) { mt.map.dispose(); mt.dispose(); } else if (mt.map instanceof THREE.CanvasTexture && (mt.map.image as HTMLCanvasElement).width > 128) mt.map.dispose(); (o as THREE.SkinnedMesh).skeleton?.dispose(); } });
  r.root.removeFromParent();
}
