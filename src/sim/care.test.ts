import { expect, test } from 'vitest';
import { sceneOf } from '../data/scenes';
import { giftsFor } from '../data/gifts';
import { fundOf, quality } from './athletes';
import * as G from './game';
import { readSave } from './valid';
import type { Game } from './types';

const fresh = (o?: Parameters<typeof G.newGame>[3]) => { const g = G.newGame('ITA', 5, giftsFor('ITA'), o); g.modals = []; return g; };
const years = (g: Game, n: number) => { for (let i = 0; i < n * 12; i++) G.wearMonth(g); };

test('buildings wear at the pace the budget sets, and repairs put them right', () => {
  const [lo, mid, hi] = ([0, 1, 2] as const).map((v) => { const g = fresh(); g.plan.care = v; years(g, 5); return g; }), at = (g: Game) => g.buildings.find((b) => b.b === 'gym')!;
  expect(at(lo).cond!).toBeLessThan(70); expect(at(mid).cond!).toBeGreaterThan(70); expect(at(hi).cond).toBe(100);
  expect(quality(lo, at(lo))).toBeLessThan(quality(mid, at(mid))); // worn: everything inside works worse
  expect(quality(mid, at(mid))).toBe(quality(hi, at(hi))); // above "good" nobody notices
  const g = lo, cost = G.mendCost(g, at(g)), had = (g.money = 500); expect(G.mend(g, at(g).id)).toBeNull(); expect(g.money).toBe(had - cost); expect(at(g).cond).toBe(100); expect(G.mend(g, at(g).id)).toBe('Nothing to repair');
  years(g, 9); g.money = 0; expect(G.mendAll(g)).toBe('Not enough money'); g.money = 900; expect(G.mendAll(g)).toBeNull(); expect(G.worn(g)).toHaveLength(0);
});
test('one budget for all sports, unless a sport has its own', () => {
  const g = fresh(); expect(fundOf(g, 'athletics').gain).toBe(1); g.plan.sport = 2; expect(fundOf(g, 'athletics').gain).toBeGreaterThan(1); g.fund.athletics = 0; expect(fundOf(g, 'athletics').gain).toBeLessThan(1); expect(fundOf(g, 'tennis').gain).toBeGreaterThan(1);
});
test('small and big envelopes are cheaper and dearer than the usual one', () => {
  const bill = (v: 0 | 1 | 2) => { const g = fresh(); g.plan.youth = v; g.plan.lab = v; const m = G.projects(g)[0]; return [G.jobCost(g, { k: 'trial', who: 'country', evs: ['100m'], days: 1, rep: 1, wait: 4 } as G.Spec), G.studyPrice(g, m).cost, -G.studyPrice(g, m).months]; };
  const [a, b, c] = [bill(0), bill(1), bill(2)]; for (const i of [0, 1, 2]) { expect(a[i]).toBeLessThan(b[i] + 0.01); expect(c[i]).toBeGreaterThan(b[i] - 0.01); }
});
test('the institution rises on what it has done, once, and never falls', () => {
  const g = fresh(); G.tierMonth(g); expect(g.tier).toBe(1);
  g.history.push({ y: 1896, city: 'Athens', table: { ITA: [0, 1, 0] }, ev: {} }); const places = g.pact.places; G.tierMonth(g); expect(g.tier).toBe(2); expect(g.pact.places).toBe(places + 1); expect(g.modals.filter((m) => m.k === 'tier')).toHaveLength(1);
  G.tierMonth(g); expect(g.tier).toBe(2); g.history = []; G.tierMonth(g); expect(g.tier).toBe(2);
});
test('short scenarios have neither steps nor extra grants', () => {
  const s = sceneOf('korea-first')!, g = G.newGame(s.nat, 3, giftsFor(s.nat), { from: s.from, scene: s }); expect(g.tier).toBe(1); g.history.push({ y: 1960, city: 'Rome', table: { [s.nat]: [9, 9, 9] }, ev: {} }); G.tierMonth(g); expect(g.tier).toBe(1);
});
test('a save from before budgets opens with the usual one and the step it has earned', () => {
  const g = fresh(); g.history.push({ y: 1896, city: 'Athens', table: { ITA: [1, 1, 0] }, ev: {} }); const o = JSON.parse(JSON.stringify(g)); o.v = 6; delete o.plan; delete o.tier; for (const b of o.buildings) delete b.cond;
  const r = readSave(JSON.stringify(o)); expect(r.ok).toBe(true); if (r.ok) { expect(r.g.plan).toEqual({ sport: 1, youth: 1, lab: 1, care: 1 }); expect(r.g.tier).toBe(2); expect(r.g.modals.some((m) => m.k === 'tier')).toBe(false); }
  o.plan = { sport: 7 }; o.v = 7; o.tier = 'x'; const q = readSave(JSON.stringify(o)); expect(q.ok && q.g.plan.sport).toBe(1);
});
