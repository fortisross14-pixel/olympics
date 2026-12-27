// Packs the finished bodies and heads into the one small file the game loads: src/assets/people.bin.
// node tools/pack-people.mjs <folder with <body>.json and face_<name>.json>
// Layout: length of the description (4 bytes), the description as JSON, then the numbers, each list on a 4-byte boundary.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MeshoptSimplifier as M } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
const dir = process.argv[2], out = new URL('../src/assets/people.bin', import.meta.url), parts = [], head = { bodies: {}, faces: {} }; let at = 0; await M.ready;
const put = (T, list, by = 1) => { const a = T.from(list, (v) => Math.round(v * by)); list.forEach((v, i) => { if (Math.abs(a[i] / by - v) > 0.6 / by) throw new Error(`does not fit: ${v} by ${by}`); }); const b = Buffer.from(a.buffer); parts.push(b, Buffer.alloc((4 - (b.length % 4)) % 4)); const o = [T === Int16Array ? 'i16' : T === Uint16Array ? 'u16' : 'u8', at, a.length, by]; at += b.length + ((4 - (b.length % 4)) % 4); return o; };
const mid = (d, n) => [...M.simplify(new Uint32Array(d.idx), new Float32Array(d.pos), 3, n * 3, 0.02, [])[0]];
for (const f of readdirSync(dir).filter((n) => /^(face_)?(man|woman)_[a-z0-9]+\.json$/.test(n)).sort()) {
  const d = JSON.parse(readFileSync(join(dir, f), 'utf8')), name = f.replace('face_', '').slice(0, -5), { pos, idx, low, ...rest } = d;
  if (d.marks) { const { ao, skull, ...r } = rest; head.faces[name] = { ...r, na: skull.na, ne: skull.ne, L: { pos: put(Int16Array, pos, 16000), idx: put(Uint16Array, idx), low: put(Uint16Array, low), ao: put(Int16Array, ao, 250), skull: put(Uint16Array, skull.r, 16000) } }; }
  else { const { k, w, arm, leg, ...r } = rest, m = mid(d, 4200); head.bodies[name] = { ...r, L: { pos: put(Int16Array, pos, 30000), idx: put(Uint16Array, idx), mid: put(Uint16Array, m), low: put(Uint16Array, low), k: put(Uint8Array, k), w: put(Uint8Array, w, 255), arm: put(Int16Array, arm, 5000), leg: put(Int16Array, leg, 5000) } }; console.log(name, idx.length / 3, m.length / 3, low.length / 3); }
}
const j = Buffer.from(JSON.stringify(head)), pad = Buffer.alloc((4 - (j.length % 4)) % 4, ' '), n = Buffer.alloc(4); n.writeUInt32LE(j.length + pad.length); const all = Buffer.concat([n, j, pad, ...parts]); writeFileSync(out, all); console.log(Object.keys(head.bodies).length, 'bodies', Object.keys(head.faces).length, 'faces', Math.round(all.length / 1024), 'KB');
