import { SPORTS, type BuildingId, type SportId } from '../data/sports';
import type { Athlete, Deed, Game, MotionId } from './types';

/** What the committee's running decisions change, asked by the rest of the simulation. No other rules in here. */
const on = (g: Game, id: MotionId): Deed[] => g.board.on.filter((d) => d.id === id);
const total = (l: Deed[]) => l.reduce((n, d) => n + d.n, 0);
export const villageBeds = (g: Game) => total(on(g, 'rooms'));
/** Places borrowed from the town, minus those lent to it. */
export const townPlaces = (g: Game, home: BuildingId) => total(on(g, 'hall').filter((d) => SPORTS[d.s!].home === home)) - total(on(g, 'works').filter((d) => g.buildings.some((b) => b.id === d.b && b.b === home)));
/** Points of tiredness taken off, or put on by Sunday visitors. */
export const boardRest = (g: Game) => (on(g, 'masseur').length ? 10 : 0) - (on(g, 'sundays').length ? 6 : 0);
/** Faster learning: a guest coach for a sport, a champion for one youngster. */
export const boardGrowth = (g: Game, a: Athlete) => (on(g, 'guest').some((d) => d.s === (a.sport as SportId)) ? 0.15 : 0) + (on(g, 'heir').some((d) => d.o === a.id) ? 0.2 : 0);
/** Every month: what decisions cost, and what they bring in. */
export const boardMoney = (g: Game, t: number): { in: number; out: number } => g.board.on.reduce((q, d) => (d.until <= t ? q : d.per < 0 ? { ...q, in: q.in - d.per } : { ...q, out: q.out + d.per }), { in: 0, out: 0 });
export const boardCount = (g: Game, id: 'titles' | 'pledge', n = 1): void => { for (const d of on(g, id)) d.got += n; };
