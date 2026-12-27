import { expect, test } from 'vitest';
import { SCENES } from '../data/scenes';
import { SPORTS, eventOf } from '../data/sports';
import { botPlay } from './bot';
import * as G from './game';
import { start } from './scenes.check';

/** Every short scenario can be won by careful play, more often than by carelessness on the whole, and stays out of the committee's business. */
export function campaign(part: number, of: number): void {
  let good = 0, poor = 0;
  const l = SCENES.filter((s) => s.quick).filter((_, i) => i % of === part), N = 12;
  test.each(l.map((s) => [s.id, s] as const))('scenario %s', (id, s) => {
    const venues = [...new Set(s.sports!.map((x) => SPORTS[x].home))], n: Record<string, number> = { sensible: 0, novice: 0 };
    for (const policy of ['sensible', 'novice'] as const) for (let k = 0; k < N; k++) {
      const g = start(id, 100 + k * 31);
      botPlay(g, { venues, policy, dry: !s.sports!.includes('athletics') }, s.last + 2, undefined, (x) => { if (!x.sc!.end) { expect(x.modals.some((m) => m.k === 'board' || m.k === 'cycle')).toBe(false); expect(G.peopleOf(x)).toBeLessThanOrEqual(s.places); expect(x.coaches.length).toBeLessThanOrEqual(x.pact.coaches); } });
      expect(g.sc!.end).toBeTruthy(); n[policy] += g.sc!.grade ? 1 / N : 0;
    }
    console.log(`QUICK ${id} careful ${n.sensible.toFixed(2)} careless ${n.novice.toFixed(2)}`); good += n.sensible; poor += n.novice; expect(n.sensible).toBeGreaterThan(0.2);
    for (const h of s.crew) { const e = eventOf(h.ev); expect(e.from <= s.last && (!e.to || e.to >= s.last), h.ev).toBe(true); expect(s.sports).toContain(e.sport); }
  }, 60000);
  test('careful play pays', () => expect(good).toBeGreaterThan(poor + 0.3));
}
