import { SCENES, sceneOf, type Ask, type Grade, type Scene } from '../data/scenes';
import { eventOf, goldLevel } from '../data/sports';
import { addMark } from './marks';
import { beds, boarders, costScale, dayRating, homeOf, makeAthlete, makeCoach, pair, placesOf, recruits, toast, trialEvents } from './athletes';
import { assignBest, craftFrom } from './coaching';
import { ledger } from './money';
import { shuffle } from './rng';
import { makePact } from './pact';
import { BUILDINGS, standardLevel } from '../data/buildings';
import type { Game, SceneState } from './types';
import { R, newId, yearOf } from './world';

/** Challenges: setting them up, following them and grading them. Nothing here knows about screens. */
export const sceneNow = (g: Game): Scene | undefined => (g.sc ? sceneOf(g.sc.id) : undefined);
/** People, coaches and the agreement of a challenge, once its buildings stand. */
export function sceneCrew(g: Game, s: Scene): void {
  const r = R(g), top = goldLevel(g.next);
  if (s.sports) { g.pact = makePact({ k: 1, places: s.places, sports: s.max }, s.sports); if (s.desks !== undefined) g.pact.coaches = s.desks; const n = Math.max(1, Math.round(s.places / 6)); g.goal = { kind: 'medals', n, text: n === 1 ? 'Win a medal' : `Win ${n} medals` }; g.purse = Math.round(40 * costScale(s.from)); g.modals = g.modals.filter((m) => m.k !== 'cycle'); }
  g.coaches = s.coach.map((c) => { const x = makeCoach(g, r, 0); x.q = c.q; x.sk = craftFrom(r, c.q, c.ev); if (c.age) x.born = yearOf(g) - c.age; return x; });
  for (const h of s.crew) {
    const a = makeAthlete(g, r, eventOf(h.ev), { age: h.age, skill: top + h.now, pot: top + h.top }); a.trait = 'none'; a.far = h.far; a.mor = 72; a.since = g.t;
    if (h.waits) { g.wanted.push({ p: { a, fee: 0, pitch: 'Would join tomorrow.', deep: 2, day: a.skill, blur: 1 }, until: g.t + 12 }); continue; }
    g.athletes.push(a); if (homeOf(g, a.sport)) addMark(g, a, a.ev, dayRating(g, a) - 1.2, 'Trials', false); if (h.hurt) a.inj = h.hurt; if (g.from < 1949 && !s.quick && g.coaches[0]) a.coach = g.coaches[0].id;
  }
  if (s.fill) for (const x of s.sports ?? []) for (const p of recruits(g, shuffle(r, trialEvents(g, x).map((e) => e.id)).slice(0, s.fill.per), { who: 'country', days: 1, rep: 1, n: s.fill.per, lift: s.fill.lift })) { if (placesOf(g, x).used >= placesOf(g, x).of) break; p.a.since = g.t; p.a.led = true; p.a.far = p.a.far && boarders(g) < beds(g); g.athletes.push(p.a); addMark(g, p.a, p.a.ev, dayRating(g, p.a) - 1.5, 'Trials', false); }
  for (const a of g.athletes) if (a.sport === 'rowing' && !a.partner) { const b = g.athletes.find((x) => x !== a && x.ev === a.ev && !x.partner); if (b) { pair(a, b); a.g = b.g = 30; } }
  if (g.from >= 1949 || s.quick) assignBest(g, g.athletes);
  if (s.patron) g.deals.push({ id: newId(g), name: 'An old friend of sport', who: 'patron', monthly: s.patron, months: 40, need: { k: 'medal', n: 1 }, done: 0, until: g.t + 40, bonus: 10 });
}
type Mine = Array<NonNullable<Game['history'][0]['mine']>[0] & { y: number }>;
/** Age on the day; whoever won a medal is remembered after leaving. */
const ageAt = (g: Game, id: number, y: number) => { const a = g.athletes.find((x) => x.id === id) ?? g.legends.find((x) => x.id === id); return a ? Math.floor(y + 0.55 - a.born) : NaN; };
/** Place in the medal table: gold first, then silver, then bronze. */
export function rankIn(table: Record<string, [number, number, number]>, nat: string): number { const v = (m?: number[]) => (m ? m[0] * 1e4 + m[1] * 100 + m[2] : 0), me = v(table[nat]); return me ? 1 + Object.values(table).filter((m) => v(m) > me).length : 99; }
const mineOf = (g: Game, s: Scene, at?: number): Mine => g.history.filter((h) => h.y > s.from && h.y <= s.last && (!at || h.y === at)).flatMap((h) => (h.mine ?? []).map((o) => ({ ...o, y: h.y })));
/** How far a condition has come: what there is, and what it takes. */
export function sceneCount(g: Game, s: Scene, q: Ask): { got: number; of: number; ok: boolean } {
  const at = 'at' in q ? q.at : undefined, l = mineOf(g, s, at), H = g.history.filter((h) => h.y > s.from && h.y <= s.last && !h.off), won = l.filter((o) => o.place <= 3), start = (s.from - 1893) * 12, out = (got: number, of: number) => ({ got, of, ok: got >= of });
  if (q.k === 'medals') return out(l.filter((o) => o.place <= (q.gold ? 1 : 3) && (!q.evs || q.evs.includes(o.ev)) && (!q.sports || q.sports.includes(eventOf(o.ev).sport)) && (!q.sex || eventOf(o.ev).sex === q.sex) && (!q.young || o.ids.some((id) => ageAt(g, id, o.y) <= q.young!)) && (!q.old || o.ids.some((id) => ageAt(g, id, o.y) > q.old!))).length, q.n);
  if (q.k === 'same') { const c: Record<number, number> = {}; for (const o of l) if (o.place <= (q.gold ? 1 : 3) && (!q.sports || q.sports.includes(eventOf(o.ev).sport))) for (const id of o.ids) c[id] = (c[id] ?? 0) + 1; return out(Math.max(0, ...Object.values(c)), q.n); }
  if (q.k === 'ahead') return out(H.filter((h) => rankIn(h.table, g.nat) < rankIn(h.table, q.nat)).length, q.n);
  if (q.k === 'cash') return out(Math.max(0, Math.round(g.money)), q.n);
  if (q.k === 'noloan') return { got: g.loans > start ? 1 : 0, of: 0, ok: g.loans <= start };
  if (q.k === 'games') return out(H.filter((h) => h.mine?.some((o) => o.place <= 3)).length, q.n);
  if (q.k === 'spread') return out(new Set(won.filter((o) => (!q.gold || o.place === 1) && (!q.sports || q.sports.includes(eventOf(o.ev).sport))).map((o) => eventOf(o.ev).sport)).size, q.n);
  if (q.k === 'both') return out(new Set(won.filter((o) => !q.evs || q.evs.includes(o.ev)).map((o) => eventOf(o.ev).sex)).size, 2);
  if (q.k === 'table') return out(H.filter((h) => rankIn(h.table, g.nat) <= q.top).length, q.n);
  if (q.k === 'more') { const n = (h?: (typeof H)[0]) => h?.mine?.filter((o) => o.place <= 3).length ?? 0, last = H.find((h) => h.y === s.last); return out(last ? n(last) : 0, n(H[0]) + 1); }
  if (q.k === 'juniors') return out(g.sc!.young.length, q.n);
  if (q.k === 'finds') return out(g.methods.length - (g.sc!.know ?? 0), q.n);
  if (q.k === 'fresh') return out(new Set(g.buildings.filter((b) => BUILDINGS[b.b].group === 'venue' && b.lv >= standardLevel(s.last) && !(b.lv === 1 && b.wip)).map((b) => b.b)).size, q.n);
  if (q.k === 'income') return out(Math.max(0, Math.round(ledger(g).in.filter((x) => x[0] !== 'State grant').reduce((n, x) => n + x[1], 0))), q.n);
  if (q.k === 'events') return out(new Set(l.map((o) => o.ev)).size, q.n);
  return out(new Set(l.filter((o) => o.place <= 3 && o.ids.some((id) => g.sc?.young.includes(id))).flatMap((o) => o.ids)).size, q.n);
}
/** Can still change, so they only count at the end. */
const LATE: Ask['k'][] = ['cash', 'noloan', 'income', 'fresh'];
export interface SceneLine { grade: Grade; text: string; got: number; of: number; ok: boolean; /** only counts at the end */ late?: boolean }
export const sceneLines = (g: Game): SceneLine[] => { const s = sceneNow(g); return s ? s.goals.map((t) => ({ grade: t.grade, text: t.text, late: LATE.includes(t.ask.k) && !g.sc!.end, ...(g.sc!.end?.[t.grade - 1] ?? sceneCount(g, s, t.ask)) })) : []; };
/** The first condition wins the level and one star. Each of the other two is worth a star more, in any order. */
export const gradeOf = (l: SceneLine[], sure = false): 0 | Grade => (!l[0]?.ok || (sure && l[0].late) ? 0 : ((1 + [l[1], l[2]].filter((x) => x?.ok && !(sure && x.late)).length) as Grade));
/** Somebody joined: remember those who came as youngsters. */
export function sceneJoin(g: Game, a: { id: number; born: number }): void { if (g.sc && !g.sc.end && yearOf(g) - a.born <= 18.99) g.sc.young.push(a.id); }
/** After a Games: the challenge ends with the last one, or as soon as everything has been done. */
export function sceneGames(g: Game, y: number): void {
  const s = sceneNow(g); if (!s || g.sc!.end) return; const l = sceneLines(g), grade = gradeOf(l), done = grade === 3 && !(s.goals.some((t) => LATE.includes(t.ask.k)) && y < s.last);
  if (y < s.last && !done) { const safe = gradeOf(l, true); if (safe > (g.sc!.grade ?? 0)) { g.sc!.grade = safe; toast(g, `${safe} star${safe > 1 ? 's' : ''} safe in ${s.name}.`, 'good', undefined, 'The campaign'); } return; }
  g.sc!.end = l.map(({ got, of, ok }) => ({ got, of, ok })); g.sc!.grade = grade; g.sc!.y = y; g.modals.push({ k: 'scene' });
}
/** One honest sentence about what was missing. */
export function sceneWhy(g: Game): string {
  const s = sceneNow(g)!, l = mineOf(g, s), first = sceneLines(g)[0]; if (first.ok) { const n = sceneLines(g).find((x) => !x.ok); return n ? `One more star: ${n.text.replace(/^./, (c) => c.toLowerCase())}.` : 'Nothing left to prove here.'; }
  if (!l.length) return 'Nobody competed. Hold national championships and keep money for the trip.';
  if (l.some((o) => o.place <= 3)) return `Medals came, but not enough: ${first.got} of ${first.of}.`;
  const best = [...l].sort((a, b) => a.place - b.place)[0], sport = eventOf(best.ev).sport, home = g.buildings.find((b) => BUILDINGS[b.b].sports?.includes(sport));
  if (best.place <= 5) return `So close: ${best.n} finished ${best.place === 4 ? 'fourth' : best.place === 5 ? 'fifth' : `in place ${best.place}`}.`;
  if (g.athletes.some((a) => a.coach === undefined && !a.team)) return 'Not everybody had a coach. That costs more than anything else.';
  if (home && !home.fine && !home.big) return 'The training places stayed basic. Finer equipment helps everybody who trains there.';
  return 'Your people were not ready yet. Look for more potential at the trials, and start earlier.';
}
export const newState = (id: string): SceneState => ({ id, young: [], know: 0 });
export { SCENES };
