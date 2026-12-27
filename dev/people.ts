import './ready';
import * as THREE from 'three';
import { buildPerson } from '../src/three/body';
import { pose, type Pose } from '../src/three/anim';
import { makeLook } from '../src/three/look';
const q = new URLSearchParams(location.search);
const c = document.getElementById('c') as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true });
r.setSize(1440, 900); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true;
const sc = new THREE.Scene(); sc.background = new THREE.Color('#cfe0e4');
sc.add(new THREE.HemisphereLight('#ffffff', '#c9a88f', 1.7));
const k = new THREE.DirectionalLight('#fff3e0', 2.6); k.position.set(-3, 6, 5); k.castShadow = true; k.shadow.camera.left = -8; k.shadow.camera.right = 8; k.shadow.camera.top = 8; k.shadow.camera.bottom = -8; k.shadow.mapSize.set(2048, 2048); sc.add(k);
const list: Array<[Pose, any, number]> = q.get('set') === '2'
  ? [['swim', 'swim', 0.2], ['row', 'track', 0.3], ['cycle', 'track', 0.2], ['throw', 'track', 0.5], ['discus', 'track', 0.4], ['leap', 'track', 0.4], ['rings', 'gym', 0], ['handstand', 'gym', 1], ['ride', 'ride', 0], ['kick', 'football', 0.7], ['climb', 'track', 0.5], ['push', 'track', 0], ['crouch', 'track', 0], ['slump', 'track', 0], ['cheer', 'track', 0.1], ['medal', 'jacket', 0]]
  : [['idle', 'track', 0], ['walk', 'track', 0.2], ['jog', 'track', 0.3], ['sprint', 'track', 0.1], ['lift', 'lift', 0], ['press', 'lift', 0.9], ['fence', 'fence', 0.6], ['box', 'box', 0.5], ['grapple', 'lift', 0], ['judo', 'judo', 0.3], ['swing', 'whites', 0.5], ['aim', 'jacket', 0], ['bow', 'track', 0], ['idle', 'suit', 0], ['wave', 'coach', 0], ['idle', 'swim', 0]];
const A: any[] = [{ north: 1 }, { south: 1 }, { westAfrica: 1 }, { east: 1 }, { mena: 1 }, { latin: 1 }];
const yr = +(q.get('year') ?? 1896), n = list.length, cols = 8;
list.forEach(([p, o, t], i) => {
  const l = makeLook(i * 31 + 3, q.get('sex') as any ?? (i % 3 === 2 && yr > 1920 ? 'W' : 'M'), A[i % 6], 25, yr, o === 'lift' ? 0.45 : 0);
  const g = buildPerson(l, { outfit: o, main: '#1f5aa6', trim: '#e8b33a', year: yr }, 2);
  pose(g, p, t, p === 'bow' ? 1 : p === 'lift' ? 0.9 : t);
  g.root.position.set(((i % cols) - 3.5) * 1.55, 0, Math.floor(i / cols) * 2.6 - 1.5); g.root.rotation.y = +(q.get('ry') ?? 0.5); sc.add(g.root);
  if (['cycle','ride','rings','climb'].includes(p)) g.root.position.y = .4;
});
const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#c96b4a' })); fl.receiveShadow = true; sc.add(fl);
const cam = new THREE.PerspectiveCamera(26, 1.6, 0.1, 100); if (q.get('near')) { cam.position.set(-1.5, 1.9, 5.5); cam.lookAt(-1.5, 1.1, -1); } else { cam.position.set(0, 5.2, 18); cam.lookAt(0, 0.6, 0); }
r.render(sc, cam); (window as any).done = true;
