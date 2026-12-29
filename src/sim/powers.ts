import { FLOOR, LEARN, POWERS, SECOND, power, type PowerId } from '../data/powers';
import { SPORTS, eventLabel, eventOf, eventsIn, goldLevel, type SportId } from '../data/sports';
import { ageOf, aheadGauge, boarders, beds, costScale, homeOf, makeAthlete, openSports, placesOf, resum, toast, trialEvents } from './athletes';
import { runMotion, takings } from './board';
import { starOf } from './bond';
import { aheadBy, canStudy, projects } from './game';
import { frozen } from './money';
import { inShort, placesLeft } from './pact';
import { clamp } from './rng';
import type { Athlete, Game, Rival } from './types';
import { R, decYear, natPower, rivalNow, yearOf } from './world';

/** New things to do. Learning one costs trust, using it costs fame, and both are missed elsewhere. */
export const can = (g: Game, id: PowerId) => g.powers.includes(id);
export const learnCost = (g: Game, id: PowerId) => { const p = power(id); return LEARN[p.tier] + (POWERS.some((q) => q.tier === p.tier && q.id !== id && can(g, q.id)) ? SECOND : 0); };
export function learnWhy(g: Game, id: PowerId): string | null {
  if (inShort(g)) return 'Not in this scenario'; if (can(g, id)) return 'Learnt'; const p = power(id); if (g.tier < p.tier) return `Opens at step ${p.tier}`;
  return g.trust < learnCost(g, id) + FLOOR ? `Needs a trust of ${learnCost(g, id) + FLOOR}` : null;
}
export function learn(g: Game, id: PowerId): string | null { const why = learnWhy(g, id); if (why) return why; g.trust -= learnCost(g, id); g.powers.push(id); toast(g, `From now on you can: ${power(id).name.toLowerCase()}.`, 'good', undefined, power(id).name); return null; }
export const canLearn = (g: Game) => POWERS.filter((p) => !learnWhy(g, p.id));
/** The better known you are, the more people expect; and each favour in the same four years costs more than the last. */
export const fameCost = (g: Game, id: PowerId) => Math.max(2, Math.round(power(id).fame * (Math.max(12, g.fame) / 50) ** 0.8 * 1.25 ** g.uses));
/** A favour can also be asked of people who trust you. It costs grant money later, because trust sets the grant. */
export type Pay = 'fame' | 'trust';
export const trustCost = (g: Game) => Math.round(11 * 1.25 ** g.uses);
const short = (g: Game, id: PowerId, by: Pay) => (by === 'trust' ? (g.trust < trustCost(g) + 45 ? `Needs a trust of ${trustCost(g) + 45}` : null) : g.fame < fameCost(g, id) + 1 ? `Needs ${fameCost(g, id) + 1} fame` : null);
export function useWhy(g: Game, id: PowerId, by: Pay = 'fame'): string | null {
  if (!can(g, id)) return 'Not learnt yet'; if (frozen(g)) return frozen(g); if (short(g, id, by)) return short(g, id, by);
  if (id === 'champion') return g.star && g.star.until > g.t ? `${g.star.name} is still here` : champions(g).length ? null : 'Nobody to train with yet';
  if (id === 'school') return placesLeft(g) <= 0 ? 'No free place' : schoolEvents(g).length ? null : 'No venue has room';
  if (id === 'camp') return campers(g).length ? null : 'Nobody would gain from it now';
  if (id === 'switch') return movers(g).length ? null : 'Nobody can change now';
  if (id === 'visit') return visits(g).length ? null : canStudy(g) ? 'Nothing to learn there now' : 'Needs a research office';
  if (id === 'host') return g.board.on.some((d) => d.id === 'host') ? 'A gala is being prepared' : halls(g).length ? null : 'No venue is good enough';
  if (id === 'home') return placesLeft(g) <= 0 ? 'No free place' : roots(g).length ? null : 'Nobody with roots here in your sports';
  return g.games && !g.games.meet ? (g.games.again ? 'Used at these Games' : null) : 'Only at the Games';
}
function pay(g: Game, id: PowerId, by: Pay): void { if (by === 'trust') g.trust = Math.max(10, g.trust - trustCost(g)); else g.fame = Math.max(1, g.fame - fameCost(g, id)); g.uses++; }
const solo = (g: Game) => g.athletes.filter((a) => !a.team), low = (s: string) => s.replace(/^([A-Z])(?=[a-z])/, (c) => c.toLowerCase());
const none = { cost: 0, per: 0, months: 0, n: 0, free: 1 as const };
/** Rivals of an event, best first, without anybody from here. */
const best = (g: Game, ev: string) => (g.rivals[ev] ?? []).map((q) => ({ q, v: rivalNow(q, eventOf(ev).sport, yearOf(g)) })).sort((a, b) => b.v - a.v);

