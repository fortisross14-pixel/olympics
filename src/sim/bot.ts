import { BUILDINGS, LAND, type BuildingDef } from '../data/buildings';
import { SPORTS, goldLevel, type BuildingId, type SportId } from '../data/sports';
import { beds, boarders, dayRating, drained, homeOf, openSports, pair } from './athletes';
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
          const v = p.a.pot + p.a.fog; if (v < G0 - 10) continue;
          let why = G.signWhy(g, p);
          if (why?.k === 'money' || g.money < p.fee + 12) continue;
          if (why && (why.k === 'bed' || why.k === 'place')) { const w = g.athletes.filter((a) => !a.team && !a.partner && (why!.k === 'bed' ? a.far : SPORTS[a.sport].home === SPORTS[p.a.sport].home)).sort((a, b) => val(g, a) - val(g, b))[0]; if (w && val(g, w) < v - 5) { G.leave(g, w); why = G.signWhy(g, p); } }
          if (why) { if (v > G0 - 5) G.shortlist(g, p); } else G.sign(g, p);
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
      else if (m.k === 'method') { g.ideas.push(m.ids[0]); g.modals.shift(); }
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
  if (!g.buildings.some((b) => b.b === 'track')) G.build(g, 'track', 5, 5, 0);
  for (const w of [...g.wanted]) if (!G.signWhy(g, w.p) && g.money > w.p.fee + 15) G.sign(g, w.p);
  // look for people when there is room, a little more often when the squad is thin
  const left = (g.next - 1893) * 12 + 6 - g.t, room = openSports(g).some((s) => s !== 'football' && G.placesOf(g, s).used < G.placesOf(g, s).of), thin = G.people(g) < 4 + (y - 1893) / 8;
  if (!g.trial && room && left > 6 && (thin ? g.t % 5 === 0 : g.t % 14 === 0)) {
    // the event with the weakest best athlete
    const ev = G.trialEvents(g).filter((e) => G.placesOf(g, e.sport).used < G.placesOf(g, e.sport).of).map((e) => ({ e, v: Math.max(-40, ...g.athletes.filter((a) => a.ev === e.id).map((a) => val(g, a) - goldLevel(y))) - (e.sport === 'athletics' ? 3 : 0) })).sort((a, b) => a.v - b.v)[0]?.e.id;
    for (const k of ['national', 'open', 'school'] as const) { const m = k === 'school' ? {} : { ev }; if (ev && !G.trialWhy(g, k, m) && g.money > G.trialCost(g, k) * 1.5 + (thin ? 0 : 30) && drained(g, G.trialKey(k, m)) < 0.6) { G.holdTrial(g, k, m); break; } }
  }
  if (st.smart && g.t % 4 === 1 && net > 0) { const m = G.projects(g).filter((x) => !G.studyWhy(g, x) && (!x.sports || x.sports.some((s) => openSports(g).includes(s)))).sort((a, b) => G.studyPrice(g, a).cost / (a.plan ? 2.5 : 1) - G.studyPrice(g, b).cost / (b.plan ? 2.5 : 1))[0]; if (m && G.studyPrice(g, m).cost < (g.money - save) * 0.7 && G.studyPrice(g, m).factor < 1.8) G.startStudy(g, m.id); }
  if (g.t % 3 === 0) {
    const want: BuildingId[] = [];
    if (boarders(g) >= beds(g) - 1 && G.people(g) >= 3 || (G.people(g) >= 3 && !beds(g)) || g.wanted.some((w) => G.signWhy(g, w.p)?.k === 'bed')) want.push('dorm');
    want.push(...st.venues, 'canteen', 'scouts', 'clinic', 'museum', 'press', 'lab');
    for (const id of want) {
      if (id !== 'dorm' && g.buildings.some((b) => b.b === id)) continue;
      const why = G.whyNot(g, id);
      if (why === 'Not enough money') break;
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
