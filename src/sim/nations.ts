import { COUNTRIES, natName } from '../data/countries';
import { SPORTS, SPORT_LIST, eventOf, eventsIn, type SportId } from '../data/sports';
import { toast } from './athletes';
import { clamp, gauss, weighted, type Rng } from './rng';
import type { Game } from './types';
import { R, natPower, yearOf } from './world';

/** Rival federations, kept to a few numbers each: how strong, what they back, and since when. */
export const nationPower = (g: Game, nat: string, year: number) => Math.max(0, natPower(nat, year) + (g.nations[nat]?.d ?? 0));
const choose = (r: Rng, nat: string, year: number, not: SportId[] = []): SportId => {
  const on = new Set(eventsIn(year + 4).map((e) => e.sport)), c = COUNTRIES.find((x) => x.code === nat)!;
  return weighted(r, SPORT_LIST.filter((s) => on.has(s.id) && !not.includes(s.id)), (s) => 0.8 + (c.love[s.id] ?? 0)).id;
};
export function startNations(g: Game, year: number): void {
  const r = R(g); g.nations = {};
  for (const c of COUNTRIES) { if (c.code === g.nat) continue; const a = choose(r, c.code, year); g.nations[c.code] = { d: 0, focus: [a, choose(r, c.code, year, [a])], since: year }; }
}
/** Once a year every federation takes stock: success feeds itself a little, and now and then a plan changes. */
export function nationsYear(g: Game): void {
  const r = R(g), y = yearOf(g), last = g.history.filter((h) => !h.off).at(-1), golds = last ? Object.keys(last.ev).length : 0, news: string[] = [];
  for (const [code, n] of Object.entries(g.nations)) {
    const base = natPower(code, y), won = last && y - last.y <= 1 ? ((last.table[code]?.[0] ?? 0) + (last.table[code]?.[1] ?? 0) * 0.5) / Math.max(1, golds) - base / 2600 : 0;
    n.d = clamp(n.d * 0.9 + gauss(r) * 2.2 + won * 40, -base * 0.45, 22);
    if (y - n.since > 5 && r() < 0.16) {
      // follow the sport where we are winning, or a tradition of their own
      const hot = (Object.entries(g.chase) as Array<[SportId, number]>).filter(([s, v]) => v > 1.5 && !n.focus.includes(s)).sort((a, b) => b[1] - a[1])[0]?.[0];
      const s = hot && r() < 0.18 ? hot : choose(r, code, y, n.focus); n.focus = [n.focus[1], s]; n.since = y;
      if (base + n.d > 34) news.push(`${natName(code, y)} puts its money into ${SPORTS[s].name.toLowerCase()}${s === hot ? ', to catch you' : ''}.`);
    }
  }
  if (news.length) toast(g, news[Math.floor(r() * news.length)], 'info');
}
/** After the Games: sports where we took most of the gold draw a response from everyone else, in the open. */
export function worldAnswers(g: Game): void {
  const h = g.history.filter((x) => !x.off).at(-1); if (!h) return;
  const by: Partial<Record<SportId, [number, number]>> = {}; let ours = 0, all = 0;
  for (const [ev, p] of Object.entries(h.ev)) { const q = (by[eventOf(ev).sport] ??= [0, 0]); q[1]++; all++; if (p[0]?.me) { q[0]++; ours++; } }
  const lead = Math.max(0, ours / Math.max(1, all) - 0.08), hot: string[] = [];
  for (const s of SPORT_LIST) {
    const q = by[s.id], share = q ? q[0] / q[1] : 0, was = g.chase[s.id] ?? 0, now = clamp(was * 0.6 + (q ? lead * 32 + Math.max(0, share - 0.25) * (q[1] > 1 ? 6 : 3) : 0), 0, 9);
    if (now < 0.3) delete g.chase[s.id]; else g.chase[s.id] = Math.round(now * 10) / 10;
    if (now > 1.5 && now > was + 0.8) hot.push(s.name.toLowerCase());
  }
  if (hot.length) toast(g, `The world studies your ${hot.slice(0, 3).join(', ')} programme${hot.length > 1 ? 's' : ''}. Expect stronger rivals there.`, 'info');
}
export function topNations(g: Game, n = 10): Array<{ code: string; power: number; trend: number; focus: SportId[] }> {
  const y = yearOf(g); return Object.entries(g.nations).map(([code, q]) => ({ code, power: nationPower(g, code, y), trend: q.d, focus: q.focus })).sort((a, b) => b.power - a.power).slice(0, n);
}
