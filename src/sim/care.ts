import { BUILDINGS, upgradeCost } from '../data/buildings';
import { FAIR, TIERS, sizeOfPlan, soundOf, wears } from '../data/care';
import { SPORT_LIST } from '../data/sports';
import { costScale, homeOf, levelOf, toast } from './athletes';
import { frozen } from './money';
import { inShort } from './pact';
import type { Building, Game } from './types';
import { yearOf } from './world';

// ---------- wear and repairs ----------
const PACE = 0.36;
export function wearMonth(g: Game): void {
  const k = sizeOfPlan('care', g.plan.care).gain;
  for (const b of g.buildings) {
    if (!wears(b)) continue; const was = soundOf(b);
    // a full caretaker crew also puts right what others neglected
    b.cond = k ? Math.max(5, Math.round((was - PACE * k * (BUILDINGS[b.b].group === 'venue' ? 1.15 : 0.9)) * 100) / 100) : Math.min(100, was + 2);
    if (was >= FAIR && b.cond < FAIR) toast(g, `${BUILDINGS[b.b].name} needs repairs.`, 'info');
    else if (was >= 40 && b.cond < 40) toast(g, `${BUILDINGS[b.b].name} is falling apart. Everything inside works worse.`, 'bad');
  }
}
export const worn = (g: Game): Building[] => g.buildings.filter((b) => wears(b) && !b.wip && soundOf(b) < FAIR).sort((a, b) => soundOf(a) - soundOf(b));
/** Mending costs a share of what the building is worth. Waiting makes it dearer, never cheaper. */
export const mendCost = (g: Game, b: Building) => Math.max(2, Math.round(upgradeCost(b.b, b.lv) * ((100 - soundOf(b)) / 100) * 0.45 * (0.7 + 0.3 * costScale(yearOf(g))) * (g.tier >= 5 ? 0.5 : 1)));
export function mendWhy(g: Game, b: Building): string | null {
  if (frozen(g)) return frozen(g); if (b.wip) return 'Work in progress'; if (soundOf(b) > 96) return 'Nothing to repair';
  return g.money < mendCost(g, b) ? 'Not enough money' : null;
}
export function mend(g: Game, id: number): string | null { const b = g.buildings.find((x) => x.id === id)!, why = mendWhy(g, b); if (why) return why; g.money -= mendCost(g, b); b.cond = 100; return null; }
/** Everything that needs it, worst first, for as long as the money lasts. */
export function mendAll(g: Game): string | null { const l = worn(g); if (!l.length) return 'Nothing to repair'; let n = 0; for (const b of l) if (!mend(g, b.id)) n++; return n ? null : mendWhy(g, l[0]); }

// ---------- what the institution has become ----------
export interface Step { t: string; have: number; of: number; ok: boolean }
/** `all` is needed; of `any` one is enough: go deep or go wide. */
export interface Climb { all: Step[]; any: Step[] }
const step = (t: string, have: number, of: number): Step => ({ t, have: Math.min(have, of), of, ok: have >= of });
export function medalsEver(g: Game): { all: number; gold: number; best: number; bestGold: number; top: number; went: number } {
  const o = { all: 0, gold: 0, best: 0, bestGold: 0, top: 0, went: 0 }, per: Record<string, [number, number]> = {};
  for (const h of g.history) { if (h.off) continue; o.went++; const m = h.table[g.nat] ?? [0, 0, 0], n = m[0] + m[1] + m[2]; o.all += n; o.gold += m[0]; o.top = Math.max(o.top, n); }
  for (const a of [...g.legends, ...g.athletes]) { const q = (per[a.sport] ??= [0, 0]); q[0] += a.medals[0] + a.medals[1] + a.medals[2]; q[1] += a.medals[0]; }
  for (const q of Object.values(per)) { o.best = Math.max(o.best, q[0]); o.bestGold = Math.max(o.bestGold, q[1]); }
  return o;
}
/** What it takes to rise from the present step to the next one. */
export function climb(g: Game): Climb | null {
  const M = medalsEver(g), wide = SPORT_LIST.filter((d) => homeOf(g, d.id)).length, tall = g.buildings.reduce((n, b) => (BUILDINGS[b.b].group === 'venue' ? Math.max(n, b.lv) : n), 0);
  if (g.tier === 1) return { all: [step('Go to the Games', M.went, 1)], any: [step('Win a medal', M.all, 1), step('Have venues for three sports', wide, 3)] };
  if (g.tier === 2) return { all: [step('Medals won', M.all, 8), step('Residence', levelOf(g, 'dorm') ? 1 : 0, 1)], any: [step('Medals in one sport', M.best, 6), step('Venues for sports', wide, 6)] };
  if (g.tier === 3) return { all: [step('Medals won', M.all, 25), step('Gold medals', M.gold, 6), step('Level of your best venue', tall, 3)], any: [step('Golds in one sport', M.bestGold, 5), step('Venues for sports', wide, 9)] };
  if (g.tier === 4) return { all: [step('Medals won', M.all, 100), step('Gold medals', M.gold, 35), step('Level of your best venue', tall, 4)], any: [step('Golds in one sport', M.bestGold, 15), step('Medals at one Games', M.top, 14)] };
  return null;
}
export const canRise = (g: Game) => { const c = climb(g); return !!c && c.all.every((s) => s.ok) && c.any.some((s) => s.ok); };
/** A step up never comes undone, and what it brings is there the same day. */
export function rise(g: Game): void {
  g.tier++; const p = g.pact;
  if (g.tier === 2) p.places++; if (g.tier === 3) p.max++; if (g.tier === 4) p.coaches++; if (g.tier === 5) p.places += 2;
}
export function tierMonth(g: Game): void {
  if (inShort(g) || g.tier >= TIERS.length || !canRise(g)) return;
  rise(g); g.fame += 1 + g.tier; g.modals.push({ k: 'tier', n: g.tier });
  toast(g, TIERS[g.tier - 1].line, 'good', undefined, TIERS[g.tier - 1].name);
}
/** Older games find their step from what they have already done, without a parade for each. */
export function settle(g: Game): void { for (let i = 0; i < 4 && canRise(g); i++) rise(g); }
