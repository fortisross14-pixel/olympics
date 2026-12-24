import * as THREE from 'three';
import { buildHead } from '../src/three/head';
import { makeLook } from '../src/three/look';
const q = new URLSearchParams(location.search);
const cols = +(q.get('cols') ?? 8), rows = +(q.get('rows') ?? 4), year = +(q.get('year') ?? 1896), s0 = +(q.get('seed') ?? 1), side = +(q.get('side') ?? 0.35);
const c = document.getElementById('c') as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true });
r.setSize(1440, 900); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
const sc = new THREE.Scene(); sc.background = new THREE.Color('#cfe0e4');
sc.add(new THREE.HemisphereLight('#ffffff', '#c9a88f', 1.7));
const k = new THREE.DirectionalLight('#fff3e0', 2.6); k.position.set(-3, 4, 6); sc.add(k);
const rim = new THREE.DirectionalLight('#cfe6ff', 1.4); rim.position.set(4, 3, -4); sc.add(rim);
const cam = new THREE.OrthographicCamera(-cols * 1.25, cols * 1.25, rows * 1.42, -rows * 1.42, 0.1, 50); cam.position.set(0, 0, 20);
const A: any[] = [{ north: 1 }, { south: 1 }, { westAfrica: 1 }, { east: 1 }, { mena: 1 }, { latin: 1 }, { eastAfrica: 1 }, { southAsia: 1 }, { pacific: 1 }];
for (let i = 0; i < cols * rows; i++) {
  const row = Math.floor(i / cols);
  const l = makeLook(s0 + i * 7, q.get('sex') as any ?? (row % 2 ? 'W' : 'M'), A[i % 9], +(q.get('age') ?? 24) , year);
  const h = buildHead(l, 2); h.position.set((i % cols - (cols - 1) / 2) * 2.5, ((rows - 1) / 2 - row) * 2.84, 0); h.rotation.y = side; h.rotation.x = 0.04; sc.add(h);
}
r.render(sc, cam); (window as any).done = true;
