import * as THREE from 'three';
import { SPORTS, eventOf, type SportId } from '../data/sports';
import { buildPerson, disposePerson, type Outfit } from './body';
import { makeBuilding } from './buildings';
import { lookOf, natStyle } from './campus';
import { whenPeople } from './people';
import { giveBack } from './health';
import { BUILDINGS } from '../data/buildings';
import type { BuildingId } from '../data/sports';

/** Head-and-shoulders pictures, rendered once and kept. */
export interface FaceSpec { seed: number; sex: 'M' | 'W'; nat: string; age: number; year: number; sport?: SportId; /** the event, which settles the body */ ev?: string; outfit?: Outfit }
const S = 224; const cache = new Map<string, string>(); const queue: Array<{ k: string; f: FaceSpec; cb: Array<(u: string) => void>; /** times the picture was taken away */ n?: number }> = [];
let R: THREE.WebGLRenderer | null = null, sc: THREE.Scene, cam: THREE.PerspectiveCamera, on = false;
const key = (f: FaceSpec) => `${f.seed}|${f.sex}|${f.nat}|${Math.floor(f.age / 4)}|${Math.floor(f.year / 10)}|${f.ev ?? f.sport ?? ''}|${f.outfit ?? ''}`;
export const faceNow = (f: FaceSpec): string | undefined => cache.get(key(f));
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'; let dead = false;
function init(): void {
  try { R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch { dead = true; return; } R.setSize(S, S); R.setPixelRatio(1); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1; R.setClearColor(0, 0);
  sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight('#ffffff', '#c9a88f', 1.8)); const k = new THREE.DirectionalLight('#fff3e0', 2.5); k.position.set(-3, 4, 5); const r = new THREE.DirectionalLight('#cfe4ff', 1.5); r.position.set(4, 3, -4); sc.add(k, r); cam = new THREE.PerspectiveCamera(20, 1, 0.1, 20);
}
function draw(f: FaceSpec): string {
  if (R?.getContext().isContextLost()) { giveBack(R); R = null; } if (!R && !dead) init(); if (dead) return BLANK; const c = natStyle(f.nat), rig = buildPerson(lookOf(f.seed, f.sex, f.nat, f.age, f.year, f.ev ? eventOf(f.ev).sport : f.sport, f.ev), { outfit: f.outfit ?? (f.sport === 'fencing' ? 'fence' : f.sport ? (SPORTS[f.sport].outfit as Outfit) : 'coach'), main: c.main, trim: c.trim, year: f.year }, 2);
  rig.armL.rotation.z = 0.12; rig.armR.rotation.z = -0.12; rig.root.rotation.y = -0.32; rig.head.rotation.set(0.02, 0.16, 0); sc.add(rig.root); rig.root.updateWorldMatrix(true, true); const bb = new THREE.Box3().setFromObject(rig.head), top = bb.max.y + 0.012, tall = Math.min(top - bb.min.y, 0.42), h = tall * 1.32, mid = top - h / 2, x = (bb.min.x + bb.max.x) / 2, z = bb.max.z - 0.12, far = h / 2 / Math.tan((10 * Math.PI) / 180); cam.position.set(x, mid + 0.03, z + far); cam.lookAt(x, mid, z); R!.render(sc, cam); const u = R!.domElement.toDataURL('image/webp', 0.9); disposePerson(rig); return u;
}
function pump(): void { const q = queue.shift(); if (!q) { on = false; return; } const u = cache.get(q.k) ?? draw(q.f); if (R?.getContext().isContextLost() && (q.n = (q.n ?? 0) + 1) < 4) { queue.push(q); setTimeout(pump, 400); return; } if (cache.size > 260) cache.delete(cache.keys().next().value!); cache.set(q.k, u); q.cb.forEach((f) => f(u)); setTimeout(pump, 6); }
export function askFace(f: FaceSpec, cb: (u: string) => void): () => void {
  const k = key(f), old = cache.get(k); if (old) { cb(old); return () => {}; }
  let q = queue.find((x) => x.k === k); if (!q) { q = { k, f, cb: [] }; queue.push(q); } q.cb.push(cb); if (!on) { on = true; whenPeople(pump); }
  return () => { const i = q!.cb.indexOf(cb); if (i >= 0) q!.cb.splice(i, 1); if (!q!.cb.length) { const j = queue.indexOf(q!); if (j >= 0) queue.splice(j, 1); } };
}

// ---------- pictures of buildings, for the build menu ----------
const plans = new Map<string, string>();
export function buildingPic(id: BuildingId, lv: number, nat: string): string {
  const k = `${id}${lv}${nat}`, old = plans.get(k); if (old) return old; if (R?.getContext().isContextLost()) { giveBack(R); R = null; } if (!R && !dead) init(); if (dead) return BLANK; const c = natStyle(nat), d = BUILDINGS[id];
  const m = makeBuilding(id, lv, 0, { accent: c.main, trim: c.trim, seed: 3 }).group, bb = new THREE.Box3().setFromObject(m), size = bb.getSize(new THREE.Vector3()), mid = bb.getCenter(new THREE.Vector3()); sc.add(m);
  const q = new THREE.PerspectiveCamera(24, 1.5, 1, 400), far = Math.max(size.x * 1.02, size.z * 1.25, size.y * 1.9) * 2.05 + 3; q.position.set(mid.x + far * 0.36, mid.y + far * 0.5, mid.z + far * 0.78); q.lookAt(mid.x, mid.y * 0.8, mid.z);
  R!.setSize(360, 240, false); R!.toneMapping = THREE.NeutralToneMapping; R!.render(sc, q); R!.toneMapping = THREE.ACESFilmicToneMapping; const u = R!.domElement.toDataURL('image/webp', 0.9); R!.setSize(S, S, false); m.removeFromParent(); m.traverse((o) => { const e = o as THREE.Mesh; if (e.isMesh) e.geometry.dispose(); }); plans.set(k, u); void d; return u;
}
