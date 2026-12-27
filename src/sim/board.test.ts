import { expect, test } from 'vitest';
import * as G from './game';
import { beds, openSports, placesOf } from './athletes';
import { botPlay } from './bot';
import type { Deed, Game, Motion, MotionId } from './types';
import { faults, readSave } from './valid';

const later = (nat = 'ITA') => { const g = G.newGame(nat, 11, undefined, { from: 1949 }); G.signPact(g, 1, g.pact.sports.slice(0, 5)); g.modals = []; g.money = 2000; return g; };
const table = (g: Game, m: Partial<Motion> & { id: MotionId }) => { const full: Motion = { seat: 'works', cost: 0, per: 0, months: 0, n: 0, ...m }; g.modals = [{ k: 'board', list: [full] }]; return full; };
const pass = (g: Game, n: number) => { for (let i = 0; i < n; i++) { G.month(g); g.modals = []; g.games = null; } };

test('a borrowed bed or hall counts while it lasts, and only then', () => {
  const g = later(), b = beds(g); table(g, { id: 'rooms', n: 4, per: 3, months: 24 }); const net = G.ledger(g).net; expect(G.backMotion(g, 0)).toBeNull(); expect(beds(g)).toBe(b + 4); expect(G.ledger(g).net).toBeCloseTo(net - 3, 0); expect(G.ledger(g, g.money, g.t + 24).out.some((x) => x[0] === 'Committee decisions')).toBe(false);
  const s = openSports(g).find((x) => x !== 'football')!, was = placesOf(g, s).of; table(g, { id: 'hall', s, n: 3, months: 24 }); G.backMotion(g, 0); expect(placesOf(g, s).of).toBe(was + 3); pass(g, 25); expect(g.board.on).toEqual([]); expect(beds(g)).toBe(b);
});
test('a promise is kept early, or paid back with a loss of trust', () => {
  const g = later(); table(g, { id: 'titles', n: 2, gain: 100, months: 18 }); const m = g.money, t = g.trust; G.backMotion(g, 0); expect(g.money).toBe(m + 100); g.board.on[0].got = 2; G.boardMonth(g); expect(g.board.on).toEqual([]); expect(g.trust).toBeGreaterThan(t);
  table(g, { id: 'pledge', n: 2, gain: 100, months: 1 }); G.backMotion(g, 0); const rich = g.money, trust = g.trust; g.t += 1; G.boardMonth(g); expect(g.money).toBe(rich - 140); expect(g.trust).toBe(trust - 8);
});
test('nothing breaks when somebody in a proposal has left', () => {
  const g = later(), a = g.athletes[0]; table(g, { id: 'watch', a: a.id, cost: 5 }); G.leave(g, a); expect(G.motionWhy(g, (g.modals[0] as { list: Motion[] }).list[0])).toBe('No longer possible'); expect(G.backMotion(g, 0)).toBe('No longer possible'); G.closeBoard(g); expect(g.modals).toEqual([]);
  const d: Deed = { ...table(g, { id: 'camp', a: 999999 }), uid: 1, from: g.t, until: g.t, got: 0 }; g.board.on = [d]; G.boardMonth(g); expect(g.board.on).toEqual([]);
});
test('meetings offer a real choice, about twice a year, and every sentence is complete', () => {
  const g = G.newGame('POL', 21); let n = 0; const ids = new Set<string>();
  botPlay(g, { venues: ['combat', 'pool'] }, 1965, undefined, (x) => {
    if (![2, 8].includes(x.t % 12) || !x.athletes.length) return; const l = G.propose(x); if (l.length < 2) return; n++;
    expect(new Set(l.map((m) => m.seat)).size).toBe(l.length); expect(l.length).toBeLessThanOrEqual(3);
    for (const m of l) { ids.add(m.id); const s = G.saying(x, m); for (const t of [s.title, s.fact, s.gets, s.but ?? 'x']) { expect(t).not.toMatch(/undefined|NaN|null/); expect(t.length).toBeLessThan(110); } expect(G.stands(x, m)).toBe(true); expect(G.member(x, m.seat).name.length).toBeGreaterThan(3); }
  });
  expect(n).toBeGreaterThan(50); expect(ids.size).toBeGreaterThan(11); expect(faults(g)).toBeNull(); expect(readSave(JSON.stringify(g)).ok).toBe(true);
}, 60000);
test('an older game gets an empty table', () => { const g = later() as Partial<Game> & { v: number }; delete g.board; g.v = 5; const r = readSave(JSON.stringify(g)); expect(r.ok).toBe(true); if (r.ok) expect(r.g.board).toEqual({ on: [], last: [] }); });
