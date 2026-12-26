import { ADS, PLACE, seasonPull, type Nat } from '../data/nationals';
import { gamesT, isWar } from '../data/methods';
import { BUILDINGS } from '../data/buildings';
import { SPORTS, eventsSoon, type SportId } from '../data/sports';
import { costScale, homeOf, openSports, quality, toast, trialEvents, WING, wingOf } from './athletes';
import { hasTicket, secondOf } from './marks';
import { frozen } from './money';
import type { Athlete, Game } from './types';
import { newId, yearOf } from './world';

export type NatSpec = Pick<Nat, 'sport' | 'evs' | 'at' | 'ad' | 'yearly' | 'watch'> & { wait: number };
const now = (g: Game) => g.t * 4 + g.wk;
/** Title of the event, as people would say it. */
export const natName2 = (s: SportId) => `National ${SPORTS[s].name} Championships`;
/** The last week that still helps for the next Games: before the qualifiers from 1924, before the team is named until then. */
export const natDeadline = (g: Game) => (gamesT(g.next) - (g.next >= 1924 ? 3 : 1)) * 4 + 3;
export const natBill = (g: Game, s: Pick<Nat, 'evs' | 'at' | 'ad'>): Array<[string, number]> => {
  const k = costScale(yearOf(g)), P = PLACE[s.at], c = (v: number) => Math.round(v * k);
  return ([[P.name, c(P.cost)], [`${s.evs.length} event${s.evs.length === 1 ? '' : 's'}`, c(P.ev * s.evs.length)], [ADS[s.ad].name, c(ADS[s.ad].cost)]] as Array<[string, number]>).filter((x) => x[1]);
};
export const natCost = (g: Game, s: Pick<Nat, 'evs' | 'at' | 'ad'>) => natBill(g, s).reduce((n, x) => n + x[1], 0);
/** The same public cannot be asked every month: others held within a year share the crowd. */
export const natShare = (g: Game, due: number) => 1 / (1 + 0.4 * (g.natLog.filter((w) => w > due - 48 && w <= due).length));
/** Tickets we expect to sell. */
export function natGate(g: Game, s: Pick<Nat, 'evs' | 'at' | 'ad' | 'sport'>, due: number): number {
  const h = homeOf(g, s.sport), stars = g.athletes.filter((a) => a.sport === s.sport && a.medals.some(Boolean)).length, m = Math.floor(due / 4) % 12;
  const seat = !s.at && g.buildings.some((b) => b.b === 'stand' && b.lv > 0 && BUILDINGS[wingOf(g, b)?.b ?? 'hq'].sports?.includes(s.sport)) ? WING.crowd : 1;
  return Math.round(seat * (3 + Math.sqrt(g.fame) * 1.9 + s.evs.length * 1.1 + (s.at ? 3 : h ? quality(g, h) * 3 : 0) + Math.min(4, stars) * 2) * PLACE[s.at].crowd * ADS[s.ad].crowd * seasonPull(m) * natShare(g, due) * costScale(1893 + Math.floor(due / 48)));
}
export const natOf = (g: Game, s: SportId) => g.nats.filter((n) => n.sport === s).sort((a, b) => a.due - b.due)[0];
/** Events that can be held: whatever we train for in this sport. */
export const natEvents = (g: Game, s: SportId) => trialEvents(g, s);
export function natWhy(g: Game, s: NatSpec): string | null {
  if (frozen(g)) return frozen(g);
  if (!openSports(g).includes(s.sport)) return `Needs a venue for ${SPORTS[s.sport].name.toLowerCase()}`;
  if (natOf(g, s.sport)) return 'Already in the diary';
  if (!s.evs.length) return 'Choose an event';
  const ok = new Set(natEvents(g, s.sport).map((e) => e.id)); if (s.evs.some((e) => !ok.has(e))) return 'Not on the programme';
  const w = now(g) + s.wait; if (isWar(1893 + Math.floor(w / 48), Math.floor(w / 4) % 12)) return 'Not during the war';
  if (w >= gamesT(g.next) * 4 - 1 && w <= gamesT(g.next) * 4 + 4) return `Too close to the Games of ${g.next}`;
  return g.money < natCost(g, s) ? 'Not enough money' : null;
}
export function planNat(g: Game, s: NatSpec, auto = false): string | null {
  const why = natWhy(g, s); if (why) return why;
  g.money -= natCost(g, s);
  g.nats.push({ id: newId(g), sport: s.sport, evs: [...s.evs], at: s.at, ad: s.ad, due: freeWeek(g, now(g) + Math.max(1, s.wait)), yearly: s.yearly, watch: s.watch, paid: true, auto: auto || undefined }); return null;
}
/** Two championships never share a week. */
const freeWeek = (g: Game, w: number) => { while (g.nats.some((n) => n.due === w) || g.jobs.some((j) => j.due === w)) w++; return w; };
/** Half the money comes back. */
export function dropNat(g: Game, id: number): void { const n = g.nats.find((x) => x.id === id); if (!n) return; if (n.paid) g.money += Math.round(natCost(g, n) / 2); g.nats = g.nats.filter((x) => x !== n); }
/** After the day: out of the diary, or in again for next year. */
export function natDone(g: Game, n: Nat): void {
  g.nats = g.nats.filter((x) => x !== n); g.natLog = [...g.natLog.filter((w) => w > n.due - 60), n.due];
  if (!n.yearly) return; let due = n.due + 48; const G = gamesT(g.next) * 4; if (due >= G - 14 && due <= G + 8) due = G - 20 > now(g) + 4 ? G - 20 : G + 12;
  g.nats.push({ ...n, id: newId(g), due: freeWeek(g, due), paid: false });
}
/** What a sensible organiser would do. */
export function natDefault(g: Game, s: SportId, wait = 8): NatSpec {
  const evs = natEvents(g, s).map((e) => e.id), mine = new Set(g.athletes.filter((a) => a.sport === s).flatMap((a) => [a.ev, secondOf(g, a)?.id ?? '']));
  return { sport: s, evs: evs.filter((e) => mine.has(e)).length ? evs.filter((e) => mine.has(e)) : evs.slice(0, 2), at: 0, ad: 1, yearly: false, watch: true, wait };
}
/** Who still has no top three at a national championship for the next Games. */
export const unproven = (g: Game, s?: SportId): Athlete[] => { const on = new Set(eventsSoon(g.next).map((e) => e.id)); return g.athletes.filter((a) => !a.team && (!s || a.sport === s) && on.has(a.ev) && !(a.sport === 'tennis' && g.next >= 1924) && !hasTicket(g, a)); };
/** Sports with people who need a championship and none in the diary in time. */
export const natGaps = (g: Game): SportId[] => openSports(g).filter((s) => s !== 'football' && unproven(g, s).length > 0 && !g.nats.some((n) => n.sport === s && n.due <= natDeadline(g)));
/** Coaches who run their own sport arrange its championships the year before the Games. `all` does every sport at once, at your word. */
export function coachesHold(g: Game, all = false): number {
  let k = 0; for (const s of natGaps(g)) { if (!all && !g.auto[s]) continue; const q = natDefault(g, s, 8 + k); q.watch = !g.auto[s] && all; while (now(g) + q.wait > natDeadline(g) && q.wait > 3) q.wait--; if (!planNat(g, q, !all)) k++; }
  if (k && !all) toast(g, `Your coaches are arranging ${k === 1 ? 'a national championship' : `${k} national championships`}.`, 'info'); return k;
}
