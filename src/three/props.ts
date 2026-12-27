import * as THREE from 'three';
import type { Rig } from './body';
import { reach, type Pose } from './anim';
import { lerp } from '../sim/rng';
import { surface } from './geo';
import { Kit, shade } from './kit';

/** Things people hold, ride or sit in. `update` keeps them in the right place every frame. */
export interface Prop { obj: THREE.Object3D; update?: (t: number, p: number, speed: number) => void; lift: number; dispose: () => void }
const wrap = (obj: THREE.Object3D, lift = 0, update?: Prop['update']): Prop => ({ obj, lift, update, dispose: () => { obj.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); obj.removeFromParent(); } });

function bikeKit(c: string, year: number): { frame: THREE.Group; wheels: THREE.Group[]; crank: THREE.Group } {
  const k = new Kit(), old = year < 1930, f = c;
  k.rod([0, 0.3, 0.08], [0, 0.86, -0.12], 0.018, f).rod([0, 0.82, -0.1], [0, 0.8, 0.5], 0.018, f).rod([0, 0.3, 0.08], [0, 0.72, 0.52], 0.02, f).rod([0, 0.84, 0.5], [0, 0.34, 0.66], 0.016, f)
    .rod([0.04, 0.34, -0.36], [0, 0.3, 0.08], 0.011, f).rod([0.04, 0.34, -0.36], [0, 0.8, -0.1], 0.011, f).rod([-0.04, 0.34, -0.36], [0, 0.3, 0.08], 0.011, f)
    .box(0, 0.86, -0.13, 0.12, 0.05, 0.26, old ? '#6a4326' : '#1d1f22').rod([-0.2, 0.86, 0.56], [0.2, 0.86, 0.56], 0.013, '#c9ced0').rod([-0.2, 0.86, 0.56], [-0.2, 0.8, 0.68], 0.014, '#2a2c30').rod([0.2, 0.86, 0.56], [0.2, 0.8, 0.68], 0.014, '#2a2c30');
  const frame = k.build(), wheels = [-0.36, 0.66].map((z, i) => {
    const w = new Kit(); w.add(new THREE.TorusGeometry(0.325, 0.016, 6, 30).rotateY(Math.PI / 2), '#26282b'); w.add(new THREE.TorusGeometry(0.3, 0.012, 5, 30).rotateY(Math.PI / 2), year > 1984 ? '#24272b' : '#d5d9da');
    if (year > 1984 && i === 0) w.add(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 26).rotateZ(Math.PI / 2), shade(c, 0.12)); else for (let s = 0; s < 8; s++) { const a = (s / 8) * Math.PI; w.rod([0, Math.sin(a) * 0.3, Math.cos(a) * 0.3], [0, -Math.sin(a) * 0.3, -Math.cos(a) * 0.3], 0.004, '#c9ced0', 4); }
    const g = w.build(); g.position.set(0, 0.34, z); frame.add(g); return g;
  });
  const cr = new Kit(); cr.add(new THREE.CylinderGeometry(0.09, 0.09, 0.01, 18).rotateZ(Math.PI / 2).translate(0.04, 0, 0), '#b9bec0').rod([0.07, 0, 0], [0.07, 0.17, 0], 0.01, '#b9bec0').rod([-0.07, 0, 0], [-0.07, -0.17, 0], 0.01, '#b9bec0').box(0.11, 0.16, 0, 0.09, 0.02, 0.07, '#333').box(-0.11, -0.18, 0, 0.09, 0.02, 0.07, '#333');
  const crank = cr.build(); crank.position.set(0, 0.3, 0.08); frame.add(crank);
  return { frame, wheels, crank };
}
export function makeHorse(coat: number): { g: THREE.Group; run: (t: number, speed: number) => void } {
  const c = ['#7a4a2b', '#4a3226', '#b98a5c', '#d8d2c8', '#2f2a2a'][coat % 5], mane = ['#2f211a', '#1d1816', '#efe3cc', '#8f8a84', '#141212'][coat % 5], g = new THREE.Group(), k = new Kit();
  k.raw(surface(18, 16, (u, v, o) => { const a = u * Math.PI * 2, s = Math.sin(v * Math.PI) ** 0.42, r = 0.29 * s * (1 + 0.1 * Math.cos(v * Math.PI * 4)); o.set(Math.sin(a) * r * 0.86, 1.18 + Math.cos(a) * r + 0.03 * Math.cos(v * 6.3), -0.8 + v * 1.6); }, () => new THREE.Color(c)));
  k.raw(surface(14, 12, (u, v, o) => { const a = u * Math.PI * 2, r = v <= 0.01 || v >= 0.99 ? 0.001 : 0.21 - 0.1 * v; o.set(Math.sin(a) * r * 0.62, 1.25 + v * 0.82 + Math.cos(a) * r * 0.55, 0.55 + v * 0.52 - Math.cos(a) * r * 0.75); }, () => new THREE.Color(c)));
  k.box(0, 0.86, -0.18, 0.52, 0.03, 0.03, '#333').box(0, 1.42, -0.08, 0.4, 0.06, 0.5, '#f4f6f0').box(0, 1.46, -0.08, 0.32, 0.07, 0.4, '#4a2f20');
  for (let i = 0; i < 9; i++) k.ball(0, 1.42 + i * 0.078, 0.42 + i * 0.052, 0.07, mane, 1.2, 7);
  const hk = new Kit(); hk.raw(surface(14, 10, (u, v, o) => { const a = u * Math.PI * 2, r = v <= 0.01 || v >= 0.99 ? 0.001 : 0.125 - 0.045 * v; o.set(Math.sin(a) * r * 0.8, Math.cos(a) * r - v * 0.32 + 0.02, -0.06 + v * 0.5); }, (_p, _u, v) => new THREE.Color(v > 0.88 ? shade(c, -0.1) : c)));
  for (const e of [-1, 1]) hk.cyl(e * 0.07, 0.08, -0.02, 0.035, 0.13, c, 0.005, 6).ball(e * 0.088, 0.0, 0.13, 0.02, '#1a1412', 1, 6); hk.box(0, -0.2, 0.3, 0.2, 0.02, 0.1, '#5a3a26'); if (coat % 3 === 0) hk.box(0, -0.12, 0.235, 0.05, 0.2, 0.02, '#f4f0e8');
  const head = hk.build(); head.position.set(0, 2.05, 1.02); g.add(k.build(), head);
  const tk = new Kit(); tk.raw(surface(8, 8, (u, v, o) => { const a = u * Math.PI * 2, r = 0.015 + 0.06 * Math.sin(v * Math.PI); o.set(Math.sin(a) * r, -v * 0.72 + Math.cos(a) * r * 0.4, -0.12 * Math.sin(v * 3)); }, () => new THREE.Color(mane))); const tail = tk.build(); tail.position.set(0, 1.36, -0.7); g.add(tail);
  const legs = [[-0.13, 0.52], [0.13, 0.52], [-0.14, -0.55], [0.14, -0.55]].map(([x, z], i) => {
    const u = new THREE.Group(), l = new THREE.Group(), a = new Kit(), b = new Kit(); a.cyl(0, -0.52, 0, i > 1 ? 0.06 : 0.055, 0.56, c, i > 1 ? 0.13 : 0.1, 10); b.cyl(0, -0.52, 0, 0.034, 0.5, shade(c, -0.05), 0.05, 9).cyl(0, -0.58, 0.01, 0.062, 0.09, '#2a2320', 0.045, 9);
    u.add(a.build()); l.add(b.build()); l.position.y = -0.52; u.add(l); u.position.set(x, 1.12, z); g.add(u); return { u, l };
  });
  return { g, run: (t, sp) => { const w = t * 2.1 * Math.PI * 2 * 0.72, A = 0.75 * Math.min(1, sp); legs.forEach((q, i) => { const a = w + [0, 0.5, 2.9, 3.4][i]; q.u.rotation.x = Math.sin(a) * A; q.l.rotation.x = (i > 1 ? -1 : 1) * -0 + Math.max(0, Math.cos(a)) * 1.2 * Math.min(1, sp); }); head.rotation.x = 0.1 * Math.sin(w) * sp; tail.rotation.x = 0.3 + 0.25 * Math.sin(w) * sp; g.position.y = 0.06 * Math.abs(Math.sin(w * 0.5)) * sp; } };
}

