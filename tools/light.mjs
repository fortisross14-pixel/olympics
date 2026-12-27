// Finishes a body or a head: adds the light list of triangles (same points) for crowds and small screens, whether a body is a woman,
// and the marks of a head that were set by hand (assets3d/heads/marks.json).
// node tools/light.mjs 1500 man_thin.json face_man_1.json …   (the .json files come from tools/rig-body.py and tools/rig-head.py)
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { MeshoptSimplifier as M } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
const byHand = JSON.parse(readFileSync(new URL('../assets3d/heads/marks.json', import.meta.url), 'utf8')); await M.ready;
for (const f of process.argv.slice(3)) {
  const d = JSON.parse(readFileSync(f, 'utf8')), idx = new Uint32Array(d.idx), [low, err] = M.simplify(idx, new Float32Array(d.pos), 3, +process.argv[2] * 3, 0.05, []);
  d.low = [...low]; if (d.marks) Object.assign(d.marks, byHand[basename(f, '.json').replace('face_', '')]); else d.woman = /^(fe|wo)man/.test(basename(f)) || basename(f).startsWith('female'); writeFileSync(f, JSON.stringify(d)); console.log(basename(f), idx.length / 3, '->', low.length / 3, 'error', err.toFixed(4));
}
