import { BUILDINGS, LAND, type BuildingDef } from '../data/buildings';
import { SPORTS, goldLevel, type BuildingId, type SportId } from '../data/sports';
import { beds, dayRating, homeOf, openSports, pair } from './athletes';
import { runAll } from './contest';
import * as G from './game';
import type { Game } from './types';
import { R, yearOf } from './world';

/** A sensible automatic player, used to check the balance of the whole campaign. */
export interface BotStyle { venues: BuildingId[]; smart: boolean }
export function botPlay(g: Game, st: BotStyle, until: number, log?: (g: Game) => void): void {
  let guard = 0;
  while (yearOf(g) < until && guard++ < 9000) {
    while (g.modals.length) {
      const m = g.modals[0];
      if (m.k === 'scout') {
        const G0 = goldLevel(yearOf(g) + 5);
        for (const p of [...m.list].sort((a, b) => b.a.pot + b.a.fog - a.a.pot - a.a.fog)) {
          if (g.money < p.fee + 15) continue;
          if (p.a.pot + p.a.fog < G0 - 11) continue;
          if (G.people(g) >= beds(g)) { const w = [...g.athletes].filter((a) => !a.team && !a.partner).sort((a, b) => val(g, a) - val(g, b))[0]; if (w && val(g, w) < p.a.pot + p.a.fog - 5) G.leave(g, w); else continue; }
          G.sign(g, p);
        }
        g.modals.shift();
      } else if (m.k === 'select') {
        g.modals.shift();
        let en = G.suggest(g, g.next); const cost = G.travelCost(g, g.next);
        const rated = [...new Set(en.flatMap((e) => e.ids))].map((id) => ({ id, v: dayRating(g, g.athletes.find((a) => a.id === id)!, g.next) })).sort((a, b) => b.v - a.v);
        const can = rated.filter((x, i) => (i + 1) * cost <= Math.max(cost, g.money) && x.v > goldLevel(g.next) - 13).map((x) => x.id);
        en = en.map((e) => ({ ev: e.ev, ids: e.ids.filter((i) => can.includes(i)) })).filter((e) => e.ids.length);
        G.openGames(g, en);
        for (let id = G.skipToMine(g); id; id = G.skipToMine(g)) { G.finishEvent(g, runAll(g, G.startEvent(g, id))); g.games!.i++; }
        log?.(g); G.closeGames(g);
      } else if (m.k === 'card') { const c = (R(g)() < 0.5); void c; g.modals.shift(); }
      else if (m.k === 'method') { g.methods.push(m.ids[0]); g.modals.shift(); }
      else if (m.k === 'retire') { for (const id of m.ids) { const a = g.athletes.find((x) => x.id === id); if (a) G.retireAs(g, id, G.coachQ(g, a) > (g.coaches[a.sport]?.q ?? 1)); } g.modals.shift(); }
      else g.modals.shift();
    }
    manage(g, st);
    G.month(g);
  }
}
const val = (g: Game, a: Game['athletes'][0]) => (yearOf(g) - a.born > SPORTS[a.sport].peak[1] ? a.skill - 8 : Math.max(a.skill, a.pot + a.fog - 6));
function spot(g: Game, b: BuildingDef): [number, number, 0 | 1] | null {
  const L = LAND[g.land];
  for (const r of [0, 1] as const) for (let z = 0; z < L.d; z++) for (let x = 0; x < L.w; x++) if (!G.canPlace(g, b.id, x, z, r)) return [x, z, r];
  return null;
}
function manage(g: Game, st: BotStyle): void {
  const y = yearOf(g), net = G.ledger(g).net, save = 40 + 25 * (y > 1920 ? 2 : 1);
  for (const s of openSports(g)) if (!g.auto[s]) g.auto[s] = true;
  if (g.t % 3 === 0) {
    const want: BuildingId[] = [];
    if (G.people(g) >= beds(g) - 1) want.push('dorm');
    want.push(...st.venues, 'canteen', 'scouts', 'clinic', 'museum', 'press', 'lab');
    for (const id of want) {
      if (id !== 'dorm' && g.buildings.some((b) => b.b === id)) continue;
      const why = G.whyNot(g, id);
      if (why === 'Not enough money' && y >= BUILDINGS[id].from) break;
      if (why || g.money < G.placeCost(g, id) + save || net < -6) continue;
      const p = spot(g, BUILDINGS[id]);
      if (!p) { if (g.land < 3) G.buyLand(g); break; }
      G.build(g, id, ...p); break;
    }
    const ups = g.buildings.filter((b) => !G.upgradeWhy(g, b) && g.money > G.upgradePrice(g, b) + save).sort((a, b) => a.lv - b.lv || G.upgradePrice(g, a) - G.upgradePrice(g, b));
    if (ups[0] && net > -4) G.upgrade(g, ups[0].id);
    for (const s of openSports(g)) if (g.athletes.some((a) => a.sport === s)) { const c = g.pool[0]; const cur = g.coaches[s]; const best = [...g.pool].sort((a, b) => b.q - a.q)[0]; if (best && best.q > (cur?.q ?? 0) + (cur ? 1 : 0) && net > 2) { if (!G.hire(g, s, best.id)) break; } void c; }
  }
  void homeOf; void pair;
}
export type { SportId };
