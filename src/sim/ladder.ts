import { CAMPAIGNS, sceneOf, type Scene } from '../data/scenes';

/** Which campaign levels are open. Two at first; every level won opens one more; the sixth and the last also ask for stars. */
export type Stars = Record<string, number>;
export const GATES: Record<number, number> = { 5: 7, 11: 15 };
/** The level that opens the next campaign once it is won. */
export const KEY = 5;
const at = (got: Stars, c: number, i: number) => got[CAMPAIGNS[c].stops[i].id] ?? 0;
export const starsOf = (got: Stars, c: number, before = 99) => CAMPAIGNS[c].stops.reduce((n, _, i) => n + (i < before ? at(got, c, i) : 0), 0);
export const wonOf = (got: Stars, c: number) => CAMPAIGNS[c].stops.filter((x) => got[x.id]).length;
/** A campaign opens when level 6 of every campaign before it is won. */
export const campOpen = (got: Stars, c: number) => CAMPAIGNS.slice(0, c).every((_, k) => at(got, k, KEY) > 0);
export type Lock = { k: 'camp' } | { k: 'wins'; n: number } | { k: 'stars'; have: number; of: number; gate: number };
/** What keeps a level shut, or null when it can be played. */
export function lockOf(got: Stars, c: number, i: number): Lock | null {
  if (!campOpen(got, c)) return { k: 'camp' }; if (at(got, c, i)) return null;
  for (const [g, of] of Object.entries(GATES)) if (i >= +g && !at(got, c, +g)) { const have = starsOf(got, c, +g); if (have < of && wonOf(got, c) >= +g - 1) return { k: 'stars', have, of, gate: +g }; }
  const n = i - 1 - wonOf(got, c); return n > 0 ? { k: 'wins', n } : null;
}
export const openLevels = (got: Stars): string[] => CAMPAIGNS.flatMap((x, c) => x.stops.filter((_, i) => !lockOf(got, c, i)).map((s) => s.id));
/** The level to look at first: the earliest open one that is not won yet, or else the one with fewest stars. */
export function nextUp(got: Stars, c: number): number {
  const l = CAMPAIGNS[c].stops, n = l.findIndex((s, i) => !got[s.id] && !lockOf(got, c, i)); if (n >= 0) return n;
  let best = 0; l.forEach((s, i) => { if (got[s.id] && got[s.id] < (got[l[best].id] ?? 0)) best = i; }); return best;
}
export function lockText(l: Lock, c: number, i: number): string {
  if (l.k === 'camp') { const need = CAMPAIGNS.slice(0, c).map((x) => x.name.replace('The ', 'the ')); return `Win level 6 of ${need.join(' and ')}`; }
  return l.k === 'wins' ? `Win ${l.n === 1 ? 'one more level' : `${l.n} more levels`} to open it` : i > l.gate ? `Open level ${l.gate + 1} first` : `${l.of} stars open it. You have ${l.have}.`;
}
/** What has just opened, in words. */
export function newsOf(was: Stars, now: Stars): string[] {
  const old = new Set(openLevels(was)), out: string[] = [];
  CAMPAIGNS.forEach((x, c) => { if (campOpen(now, c) && !campOpen(was, c)) out.push(`A new campaign is open: ${x.name}`); else { const l = x.stops.map((s, i) => ({ s, i })).filter(({ s, i }) => !lockOf(now, c, i) && !old.has(s.id)); for (const { s, i } of l) out.push(`Level ${i + 1} is open: ${(sceneOf(s.id) as Scene).name}`); } }); return out;
}
