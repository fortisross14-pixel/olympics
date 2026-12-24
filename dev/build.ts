import * as THREE from 'three';
import { BUILDINGS } from '../src/data/buildings';
import { makeBuilding } from '../src/three/buildings';
const q = new URLSearchParams(location.search);
const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c') as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: true });
r.setSize(1440, 900); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
const sc = new THREE.Scene(); sc.background = new THREE.Color('#bcdcea');
sc.add(new THREE.HemisphereLight('#eaf4ff', '#8c9a6a', 1.5));
const k = new THREE.DirectionalLight('#fff0d8', 3); k.position.set(-60, 90, 50); k.castShadow = true; Object.assign(k.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, far: 300 }); k.shadow.mapSize.set(4096, 4096); k.shadow.bias = -0.0004; k.shadow.normalBias = 0.05; sc.add(k);
const ids = (q.get('ids') ?? 'track,gym,pool,combat').split(','), lvs = (q.get('lv') ?? '1,2,3,4,5').split(',').map(Number);
let tris = 0, x = 0;
for (const id of ids) { const d = (BUILDINGS as any)[id]; lvs.forEach((lv, i) => { const b = makeBuilding(id as any, lv, +(q.get('wip') ?? 0), { accent: '#23407c', trim: '#c8322e', seed: 3 }); b.group.position.set(x + d.w * 3, 0, (i - (lvs.length - 1) / 2) * (d.d * 6 + 3)); sc.add(b.group); b.group.traverse((o: any) => { if (o.isMesh) tris += o.geometry.attributes.position.count / 3; }); }); x += d.w * 6 + 4; }
const fl = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#86b25e' })); fl.receiveShadow = true; sc.add(fl);
const cam = new THREE.PerspectiveCamera(30, 1.6, 0.1, 900), dist = +(q.get('dist') ?? 95), a = +(q.get('a') ?? 0.5); cam.position.set(x / 2 + Math.sin(a) * dist, dist * 0.62, Math.cos(a) * dist); cam.lookAt(x / 2, 0, 0);
r.render(sc, cam); console.log('tris', tris); (window as any).done = true;
