// A played-on game as JSON: npx esbuild dev/late-save.ts --bundle --platform=node --format=esm --outfile=/tmp/x.mjs && node /tmp/x.mjs ITA 1994 out.json
import { writeFileSync } from 'node:fs';
import { newGame } from '../src/sim/game';
import { botPlay } from '../src/sim/bot';
const [nat, y, out] = process.argv.slice(2), g = newGame(nat, 11); botPlay(g, { venues: ['pool', 'combat', 'tennis', 'range', 'boathouse', 'velodrome', 'gymhall', 'pitch', 'stables'], policy: 'sensible' }, +y); g.modals = []; writeFileSync(out, JSON.stringify(g));
