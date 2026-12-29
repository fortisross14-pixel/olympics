import { BUILDINGS } from '../data/buildings';
import { country } from '../data/countries';
import { sceneOf } from '../data/scenes';
import { SPORT_LIST, eventsIn, type SportId } from '../data/sports';
import { costScale, homeOf } from './athletes';
import { clamp } from './rng';
import type { Game, Goal, Offer, Pact } from './types';
import { yearOf } from './world';

/** The agreement with the Olympic committee: how many athletes, in which sports, for which target. Signed anew every four years. */
const along = (l: Array<[number, number]>, y: number) => { let i = 0; while (i < l.length - 2 && l[i + 1][0] <= y) i++; const [a, b] = [l[i], l[i + 1]]; return Math.round(a[1] + clamp((y - a[0]) / (b[0] - a[0]), 0, 1) * (b[1] - a[1])); };
/** The most the committee would ever pay for in a year, and what even a disappointing programme gets. */
const MOST: Array<[number, number]> = [[1896, 3], [1900, 6], [1904, 8], [1908, 11], [1912, 14], [1920, 18], [1936, 26], [1948, 28], [1960, 36], [1980, 44], [2000, 52], [2020, 58]];
const LEAST: Array<[number, number]> = [[1896, 3], [1900, 3], [1908, 5], [1924, 8], [1948, 11], [1980, 17], [2000, 22], [2020, 26]];
export const mostPlaces = (y: number) => along(MOST, y);
export const leastPlaces = (y: number) => along(LEAST, y);
export const sportsFor = (places: number) => 1 + Math.ceil(places * 0.3);
export const deskCount = (places: number) => 1 + Math.ceil(places / 4);
export const peopleOf = (g: Game) => g.athletes.reduce((n, a) => n + (a.team ? 0 : 1), 0);
export const agreed = (g: Game, s: SportId) => g.pact.sports.includes(s);
/** In a short scenario the limits are part of the puzzle: no agreements and no meetings until it is over. */
export const inShort = (g: Game) => !!g.sc && !g.sc.end && !!sceneOf(g.sc.id)?.quick;
export const deskWhy = (g: Game) => (inShort(g) ? (g.pact.coaches ? `This scenario allows ${g.pact.coaches} coaches` : 'No coaches in this scenario') : `The agreement pays for ${g.pact.coaches} coaches`);
export const placesLeft = (g: Game) => g.pact.places - peopleOf(g);

