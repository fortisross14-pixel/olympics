# People

The sculpted bodies and faces live in the `3d-assets` repository, in `cartoon-bodies`. The game ships them as one packed file, `src/assets/people.bin`.

To rebuild it: `tools/read-glb.mjs` → `tools/rig-body.py` or `tools/rig-head.py` → `tools/light.mjs` → `tools/pack-people.mjs`. `heads/marks.json` holds the marks of faces that were set by hand.
