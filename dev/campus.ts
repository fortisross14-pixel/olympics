import './ready';
import { Campus } from '../src/three/campus';
import { newGame } from '../src/sim/game';
import { botPlay } from '../src/sim/bot';
const q = new URLSearchParams(location.search), n = () => {};
const g = newGame(q.get('nat') ?? 'ITA', 11);
if (q.get('y')) botPlay(g, { venues: (q.get('v') ?? 'pool,combat,tennis,range,boathouse,velodrome').split(',') as any, smart: true }, +q.get('y')!);
g.t += +(q.get('m') ?? 5);
const c = new Campus(document.getElementById('c') as HTMLCanvasElement, { pick: n, ghost: n, place: n, cancel: n, hover: n }); (window as any).c = c; (window as any).g = g;
c.sync(g); c.view({ dist: +(q.get('dist') ?? 104), yaw: +(q.get('yaw') ?? 0.42), pitch: +(q.get('pitch') ?? 0.72), x: q.get('x') ? +q.get('x')! : undefined, z: q.get('z') ? +q.get('z')! : undefined }, true);
if (q.get('ghost')) c.startGhost(q.get('ghost') as any);
for (let i = 0; i < +(q.get('f') ?? 40); i++) { const r = c.renderer.render; if (i < +(q.get('f') ?? 40) - 1) c.renderer.render = () => {}; c.frame(0.05, true); c.renderer.render = r; }
console.log(JSON.stringify(c.stats())); (window as any).done = true;
