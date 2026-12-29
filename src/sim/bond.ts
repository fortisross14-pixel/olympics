import { FIRST, MOST_TALENTS, NEXT, TALENTS, type TalentId } from '../data/powers';
import { SPORTS, eventOf, eventsIn, type SportId } from '../data/sports';
import { BLOCKS, type BlockId } from '../data/training';
import { ENDURE, roster, toast, trackOf } from './athletes';
import { clamp, shuffle } from './rng';
import type { Athlete, Game } from './types';
import { R, decYear } from './world';

/** Who trains beside whom. The same work in the same place makes two people partners, and what that is worth depends on both. */
export const has = (a: Athlete, t: TalentId) => !!a.tal?.includes(t);
const hall = (g: Game) => g.buildings.some((b) => b.b === 'gym' && b.lv > 0);
/** Could these two be partners? Strength and running are shared by all sports; the rest is done among your own. */
function together(g: Game, a: Athlete, p: Athlete, where: () => Map<number, number> | null): boolean {
  if (p.id === a.id || p.team || p.inj > 0 || p.block !== a.block) return false;
  if (a.block === 'str' && hall(g)) return true;
  if (a.block === 'fit' && trackOf(g) && !ENDURE.includes(a.sport) && !ENDURE.includes(p.sport)) return true;
  if (a.sport !== p.sport) return a.block === 'fit' && [a, p].some((x) => x.sport === 'athletics') && [a, p].some((x) => !ENDURE.includes(x.sport)); // the runners own the track
  // one venue of the kind is the usual case and needs no counting of places
  const w = where(); return !w || w.get(a.id) === w.get(p.id);
}
export type Side = 'chase' | 'far' | 'even' | 'lead' | 'alone' | 'star';
export interface Bond { /** faster learning: 0.1 is 10% */ k: number; side?: Side; who?: Athlete; /** how many do the same there */ n: number }
const level = (a: Athlete, on: number) => (on < 0 ? a.skill : a.ab[on]);
/** The visiting champion for a sport, if one is here. */
export const starOf = (g: Game, s: SportId) => (g.star && g.star.sport === s && g.star.until > g.t ? g.star : undefined);
export function bond(g: Game, a: Athlete): Bond {
  if (a.team || a.block === 'rest' || a.block === 'race') return { k: 0, n: 0 };
  let map: Map<number, number> | null = null; const on = BLOCKS.find((b) => b.id === a.block)!.on, me = level(a, on), home = SPORTS[a.sport].home, halls = g.buildings.filter((b) => b.b === home && b.lv > 0).length, l = halls ? g.athletes.filter((p) => together(g, a, p, () => (halls < 2 ? null : (map ??= roster(g, home))))) : [], n = l.length, S = a.block !== 'str' && !(a.block === 'fit' && !ENDURE.includes(a.sport)) ? starOf(g, a.sport) : undefined;
  let b: Bond = { k: 0, n };
  for (const p of l) {
    // the best partner is clearly better, but still within reach
    const d = level(p, on) - me, side: Side = d > 18 ? 'far' : d > 3 ? 'chase' : d >= -3 ? 'even' : 'lead';
    const k = (side === 'chase' ? 0.2 + Math.min(9, d - 3) * 0.016 : side === 'even' ? 0.14 : side === 'far' ? 0.08 : 0.03) + (has(p, 'mate') ? 0.12 : 0); if (k > b.k) b = { k, side, who: p, n };
  }
  // a bit of everything leaves less time side by side
  if (a.block === 'all') b.k *= 0.5;
  // too many around one better athlete, and nobody really trains with them
  if (n > 2) b.k *= Math.max(0.4, 2.4 / n);
  if (S) b = { k: Math.max(b.k, 0.34), side: 'star', n }; else if (!n && has(a, 'lone')) b = { k: 0.26, side: 'alone', n }; else if (n && has(a, 'lone')) b.k *= 0.4;
  return b;
}
/** The same, if they worked on something else. */
export const bondOn = (g: Game, a: Athlete, block: BlockId): Bond => bond(g, a.block === block ? a : { ...a, block });

// ---------- breakthroughs ----------
/** Talents that would mean something for this person. */
export function fits(g: Game, a: Athlete): TalentId[] {
  const old = decYear(g) - a.born > SPORTS[a.sport].peak[1], more = eventsIn(g.next).filter((e) => e.sport === a.sport && (e.sex === 'X' || e.sex === a.sex) && eventOf(e.id).fam === eventOf(a.ev).fam).length > 1 && !['tennis', 'rowing', 'equestrian', 'football'].includes(a.sport);
  return TALENTS.map((t) => t.id).filter((t) => !has(a, t) && (t !== 'mate' || !has(a, 'lone')) && (t !== 'lone' || !has(a, 'mate')) && (t !== 'iron' || !old) && (t !== 'cool' || a.nerve < 62) && (t !== 'both' || more));
}
/** Every few points gained by training, something changes for good. */
export function breakthrough(g: Game, a: Athlete): void {
  if (a.team) return; a.nxt ??= a.skill + FIRST; if (a.skill < a.nxt || a.due || (a.tal?.length ?? 0) >= MOST_TALENTS) return;
  const two = shuffle(R(g), fits(g, a)).slice(0, 2); if (two.length < 2) return; a.nxt = a.skill + NEXT; a.due = [two[0], two[1]];
  if (g.auto[a.sport]) grow(g, a, a.due[a.seed % 2]); else toast(g, `${a.name} has a breakthrough. Choose a talent.`, 'good', a.id, 'Breakthrough');
}
export function grow(_g: Game, a: Athlete, t: TalentId): string | null { if (!a.due?.includes(t)) return 'Not on offer'; a.tal = [...(a.tal ?? []), t]; a.due = undefined; a.mor = clamp(a.mor + 6, 0, 100); return null; }
/** When the coaches take over a sport, they also decide what was left open. */
export const tidy = (g: Game): void => { for (const a of g.athletes) if (a.due && g.auto[a.sport]) grow(g, a, a.due[a.seed % 2]); };