// ---------- who or what a power can be used on ----------
export const champions = (g: Game): SportId[] => openSports(g).filter((s) => s !== 'football' && solo(g).some((a) => a.sport === s) && !starOf(g, s) && eventsIn(g.next).some((e) => e.sport === s && best(g, e.id).length));
/** Our sports with a training place to spare. */
const roomy = (g: Game) => new Set(openSports(g).filter((s) => { const p = placesOf(g, s); return p.used < p.of; }));
export const schoolEvents = (g: Game) => { const free = roomy(g); return trialEvents(g).filter((e) => free.has(e.sport)); };
export const campers = (g: Game) => solo(g).filter((a) => a.inj <= 0 && !a.partner && !(a.up && a.up > g.t) && a.skill < a.pot - 1.5).sort((a, b) => b.skill - a.skill);
export const visits = (g: Game) => (canStudy(g) ? projects(g).filter((m) => aheadBy(g, m) <= 6 && !g.ideas.includes(m.id) && !g.study.some((x) => x.id === m.id) && (!m.after || g.methods.includes(m.after)) && (!m.sports || m.sports.some((s) => openSports(g).includes(s)))).sort((a, b) => b.size - a.size) : []);
export const halls = (g: Game): SportId[] => openSports(g).filter((s) => s !== 'football' && (homeOf(g, s)?.lv ?? 0) >= 1);
export const gala = (g: Game, s: SportId): [number, number] => takings(g, { id: 'host', seat: 'money', ...none, cost: galaSize(g), s, b: homeOf(g, s)?.id });
const galaSize = (g: Game) => Math.round(28 * costScale(yearOf(g)));

/** Young enough to start again, and not in the middle of something. */
export const movers = (g: Game): Athlete[] => { const free = schoolEvents(g); return solo(g).filter((a) => a.inj <= 0 && !a.partner && ageOf(g, a) < 27 && moves(g, a, free).length > 0); };
const NOT: SportId[] = ['football', 'equestrian'];
export interface Move { ev: string; now: number; pot: number }
/** Where else this body would do well: the best event of every other sport, with today's level and the ceiling there. */
export function moves(g: Game, a: Athlete, free = schoolEvents(g)): Move[] {
  const o = new Map<SportId, Move>();
  for (const e of free) { if (e.sport === a.sport || NOT.includes(e.sport) || (e.sex !== 'X' && e.sex !== a.sex)) continue; const x = turned(a, e.id), m = o.get(e.sport); if (!m || x.pot > m.pot) o.set(e.sport, { ev: e.id, now: x.skill, pot: x.pot }); }
  return [...o.values()].sort((p, q) => q.pot - p.pot);
}
function turned(a: Athlete, ev: string): Athlete { const x: Athlete = { ...a, ab: [a.ab[0], a.ab[1], Math.max(16, a.ab[2] * 0.55)], cap: [...a.cap], sport: eventOf(ev).sport, ev }; resum(x); return x; }
function change(g: Game, a: Athlete, ev: string): void {
  const was = SPORTS[a.sport].name.toLowerCase(), x = turned(a, ev); Object.assign(a, { ab: x.ab, cap: x.cap, sport: x.sport, ev, second: undefined, coach: undefined, at: undefined, hold: undefined, partner: undefined, horse: undefined, legs: undefined, sty: undefined, diff: undefined, ms: [], qs: {}, tix: {}, inq: {}, sb: {}, block: 'tech', bt: 0, lever: SPORTS[x.sport].levers[0]?.id ?? '' });
  aheadGauge(g, a); resum(a); a.b0 = a.skill; a.nxt = a.skill + 4; a.due = undefined; a.story.push({ y: yearOf(g), t: `Changed from ${was} to ${SPORTS[a.sport].name.toLowerCase()}` }); toast(g, `${a.name} changes from ${was} to ${low(eventLabel(eventOf(ev), g.next))}.`, 'good', a.id);
}
/** Stars abroad with a grandparent from here: the best of each of our sports who is still young enough. */
export function roots(g: Game): Array<{ ev: string; q: Rival; v: number }> {
  const y = decYear(g), free = roomy(g), o: Array<{ ev: string; q: Rival; v: number }> = [];
  for (const s of openSports(g)) { if (NOT.includes(s) || s === 'rowing' || !free.has(s)) continue; const l = eventsIn(g.next).filter((e) => e.sport === s && e.sex !== 'X').flatMap((e) => best(g, e.id).slice(0, 4).filter(({ q, v }) => (q.seed + q.id) % 3 === 0 && y - q.born < SPORTS[s].peak[1] && v < goldLevel(g.next) + 4).map(({ q, v }) => ({ ev: e.id, q, v }))).sort((a, b) => b.v - a.v)[0]; if (l) o.push(l); }
  return o.sort((a, b) => b.v - a.v).slice(0, 4);
}

