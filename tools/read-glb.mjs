// Reads a (compressed) .glb into plain points and triangles: node tools/read-glb.mjs in.glb raw.json
import { readFileSync, writeFileSync } from 'node:fs';
const T = await import('three'), { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js'), { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js');
globalThis.self ??= globalThis; const [src, out] = process.argv.slice(2), b = readFileSync(src), l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
const g = await new Promise((ok, no) => l.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '', ok, no)); g.scene.updateWorldMatrix(true, true); const pos = [], idx = [];
g.scene.traverse((m) => { if (!m.isMesh) return; const p = m.geometry.attributes.position, v = new T.Vector3(), o = pos.length / 3; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pos.push(v.x, v.y, v.z); } const I = m.geometry.index; for (let i = 0; i < (I ? I.count : p.count); i++) idx.push(o + (I ? I.getX(i) : i)); });
writeFileSync(out, JSON.stringify({ pos, idx })); console.log('points', pos.length / 3, 'triangles', idx.length / 3);
