import { GRADE, SCENES, sceneOf, type Ask, type Grade, type Scene } from '../data/scenes';
import { eventOf, goldLevel } from '../data/sports';
import { addMark } from './marks';
import { dayRating, homeOf, makeAthlete, makeCoach } from './athletes';
import { craftFrom } from './coaching';
import { makePact } from './pact';
import { BUILDINGS } from '../data/buildings';
import type { Game, SceneState } from './types';
import { R, newId, yearOf } from './world';

/** Challenges: setting them up, following them and grading them. Nothing here knows about screens. */
export const sceneNow = (g: Game): Scene | undefined => (g.sc ? sceneOf(g.sc.id) : undefined);
/** People, coaches and the agreement of a challenge, once its buildings stand. */
export function sceneCrew(g: Game, s: Scene): void {
  const r = R(g), top = goldLevel(g.next);
  g.coaches = s.coach.map((c) => { const x = makeCoach(g, r, 0); x.q = c.q; x.sk = craftFrom(r, c.q, c.ev); return x; });
  for (const h of s.crew) {
    const a = makeAthlete(g, r, eventOf(h.ev), { age: h.age, skill: top + h.now, pot: top + h.top }); a.trait = 'none'; a.far = h.far; a.mor = 72; a.since = g.t;
    if (h.waits) { g.wanted.push({ p: { a, fee: 0, pitch: 'Would join tomorrow.', deep: 2, day: a.skill, blur: 1 }, until: g.t + 12 }); continue; }
    g.athletes.push(a); if (homeOf(g, a.sport)) addMark(g, a, a.ev, dayRating(g, a) - 1.2, 'Trials', false); if (g.coaches[0]) a.coach = g.coaches[0].id;
  }
  if (s.patron) g.deals.push({ id: newId(g), name: 'An old friend of sport', who: 'patron', monthly: s.patron, months: 40, need: { k: 'medal', n: 1 }, done: 0, until: g.t + 40, bonus: 10 });
  if (s.sports) { g.pact = makePact({ k: 1, places: s.places, sports: s.max }, s.sports); g.goal = { kind: 'medals', n: 1, text: 'Win a medal' }; g.purse = 40; g.modals = g.modals.filter((m) => m.k !== 'cycle'); }
}
type Mine = NonNullable<Game['history'][0]['mine']>;
const mineOf = (g: Game, s: Scene): Mine => g.history.filter((h) => h.y > s.from && h.y <= s.last).flatMap((h) => h.mine ?? []);
/** How far a condition has come: what there is, and what it takes. */
export function sceneCount(g: Game, s: Scene, q: Ask): { got: number; of: number; ok: boolean } {
  const l = mineOf(g, s), out = (got: number, of: number) => ({ got, of, ok: got >= of });
  if (q.k === 'medals') return out(l.filter((o) => o.place <= (q.gold ? 1 : 3) && (!q.sports || q.sports.includes(eventOf(o.ev).sport))).length, q.n);
  if (q.k === 'cash') return out(Math.max(0, Math.round(g.money)), q.n);
  if (q.k === 'noloan') return { got: g.loans > (s.from - 1893) * 12 ? 1 : 0, of: 0, ok: g.loans <= (s.from - 1893) * 12 };
  if (q.k === 'events') return out(new Set(l.map((o) => o.ev)).size, q.n);
  return out(new Set(l.filter((o) => o.place <= 3 && o.ids.some((id) => g.sc?.young.includes(id))).flatMap((o) => o.ids)).size, q.n);
}
export interface SceneLine { grade: Grade; text: string; got: number; of: number; ok: boolean; /** only counts at the end */ late?: boolean }
export const sceneLines = (g: Game): SceneLine[] => { const s = sceneNow(g); return s ? s.goals.map((t) => ({ grade: t.grade, text: t.text, late: t.ask.k === 'cash' && !g.sc!.end, ...(g.sc!.end?.[t.grade - 1] ?? sceneCount(g, s, t.ask)) })) : []; };
/** Bronze is the first condition, silver needs the second as well, gold all three. */
export const gradeOf = (l: SceneLine[]): 0 | Grade => (!l[0]?.ok ? 0 : !l[1]?.ok ? 1 : !l[2]?.ok ? 2 : 3);
/** Somebody joined: remember those who came as youngsters. */
export function sceneJoin(g: Game, a: { id: number; born: number }): void { if (g.sc && !g.sc.end && yearOf(g) - a.born <= 18.99) g.sc.young.push(a.id); }
/** After a Games: the challenge ends with the last one, or as soon as everything has been done. */
export function sceneGames(g: Game, y: number): void {
  const s = sceneNow(g); if (!s || g.sc!.end) return; const l = sceneLines(g), grade = gradeOf(l); if (y < s.last && grade < 3) return;
  g.sc!.end = l.map(({ got, of, ok }) => ({ got, of, ok })); g.sc!.grade = grade; g.sc!.y = y; g.modals.push({ k: 'scene' });
}
/** One honest sentence about what was missing. */
export function sceneWhy(g: Game): string {
  const s = sceneNow(g)!, l = mineOf(g, s), first = sceneLines(g)[0]; if (first.ok) { const n = sceneLines(g).find((x) => !x.ok); return n ? `Missing for ${GRADE[n.grade].toLowerCase()}: ${n.text.replace(/^./, (c) => c.toLowerCase())}.` : 'Nothing left to prove here.'; }
  if (!l.length) return 'Nobody competed. Hold national championships and keep money for the trip.';
  const best = [...l].sort((a, b) => a.place - b.place)[0], sport = eventOf(best.ev).sport, home = g.buildings.find((b) => BUILDINGS[b.b].sports?.includes(sport));
  if (best.place <= 5) return `So close: ${best.n} finished ${best.place === 4 ? 'fourth' : best.place === 5 ? 'fifth' : `in place ${best.place}`}.`;
  if (g.athletes.some((a) => a.coach === undefined && !a.team)) return 'Not everybody had a coach. That costs more than anything else.';
  if (home && !home.fine && !home.big) return 'The training places stayed basic. Finer equipment helps everybody who trains there.';
  return 'Your people were not ready yet. Look for more potential at the trials, and start earlier.';
}
export const newState = (id: string): SceneState => ({ id, young: [] });
export { SCENES };
