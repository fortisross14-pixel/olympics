import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import raw from '../data/maps.json';
import { standardLevel } from '../data/buildings';
import { CAMPAIGNS, sceneOf, type Region } from '../data/scenes';
import { country } from '../data/countries';
import { lockOf, type Stars } from '../sim/ladder';
import { rng } from '../sim/rng';
import { makeBuilding } from './buildings';
import { blade, leaf, plantMesh, type Plant, type Seat } from './flora';
import { solidMat } from './kit';

/** The campaign map: a continent as a relief model on a table. Countries you have won shine, open ones are bright, the rest wait. */
const DATA = raw as unknown as Record<Region, { box: [number, number, number, number]; land: Array<[string, number[][]]> }>;
const WIDE: Record<Region, number> = { europe: 100, americas: 84, world: 124 }, HIGH = 1.7;
/** Where the mountains are: from, to, how many. */
const RANGES: Record<Region, Array<[number, number, number, number, number]>> = {
  europe: [[6.5, 45.4, 13.6, 47.1, 9], [-1, 42.8, 2, 42.6, 4], [20.5, 49.1, 25, 47, 5], [8, 60.5, 16, 67, 8], [36, 40, 42, 39.6, 5], [41, 43.2, 43, 42.8, 2], [19, 43, 22, 41, 3]],
  americas: [[-125, 58, -114, 48, 8], [-113, 46, -106, 36, 7], [-105, 27, -99, 19, 5], [-77, 5, -79, -5, 5], [-77, -9, -68, -18, 7], [-69.5, -22, -71, -42, 9]],
  world: [[72, 36, 95, 28.6, 13], [38, 12, 39, 7, 3], [-6, 32, 4, 35, 3], [60, 53, 59, 47, 3], [84, 48, 98, 45, 6], [148, -36.5, 151, -30, 3], [169, -44.6, 171.5, -42.6, 2], [29, -29, 30, -27, 2], [138, 36, 139, 37, 1]],
};
const miller = (lat: number) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * lat * (Math.PI / 180))) * (180 / Math.PI);
const inside = (p: THREE.Vector2[], x: number, y: number) => { let q = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i].y > y !== p[j].y > y && x < ((p[j].x - p[i].x) * (y - p[i].y)) / (p[j].y - p[i].y) + p[i].x) q = !q; return q; };

