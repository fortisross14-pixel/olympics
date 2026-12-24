import { expect, test } from 'vitest';
import { CRAFT, asksFor, craftOf } from '../data/coaching';
import { gamesT } from '../data/methods';
import { EVENTS, eventOf } from '../data/sports';
import { answer, botPlay } from './bot';
import { runAll, stepContest, autoTactic, revive } from './contest';
import * as G from './game';
import type { Game } from './types';

const copy = (g: Game): Game => G.migrate(JSON.parse(JSON.stringify(g)));
const play = (nat: string, until: number, seed = 5) => { const g = G.newGame(nat, seed); botPlay(g, { venues: ['combat', 'pool'] }, until); return g; };
/** Stop with the Games open and at least one event of ours still to play. */
const atGames = (nat = 'USA', y = 1908, seed = 5) => { const g = play(nat, y, seed); for (let i = 0; i < 12 && !g.modals.some((m) => m.k === 'select'); i++) { if (g.modals.length) answer(g, { venues: [] }); else G.month(g); } g.modals = g.modals.filter((m) => m.k === 'select'); expect(g.modals.length).toBe(1); g.modals = []; return g; };

test('a reload never changes what happens next', () => {
  const g = play('ITA', 1905), h = copy(g); expect(h).toEqual(JSON.parse(JSON.stringify(g)));
  botPlay(g, { venues: ['combat'] }, 1909); botPlay(h, { venues: ['combat'] }, 1909);
  expect(JSON.stringify(h)).toBe(JSON.stringify(g));
});
test('an event can be interrupted after any round and ends the same way', () => {
  const g = atGames(); expect(G.openGames(g, G.affordable(g, g.next))).toBeNull();
  const id = G.skipToMine(g)!, c = G.startEvent(g, id), half = c.rounds > 1;
  if (half) stepContest(g, c, {});
  const h = copy(g), d = h.games!.live!; expect(d.round).toBe(c.round); expect(d.ev).toBe(eventOf(id)); revive(d);
  expect(G.startEvent(h, id)).toBe(d);
  runAll(g, c); runAll(h, d); G.finishEvent(g, c); G.finishEvent(h, d);
  expect(JSON.stringify(h)).toBe(JSON.stringify(g));
  // settling twice pays and counts once
  const money = g.money, fame = g.fame, medals = JSON.stringify(g.games!.res); G.finishEvent(g, c);
  expect([g.money, g.fame, JSON.stringify(g.games!.res)]).toEqual([money, fame, medals]); void autoTactic;
});
test('teams are checked against every rule', () => {
  const g = atGames(), ok = G.affordable(g, g.next), e = ok[0]; expect(G.teamWhy(g, ok)).toBeNull();
  expect(G.teamWhy(g, [{ ev: e.ev, ids: [e.ids[0], e.ids[0]] }])).toMatch(/Too many/);
  expect(G.teamWhy(g, [e, e])).toMatch(/twice/); expect(G.teamWhy(g, [{ ev: 'climbw', ids: e.ids }])).toMatch(/programme/); expect(G.teamWhy(g, [{ ev: e.ev, ids: [-1] }])).toMatch(/left/);
  const a = g.athletes.find((x) => x.id === e.ids[0])!; a.inj = 3; expect(G.teamWhy(g, [e])).toMatch(/injured/); a.inj = 0;
  g.money = 0; if (G.party(g, ok).length > 1) expect(G.openGames(g, ok)).toMatch(/pay/); expect(g.games).toBeNull();
  // one ticket is always possible, and never on credit
  const one = ok.find((x) => !a.partner && !eventOf(x.ev).sport.startsWith('row'))!; expect(G.openGames(g, [{ ev: one.ev, ids: [one.ids[0]] }])).toBeNull(); expect(g.money).toBe(0);
});
test('qualification and personal bests belong to one event', () => {
  const g = play('USA', 1910), a = g.athletes.find((x) => x.sport === 'athletics')!, other = a.ev === '100m' ? 'longjump' : '100m';
  g.next = 1928; g.t = gamesT(1928) - 6; a.qs = {}; a.bests = {}; a.sb = {};
  G.addMark(g, a, a.ev, 99, 'test', false); expect(G.qualified(g, a, 1928)).toBe(true); expect(G.qualified(g, a, 1928, other)).toBe(false); expect(G.pbOf(a, other)).toBeUndefined();
  // results from before the window do not count
  a.qs = {}; g.t = gamesT(1928) - 30; G.addMark(g, a, a.ev, 99, 'test', false); expect(G.qualified(g, a, 1928)).toBe(false);
});
test('a rowing pair is one entry, one medal and one step to the target', () => {
  const g = atGames(); g.games = { y: g.next, name: '', city: '', host: '', entries: [], order: [], i: 0, phase: 'run', best: 1, res: { y: g.next, city: '', table: {}, ev: {}, mine: [{ ev: 'sculls', ids: [1, 2], n: 'A and B', place: 3 }] } };
  g.goal = { kind: 'finish', place: 4, n: 2, text: '' }; expect(G.goalMet(g)).toBe(false); g.games.res.mine!.push({ ev: '100m', ids: [3], n: 'C', place: 4 }); expect(G.goalMet(g)).toBe(true); g.games.res.mine![1].place = 5; expect(G.goalMet(g)).toBe(false);
});
test('debt has one loan and one last resort, never free money', () => {
  const g = play('FRA', 1903); g.modals = []; g.money = -900; G.debt(g); expect(g.modals.some((m) => m.k === 'crisis')).toBe(true);
  expect(G.takeLoan(g)).toBeNull(); expect(g.loan!.left * g.loan!.monthly).toBeGreaterThan(900); expect(G.takeLoan(g)).not.toBeNull();
  G.administration(g); expect(G.frozen(g)).toBeTruthy(); expect(G.build(g, 'garden', 0, 0, 0)).toBeTruthy(); expect(G.hire(g, g.pool[0].id)).toBeTruthy();
  g.modals = []; const m = g.money; G.month(g); expect(g.money).toBeGreaterThanOrEqual(m);
});
test('coaches have strengths and a limited number of places', () => {
  for (const e of EVENTS) { const w = craftOf(e); expect(w.length).toBe(CRAFT.length); expect(w.reduce((a, b) => a + b, 0)).toBe(100); expect(asksFor(e).length).toBeGreaterThan(0); }
  const g = play('USA', 1912), c = { ...g.pool[0], id: 99999, room: 2, sk: [5, 2, 1, 1, 2, 1, 1, 1] as typeof g.pool[0]['sk'] }; g.coaches = [c]; for (const a of g.athletes) a.coach = undefined;
  expect(G.fit(c, '100m')).toBeGreaterThan(3); expect(G.fit(c, 'gymm')).toBeLessThan(2);
  const l = g.athletes.filter((a) => !a.team); expect(G.assign(g, l[0], c.id)).toBeNull(); expect(G.assign(g, l[1], c.id)).toBeNull(); expect(G.assign(g, l[2], c.id)).toMatch(/no room/);
  G.fireCoach(g, c.id); expect(l[0].coach).toBeUndefined();
});
test('looking ahead uses none of the game’s luck', () => {
  const g = atGames(), s = JSON.stringify(g); const p = G.project(g, G.affordable(g, g.next)); expect(p.hi).toBeGreaterThanOrEqual(p.lo); expect(JSON.stringify(g)).toBe(s);
});
test('every starting year and difficulty gives a playable campus', () => {
  for (const { y } of G.STARTS) for (const hard of [1, 3] as const) { const g = G.newGame('BRA', 9, undefined, { from: y, hard }); expect(new Set(g.buildings.map((b) => b.x * 100 + b.z)).size).toBe(g.buildings.length); if (y > 1893) expect(g.athletes.length).toBeGreaterThan(3); botPlay(g, { venues: ['combat'] }, y + 5); expect(g.history.length).toBeGreaterThan(0); }
});
