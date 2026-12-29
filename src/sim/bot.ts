import { soundOf } from '../data/care';
import { BUILDINGS, LAND, type BuildingDef } from '../data/buildings';
import { CARDS } from '../data/cards';
import { CRAFT, craftOf, fitOf } from '../data/coaching';
import { SPORTS, eventOf, goldLevel, type BuildingId, type SportId } from '../data/sports';
import { ageOf, beds, boarders, drained, openSports } from './athletes';
import { setBlock, ahead } from './athletes';
import * as D from './duel';
import { grow } from './bond';
import * as P from './powers';
import * as G from './game';
import type { Game } from './types';
import { R, yearOf } from './world';

/** Automatic players with different ideas about how to run a country, used to check the balance of whole campaigns. */
export type Policy = 'sensible' | 'handson' | 'specialist' | 'broad' | 'academy' | 'science' | 'commercial' | 'novice' | 'reckless';
export interface BotStyle { venues: BuildingId[]; policy?: Policy; /** no running track */ dry?: boolean; /** sports to back before all others */ first?: SportId[] }
/** In a short scenario the people you start with are the story: nobody would send them home. */
const star = (g: Game, a: Game['athletes'][0]) => G.inShort(g) && a.since <= (g.from - 1893) * 12;
const EVERY: BuildingId[] = ['combat', 'tennis', 'range', 'pool', 'boathouse', 'velodrome', 'gymhall', 'stables', 'pitch', 'wall'];
/** Answer whatever is waiting: the same choices a person gets on screen. */
export function answer(g: Game, st: BotStyle, log?: (g: Game) => void): void {
  const pol = st.policy ?? 'sensible';
  while (g.modals.length || g.games) {
    if (g.games) { G.playOut(g); if (!g.games.meet) log?.(g); G.closeGames(g); continue; }
    const m = g.modals[0];
    if (m.k === 'scout') {
      const G0 = goldLevel(yearOf(g) + 5), worth = (p: (typeof m.list)[0]) => p.a.pot + p.a.fog + (pol === 'academy' ? (24 - (yearOf(g) - p.a.born)) * 0.3 : 0);
      for (const p of [...m.list].sort((a, b) => worth(b) - worth(a))) {
        const v = p.a.pot + p.a.fog; if (v < G0 - (pol === 'novice' || G.people(g) < 3 ? 20 : 10)) continue;
        let why = G.signWhy(g, p);
        if (why?.k === 'money' || g.money < p.fee + (pol === 'reckless' ? 0 : 12)) continue;
        if (why && (why.k === 'bed' || why.k === 'place' || why.k === 'limit') && pol !== 'novice') { const w = g.athletes.filter((a) => !a.team && !a.partner && !star(g, a) && (why!.k === 'limit' ? true : why!.k === 'bed' ? a.far : SPORTS[a.sport].home === SPORTS[p.a.sport].home)).sort((a, b) => val(g, a) - val(g, b))[0]; if (w && val(g, w) < v - 5) { G.leave(g, w); why = G.signWhy(g, p); } }
        if (why) { if (v > G0 - 5) G.shortlist(g, p); } else G.sign(g, p);
      }
      g.modals.shift();
    } else if (m.k === 'select') { g.modals.shift(); const e = G.affordable(g, g.next, goldLevel(g.next) - (pol === 'novice' ? 30 : 13)), why = G.openGames(g, e); if (why) throw new Error(`team refused: ${why}`); }
    else if (m.k === 'card') { const c = CARDS.find((x) => x.id === m.id)!, r = R(g), gentle = (k: 'a' | 'b') => (c[k].fx.skip || c[k].fx.risk?.[1].ban ? -5 : 0) + (c[k].fx.money ?? 0) * 0.02 + (c[k].fx.morale ?? 0) * 0.05; g.modals.shift(); const k = pol === 'novice' || pol === 'reckless' ? (r() < 0.5 ? 'a' : 'b') : gentle('a') >= gentle('b') ? 'a' : 'b'; G.applyFx(g, c[k].fx, g.athletes.find((a) => a.id === m.ath)); }
    else if (m.k === 'board') { const care = ['rooms', 'fund', 'hall', 'works', 'camp', 'guest', 'masseur', 'heir', 'visit', 'watch', 'host', 'women', 'school', 'dinner', 'sundays', 'titles', 'pledge', 'home'], l = m.list.map((x, i) => ({ x, i })).filter((q) => !G.motionWhy(g, q.x) && (pol === 'reckless' || q.x.cost < g.money * 0.6)), c = pol === 'novice' || pol === 'reckless' ? l[Math.floor(R(g)() * (l.length + 1))] : l.sort((p, q) => care.indexOf(p.x.id) - care.indexOf(q.x.id))[0]; if (!c || G.backMotion(g, c.i)) G.closeBoard(g); }
    else if (m.k === 'method') { G.bringHome(g, m.ids[0]); g.modals.shift(); }
    else if (m.k === 'cycle') sign(g, st, pol);
    else if (m.k === 'duel') D.name(g, pol === 'novice' ? 0 : pol === 'reckless' ? 2 : 1);
    else if (m.k === 'crisis') { g.modals.shift(); if (G.takeLoan(g)) G.administration(g); }
    else if (m.k === 'retire') { for (const id of m.ids) { const a = g.athletes.find((x) => x.id === id); if (a) G.retireAs(g, id, G.coachQ(g, a) > 2 && g.coaches.length < 12); } g.modals.shift(); }
    else g.modals.shift();
  }
}
/** Which agreement, and which sports: those with people first, then the venues this player likes. */
function sign(g: Game, st: BotStyle, pol: Policy): void {
  const m = g.modals.find((x) => x.k === 'cycle')!, k = pol === 'reckless' ? 2 : pol === 'novice' ? 0 : 1, o = m.offers![k], ok = G.pactSports(g), like = (s: SportId) => (st.first?.includes(s) ? 60 : 0) + g.athletes.filter((a) => a.sport === s).length * 5 + (s === 'athletics' && !st.dry ? 40 : 0) + (st.venues.includes(SPORTS[s].home) ? 12 : 0) + (g.buildings.some((b) => b.b === SPORTS[s].home) ? 9 : 0);
  const why = G.signPact(g, k, [...ok].sort((a, b) => like(b) - like(a)).slice(0, o.sports)); if (why) throw new Error(`agreement refused: ${why}`);
}
export function botPlay(g: Game, st: BotStyle, until: number, log?: (g: Game) => void, each?: (g: Game) => void): void {
  let guard = 0;
  while (yearOf(g) < until && guard++ < 9000) { answer(g, st, log); manage(g, st); each?.(g); G.month(g); }
  answer(g, st, log);
}
const val = (g: Game, a: Game['athletes'][0]) => (yearOf(g) - a.born > SPORTS[a.sport].peak[1] ? a.skill - 8 : Math.max(a.skill, a.pot + a.fog - 6));
function spot(g: Game, b: BuildingDef): [number, number, 0 | 1] | null {
  if (b.group === 'wing' || b.serves) return G.autoSpot(g, b.id);
  const L = LAND[g.land];
  for (const r of [0, 1] as const) for (let z = 0; z < L.d; z++) for (let x = 0; x < L.w; x++) if (!G.canPlace(g, b.id, x, z, r)) return [x, z, r];
  return null;
}
function manage(g: Game, st: BotStyle): void {
  const pol = st.policy ?? 'sensible', y = yearOf(g), net = G.ledger(g).net, save = pol === 'reckless' ? 0 : 40 + 25 * (y > 1920 ? 2 : 1), careful = pol !== 'reckless';
  const venues = pol === 'broad' ? [...new Set([...st.venues, ...EVERY])] : pol === 'specialist' ? st.venues.slice(0, 1) : st.venues;
  if (!st.dry && !g.buildings.some((b) => b.b === 'track')) { const p = G.autoSpot(g, 'track'); if (p) G.build(g, 'track', ...p); }
  if (pol !== 'novice') { const b = g.buildings.find((q) => BUILDINGS[q.b].group !== 'looks' && !G.linked(g, q)); if (b && g.money > 40) G.connect(g, b.id); if (g.t % 12 === 6 && g.money > save + 60) green(g); }
  if (g.pact.sports.length < g.pact.max) { const s = G.pactSports(g).find((x) => !g.pact.sports.includes(x)); if (s) G.addSport(g, s); }
  if (pol === 'novice') { for (const a of g.athletes) if (!a.team) { a.led = undefined; a.block = 'all'; a.load = 2; } } else if (pol === 'handson') hands(g); else if (G.people(g) > 16) { for (const s of openSports(g)) g.auto[s] = true; } else for (const a of g.athletes) a.led = true;
  if (g.coaches.length) G.assignBest(g, g.athletes.filter((a) => a.coach === undefined));
  // somebody new only notices when it hurts
  { const w = G.worn(g); if (w.length && (pol !== 'novice' || soundOf(w[0]) < 45) && g.money > G.mendCost(g, w[0]) + save * 0.5) G.mend(g, w[0].id); }
  for (const a of g.athletes) if (a.due) grow(g, a, a.due[a.seed % 2]);
  if (pol === 'novice' && g.t % 6) return;
  favours(g, pol);
  for (const w of [...g.wanted]) if (!G.signWhy(g, w.p) && g.money > w.p.fee + 15) G.sign(g, w.p);
  if (g.offers.length && g.deals.length < G.dealSlots(g)) { const o = g.offers.filter((d) => d.need.k !== 'host' && (d.need.k !== 'abroad' || y > 1905)).sort((a, b) => b.monthly - a.monthly)[0]; if (o) G.takeOffer(g, o.id); }
  if (!g.jobs.some((j) => j.k === 'trial') && G.monthsToGames(g) < 15 && G.monthsToGames(g) > 3 && g.t % 3 === 0) { G.coachesHold(g, true); for (const n of g.nats) n.watch = false; }
  g.habit.spring = g.deals.some((d) => d.need.k === 'abroad') || net > 10 * (y > 1950 ? 3 : 1) ? 'best' : 'none';
  if (pol === 'commercial') g.habit.tour = 'all';
  const progs: string[] = net < (pol === 'academy' ? 5 : 9) * (y > 1950 ? 2.5 : 1) ? [] : pol === 'academy' ? ['schools', 'clubs', 'grants'] : pol === 'commercial' ? ['open'] : pol === 'science' ? ['coaching'] : ['clubs', 'schools'];
  for (const p of progs) if (!g.progs[p]?.on && (p !== 'schools' || y >= 1900) && (p !== 'grants' || y >= 1908) && (p !== 'coaching' || y >= 1920)) { G.toggleProg(g, p); break; }
  if (net < -4 && careful) for (const p of Object.values(g.progs)) p.on = false;
  // living beyond our means: part with whoever has least ahead of them, and with idle coaches
  if (careful && pol !== 'novice' && net < -5 && g.money < -net * 26 + save) { const w = g.athletes.filter((a) => !a.team && !a.partner && !a.medals[0] && !star(g, a)).sort((a, b) => val(g, a) - val(g, b)); for (const a of w.slice(0, Math.max(1, Math.round(w.length * 0.06)))) if (G.people(g) > 5) G.leave(g, a); const c = g.coaches.find((x) => !G.usedBy(g, x)); if (c) G.fireCoach(g, c.id); }
  const room = (G.placesLeft(g) > 0 || g.t % 12 === 0) && openSports(g).some((s) => s !== 'football' && G.placesOf(g, s).used < G.placesOf(g, s).of), thin = G.people(g) < 4 + (y - 1893) / 8, left = G.monthsToGames(g);
  if (!g.jobs.some((j) => j.k === 'trial') && room && left > 6 && (thin ? g.t % 5 === 0 : g.t % 14 === 0)) {
    const evs = [...G.trialEvents(g)].filter((e) => G.placesOf(g, e.sport).used < G.placesOf(g, e.sport).of).map((e) => ({ e, v: Math.max(-40, ...g.athletes.filter((a) => a.ev === e.id).map((a) => val(g, a) - goldLevel(y))) - (e.sport === 'athletics' ? 3 : 0) })).sort((a, b) => a.v - b.v).slice(0, 2).map((x) => x.e.id);
    for (const who of (pol === 'academy' ? ['school', 'country', 'local'] : ['scouts', 'country', 'school', 'local']) as G.Reach[]) for (const days of [1, 0] as const) { const s: G.Spec = { k: 'trial', who, evs: days ? evs : evs.slice(0, 1), days, rep: pol === 'novice' ? 0 : 1, wait: 4 }; if (evs.length && !g.jobs.length && !G.jobWhy(g, s) && g.money > G.jobCost(g, s) * 1.4 + (thin ? 0 : 30) && drained(g, G.trialKey(who, evs[0])) < 0.6) G.plan(g, s); }
  }
  if (g.t % (pol === 'science' ? 2 : 4) === 1 && (net > 0 || pol === 'science')) { const m = G.projects(g).filter((x) => !G.studyWhy(g, x) && (!x.sports || x.sports.some((s) => openSports(g).includes(s)))).sort((a, b) => G.studyPrice(g, a).cost / (a.plan ? 2.5 : 1) - G.studyPrice(g, b).cost / (b.plan ? 2.5 : 1))[0]; if (m && G.studyPrice(g, m).cost < (g.money - save) * (pol === 'science' ? 0.9 : 0.7) && G.studyPrice(g, m).factor < (pol === 'science' ? 2.6 : 1.8)) G.startStudy(g, m.id); }
  if (g.t % 3 === 0) {
    const want: BuildingId[] = [];
    if (boarders(g) >= beds(g) - 1 && G.people(g) >= 3 || (G.people(g) >= 3 && !beds(g)) || g.wanted.some((w) => G.signWhy(g, w.p)?.k === 'bed')) want.push('dorm');
    want.push(...(pol === 'science' ? ['clinic', 'lab'] as BuildingId[] : pol === 'commercial' ? ['press', 'museum'] as BuildingId[] : []), ...venues, 'canteen', 'scouts', 'clinic', 'museum', 'press', 'lab');
    // what is too small: a second canteen, another hall, an annex for the people we have
    const more: BuildingId[] = pol === 'novice' ? [] : [...(['canteen', 'clinic', 'lab'] as const).filter((k) => G.levelOf(g, k) && G.service(g, k).share < 0.75 && !g.buildings.some((b) => b.b === k && !b.lv)), ...[...new Set(openSports(g).map((s) => SPORTS[s].home))].filter((k) => { const s = BUILDINGS[k].sports![0], q = G.placesOf(g, s); return !!BUILDINGS[k].room && q.of > 0 && q.used >= q.of && G.placesLeft(g) > 0 && g.money > save * 3 && !g.buildings.some((b) => b.b === k && (!b.lv || b.wip)); })];
    const wings = pol === 'novice' ? [] : (['throws', 'jumps', 'straight', 'lanes', 'piste', 'ring', 'mats', 'academy'] as BuildingId[]).filter((k) => (k === 'academy' ? g.athletes.filter((a) => ageOf(g, a) < 20).length > 3 && !g.buildings.some((b) => b.b === k) : g.athletes.some((a) => !a.team && BUILDINGS[k].helps!(eventOf(a.ev)) && !G.annexFor(g, a))) && g.money > save * 2.5); more.push(...wings);
    want.push(...more);
    for (const id of want) {
      if (id !== 'dorm' && !more.includes(id) && g.buildings.some((b) => b.b === id)) continue;
      const why = G.whyNot(g, id);
      if (why === 'Not enough money') break;
      if (why || g.money < G.placeCost(g, id) + save || (net < -6 && careful)) continue;
      const p = spot(g, BUILDINGS[id]);
      if (!p) { if (g.land < 3) G.buyLand(g); break; }
      G.build(g, id, ...p); break;
    }
    const ups = g.buildings.filter((b) => !G.upgradeWhy(g, b) && g.money > G.upgradePrice(g, b) + save).sort((a, b) => a.lv - b.lv || G.upgradePrice(g, a) - G.upgradePrice(g, b));
    if (ups[0] && (net > -4 || !careful)) { const s = BUILDINGS[ups[0].b].sports?.[0]; G.upgrade(g, ups[0].id, s && G.placesOf(g, s).used >= G.placesOf(g, s).of ? 'big' : 'fine'); }
    // hire whoever helps the people without a coach most; ask around for the strength that is missing
    const alone = g.athletes.filter((a) => a.coach === undefined), need = alone.length ? alone : g.athletes, w = (c: Game['pool'][0]) => need.reduce((n, a) => n + fitOf(G.seenCraft(c), eventOf(a.ev)), 0) / Math.max(1, need.length), best = [...g.pool].sort((a, b) => w(b) - w(a))[0];
    if (net > 2 && g.athletes.length && (pol === 'novice' ? !g.coaches.length : alone.length > (g.coaches.length ? 2 : 0))) {
      if (best && (w(best) > 2.6 || pol === 'novice')) G.hire(g, best.id);
      else if (!g.jobs.some((j) => j.k === 'coach')) { const ask = CRAFT.map((_, i) => ({ i, v: need.reduce((n, a) => n + craftOf(eventOf(a.ev))[i], 0) })).sort((a, b) => b.v - a.v)[0].i; const s: G.Spec = { k: 'coach', who: 'local', evs: [], days: 1, rep: 1, wait: 4, craft: ask }; if (g.money > G.jobCost(g, s) + 30) G.plan(g, s); }
    }
    if (g.t % 24 === 0) G.reassignAll(g);
  }
}
/** Learn what trust can buy, and spend fame while there is enough of it. */
function favours(g: Game, pol: Policy): void {
  const wide = pol === 'broad' || pol === 'academy' || pol === 'commercial'; for (const p of P.canLearn(g).sort((a, b) => +(b.way === (wide ? 'wide' : 'deep')) - +(a.way === (wide ? 'wide' : 'deep'))).slice(0, 1)) P.learn(g, p.id);
  if (g.t % 6 === 0 && pol !== 'novice' && G.placesLeft(g) <= 0 && G.monthsToGames(g) > 14 && g.trust > G.askCost(g, 'place') + 52 && g.money > 60) G.askMore(g, 'place');
  if (g.t % 4 || pol === 'novice') return; const by: P.Pay = g.trust > 88 && !P.canLearn(g).length ? 'trust' : 'fame', ok = (id: Parameters<typeof P.useWhy>[1]) => !P.useWhy(g, id, by) && (by === 'trust' || P.fameCost(g, id) < g.fame * 0.085) && g.uses < 3, left = G.monthsToGames(g), camp = P.campers(g).find((a) => a.skill > goldLevel(g.next) - 12 && a.skill < goldLevel(g.next) + 6), n = (s: SportId) => g.athletes.filter((a) => a.sport === s).length;
  if (ok('home')) P.callHome(g, P.roots(g)[0].ev, by); else if (ok('champion') && left > 8 && P.champions(g).some((x) => n(x) > 1)) P.invite(g, [...P.champions(g)].sort((a, b) => n(b) - n(a))[0], by); else if (left > 3 && left < 20 && camp && ok('camp')) P.sendAway(g, camp.id, by); else if (ok('school') && left > 20 && G.placesLeft(g) > 1) P.askSchool(g, P.schoolEvents(g)[0].id, by); else if (ok('visit')) P.visitLab(g, P.visits(g)[0].id, by); else if (ok('host') && g.money < 200) P.holdGala(g, P.halls(g)[0], by);
}
/** Somebody who sets every programme by hand and thinks a year ahead: tries the options and keeps the best that is not reckless. */
function hands(g: Game): void {
  const left = G.monthsToGames(g);
  for (const a of g.athletes) {
    if (a.team || a.inj) continue; a.led = undefined; if (g.t % 3 && a.bt && a.fat < 62) continue;
    if (left <= 4 && left > 0) { setBlock(a, 'race'); a.load = left <= 1 ? 1 : 2; a.comp = 1; continue; }
    let best = -99, pick: [typeof a.block, typeof a.load] = ['all', 2];
    for (const block of ['all', 'str', 'fit', 'tech'] as const) for (const load of [1, 2, 3, 4] as const) { const f = ahead(g, { ...a, block, load, bt: a.block === block ? a.bt : 0 }), v = f.up - f.risk * 6 - Math.max(0, f.fat - 45) * 0.03 - Math.max(0, 40 - f.mor) * 0.1; if (v > best) { best = v; pick = [block, load]; } }
    setBlock(a, pick[0]); a.load = pick[1]; a.comp = 1;
  }
}
/** A few trees next to the venue that has fewest. */
function green(g: Game): void { const b = g.buildings.filter((q) => BUILDINGS[q.b].sports && G.grounds(g, q) < 0.6)[0]; if (b) for (const [x, z] of G.around4(b)) { if (G.grounds(g, b) >= 0.6) break; G.paint(g, 'tree', x, z); } }
export type { SportId };
