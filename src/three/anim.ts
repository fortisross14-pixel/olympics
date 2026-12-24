import { clamp, lerp, smooth } from '../sim/rng';
import type { Rig } from './body';

export type Pose =
  | 'idle' | 'walk' | 'jog' | 'run' | 'sprint' | 'crouch' | 'swim' | 'press' | 'lift' | 'fence' | 'box' | 'grapple' | 'judo' | 'swing' | 'aim' | 'bow' | 'row' | 'cycle' | 'throw' | 'discus'
  | 'leap' | 'rings' | 'handstand' | 'ride' | 'kick' | 'climb' | 'cheer' | 'wave' | 'medal' | 'stretch' | 'sit' | 'push' | 'slump' | 'clap';

type J = 'hips' | 'chest' | 'head' | 'armL' | 'armR' | 'foreL' | 'foreR' | 'handL' | 'handR' | 'legL' | 'legR' | 'shinL' | 'shinR' | 'footL' | 'footR';
const JOINTS: J[] = ['hips', 'chest', 'head', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'legL', 'legR', 'shinL', 'shinR', 'footL', 'footR'];

/**
 * Pose the rig for a moment in an animation. `t` is seconds (looping poses) or 0..1 progress (`p`)
 * for one-shot moves. Positive x rotation swings a limb backwards, negative forwards.
 */