/** Equipment for a pose; attach to a rig. */
export function equip(rig: Rig, kind: Pose, o: { color: string; trim: string; year: number; coat?: number; sport?: string; heavy?: number }): Prop | null {
  const k = new Kit(), A = new THREE.Vector3(), B = new THREE.Vector3();
  switch (kind) {
    case 'lift': case 'press': {
      const old = o.year < 1925; k.rod([-0.95, 0, 0], [0.95, 0, 0], 0.015, '#b9bec0');
      if (old) for (const e of [-1, 1]) k.ball(e * 0.85, 0, 0, 0.17, '#2f3236'); else { const n = 2 + (o.heavy ?? 1); for (const e of [-1, 1]) for (let i = 0; i < n; i++) k.add(new THREE.CylinderGeometry(i === n - 1 && n > 2 ? 0.16 : 0.22, 0.22, 0.05, 22).rotateZ(Math.PI / 2).translate(e * (0.66 + i * 0.06), 0, 0), o.year < 1970 ? '#33373b' : ['#c4452f', '#2c6fb0', '#e0aa2c', '#3f8a5a'][i % 4]); }
      const g = k.build(); rig.root.add(g);
      return wrap(g, 0, () => { rig.root.updateWorldMatrix(true, true); rig.handL.localToWorld(A.set(0, -0.06, 0.012)); rig.handR.localToWorld(B.set(0, -0.06, 0.012)); A.lerp(B, 0.5); rig.root.worldToLocal(A); g.position.copy(A); g.position.y = Math.max(0.2, g.position.y); });
    }
    case 'swing': { const w = o.year < 1978; k.rod([0, 0, 0], [0, -0.3, 0], 0.017, w ? '#a9784d' : '#26282b').add(new THREE.TorusGeometry(0.125, 0.012, 6, 22).scale(1, 1.28, 1).translate(0, -0.46, 0), w ? '#c79a63' : o.color); for (let i = -3; i <= 3; i++) k.rod([i * 0.032, -0.33, 0], [i * 0.032, -0.59, 0], 0.0025, '#f4f0e4', 4).rod([-0.11, -0.46 + i * 0.036, 0], [0.11, -0.46 + i * 0.036, 0], 0.0025, '#f4f0e4', 4); const g = k.build(); g.position.y = -0.05; rig.handR.add(g); return wrap(g); }
    case 'fence': { k.rod([0, 0, 0], [0, -0.92, 0], 0.007, '#dfe5e6').add(new THREE.SphereGeometry(0.06, 12, 6, 0, Math.PI * 2, 0, 1.2).translate(0, -0.08, 0), '#c9ced0'); const g = k.build(); g.position.y = -0.04; rig.handR.add(g); return wrap(g); }
    case 'aim': { k.rod([0, 0.02, 0.16], [0, 0.02, 0.98], 0.014, '#3a3f44').box(0, -0.035, 0.12, 0.045, 0.07, 0.62, o.year < 1975 ? '#7a4a2b' : o.color).box(0, -0.1, -0.24, 0.04, 0.14, 0.24, o.year < 1975 ? '#7a4a2b' : o.color).rod([0, 0.075, 0.05], [0, 0.075, 0.34], 0.014, '#22262a'); const g = k.build(); rig.root.updateMatrixWorld(true); const hb = new THREE.Box3().setFromObject(rig.head); rig.root.worldToLocal(A.set(0, lerp(hb.min.y, hb.max.y, 0.44), 0)); g.position.set(-0.13, A.y - 0.07, 0.17); rig.root.add(g); return wrap(g, 0, () => { rig.root.updateMatrixWorld(true); reach(rig, 'L', g.localToWorld(A.set(0.02, -0.07, 0.36))); reach(rig, 'R', g.localToWorld(A.set(-0.01, -0.11, -0.02))); }); }
    case 'bow': { const pts: Array<[number, number, number]> = []; for (let i = 0; i <= 12; i++) { const t = (i / 12) * 2 - 1; pts.push([t * 0.78, 0.17 * t * t, 0]); } for (let i = 0; i < 12; i++) k.rod(pts[i], pts[i + 1], 0.014, o.year < 1970 ? '#8a5a34' : i % 2 ? o.color : '#e9eef0'); const g = k.build(), s = new THREE.Group(); s.add(g); const st = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.78, 0.17, 0), new THREE.Vector3(0, 0.17, 0), new THREE.Vector3(0.78, 0.17, 0)]), new THREE.LineBasicMaterial({ color: '#f4f0e4' })); s.add(st); s.position.y = -0.05; rig.handL.add(s); return wrap(s, 0, (_t, p) => { const q = st.geometry.attributes.position as THREE.BufferAttribute; q.setY(1, 0.17 + 0.55 * p); q.needsUpdate = true; }); }
    case 'throw': { if (o.sport === 'hammer') return null; k.rod([0, 0, -0.95], [0, 0, 1.1], 0.013, '#e6d2a0').rod([0, 0, 1.1], [0, 0, 1.3], 0.009, '#9aa0a2'); const g = k.build(); rig.handR.add(g); g.rotation.x = 1.1; return wrap(g); }
    case 'discus': { k.add(new THREE.CylinderGeometry(0.11, 0.11, 0.035, 20), '#7a4a2b').add(new THREE.CylinderGeometry(0.05, 0.05, 0.045, 14), '#c9ced0'); const g = k.build(); g.position.y = -0.1; g.rotation.z = Math.PI / 2; rig.handR.add(g); return wrap(g); }
    case 'cycle': { const b = bikeKit(o.color, o.year); const fit = rig.hipY / 0.86; rig.root.add(b.frame); b.frame.scale.setScalar(fit); b.frame.position.z = 0.02; return wrap(b.frame, 0.03, (t, _p, sp) => { rig.root.updateMatrixWorld(true); reach(rig, 'L', b.frame.localToWorld(A.set(0.2, 0.84, 0.62))); reach(rig, 'R', b.frame.localToWorld(A.set(-0.2, 0.84, 0.62))); const a = t * 1.45 * Math.PI * 2 * sp; b.crank.rotation.x = a; for (const w of b.wheels) w.rotation.x = a * 2.4; }); }
    case 'ride': { const h = makeHorse(o.coat ?? 0); h.g.position.y = -0.62; const holder = new THREE.Group(); holder.position.y = -0.62; holder.add(h.g); rig.root.add(holder); return wrap(holder, 0.62, (t, _p, sp) => h.run(t, sp)); }
    case 'kick': { k.ball(0, 0, 0, 0.12, o.year < 1968 ? '#8a5a34' : '#f8f9f4', 1, 14); if (o.year >= 1968) for (const [x, y, z] of [[0, 1, 0], [0, -1, 0], [0.9, 0.3, 0], [-0.9, 0.3, 0], [0, 0.3, 0.9], [0, 0.3, -0.9]]) k.ball(x * 0.085, y * 0.085, z * 0.085, 0.045, '#22262a', 1, 7); const g = k.build(); rig.root.add(g); return wrap(g, 0, (t, _p, sp) => { const q = (t * 0.7 * sp) % 1, u = Math.max(0, (q - 0.44) / 0.56); g.position.set(-0.1, 0.12 + Math.sin(u * Math.PI) * 0.7, 0.42 + Math.sin(u * Math.PI) * 2.2); g.rotation.x = u * 20; }); }
  }
  return null;
}
/** A coxless pair without its crew. Bow points +z; rowers face the stern (-z). */
export function makeBoat(c: string, year: number): { g: THREE.Group; seats: number[]; row: (t: number, speed: number) => void; /** both hands on the oar of a seat */ hold: (seat: number, rig: Rig) => void } {
  const k = new Kit(), hull = year < 1970 ? '#a9693d' : '#f4f6f0', L = 4.6; k.raw(surface(12, 26, (u, v, o) => { const a = Math.PI + u * Math.PI, w = 0.29 * Math.sin(v * Math.PI) ** 0.6; o.set(-Math.cos(a) * w, 0.14 + Math.sin(a) * 0.2 * Math.sin(v * Math.PI) ** 0.35, (v - 0.5) * L * 2); }, (_p, u) => new THREE.Color(u < 0.16 || u > 0.84 ? c : hull), false));
  k.raw(surface(1, 26, (u, v, o) => { const w = 0.27 * Math.sin(v * Math.PI) ** 0.6; o.set((0.5 - u) * 2 * w, 0.1, (v - 0.5) * L * 2); }, () => new THREE.Color(shade(hull, -0.12)), false));
  const g = k.build(), oars: THREE.Group[] = []; const seats = [0.75, -0.75];
  seats.forEach((z, i) => { const s = i ? 1 : -1, q = new Kit(); q.rod([0, 0, 0], [s * 2.6, -0.02, 0], 0.02, '#e6d2a0').rod([0, 0, 0], [-s * 0.75, 0.02, 0], 0.022, '#c9a56a').box(s * 2.75, -0.12, 0, 0.62, 0.2, 0.03, c); const o = q.build(); o.position.set(s * 0.72, 0.42, z - 0.55); g.add(o); oars.push(o); const r = new Kit(); r.rod([0, 0.18, z - 0.55], [s * 0.72, 0.4, z - 0.55], 0.014, '#8d9290'); g.add(r.build()); });
  const P = new THREE.Vector3(), hold = (i: number, rig: Rig) => { const s = i ? 1 : -1; oars[i].updateWorldMatrix(true, false); rig.root.updateWorldMatrix(true, false); rig.root.updateMatrixWorld(true); const out = s < 0 ? 'L' : 'R'; reach(rig, out, oars[i].localToWorld(P.set(-s * 0.56, 0.01, 0))); reach(rig, out === 'L' ? 'R' : 'L', oars[i].localToWorld(P.set(-s * 0.73, 0.01, 0))); };
  return { g, seats, hold, row: (t, sp) => { const a = t * 0.55 * Math.PI * 2 * sp, d = Math.cos(a); oars.forEach((o, i) => { const s = i ? 1 : -1; o.rotation.set(0, s * 0.62 * -d, s * (Math.sin(a) > 0 ? -0.16 : 0.05)); }); } };
}
