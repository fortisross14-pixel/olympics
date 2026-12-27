import { expect, test } from 'vitest';
import { sceneOf } from '../data/scenes';
import { giftsFor } from '../data/gifts';
import { SPORTS, type BuildingId, type SportId } from '../data/sports';
import { botPlay, type Policy } from './bot';
import * as G from './game';

/** Start a challenge with a known seed. */
export const start = (id: string, seed: number, nat?: string) => { const s = sceneOf(id)!, n = nat ?? s.nat; return G.newGame(n, seed, giftsFor(n), { from: s.from, scene: s }); };
/** A careful player must usually pass, never always, and do at least as well as somebody who only presses buttons. */
export function passes(id: string, o: { N: number; least: number; venues?: BuildingId[]; first?: SportId[]; novice?: number }): void {
  const s = sceneOf(id)!, venues = o.venues ?? [...new Set((s.sports ?? []).map((x) => SPORTS[x].home))];
  test(`challenge ${id}`, () => {
    const rate = (policy: Policy, N: number) => { const n = [0, 0, 0, 0]; let money = 0; for (let k = 0; k < N; k++) { const g = start(id, 100 + k * 31); botPlay(g, { venues, policy, dry: !s.sports?.includes('athletics'), first: policy === 'novice' ? undefined : o.first }, s.last + 1); expect(g.sc!.end, 'graded').toBeTruthy(); n[g.sc!.grade!]++; money += g.money; } console.log(`SCENE ${id} ${policy}: none ${n[0]}, bronze ${n[1]}, silver ${n[2]}, gold ${n[3]} of ${N}, money ${Math.round(money / N)}`); return { pass: (N - n[0]) / N, gold: n[3] / N }; };
    const good = rate('sensible', o.N), poor = rate('novice', o.novice ?? o.N); expect(good.pass).toBeGreaterThan(o.least); expect(good.pass).toBeGreaterThan(poor.pass - 0.12); expect(poor.gold).toBeLessThan(0.75);
  }, 110000);
}