export function pose(r: Rig, kind: Pose, t: number, p = 0, speed = 1): void {
  for (const j of JOINTS) r[j].rotation.set(0, 0, 0);
  let y = 0, z = 0;
  const S = Math.sin, C = Math.cos, W = Math.PI * 2;
  const arm = (side: 'L' | 'R', x: number, out: number, fore: number, tw = 0) => {
    const s = side === 'L' ? 1 : -1;
    r[`arm${side}`].rotation.set(x, tw * s, out * s); r[`fore${side}`].rotation.x = -fore;
  };
  const leg = (side: 'L' | 'R', x: number, knee: number, out = 0, foot = 0) => {
    const s = side === 'L' ? 1 : -1;
    r[`leg${side}`].rotation.set(x, 0, out * s); r[`shin${side}`].rotation.x = knee; r[`foot${side}`].rotation.x = foot;
  };
  /** Lower the hips so a bent standing leg still meets the ground. */
  const plant = (x: number, knee: number) => { const h = r.hipY; y -= h * 0.5 * (1 - C(x)) + h * 0.46 * (1 - C(x + knee)); };
  const gait = (f: number, amp: number, knee: number, armAmp: number, elbow: number, lean: number, bob: number) => {
    const a = t * f * W * speed;
    for (const [side, q] of [['L', a], ['R', a + Math.PI]] as const) {
      const sw = S(q);
      leg(side, -amp * sw - amp * 0.18, knee * (0.22 + 0.78 * Math.max(0, C(q)) ** 1.1) + 0.06, 0, 0.12 - 0.35 * Math.max(0, C(q)) * 0.3);
      arm(side, armAmp * sw, 0.1, elbow + 0.25 * -sw);
    }
    r.hips.rotation.set(lean * 0.45, 0.09 * S(a) * amp, 0); r.chest.rotation.set(lean * 0.55, -0.2 * S(a) * amp, 0); r.head.rotation.x = -lean * 0.75;
    y += bob * Math.abs(C(a)) - bob * 0.6 - amp * amp * 0.05;
  };
  switch (kind) {
    case 'idle': arm('L', 0.04, 0.12, 0.14); arm('R', 0.04, 0.12, 0.14); leg('L', 0, 0, 0.05); leg('R', 0, 0, 0.05); r.chest.rotation.x = 0.02 * S(t * 1.6); r.head.rotation.set(0, 0.35 * S(t * 0.45), 0); break;
    case 'walk': gait(0.95, 0.48, 0.75, 0.42, 0.3, 0.03, 0.03); break;
    case 'jog': gait(1.4, 0.68, 1.35, 0.6, 1.45, 0.1, 0.07); break;
    case 'run': gait(1.75, 0.88, 1.75, 0.8, 1.55, 0.14, 0.09); break;
    case 'sprint': gait(2.25, 1.05, 2.05, 1.05, 1.55, 0.2, 0.08); break;
    case 'crouch': { r.hips.rotation.x = 1.15 - 0.12 * p; r.chest.rotation.x = 0.35; r.head.rotation.x = -0.75 - 0.25 * p; arm('L', -1.55, 0.18, 0.02); arm('R', -1.55, 0.18, 0.02); leg('L', -2.1 + 0.25 * p, 1.75 - 0.5 * p); leg('R', -1.35 + 0.1 * p, 1.5 - 0.4 * p); y = -0.4 + 0.1 * p; break; }
    case 'swim': { const a = t * 0.95 * W * speed; r.hips.rotation.set(Math.PI / 2, 0.42 * S(a), 0, 'YXZ'); r.hips.rotation.order = 'XYZ'; r.hips.rotation.set(Math.PI / 2, 0, 0); r.chest.rotation.y = 0.35 * S(a); r.head.rotation.set(-0.35, 0.8 * Math.max(0, S(a)) ** 2, 0);
      r.armL.rotation.set(-a, 0, 0.14); r.armR.rotation.set(-a - Math.PI, 0, -0.14); r.foreL.rotation.x = -0.25 - 0.8 * Math.max(0, S(a + 0.6)); r.foreR.rotation.x = -0.25 - 0.8 * Math.max(0, S(a + Math.PI + 0.6));
      leg('L', 0.22 * S(t * 14), 0.12, 0.03, 0.9); leg('R', -0.22 * S(t * 14), 0.12, 0.03, 0.9); y = -r.hipY + 0.02; break; }
    case 'press': { // training with a barbell: squat rhythm
      const q = 0.5 - 0.5 * C(t * 1.7 * speed); leg('L', -1.35 * q, 2.1 * q, 0.16, -0.7 * q); leg('R', -1.35 * q, 2.1 * q, 0.16, -0.7 * q); r.hips.rotation.x = 0.42 * q; r.chest.rotation.x = 0.08; arm('L', -0.5, 0.55, 2.35, -0.2); arm('R', -0.5, 0.55, 2.35, -0.2); plant(-1.35 * q + 0.42 * q, 2.1 * q); break; }
    case 'lift': { // p: 0 bar on floor, .35 pulled to shoulders, .55 dip, .75+ overhead
      const pull = smooth(0, 0.35, p), cl = smooth(0.3, 0.42, p), up = smooth(0.62, 0.8, p), sq = clamp(1 - pull + 0.75 * cl * (1 - smooth(0.42, 0.58, p)) + 0.18 * smooth(0.58, 0.64, p) * (1 - up), 0, 1);
      leg('L', -1.5 * sq, 2.15 * sq, 0.16, -0.65 * sq); leg('R', -1.5 * sq, 2.15 * sq, 0.16, -0.65 * sq); r.hips.rotation.x = 0.85 * (1 - pull) + 0.12 * sq; r.head.rotation.x = -0.6 * (1 - pull);
      const ax = lerp(lerp(-0.92 * (1 - pull), -0.62, cl), -3.08, up), fo = lerp(lerp(0, 2.3, cl), 0.05, up); arm('L', ax, 0.18, fo); arm('R', ax, 0.18, fo);
      y = -r.hipY * 0.5 * (1 - C(1.5 * sq - r.hips.rotation.x)) - r.hipY * 0.46 * (1 - C(0.65 * sq)); if (p > 0.8) { const sh = 0.02 * S(t * 26); r.chest.rotation.z = sh; } break; }
    case 'fence': { const l = Math.max(0, S(t * 2.4 * speed)) ** 3, b = 0.04 * S(t * 7); r.hips.rotation.y = 0.75; r.chest.rotation.y = 0.35; r.head.rotation.y = -1.0; leg('L', 0.55 + 0.35 * l, 0.7 - 0.55 * l, 0.25); r.legL.rotation.y = 0.8; leg('R', -0.75 - 0.35 * l, 0.8 - 0.1 * l, 0.1); y = -0.14 + b - 0.1 * l; z = 0.35 * l;
      r.armR.rotation.set(-1.25 - 0.3 * l, 0, -0.25); r.foreR.rotation.x = -1.0 * (1 - l) - 0.1; r.armL.rotation.set(0.8, 0, 1.2); r.foreL.rotation.x = -1.7 * (1 - l) - 0.2; break; }
    case 'box': { const a = t * 3.1 * speed, jab = Math.max(0, S(a)) ** 6, cr = Math.max(0, S(a * 0.5 + 2)) ** 10; r.hips.rotation.y = -0.45 + 0.5 * cr; r.chest.rotation.set(0.14, 0.1 + 0.4 * cr - 0.2 * jab, 0); r.head.rotation.y = 0.4 - 0.5 * cr; leg('L', -0.35, 0.4, 0.12); leg('R', 0.3, 0.45, 0.14); y = -0.07 + 0.025 * Math.abs(S(a * 1.4));
      arm('L', -0.85 - 0.75 * jab, 0.12, 2.0 * (1 - jab) + 0.05); arm('R', -0.75 - 0.85 * cr, 0.12, 2.15 * (1 - cr) + 0.05); break; }
    case 'grapple': { const a = t * 1.3 * speed; r.hips.rotation.set(0.6, 0.25 * S(a), 0.06 * S(a * 1.7)); r.chest.rotation.x = 0.35; r.head.rotation.x = -0.65; leg('L', -1.05 + 0.2 * S(a * 2), 0.95, 0.26); leg('R', -0.45 - 0.2 * S(a * 2), 0.95, 0.26); y = -0.24; arm('L', -1.35 + 0.15 * S(a * 2.3), 0.3, 0.55); arm('R', -1.2 - 0.15 * S(a * 2.3), 0.3, 0.75); break; }
    case 'judo': { const a = t * 1.1 * speed; r.hips.rotation.set(0.12, 0.4 * S(a), 0); r.chest.rotation.x = 0.12; leg('L', -0.35 + 0.35 * S(a * 1.6), 0.4, 0.2); leg('R', -0.1 - 0.35 * S(a * 1.6), 0.4, 0.2); y = -0.08; arm('L', -1.35, 0.1, 0.6 + 0.25 * S(a * 2)); arm('R', -1.1, 0.15, 0.8 - 0.25 * S(a * 2)); break; }
    case 'swing': { const q = (t * 0.62 * speed) % 1, h = smooth(0.35, 0.6, q) - smooth(0.7, 1, q); r.hips.rotation.y = lerp(0.75, -0.55, h); r.chest.rotation.y = lerp(0.65, -0.6, h); r.head.rotation.y = lerp(-1.1, 0.8, h); leg('L', -0.35, 0.35, 0.15); leg('R', 0.2, 0.35, 0.15); y = -0.07;
      r.armR.rotation.set(lerp(0.75, -1.55, h), 0, lerp(-1.0, 0.3, h)); r.foreR.rotation.x = -lerp(0.9, 0.55, h); arm('L', -0.7, 0.5, 0.9); break; }
    case 'aim': { r.hips.rotation.y = 1.15; r.chest.rotation.set(-0.06, 0.12, 0); r.head.rotation.set(0.12, -1.22, -0.12); leg('L', 0, 0.02, 0.16); leg('R', 0, 0.02, 0.16); r.armL.rotation.set(-1.5, -0.95, 0.35); r.foreL.rotation.x = -0.25; r.armR.rotation.set(-1.15, 0, -1.0); r.foreR.rotation.x = -2.1; r.chest.rotation.x += 0.012 * S(t * 1.8) - 0.09 * p; break; }
    case 'bow': { const d = p; r.hips.rotation.y = 1.4; r.head.rotation.y = -1.35; leg('L', 0, 0.02, 0.17); leg('R', 0, 0.02, 0.17); r.armL.rotation.set(-0.1, 0, 1.5); r.foreL.rotation.x = -0.03; r.armR.rotation.set(-0.3, -0.5 - 0.9 * d, -1.45); r.foreR.rotation.set(0, 0, 0); r.foreR.rotation.x = -lerp(2.9, 2.35, d); break; }
    case 'row': { const a = t * 0.55 * W * speed, d = 0.5 - 0.5 * C(a), lay = smooth(0.4, 1, d); r.hips.rotation.x = lerp(0.42, -0.42, lay); r.chest.rotation.x = lerp(0.25, -0.05, lay); r.head.rotation.x = -0.15; const kn = lerp(2.05, 0.3, smooth(0, 0.65, d)); leg('L', -lerp(2.35, 1.35, smooth(0, 0.65, d)) + 0.1, kn, 0.08); leg('R', -lerp(2.35, 1.35, smooth(0, 0.65, d)) + 0.1, kn, 0.08); const pull = smooth(0.55, 1, d); arm('L', lerp(-1.55, -0.2, pull), 0.12, lerp(0.05, 1.75, pull)); arm('R', lerp(-1.55, -0.2, pull), 0.12, lerp(0.05, 1.75, pull)); z = -0.32 * smooth(0, 0.65, d); break; }
    case 'cycle': { const a = t * 1.45 * W * speed; r.hips.rotation.x = 0.7; r.chest.rotation.x = 0.38; r.head.rotation.x = -0.8; for (const [s, q] of [['L', a], ['R', a + Math.PI]] as const) leg(s, -1.75 - 0.42 * C(q), 1.32 + 0.5 * C(q - 0.8) , 0.02, 0.1); arm('L', -1.52, 0.06, 0.28); arm('R', -1.52, 0.06, 0.28); break; }
    case 'throw': { // javelin: p 0 carry, .6 plant, .75 release
      const w = smooth(0, 0.4, p), rel = smooth(0.58, 0.76, p); r.hips.rotation.set(lerp(-0.05, 0.3, rel), lerp(-0.9 * w, 0.3, rel), 0); r.chest.rotation.y = lerp(-0.5 * w, 0.4, rel); r.chest.rotation.x = lerp(-0.2 * w, 0.3, rel); r.head.rotation.y = lerp(1.1 * w, -0.4, rel); leg('L', lerp(-0.7 * w, -0.3, rel), 0.1, 0.05); leg('R', lerp(0.5 * w, 0.75, rel), 0.35, 0.05); y = -0.08; r.armR.rotation.set(lerp(lerp(-2.5, -1.2, w), -0.9, rel) - 1.6 * Math.sin(rel * Math.PI), 0, lerp(-1.1 * w, -0.2, rel)); r.foreR.rotation.x = -lerp(1.6 - 1.4 * w, 0.2, rel); arm('L', lerp(-1.2 * w, 0.6, rel), 0.4, 0.3); break; }
    case 'discus': { const q = clamp(p / 0.7, 0, 1); r.hips.rotation.y = lerp(-1.2, -1.2 + W * 1.45, q * q); r.chest.rotation.set(0.15, lerp(-0.7, 0.4, smooth(0.6, 0.8, p)), 0); leg('L', -0.35 + 0.3 * S(q * 9), 0.7, 0.18); leg('R', -0.35 - 0.3 * S(q * 9), 0.7, 0.18); y = -0.13; r.armR.rotation.set(0.5 - 1.0 * smooth(0.6, 0.85, p), 0, -1.35); r.foreR.rotation.x = -0.1; arm('L', -0.5, 1.2, 0.5); break; }
    case 'leap': { // p 0 take-off .. 1 landing
      const u = S(Math.PI * clamp(p, 0, 1)); r.hips.rotation.x = lerp(-0.12, 0.5, p); leg('L', lerp(-1.3, -1.75, p), lerp(1.4, 0.35, p), 0.06); leg('R', lerp(0.6, -1.7, smooth(0.2, 0.7, p)), lerp(0.6, 0.35, p), 0.06); arm('L', lerp(-2.6, -1.4, p), 0.25, 0.3); arm('R', lerp(-1.6, -1.4, p), 0.25, 0.3); r.head.rotation.x = -0.25; y = -0.05 + 0.02 * u; break; }
    case 'rings': { r.armL.rotation.set(0, 0, lerp(3.0, 1.55, p)); r.armR.rotation.set(0, 0, -lerp(3.0, 1.55, p)); leg('L', 0.02 * S(t * 3), 0, 0, 0.7); leg('R', 0.02 * S(t * 3), 0, 0, 0.7); r.head.rotation.x = -0.12; r.chest.rotation.z = 0.01 * S(t * 21) * p; break; }
    case 'handstand': { r.hips.rotation.x = Math.PI; r.armL.rotation.set(-3.05, 0, 0.12); r.armR.rotation.set(-3.05, 0, -0.12); const sp = 0.9 * (0.5 + 0.5 * S(t * 1.4)); leg('L', -sp, 0, 0, 0.8); leg('R', sp * 0.7, 0, 0, 0.8); r.head.rotation.x = -0.45; r.chest.rotation.x = 0.04 * S(t * 5); y = 0.02; break; }
    case 'ride': { const b = S(t * 9 * speed); r.hips.rotation.x = 0.18 + 0.06 * b; r.chest.rotation.x = 0.12; r.head.rotation.x = -0.25; leg('L', -1.15, 1.25, 0.42, -0.15); leg('R', -1.15, 1.25, 0.42, -0.15); arm('L', -0.7, 0.08, 1.1); arm('R', -0.7, 0.08, 1.1); y = 0.025 * b; break; }
    case 'kick': { const q = (t * 0.7 * speed) % 1, b = smooth(0, 0.35, q), k2 = smooth(0.35, 0.5, q) - smooth(0.6, 1, q); leg('R', lerp(0.75 * b, -1.15, k2), lerp(1.1 * b, 0.1, k2)); leg('L', -0.12, 0.25); r.hips.rotation.x = 0.1 - 0.2 * k2; r.chest.rotation.y = 0.3 * k2; arm('L', -0.5 * k2, 0.7, 0.3); arm('R', 0.5 * k2, 0.5, 0.3); y = -0.03; break; }
    case 'climb': { const a = t * 1.25 * speed, c = S(a); arm('L', -2.6 + 0.5 * c, 0.3, 0.6 + 0.7 * Math.max(0, -c)); arm('R', -2.6 - 0.5 * c, 0.3, 0.6 + 0.7 * Math.max(0, c)); leg('L', -0.75 + 0.55 * c, 1.1 - 0.7 * c, 0.6); leg('R', -0.75 - 0.55 * c, 1.1 + 0.7 * c, 0.6); r.hips.rotation.z = 0.12 * c; r.head.rotation.x = -0.45; break; }
    case 'cheer': { const b = Math.abs(S(t * 4.6)); arm('L', -2.75 + 0.2 * S(t * 9), 0.32, 0.35); arm('R', -2.75 - 0.2 * S(t * 9), 0.32, 0.35); leg('L', -0.35 * (1 - b), 0.6 * (1 - b), 0.1); leg('R', -0.35 * (1 - b), 0.6 * (1 - b), 0.1); y = 0.14 * b - 0.04; r.head.rotation.x = -0.25; break; }
    case 'wave': arm('L', 0.04, 0.12, 0.15); r.armR.rotation.set(0, 0, -2.55); r.foreR.rotation.set(0, 0, 0.35 * S(t * 7)); r.foreR.rotation.x = -0.25; leg('L', 0, 0, 0.05); leg('R', 0, 0, 0.05); r.head.rotation.set(-0.05, 0.25 * S(t * 0.8), 0); break;
    case 'medal': r.armR.rotation.set(-1.25, 0, -0.35); r.foreR.rotation.x = -2.25; arm('L', 0.04, 0.14, 0.2); leg('L', 0, 0, 0.05); leg('R', 0, 0, 0.05); r.head.rotation.set(-0.03, 0.12 * S(t * 0.7), 0.05); break;
    case 'stretch': { const q = 0.5 + 0.5 * S(t * 0.9); r.hips.rotation.x = 1.0 * q; r.chest.rotation.x = 0.5 * q; arm('L', -1.7 * q, 0.1, 0.1); arm('R', -1.7 * q, 0.1, 0.1); leg('L', -1.0 * q, 0, 0.12); leg('R', -1.0 * q, 0, 0.12); break; }
    case 'sit': leg('L', -1.5, 1.5, 0.08); leg('R', -1.5, 1.5, 0.08); arm('L', -0.55, 0.1, 0.75); arm('R', -0.55, 0.1, 0.75); r.head.rotation.y = 0.4 * S(t * 0.5); y = -r.hipY * 0.5; break;
    case 'push': { const q = 0.5 + 0.5 * S(t * 2.4); r.hips.rotation.x = 1.42 - 0.1 * q; arm('L', -1.5 + 0.7 * q, 0.35 * q + 0.1, 1.3 * q); arm('R', -1.5 + 0.7 * q, 0.35 * q + 0.1, 1.3 * q); leg('L', 0, 0, 0.05, -0.3); leg('R', 0, 0, 0.05, -0.3); r.head.rotation.x = -0.3; y = -r.hipY + 0.42 - 0.2 * q; break; }
    case 'slump': r.hips.rotation.x = 0.55; r.chest.rotation.x = 0.35; r.head.rotation.x = 0.35; arm('L', -0.75, 0.1, 0.25); arm('R', -0.75, 0.1, 0.25); leg('L', -0.75, 0.42, 0.12); leg('R', -0.75, 0.42, 0.12); y = -0.05; r.chest.rotation.x += 0.05 * S(t * 3); break;
    case 'clap': { const q = 0.5 + 0.5 * S(t * 13); arm('L', -1.0, -0.12 - 0.12 * q, 1.35); arm('R', -1.0, -0.12 - 0.12 * q, 1.35); leg('L', 0, 0, 0.06); leg('R', 0, 0, 0.06); break; }
  }
  r.hips.position.set(0, r.hipY + y, z);
}
