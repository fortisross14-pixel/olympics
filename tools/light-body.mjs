// Finishes a rigged body: adds the light list of triangles (same points) for crowds and small screens, and whether it is a woman.
// node tools/light-body.mjs 1500 male_thin.json female_thin.json …   (the .json files come from tools/rig-body.py)
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { MeshoptSimplifier as M } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
await M.ready;
for (const f of process.argv.slice(3)) {
  const d = JSON.parse(readFileSync(f, 'utf8')), idx = new Uint32Array(d.idx), [low, err] = M.simplify(idx, new Float32Array(d.pos), 3, +process.argv[2] * 3, 0.05, []);
  d.low = [...low]; d.woman = basename(f).startsWith('female'); writeFileSync(f, JSON.stringify(d)); console.log(basename(f), idx.length / 3, '->', low.length / 3, 'error', err.toFixed(4));
}
