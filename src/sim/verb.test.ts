import { expect, test } from 'vitest';
import { ahead, setBlock, suggestBlock, trainMonth } from './athletes';
import { bond, grow } from './bond';
import { botPlay } from './bot';
import * as G from './game';
import { rng } from './rng';
import type { Athlete, Game, Load } from './types';

/** The core verb by itself: the same people, coaches and buildings, sixteen months, no money, no trials, no competitions. Only where they are put. */
type How = 'careless' | 'random' | 'coach' | 'advice' | 'thinking';
const seen: Partial<Record<How, number>> = {};
function months(start: Game, how: How, n = 16): number {
  const g = structuredClone(start), l = g.athletes.filter((a) => !a.team), r = rng(5), was = l.map((a) => a.skill); g.auto = {}; for (const a of l) { a.led = undefined; a.hold = undefined; a.aim = 0; a.comp = 1; a.tal = []; a.due = undefined; a.nxt = undefined; }
  let side = 0; for (let m = 0; m < n; m++) {
    for (const a of l) {
      if (a.due) grow(g, a, a.due[0]); if (how !== 'careless' && a.fat > 62) { setBlock(a, 'rest'); continue; }
      if (how === 'careless') { setBlock(a, 'all'); a.load = 2; } else if (how === 'random') { if (m % 4 === 0 || a.block === 'rest') setBlock(a, (['str', 'fit', 'tech', 'all'] as const)[Math.floor(r() * 4)]); a.load = 2; }
      else if (how === 'coach') { setBlock(a, suggestBlock(a)); a.load = a.fat < 46 ? 3 : 2; } else { a.load = a.fat < 46 ? 3 : 2; if (how === 'advice') setBlock(a, suggestBlock(a, g)); }
    }
    // somebody who tries every place for everybody, and looks again when the others have moved
    if (how === 'thinking' && m % 2 === 0) for (let turn = 0; turn < 2; turn++) for (const a of l) if (a.block !== 'rest') setBlock(a, (['str', 'fit', 'tech', 'all'] as const).map((b) => ({ b, up: ahead(g, { ...a, block: b, bt: a.block === b ? a.bt : 0 }).up })).sort((p, q) => q.up - p.up)[0].b);
    side += l.reduce((k, a) => k + bond(g, a).k, 0) / l.length / n; for (const a of l) trainMonth(g, a); g.t++;
  }
  seen[how] = (seen[how] ?? 0) + side / 4; return l.reduce((k, a, i) => k + a.skill - was[i], 0) / l.length;
}
const squad = (nat: string, y: number, seed = 7) => { const g = G.newGame(nat, seed); botPlay(g, { venues: ['pool', 'combat'], policy: 'sensible' }, y); g.modals = []; g.games = undefined as never; return g; };
test('putting people in the right place, beside the right partner, is what makes them better', () => {
  const o: Record<How, number> = { careless: 0, random: 0, coach: 0, advice: 0, thinking: 0 }, S = [['ITA', 1901], ['FRA', 1909], ['USA', 1921], ['KEN', 1933]] as const;
  for (const [n, y] of S) { const g = squad(n, y); for (const h of Object.keys(o) as How[]) o[h] += months(g, h) / S.length; } console.log('VERB', JSON.stringify(o), 'beside', JSON.stringify(seen));
  expect(o.thinking).toBeGreaterThan(o.careless * 1.3); expect(o.thinking).toBeGreaterThan(o.random * 1.2); expect(o.thinking).toBeGreaterThan(o.coach);
});
test('a partner is worth seeing at once', () => {
  const g = squad('ITA', 1909), solo = g.athletes.filter((a) => !a.team && !a.inj); g.auto = {}; const up = (a: Athlete) => ahead(g, a).up; let seen = 0;
  for (const a of solo) { a.led = undefined; a.block = 'str'; a.load = 2 as Load; a.bt = 0; a.tal = []; } for (const a of solo) { const b = bond(g, a); if (!b.who || b.k < 0.08) continue; const w = up(a), rest = solo.filter((x) => x.id !== a.id); for (const x of rest) x.block = 'rest'; expect(w).toBeGreaterThan(up(a) * 1.04); for (const x of rest) x.block = 'str'; seen++; }
  expect(seen).toBeGreaterThan(0);
});
