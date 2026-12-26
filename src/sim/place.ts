import { BUILDINGS } from '../data/buildings';
import { SPORTS, eventOf, type BuildingId } from '../data/sports';
import { BLOCKS, type BlockId } from '../data/training';
import { ENDURE, advise, ahead, choose, homeFor, trackOf } from './athletes';
import type { Athlete, Building, Game, Load } from './types';

/** Training is decided by where an athlete is put: each place on campus is good for some kinds of work. */
const QUIET: BuildingId[] = ['dorm', 'garden', 'canteen', 'clinic', 'fountain', 'pond', 'hq'];
const hallOf = (g: Game): Building | undefined => g.buildings.filter((b) => b.b === 'gym' && b.lv > 0).sort((p, q) => q.lv - p.lv)[0];
/** What an athlete can work on at a building. Empty: nothing for them there. */
export function worksAt(g: Game, a: Athlete, b: Building): BlockId[] {
  if (b.lv < 1) return []; const own = BUILDINGS[b.b].sports?.includes(a.sport), out: BlockId[] = [];
  if (a.team) return []; if (own) { out.push('tech', 'all'); if (ENDURE.includes(a.sport) || !trackOf(g)) out.push('fit'); }
  if (b.b === 'gym') out.push('str'); else if (b.b === 'track' && !out.includes('fit')) out.push('fit'); if (own && b.b !== 'gym' && !hallOf(g)) out.push('str');
  if (QUIET.includes(b.b) && (b.b !== 'hq' || !g.buildings.some((q) => q.b === 'dorm' && q.lv > 0))) out.push('rest'); return out;
}
/** Where the present plan takes them. */
export function whereOf(g: Game, a: Athlete): Building | undefined {
  const own = homeFor(g, a); if (a.team) return own; if (a.block === 'str') return hallOf(g) ?? own; if (a.block === 'fit' && !ENDURE.includes(a.sport)) return trackOf(g) ?? own;
  if (a.block === 'rest') return QUIET.map((id) => g.buildings.find((b) => b.b === id && b.lv > 0)).find(Boolean) ?? own; return own;
}
export const hereNow = (g: Game, b: Building): Athlete[] => g.athletes.filter((a) => a.block !== 'rest' && a.inj <= 0 && whereOf(g, a)?.id === b.id);
/** The same for the whole campus at once: how many train in each building. */
export function crowd(g: Game): Map<number, number> { const m = new Map<number, number>(); for (const a of g.athletes) if (a.block !== 'rest' && a.inj <= 0) { const w = whereOf(g, a); if (w) m.set(w.id, (m.get(w.id) ?? 0) + 1); } return m; }
/** Why nobody can be put here, in a few words. */
export function dropWhy(g: Game, a: Athlete, b: Building): string | null {
  if (a.team) return 'The team trains on its pitch'; if (g.auto[a.sport]) return `The coaches run ${SPORTS[a.sport].name.toLowerCase()}`; if (b.lv < 1) return 'Not open yet'; if (worksAt(g, a, b).length) return null;
  if (BUILDINGS[b.b].joins) return BUILDINGS[b.b].helps?.(eventOf(a.ev)) ? 'Used by itself: put them in the main venue' : 'Not for this event';
  const s = BUILDINGS[b.b].sports; return s ? `Only for ${s.map((x) => SPORTS[x].name.toLowerCase()).join(' and ')}` : 'No training here';
}
export interface Work { id: BlockId; name: string; color: string; up: number; /** 0 to 3, against the best thing they could do anywhere */ arrows: 0 | 1 | 2 | 3 }
/** Four months of every kind of work side by side, so that places can be compared. */
export function worksFor(g: Game, a: Athlete): Record<BlockId, Work> {
  const P = a.hold ?? a, load = (P.block === 'rest' ? 2 : P.load) as Load, base: Athlete = { ...a, block: P.block, bt: P.bt, load }, l = BLOCKS.map((b) => ({ b, up: b.id === 'rest' ? 0 : ahead(g, { ...base, block: b.id, bt: P.block === b.id ? P.bt : 0 }).up })), four = l.filter((x) => x.b.id !== 'rest' && x.b.id !== 'race').map((x) => x.up), top = Math.max(...four), low = Math.min(...four);
  return Object.fromEntries(l.map(({ b, up }) => [b.id, { id: b.id, name: b.name, color: b.color, up, arrows: b.id === 'rest' || up <= 0.02 ? 0 : top - low < 0.04 || up >= top - (top - low) * 0.12 ? 3 : up >= top - (top - low) * 0.6 ? 2 : 1 }])) as Record<BlockId, Work>;
}
/** The best thing to do at a building: the present work if it is done there, or what brings most. */
export function bestAt(g: Game, a: Athlete, b: Building, w = worksFor(g, a)): BlockId | null {
  const l = worksAt(g, a, b); if (!l.length) return null; const now = (a.hold ?? a).block; if (l.includes(now)) return now; return [...l].sort((p, q) => w[q].up - w[p].up)[0];
}
export function drop(g: Game, a: Athlete, b: Building): string | null {
  const why = dropWhy(g, a, b); if (why) return why; const w = bestAt(g, a, b)!; choose(a, { block: w }); if (BUILDINGS[b.b].sports?.includes(a.sport)) a.at = b.id; if (!g.tips.includes('train')) g.tips.push('train'); return null;
}
/** Whether somebody would do better somewhere else: the hint on the bubble above their head. */
export const better = (g: Game, a: Athlete): BlockId | null => { if (a.team || g.auto[a.sport] || a.led || a.hold) return null; const t = advise(g, a); return t.block !== a.block ? t.block : null; };