// ---------- using one ----------
export function invite(g: Game, s: SportId, by: Pay = 'fame'): string | null {
  const why = useWhy(g, 'champion', by) ?? (champions(g).includes(s) ? null : 'Nobody to train with yet'); if (why) return why;
  const q = eventsIn(g.next).filter((e) => e.sport === s).flatMap((e) => best(g, e.id).slice(0, 1)).sort((a, b) => b.v - a.v)[0].q; pay(g, 'champion', by);
  g.star = { sport: s, name: q.name, nat: q.nat, seed: q.seed, sex: q.sex, born: q.born, until: g.t + 6 }; toast(g, `${q.name} arrives and trains with your ${SPORTS[s].name.toLowerCase()} people for six months.`, 'good', undefined, 'A champion on campus'); return null;
}
export function askSchool(g: Game, ev: string, by: Pay = 'fame'): string | null { const why = useWhy(g, 'school', by) ?? (schoolEvents(g).some((e) => e.id === ev) ? null : 'No room for this sport'); if (why) return why; pay(g, 'school', by); runMotion(g, { id: 'school', seat: 'youth', ...none, ev, n: 3 }); return null; }
export function sendAway(g: Game, id: number, by: Pay = 'fame'): string | null { const a = campers(g).find((x) => x.id === id), why = useWhy(g, 'camp', by) ?? (a ? null : 'Cannot go now'); if (why) return why; pay(g, 'camp', by); runMotion(g, { id: 'camp', seat: 'sport', ...none, a: id, months: 2 }); toast(g, `${a!.name} leaves for the camp abroad.`, 'info', id); return null; }
export function changeSport(g: Game, id: number, ev: string, by: Pay = 'fame'): string | null { const a = movers(g).find((x) => x.id === id), why = useWhy(g, 'switch', by) ?? (a && moves(g, a).some((m) => m.ev === ev) ? null : 'Not possible now'); if (why) return why; pay(g, 'switch', by); change(g, a!, ev); return null; }
export function visitLab(g: Game, id: string, by: Pay = 'fame'): string | null { const m = visits(g).find((x) => x.id === id), why = useWhy(g, 'visit', by) ?? (m ? null : 'Nothing to learn there now'); if (why) return why; pay(g, 'visit', by); g.ideas.push(id); toast(g, `${m!.name}: research now costs half, and takes half as long.`, 'good'); return null; }
export function holdGala(g: Game, s: SportId, by: Pay = 'fame'): string | null { const why = useWhy(g, 'host', by) ?? (halls(g).includes(s) ? null : 'Not in this venue'); if (why) return why; pay(g, 'host', by); runMotion(g, { id: 'host', seat: 'money', ...none, cost: galaSize(g), s, b: homeOf(g, s)!.id, months: 8 }); toast(g, `The ${SPORTS[s].name.toLowerCase()} gala is announced. The coins come in eight months.`, 'good'); return null; }
export function callHome(g: Game, ev: string, by: Pay = 'fame'): string | null {
  const x = roots(g).find((r) => r.ev === ev), why = useWhy(g, 'home', by) ?? (x ? null : 'Not coming after all'); if (why) return why; pay(g, 'home', by);
  const e = eventOf(ev), { q, v } = x!, a = makeAthlete(g, R(g), { ...e, sex: q.sex }, { age: Math.max(16, decYear(g) - q.born), skill: v - 1, pot: v + 2.5 });
  Object.assign(a, { name: q.name, seed: q.seed, sex: q.sex, born: q.born, ev, fog: 0, wide: 1, far: beds(g) > boarders(g), nerve: 60, story: [{ y: yearOf(g), t: `Came home from ${q.nat}` }] }); if (q.g || q.s || q.b) a.story[0].t = 'Came home, already an Olympic medallist';
  g.rivals[ev] = g.rivals[ev].filter((r) => r !== q); if (g.nations[q.nat]) g.nations[q.nat].d = clamp(g.nations[q.nat].d - 1.5, -natPower(q.nat, yearOf(g)) * 0.45, 22); g.athletes.push(a); toast(g, `${a.name} comes home and competes for you.`, 'good', a.id, 'Welcome home'); return null;
}
/** A second try at an event that has just been lost: nothing of the first one counts. */
export function tryAgain(g: Game, by: Pay = 'fame'): string | null { const why = useWhy(g, 'again', by); if (why) return why; pay(g, 'again', by); g.games!.again = true; g.games!.live = undefined; return null; }
