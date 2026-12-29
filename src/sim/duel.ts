import { natName } from '../data/countries';
import { SPORTS, eventOf, type SportId } from '../data/sports';
import { toast } from './athletes';
import { earn, inShort } from './pact';
import { clamp } from './rng';
import type { Duel, Game, GamesResult, Modal } from './types';
import { yearOf } from './world';

/** The country to beat: named after signing the agreement, settled at the Games, and it does not forget. */
export const points = (m?: [number, number, number]) => (m ? m[0] * 3 + m[1] * 2 + m[2] : 0);
export const WEIGHT = ['', 'A neighbour', 'An equal', 'A giant'] as const;
export const stake = (d: Duel) => ({ fame: [0, 6, 12, 22][d.w] * (d.back ? 1.4 : 1), trust: [0, 5, 9, 14][d.w], lose: [0, 4, 4, 2][d.w] });
/** Average of the last two Games: one lucky summer does not make a giant. */
const usual = (g: Game, nat: string) => { const l = g.history.filter((h) => !h.off).slice(-2); return l.reduce((n, h) => n + points(h.table[nat]), 0) / Math.max(1, l.length); };
export function candidates(g: Game): Array<Duel & { pts: number }> {
  const h = g.history.filter((x) => !x.off).slice(-2); if (inShort(g) || !h.length) return [];
  const us = usual(g, g.nat), l = [...new Set(h.flatMap((x) => Object.keys(x.table)))].filter((n) => n !== g.nat).map((nat) => ({ nat, pts: usual(g, nat) })).filter((x) => x.pts > 0).sort((a, b) => a.pts - b.pts); if (l.length < 3) return [];
  const angry = Object.entries(g.beaten).filter(([, y]) => yearOf(g) - y <= 5).map(([n]) => n), near = (want: number, not: string[]) => [...l].filter((x) => !not.includes(x.nat)).sort((a, b) => Math.abs(Math.log((a.pts + 1) / (want + 1))) - (angry.includes(a.nat) ? 0.35 : 0) - Math.abs(Math.log((b.pts + 1) / (want + 1))) + (angry.includes(b.nat) ? 0.35 : 0))[0];
  const top = l[l.length - 1], c = us >= top.pts ? top : near(Math.max(us * 2.4, us + 8), []), a = near(us * 0.6, [c.nat]), b = near(us * 1.15 + 1, [c.nat, a.nat]), o = [a, b, c].sort((p, q) => p.pts - q.pts);
  return o.map((x, i) => ({ nat: x.nat, pts: Math.round(x.pts), w: (i + 1) as 1 | 2 | 3, back: angry.includes(x.nat) || undefined }));
}
export function challenge(g: Game): void { const list = candidates(g); if (list.length) g.modals.push({ k: 'duel', list }); }
export function name(g: Game, i: number | null): void { const at = g.modals.findIndex((m) => m.k === 'duel'), m = g.modals[at]; if (m?.k !== 'duel') return; g.modals.splice(at, 1); if (i !== null && m.list[i]) { const { nat, w, back } = m.list[i]; g.duel = { nat, w, back }; } }
/** The running score at the Games. */
export const score = (g: Game, r: GamesResult | undefined = g.games?.res): [number, number] => [points(r?.table[g.nat]), points(r?.table[g.duel?.nat ?? ''])];
/** After the last event. Whoever was beaten changes course: one of their doors closes, another opens. */
export function settleDuel(g: Game, res: GamesResult): Extract<Modal, { k: 'review' }>['duel'] {
  const d = g.duel; if (!d) return undefined; g.duel = undefined;
  const [us, them] = [points(res.table[g.nat]), points(res.table[d.nat])], S = stake(d), n = g.nations[d.nat], who = natName(d.nat, res.y);
  if (us <= them) { const f = Math.min(g.fame * 0.15, S.lose); g.fame = Math.max(3, g.fame - f); return { ...d, us, them, fame: -Math.round(f), trust: 0 }; }
  const f = S.fame, was = g.trust; g.fame += f; earn(g, S.trust); g.beaten[d.nat] = res.y; let to: SportId | undefined, from: SportId | undefined;
  if (n) {
    const by: Partial<Record<SportId, number>> = {}; for (const [ev, p] of Object.entries(res.ev)) p.forEach((x, k) => { if (x.me) by[eventOf(ev).sport] = (by[eventOf(ev).sport] ?? 0) + 3 - k; });
    to = (Object.entries(by) as Array<[SportId, number]>).sort((a, b) => b[1] - a[1])[0]?.[0]; if (to && !n.focus.includes(to)) { from = n.focus[0]; n.focus = [n.focus[1], to]; } n.since = res.y; n.d = clamp(n.d + d.w, -30, 22);
    if (to) toast(g, `${who} wants revenge and puts its money into ${SPORTS[to].name.toLowerCase()}${from ? `. ${SPORTS[from].name} gets less` : ''}.`, 'info', undefined, `${who} will be back`);
  }
  return { ...d, us, them, fame: Math.round(f), trust: Math.round(g.trust - was), to, from };
}
