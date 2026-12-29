import { expect, test } from 'vitest';
import { CRAFT, asksFor, craftOf } from '../data/coaching';
import { giftsFor } from '../data/gifts';
import { gamesT } from '../data/methods';
import { EVENTS, eventOf } from '../data/sports';
import { answer, botPlay } from './bot';
import { runAll, stepContest, autoTactic, revive } from './contest';
import * as G from './game';
import { homeOf, openSports } from './athletes';
import { drop, whereOf } from './place';
import type { Game } from './types';

const copy = (g: Game): Game => G.migrate(JSON.parse(JSON.stringify(g)));
const play = (nat: string, until: number, seed = 5) => { const g = G.newGame(nat, seed); botPlay(g, { venues: ['combat', 'pool'] }, until); return g; };
/** Stop with the Games open and at least one event of ours still to play. */
const atGames = (nat = 'USA', y = 1908, seed = 5) => { const g = play(nat, y, seed); for (let i = 0; i < 90 && !g.modals.some((m) => m.k === 'select'); i++) { if (g.modals.length) answer(g, { venues: [] }); else G.month(g); } g.modals = g.modals.filter((m) => m.k === 'select'); expect(g.modals.length).toBe(1); g.modals = []; return g; };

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
test('qualification takes two steps, event by event', () => {
  const g = play('USA', 1910), a = g.athletes.find((x) => x.sport === 'athletics')!, other = a.ev === '100m' ? 'longjump' : '100m';
  g.next = 1928; g.t = gamesT(1928) - 6; a.tix = {}; a.inq = {}; a.bests = {}; a.sb = {}; expect(G.stage(g, a)).toBe(0);
  G.addMark(g, a, a.ev, 99, 'test', false); expect(G.pbOf(a, other)).toBeUndefined(); expect(G.qualified(g, a, 1928)).toBe(false); // a mark alone opens no door
  a.tix[a.ev] = 1928; expect(G.stage(g, a)).toBe(1); a.inq[a.ev] = 1928; expect(G.stage(g, a)).toBe(2); expect(G.qualified(g, a, 1928, other)).toBe(false); expect(G.qualified(g, a, 1932)).toBe(false);
});
test('you hold your own championships, and the top three may go on', () => {
  const g = play('USA', 1925, 8); g.modals = []; g.nats = []; g.auto = {}; g.money = 9000; const s = openSports(g).find((x) => x === 'athletics')!, spec = G.natDefault(g, s); expect(spec.evs.length).toBeGreaterThan(0); expect(G.natWhy(g, { ...spec, evs: [] })).not.toBeNull();
  for (const a of g.athletes) { a.tix = {}; a.inq = {}; } const m = g.money, c = G.natCost(g, spec); expect(G.planNat(g, spec)).toBeNull(); expect(g.money).toBe(m - c); const n = G.natOf(g, s)!; expect(n.evs).toEqual(spec.evs);
  let shown = false; for (let i = 0; i < 30 && G.natOf(g, s); i++) { G.month(g); while ((g.modals.length || g.games) && !shown) { if (g.games?.meet) { G.playOut(g); G.closeGames(g); } shown ||= g.modals.some((x) => x.k === 'nat'); if (!shown) answer(g, { venues: [] }); } } expect(shown).toBe(true);
  const won = g.athletes.filter((a) => a.sport === s && Object.values(a.tix).includes(1928)); expect(won.length).toBeGreaterThan(0);
  // nobody else holds them for you
  const h = play('ITA', 1925, 3); h.modals = []; h.nats = []; h.auto = {}; for (const a of h.athletes) a.tix = {}; while (h.t < gamesT(1928) - 6) { h.modals = []; h.nats = []; if (h.games) { G.playOut(h); G.closeGames(h); continue; } G.month(h); } expect(h.circuit.some((c) => c.key.startsWith('nat-') && c.y > 1925)).toBe(false);
});
test('the agreement limits how many people and which sports, and a venue comes first', () => {
  const g = G.newGame('ITA', 4); const o = g.modals.find((m) => m.k === 'cycle')!; expect(o).toBeTruthy(); expect(g.pact.places).toBeLessThanOrEqual(3);
  g.modals = []; g.pact = { ...g.pact, places: 2, max: 1, sports: ['athletics'] }; g.money = 5000; g.jobs = [];
  expect(openSports(g)).toEqual([]); expect(G.whyNot(g, 'pool')).toBe('Not in your agreement'); expect(G.whyNot(g, 'study')).toMatch(/1908/); expect(G.build(g, 'track', ...G.autoSpot(g, 'track')!)).toBeNull(); expect(openSports(g)).toEqual([]);
  for (const b of g.buildings) { b.lv = Math.max(1, b.lv); b.wip = 0; } expect(openSports(g)).toEqual(['athletics']); const l = G.recruits(g, ['100m'], { who: 'local', days: 2, rep: 2, n: 8 }).filter((p) => !p.a.far); let n = 0;
  for (const p of l) if (!G.signWhy(g, p)) { G.sign(g, p); n++; } expect(n).toBe(2); expect(G.placesLeft(g)).toBe(0);
});
test('athletes are put to work by the place they stand on', () => {
  const g = play('USA', 1910); const a = g.athletes.find((x) => !x.team && !x.inj && !['athletics', 'weightlifting', 'football'].includes(x.sport) && homeOf(g, x.sport)?.b !== 'gym')!, at = (id: string) => g.buildings.find((b) => b.b === id && b.lv > 0)!; g.auto = {}; a.hold = undefined;
  expect(drop(g, a, at('gym'))).toBeNull(); expect(a.block).toBe('str'); expect(whereOf(g, a)!.b).toBe('gym'); expect(drop(g, a, at('dorm') ?? at('hq'))).toBeNull(); expect(a.block).toBe('rest');
  const own = homeOf(g, a.sport)!; expect(drop(g, a, own)).toBeNull(); expect(['tech', 'all', 'fit']).toContain(a.block); expect(whereOf(g, a)!.id).toBe(own.id); const run = g.athletes.find((x) => x.sport === 'athletics')!; expect(drop(g, run, own)).toMatch(/Only for/);
});
test('only the events you announce bring people, and more money tells you more', () => {
  const g = play('GBR', 1897); g.modals = []; g.money = 5000; const evs = G.trialEvents(g).filter((e) => e.sport === 'athletics').map((e) => e.id).slice(0, 2);
  const cheap = G.recruits(g, evs, { who: 'local', days: 0, rep: 0, n: 12 }), dear = G.recruits(g, evs, { who: 'local', days: 2, rep: 2, n: 12 }), w = (l: typeof cheap) => l.reduce((n, p) => n + p.a.wide, 0);
  expect(cheap.every((p) => evs.includes(p.a.ev))).toBe(true); expect(new Set(cheap.map((p) => p.a.ev)).size).toBe(2); expect(w(dear)).toBeLessThan(w(cheap) * 0.5);
  for (const p of [...cheap, ...dear]) expect(Math.abs(p.a.fog)).toBeLessThanOrEqual(p.a.wide); // the truth is inside the range
  g.jobs = []; const s: G.Spec = { k: 'trial', who: 'local', evs, days: 1, rep: 1, wait: 2 }, m = g.money, c = G.jobCost(g, s); expect(G.plan(g, s)).toBeNull(); expect(g.money).toBe(m - c); expect(G.jobCost(g, { ...s, evs: evs.slice(0, 1) })).toBeLessThan(c);
  G.week(g); expect(g.modals.some((x) => x.k === 'scout' && x.show)).toBe(false); g.modals = []; G.week(g); expect(g.modals.some((x) => x.k === 'scout' && x.show)).toBe(true);
});
test('no two people on campus share a surname', () => {
  const g = play('ARG', 1912), l = g.athletes.filter((a) => !a.team).map((a) => a.name.split(' ').slice(1).join(' ')); expect(new Set(l).size).toBe(l.length);
});
test('roads can be painted, wiped and drawn to a building', () => {
  const g = G.newGame('USA', 4); g.modals = []; g.pact.sports = ['swimming']; g.money = 5000; const [x, z, r] = G.autoSpot(g, 'pool')!; expect(G.build(g, 'pool', x, z, r)).toBeNull(); const b = g.buildings.at(-1)!; expect(G.linked(g, b)).toBe(false);
  const m = g.money; expect(G.connect(g, b.id)).toBeNull(); expect(G.linked(g, b)).toBe(true); expect(g.money).toBeLessThan(m);
  expect(G.paint(g, 0, 0, 0)).toBe(true); expect(G.paint(g, 0, 0, 0)).toBe(false); expect(G.paint(g, 1, 0, 0)).toBe(true); const before = g.money; expect(G.paint(g, 'wipe', 0, 0)).toBe(true); expect(g.money).toBe(before + 3);
  expect(G.paint(g, 'tree', 1, 1)).toBe(true); expect(G.paint(g, 0, 1, 1)).toBe(false); expect(G.paint(g, 0, b.x, b.z)).toBe(false);
  // more land keeps everything connected
  expect(G.buyLand(g)).toBeNull(); expect(G.linked(g, g.buildings.find((q) => q.id === b.id)!)).toBe(true); expect(G.moveBuilding(g, b.id, 2, 3, 0)).toBeNull();
});
test('building on a road sends the road around', () => {
  const g = G.newGame('USA', 4); g.modals = []; g.money = 5000; g.pact.sports = ['athletics', 'swimming', 'tennis', 'fencing'];
  for (const id of ['dorm', 'pool', 'tennis', 'canteen', 'combat'] as const) { const [x, z, r] = G.autoSpot(g, id)!; expect(G.build(g, id, x, z, r)).toBeNull(); G.connect(g, g.buildings[g.buildings.length - 1].id); for (const b of g.buildings) { b.lv = Math.max(1, b.lv); b.wip = 0; } }
  let cut = 0; for (const t of [...g.roads]) { const x = t & 63, z = (t & 4095) >> 6; if (z >= 14 || G.build(g, 'garden', x, z, 0)) continue; cut++; for (const b of g.buildings) if (b.b !== 'garden') expect(G.linked(g, b), b.b).toBe(true); if (cut > 2) break; } expect(cut).toBeGreaterThan(0);
});
test('research needs an office and stays within twenty years', () => {
  const g = G.newGame('USA', 4); g.modals = []; g.money = 5000; const m = G.projects(g)[0]; expect(G.projects(g).every((x) => Math.abs(x.from - 1893) <= 20)).toBe(true); expect(G.startStudy(g, m.id)).toMatch(/research office/); g.t = 190;
  G.build(g, 'study', ...G.autoSpot(g, 'study')!); for (const b of g.buildings) { b.lv = 1; b.wip = 0; } expect(G.startStudy(g, m.id)).toBeNull();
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

/** A flat campus with money, everything allowed that these rules need. */
const yard = () => { const g = G.newGame('ITA', undefined, undefined, { from: 1949 }); g.money = 99999; g.modals = []; g.buildings = g.buildings.filter((b) => b.b === 'hq'); g.athletes = []; g.wanted = []; g.roads = []; g.land = 3; g.pact.sports = ['athletics', 'fencing', 'weightlifting']; return g; };
const up = (g: ReturnType<typeof yard>, id: Parameters<typeof G.build>[1]) => { const p = G.autoSpot(g, id)!; expect(p, id).toBeTruthy(); expect(G.build(g, id, ...p)).toBeNull(); const b = g.buildings[g.buildings.length - 1]; b.lv = 1; b.wip = 0; return b; };
test('without a road a venue has half its places, and annexes add two each', () => {
  const g = yard(), t = up(g, 'track'); const dry = G.seats(g, t); G.connect(g, t.id); expect(G.seats(g, t)).toBe(6); expect(dry).toBe(3);
  const w = up(g, 'throws'); expect(G.wingOf(g, w)?.id).toBe(t.id); expect(G.seats(g, t)).toBe(8); expect(G.whyNot(g, 'throws')).toMatch(/already/); expect(G.demolish(g, t.id)).toMatch(/annexes/);
  expect(G.canPlace(g, 'jumps', 1, 1, 0)).toMatch(/beside/);
});
test('two halls of a kind share the athletes, and a chosen hall is kept', () => {
  const g = yard(), a = up(g, 'combat'), b = up(g, 'combat'); G.connect(g, a.id); G.connect(g, b.id); const src = G.newGame('ITA', undefined, undefined, { from: 1949 }).athletes.find((x) => !x.team)!;
  for (let i = 0; i < 8; i++) g.athletes.push({ ...src, id: 9000 + i, sport: 'fencing', ev: 'foil', at: undefined, partner: undefined });
  const n = (q: typeof a) => g.athletes.filter((x) => G.homeFor(g, x)?.id === q.id).length; expect(n(a) + n(b)).toBe(8); expect(Math.max(n(a), n(b))).toBeLessThanOrEqual(5); expect(G.placesOf(g, 'fencing').of).toBe(G.seats(g, a) + G.seats(g, b));
  g.athletes[7].at = a.id; expect(G.homeFor(g, g.athletes[7])?.id).toBe(a.id); expect(n(a) + n(b)).toBe(8);
});
test('a canteen feeds only so many', () => {
  const g = yard(), d = up(g, 'dorm'); G.connect(g, d.id); const c = up(g, 'canteen'); G.connect(g, c.id); const src = G.newGame('ITA', undefined, undefined, { from: 1949 }).athletes.find((x) => !x.team)!;
  for (let i = 0; i < 20; i++) g.athletes.push({ ...src, id: 9000 + i }); expect(G.service(g, 'canteen').share).toBeCloseTo(0.5); const e = up(g, 'canteen'); G.connect(g, e.id); expect(G.service(g, 'canteen').share).toBe(1);
});
test('builders take works in turn, and an upgrade adds nothing before it is done', () => {
  const g = yard(), k = G.gangs(g), l = [...Array(k + 1)].map(() => { const p = G.autoSpot(g, 'dorm')!; G.build(g, 'dorm', ...p); return g.buildings[g.buildings.length - 1]; }); expect(G.waiting(g, l[k])).toBe(true); expect(G.waiting(g, l[0])).toBe(false);
  const h = yard(), t = up(h, 'track'); G.connect(h, t.id); h.methods = [...new Set([...h.methods, 'plans2', 'plans3'])]; const was = G.seats(h, t); expect(G.upgrade(h, t.id, 'big')).toBeNull(); expect(G.seats(h, t)).toBe(was);
});
test('money kept for the trip cannot be spent, and comes back in time', () => {
  const g = G.newGame('USA'); g.modals = []; g.money = 200; const need = G.tripNeed(g); expect(G.keepTrip(g)).toBeNull(); expect(g.trip).toBe(need); expect(g.money).toBe(200 - need); G.keepTrip(g, 0); expect(g.money).toBe(200); expect(g.trip).toBeUndefined();
  G.keepTrip(g, 50); while (!g.modals.some((m) => m.k === 'select')) { g.modals = g.modals.filter((m) => m.k === 'select'); G.week(g); } expect(g.trip).toBeUndefined();
});

test('the state takes back idle coins, never the ones the trip needs', () => {
  const g = G.newGame('ITA', 5, giftsFor('ITA')); botPlay(g, { venues: ['combat'], policy: 'sensible' }, 1908); g.modals = [];
  g.money = G.reserve(g); expect(G.giveBack(g)).toBe(0); expect(G.reserve(g)).toBeGreaterThan(G.tripNeed(g) - (g.trip ?? 0));
  g.money = G.reserve(g) + 1000; expect(G.giveBack(g)).toBe(500);
  const free = G.reserve(g); g.trip = G.tripNeed(g); expect(G.reserve(g)).toBeLessThanOrEqual(free);
});

test('one medal impresses the committee less when it pays for a big team', () => {
  const g = G.newGame('ITA', 5, giftsFor('ITA')); g.next = 1900; g.pact.places = 4; expect(G.awe(g)).toBe(1);
  g.pact.places = 60; expect(G.awe(g)).toBeLessThan(0.2); g.pact.places = 6; g.next = 2000; expect(G.awe(g)).toBeLessThan(0.5);
});
test('trust stays worth something in the modern era', () => {
  const g = play('USA', 1972, 3); let n = 0, sum = 0, high = 0; for (let y = 1973; y <= 2012; y++) { botPlay(g, { venues: ['combat', 'pool'] }, y); n++; sum += g.trust; high += +(g.trust > 85); }
  expect(sum / n).toBeLessThan(78); expect(sum / n).toBeGreaterThan(40); expect(high / n).toBeLessThan(0.2);
}, 60000);