export class Atlas {
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(26, 1.4, 10, 1200);
  private W: number; private D: number; private to: (lon: number, lat: number) => [number, number]; private lands = new Map<string, { m: THREE.Mesh; top: THREE.MeshStandardMaterial; y: number; up: number }>(); private ports: THREE.Vector3[] = []; private houses: THREE.Group[] = []; private view = '';
  constructor(readonly region: Region, got: Stars, sky: THREE.Texture | null) {
    const { box, land } = DATA[region], [x0, y0, x1, y1] = box, k = WIDE[region] / (x1 - x0), m0 = miller(y0), m1 = miller(y1), c = CAMPAIGNS.findIndex((q) => q.v === region), stops = CAMPAIGNS[c].stops;
    this.W = WIDE[region]; this.D = (m1 - m0) * k; this.to = (lon, lat) => [(lon - x0) * k - this.W / 2, (m1 - miller(lat)) * k - this.D / 2];
    const S = this.scene; S.background = new THREE.Color('#dfe9e4'); S.environment = sky; S.environmentIntensity = 0.45;
    const sun = new THREE.DirectionalLight('#fff2dc', 2.7); sun.position.set(-60, 95, 45); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.08; Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 10, far: 260 }); S.add(sun, new THREE.HemisphereLight('#f4f8ff', '#a7b79a', 1.2));
    // what every country is worth today
    const state = new Map<string, number>(); stops.forEach((s, i) => { const nat = sceneOf(s.id)!.nat; state.set(nat, Math.max(state.get(nat) ?? 0, got[s.id] ? 3 : lockOf(got, c, i) ? 1 : 2)); });
    const r = rng(77 + c), spots: THREE.Vector2[][] = [], greens = region === 'europe' ? ['#9fbf7d', '#a9c585', '#95b777', '#b0c98d'] : region === 'americas' ? ['#a4c07c', '#96b871', '#b3c78a'] : ['#b9c286', '#a8bd7c', '#c7c691', '#b1b97b'];
    const side = new THREE.MeshStandardMaterial({ color: '#c9b083', roughness: 0.95 });
    land.forEach(([nat, polys], n) => {
      const shapes = polys.map((p) => { const v: THREE.Vector2[] = []; for (let i = 0; i < p.length; i += 2) { const [x, z] = this.to(p[i] / 100, p[i + 1] / 100); v.push(new THREE.Vector2(x, -z)); } return v; }); spots.push(...shapes);
      const g = mergeGeometries(shapes.map((v) => new THREE.ExtrudeGeometry(new THREE.Shape(v), { depth: HIGH, bevelEnabled: false }).rotateX(-Math.PI / 2)), true), st = state.get(nat) ?? 0;
      const top = new THREE.MeshStandardMaterial({ color: ['', '#d9d0a4', '#f3b13e', '#4a9d57'][st] || greens[(n * 7) % greens.length], roughness: 0.9 });
      const groups = g!.groups.slice(); g!.clearGroups(); let mi = 0; for (const p of groups) { g!.addGroup(p.start, p.count, mi % 2); mi++; }
      // ExtrudeGeometry has two groups of its own (tops, sides) that merging folds into one, so tell them apart by where they face
      const N = g!.attributes.normal, idx: number[] = [], sideIdx: number[] = []; for (let i = 0; i < N.count; i += 3) (Math.abs(N.getY(i)) > 0.7 ? idx : sideIdx).push(i, i + 1, i + 2); g!.setIndex([...idx, ...sideIdx]); g!.clearGroups(); g!.addGroup(0, idx.length, 0); g!.addGroup(idx.length, sideIdx.length, 1);
      const m = new THREE.Mesh(g!, [top, side]); m.castShadow = m.receiveShadow = true; const y = st ? 0.35 : 0; m.position.y = y; S.add(m); if (nat) this.lands.set(nat, { m, top, y, up: y });
    });
    this.sea(spots); const at = (x: number, z: number) => spots.some((p) => inside(p, x, -z));
    // the places themselves
    const size = region === 'europe' ? 0.24 : region === 'americas' ? 0.2 : 0.2, taken: Array<[number, number]> = [], seen = new Map<string, number>();
    stops.forEach((s, i) => { const sc = sceneOf(s.id)!, [x, z] = this.to(...s.at), key = s.at.join(), n = seen.get(key) ?? 0; seen.set(key, n + 1); this.ports.push(new THREE.Vector3(x, HIGH + 0.35, z)); taken.push([x, z]); const shut = !!lockOf(got, c, i), st = country(sc.nat);
      const h = makeBuilding(s.b, shut ? 0 : standardLevel(sc.from), shut ? 1 : 0, { accent: st.main, trim: st.trim, seed: i }).group; h.scale.setScalar(size); h.position.set(x, HIGH + 0.35, z); h.visible = n === 0; h.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true; }); S.add(h); this.houses.push(h); });
    const free = (x: number, z: number, d: number) => taken.every(([a, b]) => Math.hypot(a - x, b - z) > d);
    // mountains with snow, then woods
    const rock = new THREE.ConeGeometry(1, 1, 6, 1).translate(0, 0.5, 0), hill = new THREE.InstancedMesh(rock, new THREE.MeshStandardMaterial({ color: '#8d8a80', roughness: 1, flatShading: true }), 90), snow = new THREE.InstancedMesh(new THREE.ConeGeometry(0.42, 0.42, 6, 1).translate(0, 0.81, 0), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, flatShading: true }), 90), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0); let hn = 0;
    for (const [a, b, d, e, n] of RANGES[region]) for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5, [x, z] = this.to(a + (d - a) * t + (r() - 0.5) * 1.2, b + (e - b) * t + (r() - 0.5) * 0.8); if (!at(x, z) || !free(x, z, 3.4)) continue; const s = 1.5 + r() * 0.9, h = s * (1.2 + r() * 0.6); m4.compose(new THREE.Vector3(x, HIGH, z), q.setFromAxisAngle(Y, r() * 6), new THREE.Vector3(s, h, s)); hill.setMatrixAt(hn, m4); m4.compose(new THREE.Vector3(x, HIGH + 0.03, z), q, new THREE.Vector3(s * 1.03, h, s * 1.03)); snow.setMatrixAt(hn++, m4); taken.push([x, z]); }
    hill.count = snow.count = hn; hill.castShadow = snow.castShadow = true; hill.receiveShadow = true; S.add(hill, snow);
    const wood: Partial<Record<Plant, Seat[]>> = {}; for (let i = 0, n = 0; i < 4000 && n < 230; i++) { const lon = x0 + r() * (x1 - x0), lat = y0 + r() * (y1 - y0), [x, z] = this.to(lon, lat), A = Math.abs(lat), dry = region === 'world' && ((lon < 62 && lat > 14 && lat < 33) || (lon > 118 && lon < 142 && lat < -19 && lat > -31) || (lon > 85 && lon < 112 && lat > 37 && lat < 45)); if (dry || !at(x, z) || !free(x, z, 2.6)) continue; const p: Plant = A > 54 ? 'pineFar' : A > 44 ? (r() < 0.5 ? 'pineFar' : 'oakFar') : r() < 0.6 ? 'broadFar' : 'oakFar'; (wood[p] ??= []).push({ x, y: HIGH, z, s: 0.26 + r() * 0.12, a: r() * 6 }); n++; }
    for (const [p, l] of Object.entries(wood)) S.add(plantMesh(p as Plant, l!, true));
    // the table it stands on
    const rim = (w: number, h: number, d: number, x: number, y: number, z: number, col: string) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: col, roughness: 0.7 })); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; S.add(b); }, w = this.W, d = this.D;
    rim(w, 2.4, d, 0, -1.25, 0, '#2f7fa6'); for (const e of [-1, 1]) { rim(w + 4, 3.6, 2, 0, -0.9, e * (d / 2 + 1), '#8a5a35'); rim(2, 3.6, d, e * (w / 2 + 1), -0.9, 0, '#8a5a35'); }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#dfe9e4', roughness: 1 })); floor.position.y = -2.7; floor.receiveShadow = true; S.add(floor);
  }
  /** The sea, lighter towards the coast. */
  private sea(land: THREE.Vector2[][]): void {
    const k = 2048 / this.W, cv = document.createElement('canvas'); cv.width = 2048; cv.height = Math.round(this.D * k); const c = cv.getContext('2d')!; c.fillStyle = '#3d9cc4'; c.fillRect(0, 0, cv.width, cv.height); c.lineJoin = 'round';
    for (const [w, a] of [[5.5, 0.16], [3.6, 0.22], [2, 0.3], [0.9, 0.5]]) { c.strokeStyle = `rgba(176,232,238,${a})`; c.lineWidth = w * 2 * k; c.beginPath(); for (const p of land) p.forEach((v, i) => (i ? c.lineTo : c.moveTo).call(c, (v.x + this.W / 2) * k, (-v.y + this.D / 2) * k)); c.stroke(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(this.W, this.D).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.35 })); m.receiveShadow = true; this.scene.add(m);
  }
  /** Look at this level: its country rises a little and its building grows. */
  choose(i: number): void { const c = CAMPAIGNS.find((q) => q.v === this.region)!, nat = i < 0 ? '' : sceneOf(c.stops[i].id)!.nat; for (const [k, l] of this.lands) l.up = l.y + (k === nat ? 0.9 : 0); }
  /** Fit the whole model into what the header and the panel leave free. */
  private fit(w: number, h: number, right: number, top: number): void {
    const key = `${w} ${h} ${right} ${top}`; if (key === this.view) return; this.view = key; const c = this.cam; c.aspect = w / h; c.clearViewOffset(); c.updateProjectionMatrix();
    const p = { europe: 1.02, americas: 1.08, world: 1.2 }[this.region], fw = (w - right) / w, fh = (h - top) / h, pts = [-1, 1].flatMap((a) => [-1, 1].map((b) => new THREE.Vector3((a * (this.W + 4)) / 2, 0, (b * (this.D + 4)) / 2)));
    let lo = 40, hi = 900, mid = 0; const put = (d: number) => { c.position.set(0, Math.sin(p) * d, Math.cos(p) * d + 0.001); c.lookAt(0, 0, 0); c.updateMatrixWorld(); return pts.map((v) => v.clone().project(c)); };
    for (let i = 0; i < 24; i++) { const d = (lo + hi) / 2, q = put(d), ys = q.map((v) => v.y), xs = q.map((v) => Math.abs(v.x)); if (Math.max(...xs) < fw * 0.965 && Math.max(...ys) - Math.min(...ys) < 2 * fh * 0.94) hi = d; else lo = d; }
    const q = put(hi), ys = q.map((v) => v.y); mid = (Math.max(...ys) + Math.min(...ys)) / 2; c.setViewOffset(w, h, right / 2, -top / 2 - (mid * h) / 2, w, h); c.updateProjectionMatrix();
  }
  frame(dt: number, r: THREE.WebGLRenderer, w: number, h: number, right: number, top: number): void {
    this.fit(w, h, right, top); const f = 1 - Math.exp(-dt * 10); for (const l of this.lands.values()) l.m.position.y += (l.up - l.m.position.y) * f;
    const c = CAMPAIGNS.find((q) => q.v === this.region)!; this.houses.forEach((b, i) => { const l = this.lands.get(sceneOf(c.stops[i].id)!.nat); if (l) b.position.y = HIGH + l.m.position.y; }); r.render(this.scene, this.cam);
  }
  /** Where a level stands on the screen. */
  port(i: number, w: number, h: number): { x: number; y: number } { const v = this.ports[i].clone(); v.y = this.houses[i].position.y; v.project(this.cam); return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h }; }
  dispose(): void {
    const shared = new Set<THREE.Material>([solidMat, leaf, blade]);
    this.scene.traverse((o) => { const m = o as THREE.Mesh, l = o as THREE.DirectionalLight; if (l.isDirectionalLight) l.shadow.dispose(); if (!m.isMesh) return; const many = (o as THREE.InstancedMesh).isInstancedMesh; if (many) (o as THREE.InstancedMesh).dispose(); else m.geometry.dispose();
      for (const t of [m.material].flat()) if (!shared.has(t) && !many) { (t as THREE.MeshStandardMaterial).map?.dispose(); } });
  }
}
