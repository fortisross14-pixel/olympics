import { CRAFT, MIND, TACTICS, craftOf, fitOf, type Craft } from '../data/coaching';
import { SPORTS, eventOf, goldLevel, type SportId } from '../data/sports';
import type { Rng } from './rng';
import type { Athlete, Coach, Game } from './types';

/** Coaches have their own strengths and a limited number of places. Who works with whom is up to the player. */
export const coachOf = (g: Game, a: Athlete) => g.coaches.find((c) => c.id === a.coach);
export const placesTaken = (a: Athlete) => (a.team ? 3 : 1);
export const roomOf = (c: Coach) => c.room ?? 3 + c.q;
export const usedBy = (g: Game, c: Coach) => g.athletes.reduce((n, a) => n + (a.coach === c.id ? placesTaken(a) : 0), 0);
export const fit = (c: Coach, ev: string) => fitOf(c.sk, eventOf(ev));
/** The best teaching on campus for an event, 0 to 5. */
export const teaching = (g: Game, ev: string) => Math.max(0, ...g.coaches.map((c) => fit(c, ev)));
/** The same for a whole sport: its best-served event. */
export const teachingIn = (g: Game, s: SportId, evs: string[]) => Math.max(0, ...evs.filter((e) => eventOf(e).sport === s).map((e) => teaching(g, e)));
export function assign(g: Game, a: Athlete, id: number | null): string | null {
  if (id === null) { a.coach = undefined; return null; }
  const c = g.coaches.find((x) => x.id === id); if (!c) return 'No longer here';
  if (a.coach === id) return null;
  if (usedBy(g, c) + placesTaken(a) > roomOf(c)) return `${c.name} has no room`;
  a.coach = id; return null;
}
export const worth = (g: Game, a: Athlete) => Math.max(a.skill, a.pot) - goldLevel(g.next) - Math.max(0, g.next - a.born - SPORTS[a.sport].peak[1]) * 2;
/** Give everyone in the list the best coach with room, most promising first. Returns how many found one. */
export function assignBest(g: Game, list: Athlete[]): number {
  let n = 0;
  for (const a of [...list].sort((p, q) => worth(g, q) - worth(g, p))) {
    const c = g.coaches.filter((x) => usedBy(g, x) + placesTaken(a) <= roomOf(x)).sort((p, q) => fit(q, a.ev) - fit(p, a.ev))[0];
    if (c) { a.coach = c.id; n++; }
  }
  return n;
}
/** How much this coach would help the people we have, on average, as far as we know. */
export const bestMatch = (g: Game, sk: Craft) => [...g.athletes].map((a) => ({ a, v: fitOf(sk, eventOf(a.ev)) })).sort((p, q) => q.v - p.v);
/** Start over: everybody leaves their coach and the best matches are made first. */
export function reassignAll(g: Game): void { for (const a of g.athletes) a.coach = undefined; assignBest(g, g.athletes); }
/** One thing they are really good at, a second they know well, and little idea of the rest. */
export function craftFor(r: Rng, q: number, main = Math.floor(r() * CRAFT.length), second?: number): Craft {
  const sk = CRAFT.map(() => Math.max(1, q - 1 - Math.floor(r() * 3))) as Craft; let two = second ?? main; while (two === main) two = Math.floor(r() * CRAFT.length);
  sk[two] = q; sk[main] = Math.min(5, q + 1); return sk;
}
/** Someone who comes from a sport teaches what that sport needs. */
export function craftFrom(r: Rng, q: number, ev: string): Craft { const o = craftOf(eventOf(ev)).map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]); return craftFor(r, q, o[0][1], o[1][1]); }
/** What the coach adds to every month of training. */
export const coachEffect = (g: Game, a: Athlete) => { const c = coachOf(g, a); return c ? 0.68 + fit(c, a.ev) * 0.165 : 0.68; };
/** On the day: a good strategist in the corner, worth most where there is an opponent to read. */
export const corner = (g: Game, a: Athlete, ev: string) => { const c = coachOf(g, a); return c ? Math.max(0, c.sk[TACTICS] - 1.5) * craftOf(eventOf(ev))[TACTICS] * 0.011 : 0; };
/** How much faster nerve grows with someone who understands the head. */
export const calm = (g: Game, a: Athlete) => 1 + Math.max(0, (coachOf(g, a)?.sk[MIND] ?? 1) - 1) * 0.16;