/** Sports that can be written into an agreement for the Games of `next`: on the programme, and somebody knows how to build the venue. */
export const pactSports = (g: Game): SportId[] => {
  const on = new Set(eventsIn(g.next).map((e) => e.sport)), love = country(g.nat).love;
  return SPORT_LIST.filter((d) => on.has(d.id) && BUILDINGS[d.home].from <= yearOf(g) + 1).sort((a, b) => score(b.id) - score(a.id)).map((d) => d.id);
  function score(s: SportId) { return g.athletes.filter((a) => a.sport === s).length * 100 + (homeOf(g, s) ? 50 : 0) + (love[s] ?? 0) + (s === 'athletics' ? 3 : 0); }
};
/** What the committee thinks we deserve, line by line. */
export function reckon(g: Game, next: number): { places: number; lines: Array<[string, number]> } {
  const h = g.history.at(-1), was = g.pact.places, lines: Array<[string, number]> = [];
  if (!g.history.length || !was) return { places: Math.max(was, leastPlaces(next)), lines: [] };
  lines.push(['Last agreement', was]); let n = was;
  const add = (t: string, v: number) => { if (v) { lines.push([t, v]); n += v; } };
  if (h && !h.off) {
    const m = h.table[g.nat] ?? [0, 0, 0], all = m[0] + m[1] + m[2];
    if (g.pact.met !== undefined) add(g.pact.met ? 'You met the target' : 'You missed the target', (g.pact.met ? [1, 2, 3] : [-1, -2, -3])[g.pact.k]);
    add(all === 1 ? 'A medal' : `${all} medals`, Math.min(2, Math.ceil(all / 6)));
  }
  const top = g.sc && !g.sc.end ? sceneOf(g.sc.id)?.most : undefined, lo = Math.min(top ?? 99, leastPlaces(next)), hi = Math.min(top ?? 99, mostPlaces(next) + (g.tier >= 5 ? 3 : g.tier >= 2 ? 1 : 0)); if (n < lo) add('What every nation gets now', lo - n); if (n > hi) add('What the budget allows', hi - n);
  return { places: n, lines };
}
/** Three agreements to choose from: a careful one, a fair one and a bold one. `goal` turns an ambition into a target. */
export function offersFor(g: Game, next: number, goal: (k: 0 | 1 | 2) => Goal): { offers: Offer[]; lines: Array<[string, number]> } {
  const { places: N, lines } = reckon(g, next), step = Math.max(1, Math.round(N * 0.18)), s = costScale(next), sc = g.sc && !g.sc.end ? sceneOf(g.sc.id) : undefined, max = Math.min(pactSports(g).length, sc?.most ? sc.max : 99);
  return { lines, offers: ([0, 1, 2] as const).map((k) => { const places = Math.max(2, N + (k - 1) * step); return { k, places, sports: clamp(sportsFor(N) + (g.tier >= 3 ? 1 : 0) + (k === 0 ? -1 : k === 2 && N > 4 ? 1 : 0), 1, max), goal: goal(k), cash: k === 2 ? Math.round(35 * s) : 0, prize: Math.round([20, 40, 65][k] * s) }; }) };
}
/** Trust grows quickly from the bottom and slowly near the top: it is there to be used. */
export const earn = (g: Game, x: number): void => { g.trust = clamp(g.trust + (x > 0 ? x * clamp((114 - g.trust) / 66, 0.12, 1) : x), 10, 100); };
/** What one result is worth to the committee. Three athletes and a gold is a wonder; sixty athletes and a gold is what they paid for. */
export const awe = (g: Game) => 1 / (1 + Math.max(0, Math.max(g.pact.places, eventsIn(g.next).length * 0.5) - 12) / 10);
export const TRUST = { met: [8, 14, 20], miss: [-6, -11, -16] } as const;
export const makePact = (o: Pick<Offer, 'k' | 'places' | 'sports'>, sports: SportId[]): Pact => ({ k: o.k, places: o.places, max: o.sports, sports: [...sports], coaches: deskCount(o.places), asked: [] });
/** The committee can be talked into more, up to three times each in four years. Every favour costs more trust than the last. */
export const askCost = (g: Game, k: 'place' | 'sport') => [6, 13, 22][g.pact.asked.filter((x) => x === k).length] ?? 99;
export function askWhy(g: Game, k: 'place' | 'sport'): string | null {
  if (inShort(g)) return 'Fixed in this scenario';
  if (g.pact.asked.filter((x) => x === k).length >= 3) return 'They will not listen again this time';
  if (g.trust < askCost(g, k) + 30) return `Needs a trust of ${askCost(g, k) + 30}`;
  if (k === 'sport' && pactSports(g).length <= g.pact.max) return 'There is no other sport';
  return null;
}
export const extraPlaces = (g: Game) => Math.max(1, Math.round(g.pact.places * 0.1));
export function askMore(g: Game, k: 'place' | 'sport'): string | null {
  const why = askWhy(g, k); if (why) return why;
  g.trust = clamp(g.trust - askCost(g, k), 10, 100); g.pact.asked.push(k);
  if (k === 'place') { g.pact.places += extraPlaces(g); g.pact.coaches = Math.max(g.pact.coaches, deskCount(g.pact.places)); } else g.pact.max++;
  return null;
}
/** A free sport in the agreement can be filled in at any time. */
export function addSport(g: Game, s: SportId): string | null {
  if (agreed(g, s)) return null; if (g.pact.sports.length >= g.pact.max) return `The agreement covers ${g.pact.max} sports`; if (!pactSports(g).includes(s)) return 'Not possible yet';
  g.pact.sports.push(s); return null;
}
