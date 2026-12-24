import * as THREE from 'three';
import { SPORTS, type SportId } from '../data/sports';
import { buildPerson, disposePerson, type Outfit } from './body';
import { lookOf, natStyle } from './campus';

/** Head-and-shoulders pictures, rendered once and kept. */
export interface FaceSpec { seed: number; sex: 'M' | 'W'; nat: string; age: number; year: number; sport?: SportId; outfit?: Outfit }
const S = 224; const cache = new Map<string, string>(); const queue: Array<{ k: string; f: FaceSpec; cb: Array<(u: string) => void> }> = [];
let R: THREE.WebGLRenderer | null = null, sc: THREE.Scene, cam: THREE.PerspectiveCamera, on = false;
const key = (f: FaceSpec) => `${f.seed}|${f.sex}|${f.nat}|${Math.floor(f.age / 4)}|${Math.floor(f.year / 10)}|${f.sport ?? ''}|${f.outfit ?? ''}`;
export const faceNow = (f: FaceSpec): string | undefined => cache.get(key(f));
function init(): void {
  R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setSize(S, S); R.setPixelRatio(1); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1; R.setClearColor(0, 0);
  sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight('#ffffff', '#c9a88f', 1.8)); const k = new THREE.DirectionalLight('#fff3e0', 2.5); k.position.set(-3, 4, 5); const r = new THREE.DirectionalLight('#cfe4ff', 1.5); r.position.set(4, 3, -4); sc.add(k, r); cam = new THREE.PerspectiveCamera(20, 1, 0.1, 20);
}
function draw(f: FaceSpec): string {
  if (!R) init(); const c = natStyle(f.nat), rig = buildPerson(lookOf(f.seed, f.sex, f.nat, f.age, f.year, f.sport), { outfit: f.outfit ?? (f.sport === 'fencing' ? 'fence' : f.sport ? (SPORTS[f.sport].outfit as Outfit) : 'coach'), main: c.main, trim: c.trim, year: f.year }, 2);
  rig.armL.rotation.z = 0.12; rig.armR.rotation.z = -0.12; rig.root.rotation.y = -0.32; rig.head.rotation.set(0.02, 0.16, 0); sc.add(rig.root); rig.root.updateWorldMatrix(true, true); const p = new THREE.Vector3(); rig.head.getWorldPosition(p); cam.position.set(0, p.y + 0.12, 1.42); cam.lookAt(0, p.y + 0.085, 0); R!.render(sc, cam); const u = R!.domElement.toDataURL('image/webp', 0.9); disposePerson(rig); return u;
}
function pump(): void { const q = queue.shift(); if (!q) { on = false; return; } const u = cache.get(q.k) ?? draw(q.f); if (cache.size > 260) cache.delete(cache.keys().next().value!); cache.set(q.k, u); q.cb.forEach((f) => f(u)); setTimeout(pump, 6); }
export function askFace(f: FaceSpec, cb: (u: string) => void): () => void {
  const k = key(f), old = cache.get(k); if (old) { cb(old); return () => {}; }
  let q = queue.find((x) => x.k === k); if (!q) { q = { k, f, cb: [] }; queue.push(q); } q.cb.push(cb); if (!on) { on = true; setTimeout(pump, 0); }
  return () => { const i = q!.cb.indexOf(cb); if (i >= 0) q!.cb.splice(i, 1); if (!q!.cb.length) { const j = queue.indexOf(q!); if (j >= 0) queue.splice(j, 1); } };
}
