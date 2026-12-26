import { expect, test } from 'vitest';
import { SCENES } from '../data/scenes';
import { giftsFor } from '../data/gifts';
import { SPORTS, eventOf, type SportId } from '../data/sports';
import { botPlay, type Policy } from './bot';
import * as G from './game';
import { readSave } from './valid';

const start = (i: number, seed: number) => { const s = SCENES[i]; return G.newGame(s.nat, seed, giftsFor(s.nat), { from: s.from, scene: s }); };
const VENUES = [['gym'], ['tennis', 'gym'], ['combat']] as const;
test('every challenge starts with what its card says', () => {
  SCENES.forEach((s, i) => {
    const g = start(i, 5); expect(g.sc!.id).toBe(s.id); expect(g.athletes.length).toBe(s.crew.filter((h) => !h.waits).length); expect(g.wanted.length).toBe(s.crew.filter((h) => h.waits).length); expect(g.coaches.length).toBe(s.coach.length);
    for (const b of g.buildings) expect(G.linked(g, b)).toBe(true); for (const h of s.crew) expect(eventOf(h.ev).from).toBeLessThanOrEqual(s.last); for (const x of s.sports ?? []) expect(SPORTS[x]).toBeTruthy();
    expect(G.gradeOf(G.sceneLines(g))).toBe(0); expect(readSave(JSON.stringify(g)).ok).toBe(true);
  });
});
SCENES.forEach((s, i) => test(`challenge ${s.id}`, () => {
  const rate = (policy: Policy, N: number, first?: SportId[]) => { const n = [0, 0, 0, 0]; let money = 0; for (let k = 0; k < N; k++) { const g = start(i, 100 + k * 31); botPlay(g, { venues: [...VENUES[i]], policy, dry: true, first }, s.last + 1); expect(g.sc!.end, 'graded').toBeTruthy(); n[g.sc!.grade!]++; money += g.money; } console.log(`SCENE ${s.id} ${policy}: none ${n[0]}, bronze ${n[1]}, silver ${n[2]}, gold ${n[3]} of ${N}, money ${Math.round(money / N)}`); return (N - n[0]) / N; };
  const good = rate('sensible', 40, i === 1 ? ['tennis'] : undefined), poor = rate('novice', 40); expect(good).toBeGreaterThan([0.75, 0.35, 0.4][i]); expect(good).toBeGreaterThan(poor - 0.03);
}, 100000));
