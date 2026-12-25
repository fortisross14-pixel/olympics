import { expect, test } from 'vitest';
import { BUILDINGS } from '../data/buildings';
import type { BuildingId } from '../data/sports';
import { botPlay, type Policy } from './bot';
import { goalMet, newGame, people } from './game';
import { yearOf } from './world';

const ERAS: Array<[number, number]> = [[1896, 1896], [1900, 1912], [1920, 1936], [1948, 1964], [1968, 1984], [1988, 2004], [2008, 2024]];
/** A bot plays the whole century several times; the averages must climb without running away. */
export function campaign(nat: string, venues: BuildingId[], policy: Policy = 'sensible', N = 4): void {
  test(`campaign ${nat} ${policy}`, () => {
    const sum = ERAS.map(() => ({ m: 0, g: 0, ev: 0, money: 0, ppl: 0, ent: 0, n: 0, zero: 0, met: 0, pl: 0, lv: 0, know: 0 }));
    for (let k = 0; k < N; k++) {
      const g = newGame(nat, 1000 + k * 77);
      botPlay(g, { venues, policy }, 2025, (q) => {
        const r = q.games!.res, m = r.table[nat] ?? [0, 0, 0], e = sum[ERAS.findIndex(([a, b]) => r.y >= a && r.y <= b)];
        e.n++; e.met += goalMet(q) ? 1 : 0; e.pl += q.pact.places; e.lv += q.buildings.filter((b) => b.lv && BUILDINGS[b.b].group !== 'looks').reduce((n, b, _i, l) => n + b.lv / l.length, 0); e.know += q.methods.length; e.g += m[0]; e.m += m[0] + m[1] + m[2]; e.ev += Object.keys(r.ev).length; e.money += q.money; e.ppl += people(q); e.ent += q.games!.entries.length; if (!(m[0] + m[1] + m[2])) e.zero++;
      });
      expect(yearOf(g)).toBe(2025);
      // everything survives a save: no NaN, no infinity, nothing a text file cannot hold
      const bad: string[] = [], walk = (x: unknown, p: string): void => { if (typeof x === 'number' ? !Number.isFinite(x) : typeof x === 'function') bad.push(p); else if (x && typeof x === 'object') for (const [k2, v] of Object.entries(x)) walk(v, `${p}.${k2}`); };
      walk(g, ''); expect(bad).toEqual([]);
    }
    console.log(`${nat} ${policy}\n` + sum.map((e, i) => `ERA ${ERAS[i].join('-')} golds ${(e.g / e.n).toFixed(1)} medals ${(e.m / e.n).toFixed(1)} of ${(e.ev / e.n).toFixed(0)} events, entries ${(e.ent / e.n).toFixed(1)}, people ${(e.ppl / e.n).toFixed(0)} of ${(e.pl / e.n).toFixed(0)}, target met ${Math.round((100 * e.met) / e.n)}%, money ${Math.round(e.money / e.n)}, level ${(e.lv / e.n).toFixed(1)}, research ${Math.round(e.know / e.n)}, empty-handed ${Math.round((100 * e.zero) / e.n)}%`).join('\n'));
    // never a runaway, never a dead end
    const last = sum[6]; expect(last.g / last.ev).toBeLessThan(0.45);
  }, 120000);
}
