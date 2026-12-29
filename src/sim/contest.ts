import { sceneOf } from '../data/scenes';
import { COMBAT, SPORTS, eventOf, goldLevel, type EventDef, type Tactic } from '../data/sports';
import { hostOf } from '../data/methods';
import { dayRating, eventOffset, rateParts } from './athletes';
import { corner } from './coaching';
import { clamp, curve, gauss, pick, type Rng } from './rng';
import type { Game } from './types';
import { R, beats, decYear, fmt, lowerWins, markValue, rivalNow } from './world';

/** One person (or pair, or team) in the final eight. */
export interface Entrant {
  key: number; name: string; nat: string; seed: number; sex: 'M' | 'W'; born: number; me: boolean; ath?: number; rival?: number; mate?: { seed: number; born: number };
  r: number; nerve: number; big: number; g: number;
  /** results so far */
  marks: Array<number | null>; best: number | null; total: number; out?: string; place: number; dmg: number;
  /** wrestling and fencing: what they like to do */
  habit: number; seedNo: number;
  /** for our own people: what moved them up or down from their ability */ why?: Array<[string, number]>;
}
export interface Bout { a: number; b: number; w: number; score: string; stage: 0 | 1 | 2 | 3; ta?: string; tb?: string }
export interface RoundView { title: string; perf: Array<{ i: number; v: number | null; txt: string; good: boolean }>; bouts?: Bout[]; note?: string }
export interface Contest {
  ev: EventDef; year: number; big: number; list: Entrant[]; round: number; rounds: number; done: boolean; order: number[]; views: RoundView[];
  tree: number[]; mine: number[]; third?: number; rec?: string; alive: number[]; weights?: Record<number, number>;
}

export function makeContest(g: Game, ev: EventDef, ids: number[], o: { big: number; weaker?: number; venue?: number; /** a national meeting: the field comes from clubs at home */ clubs?: boolean } = { big: 1 }): Contest {
  const r = R(g), y = decYear(g), year = Math.floor(y), host = hostOf(o.venue ?? year).nat;
  const list: Entrant[] = [];
  for (const id of ids) {
    const a = g.athletes.find((x) => x.id === id);
    if (!a) continue;
    const p = a.partner && ev.sport === 'rowing' ? g.athletes.find((x) => x.id === a.partner) : undefined;
    list.push({ key: a.id, name: a.team ? a.name : p ? `${short(a.name)} and ${short(p.name)}` : a.name, nat: g.nat, seed: a.seed, sex: a.sex, born: a.born, me: true, ath: a.id, mate: p ? { seed: p.seed, born: p.born } : undefined,
      r: dayRating(g, a, o.venue ?? year) + eventOffset(a, ev) , nerve: a.nerve, big: a.trait === 'bigday' ? 2.4 : a.trait === 'nervy' ? -2.4 : 0, g: a.g, marks: [], best: null, total: 0, place: 0, dmg: 0, habit: a.seed % 3, seedNo: 0, why: rateParts(g, a, o.venue ?? year) });
  }
  const per: Record<string, number> = {}, foes = (g.sc && !g.sc.end && sceneOf(g.sc.id)?.foes) || 0;
  const riv = ((o.clubs ? g.clubs[ev.id] : g.rivals[ev.id]) ?? []).map((q) => ({ q, v: rivalNow(q, ev.sport, y) + gauss(r) * 0.9 + (o.clubs ? 0 : [0, -1.3, 0, 1.3][g.hard] + foes) })).sort((a, b) => b.v - a.v);
  const skip = o.big === 2 && year === 1980 ? ['USA', 'GER', 'JPN', 'CAN', 'KEN'] : o.big === 2 && year === 1984 ? ['RUS', 'HUN', 'BUL', 'POL', 'CUB', 'CZE'] : [];
  for (const { q, v } of riv) {
    if (list.length >= 8) break;
    if (!o.clubs && ((per[q.nat] = (per[q.nat] ?? 0) + 1) > 2 || skip.includes(q.nat))) continue;
    list.push({ key: q.id, name: ev.sport === 'football' ? `${q.name}` : q.name, nat: q.nat, seed: q.seed, sex: q.sex, born: q.born, me: false, rival: q.id, r: v - (o.weaker ?? 0) + (q.nat === host && o.big === 2 ? 1.2 : 0), nerve: 45 + (q.id % 40), big: 0, g: 70, marks: [], best: null, total: 0, place: 0, dmg: 0, habit: q.seed % 3, seedNo: 0, mate: ev.sport === 'rowing' ? { seed: q.seed + 77, born: q.born + 1 } : undefined });
  }
  // the crowd and the occasion
  for (const e of list) { const calmed = !!e.ath && !!g.athletes.find((x) => x.id === e.ath)?.tal?.includes('cool'), n = o.big === 2 && !calmed ? -Math.max(0, 62 - e.nerve) * 0.055 : 0; e.r += n + (o.big === 2 ? e.big : 0); if (e.ath) { const a = g.athletes.find((x) => x.id === e.ath), k = a ? corner(g, a, ev.id) : 0; if (k) { e.r += k; e.why?.push(['Coach’s plan', k]); } } if (e.why && o.big === 2) { if (n) e.why.push(['Nerves', n]); if (e.big) e.why.push([e.big > 0 ? 'Loves the big day' : 'Fears the big day', e.big]); } }
  const c: Contest = { ev, year, big: o.big, list, round: 0, rounds: ev.kind === 'race' ? 1 : 3, done: false, order: [], views: [], tree: [], mine: list.map((e, i) => (e.me ? i : -1)).filter((i) => i >= 0), alive: list.map((_, i) => i) };
  if (ev.kind === 'duel') {
    // seeding: tennis goes by the ranking gauge, everyone else by strength
    const s = list.map((e, i) => ({ i, v: ev.sport === 'tennis' && e.me ? e.g * 0.35 + 60 : e.r + (ev.sport === 'tennis' ? 6 : 0) })).sort((a, b) => b.v - a.v);
    s.forEach((x, n) => { list[x.i].seedNo = n + 1; });
    const by = (n: number) => s[n - 1]?.i ?? -1;
    c.tree = [1, 8, 4, 5, 3, 6, 2, 7].map(by).filter((i) => i >= 0);
  }
  if (ev.kind === 'lift') c.weights = {};
  return c;
}
export const short = (n: string) => { const p = n.split(' '); return p.length > 1 ? p[p.length - 1] : n; };

const roundName = (n: number, left: number) => (left > 4 ? 'Quarter-finals' : left > 2 ? 'Semi-finals' : 'Final');
export function nextTitle(c: Contest): string {
  if (c.ev.kind === 'race') return 'The final';
  if (c.ev.kind === 'duel') return roundName(c.round, c.tree.length);
  return `${c.ev.kind === 'lift' ? 'Attempt' : c.ev.sport === 'gymnastics' ? 'Rotation' : c.ev.sport === 'equestrian' ? 'Round' : c.ev.sport === 'climbing' ? 'Route' : 'Round'} ${c.round + 1} of 3`;
}
/** Who my athlete meets next in a knockout, and what our notes say about them. */
export function nextOpponent(c: Contest, i: number): { o: Entrant; tell: string | null } | null {
  const k = c.tree.indexOf(i);
  if (k < 0) return null;
  const o = c.list[c.tree[k % 2 ? k - 1 : k + 1]];
  if (!o) return null;
  const T = SPORTS[c.ev.sport].tactics;
  const rps = c.ev.sport === 'fencing' || c.ev.sport === 'wrestling';
  const know = c.ev.sport === 'fencing' ? c.list[i].g >= 50 : c.list[i].g >= 70;
  return { o, tell: rps ? (know ? `${short(o.name)} likes to ${T[o.habit].label.toLowerCase()}.` : null) : null };
}
/** Tactic a coach would call. */
export function autoTactic(c: Contest, i: number, r: Rng): string {
  const T = SPORTS[c.ev.sport].tactics;
  if (c.ev.kind === 'lift') return c.list[i].best === null ? 'safe' : c.round === 2 ? 'bold' : 'even';
  if (T[0].id === 'power' || T[0].id === 'attack') { const n = nextOpponent(c, i); return n?.tell ? T[beatsWhat(n.o.habit)].id : pick(r, T).id; }
  return 'even';
}
/** power(0) beats patient(2), quick(1) beats power(0), patient(2) beats quick(1); fencing: attack beats counter, parry beats attack, counter beats parry. */
export const beatsWhat = (h: number) => (h + 1) % 3;

/** For weightlifting: the weight each choice means right now, and the chance as a word. */
export function liftOptions(c: Contest, i: number): Array<{ id: string; kg: string; odds: number }> {
  const e = c.list[i];
  return SPORTS.weightlifting.tactics.map((t) => { const target = liftTarget(c, i, t); return { id: t.id, kg: fmt(c.ev, kg(c, target)), odds: liftOdds(e, target) }; });
}
const kg = (c: Contest, rating: number) => Math.round(markValue(c.ev, rating, c.year) / 1.25) * 1.25;
const ratingOfKg = (c: Contest, v: number) => goldLevel(c.year) + (v / curve(c.ev.gold!, c.year) - 1) / c.ev.k!;
function liftTarget(c: Contest, i: number, t: Tactic): number {
  const e = c.list[i], base = e.r + t.mean, floor = e.best !== null ? ratingOfKg(c, e.best) + 0.9 : -99;
  return Math.max(base, floor);
}
const liftOdds = (e: Entrant, target: number) => clamp(1 / (1 + Math.exp((target - e.r - 0.9 - (e.g - 50) * 0.018) / 1.25)), 0.02, 0.98);

/** Play one round. `call` gives the tactic per entrant index of mine. */
export function stepContest(g: Game, c: Contest, call: Record<number, string>): RoundView {
  const r = R(g), d = SPORTS[c.ev.sport], ev = c.ev;
  const T = (i: number): Tactic => d.tactics.find((t) => t.id === (c.list[i].me ? call[i] ?? autoTactic(c, i, r) : c.list[i].r > goldLevel(c.year) ? 'even' : pick(r, ['safe', 'even', 'even', 'bold']))) ?? d.tactics[1];
  const view: RoundView = { title: nextTitle(c), perf: [] };
  const luck = d.luck;
  if (ev.kind === 'race') {
    c.list.forEach((e, i) => {
      const t = T(i), fail = r() < t.fail;
      const v = e.r + t.mean + gauss(r) * luck * t.luck * 0.9 - (fail ? 5 + r() * 5 : 0);
      e.best = markValue(ev, v, c.year); e.total = v; e.marks.push(e.best);
      view.perf.push({ i, v: e.best, txt: fmt(ev, e.best), good: true });
      if (fail && e.me) view.note = ev.sport === 'athletics' ? 'A bad start costs dearly.' : 'It goes wrong at the worst moment.';
    });
    c.order = c.list.map((_, i) => i).sort((a, b) => c.list[b].total - c.list[a].total);
    c.done = true;
  } else if (ev.kind === 'series' || ev.kind === 'sum') {
    c.list.forEach((e, i) => {
      const t = T(i), foul = r() < t.fail;
      const v = e.r + t.mean + gauss(r) * luck * t.luck * (ev.kind === 'sum' ? 1.35 : 1.1);
      if (ev.kind === 'series') {
        const m = foul ? null : Math.round(markValue(ev, v, c.year) * 100) / 100;
        e.marks.push(m); if (m !== null && (e.best === null || m > e.best)) e.best = m;
        view.perf.push({ i, v: m, txt: m === null ? 'Foul' : fmt(ev, m), good: m !== null });
      } else {
        const m = Math.round((markValue(ev, v - (foul ? 13 : 0), c.year) / 3) * 100) / 100;
        e.marks.push(m); e.total += m; e.best = e.total;
        view.perf.push({ i, v: m, txt: fmt(ev, m), good: !foul });
        if (foul && e.me) view.note = ev.sport === 'gymnastics' ? 'A fall. The hall goes quiet.' : ev.sport === 'equestrian' ? 'A rail comes down.' : ev.sport === 'climbing' ? 'Off the wall early.' : 'One wild shot spoils the group.';
      }
    });
    rank(c);
    c.done = c.round === 2;
  } else if (ev.kind === 'lift') {
    c.list.forEach((e, i) => {
      const t = e.me ? T(i) : d.tactics[c.round === 0 ? 0 : c.round === 1 ? 1 : 2];
      const target = liftTarget(c, i, t), w = kg(c, target), ok = r() < liftOdds(e, target) * (e.me ? 1 : 0.94);
      e.marks.push(ok ? w : null); if (ok && (e.best === null || w > e.best)) e.best = w;
      view.perf.push({ i, v: ok ? w : null, txt: `${fmt(ev, w)}${ok ? '' : ' ✗'}`, good: ok });
    });
    rank(c);
    c.done = c.round === 2;
  } else {
    const next: number[] = []; view.bouts = [];
    const play = (a: number, b: number, stage: Bout['stage']) => {
      const A = c.list[a], B = c.list[b], rps = d.tactics[0].id === 'power' || d.tactics[0].id === 'attack';
      let diff = A.r - A.dmg - (B.r - B.dmg), wild = 1, ta: string | undefined, tb: string | undefined;
      if (rps) {
        const hab = (e: Entrant) => (r() < 0.62 ? e.habit : Math.floor(r() * 3));
        const ix = (i: number, e: Entrant) => (e.me ? Math.max(0, d.tactics.findIndex((t) => t.id === (call[i] ?? autoTactic(c, i, r)))) : hab(e));
        const x = ix(a, A), z = ix(b, B); ta = d.tactics[x].label; tb = d.tactics[z].label;
        diff += x === beatsWhat(z) ? 4.6 : z === beatsWhat(x) ? -4.6 : 0;
      } else { const x = T(a), z = T(b); diff += x.mean - z.mean; wild = (x.luck + z.luck) / 2; ta = x.label; tb = z.label; }
      const roll = diff + gauss(r) * luck * 1.41 * wild, aw = roll > 0, m = Math.abs(roll);
      if (ev.sport === 'boxing') { const hit = (e: Entrant, lost: boolean) => { e.dmg += (lost ? 3 : 1.4) + (m < 3 ? 1.4 : 0) + (wild > 1.2 ? 1 : 0) + (e.me ? Math.max(0, 60 - e.g) * 0.05 : 0); }; hit(A, !aw); hit(B, aw); }
      const w = aw ? a : b;
      view.bouts!.push({ a, b, w, stage, score: score(ev.sport, m, aw, r, c.year), ta, tb });
      return w;
    };
    const stage = (c.tree.length > 4 ? 0 : c.tree.length > 2 ? 1 : 2) as 0 | 1 | 2;
    const lost: number[] = [];
    for (let k = 0; k + 1 < c.tree.length; k += 2) { const a = c.tree[k], b = c.tree[k + 1], w = play(a, b, stage); next.push(w); lost.push(w === a ? b : a); }
    if (c.tree.length % 2) next.push(c.tree[c.tree.length - 1]);
    lost.sort((x, y) => c.list[y].r - c.list[x].r);
    if (stage === 1 && lost.length === 2) { const w = play(lost[0], lost[1], 3); c.third = w; c.order = [w, w === lost[0] ? lost[1] : lost[0], ...c.order]; }
    else c.order = [...lost, ...c.order];
    c.tree = next;
    if (next.length === 1) { c.order = [next[0], ...c.order]; c.done = true; }
  }
  c.order.forEach((i, n) => { c.list[i].place = (c.done || ev.kind !== 'duel' ? n : c.list.length - c.order.length + n) + 1; });
  c.round++;
  c.views.push(view);
  return view;
}
function rank(c: Contest): void {
  c.order = c.list.map((_, i) => i).sort((a, b) => {
    const x = c.list[a].best, y = c.list[b].best;
    if (x === y) return c.list[b].r - c.list[a].r;
    if (x === null) return 1; if (y === null) return -1;
    return lowerWins(c.ev) ? x - y : y - x;
  });
}
function score(s: string, m: number, aWon: boolean, r: Rng, year: number): string {
  const f = (w: number | string, l: number | string) => (aWon ? `${w}–${l}` : `${l}–${w}`);
  if (s === 'tennis') { const sets: string[] = []; let w = 0, l = 0; const drop = m > 5 ? 0 : m > 2 ? 1 : 2; for (let i = 0; w < 3; i++) { const lose = l < drop && r() < 0.5; if (lose) l++; else w++; const lo = Math.floor(r() * 5), t = lo > 4 ? 7 : 6; sets.push(lose === aWon ? `${lo}–${t}` : `${t}–${lo}`); } return sets.join(' '); }
  if (s === 'football') { const l = Math.floor(r() * 2.2), w = l + (m > 7 ? 3 : m > 3.5 ? 2 : 1); return m < 1 ? `${l}–${l}, extra time` : f(w, l); }
  if (s === 'fencing') { const t = year < 1984 ? 5 : 15; return f(t, Math.max(0, Math.round(t - 1 - m * (t / 13)))); }
  if (s === 'boxing') return m > 8 ? 'Knockout' : m > 3 ? 'Clear on points' : 'Split decision';
  if (s === 'judo') return m > 6 ? 'Ippon' : m > 2.5 ? 'Waza-ari' : 'Golden score';
  if (s === 'wrestling') return m > 7 ? 'Pinned' : f(Math.round(3 + m), Math.max(0, Math.round(3 - m * 0.4)));
  if (s === 'cycling') return m > 5 ? '2–0' : '2–1';
  return '';
}
/** Marks that can be compared with the record book. */
export const recordable = (e: EventDef) => !!e.gold && !['road', 'roadw', 'marathon', 'jumping', 'dressage'].includes(e.id) && e.unit !== 'pts';
export const bestMark = (c: Contest, i: number): string => {
  const e = c.list[i];
  if (c.ev.kind === 'duel') return '';
  return e.best === null ? 'No mark' : fmt(c.ev, e.best);
};
export function runAll(g: Game, c: Contest): Contest {
  while (!c.done) stepContest(g, c, {});
  return c;
}
/** A single-number performance for the qualifying books and personal bests. */
export function perfRating(c: Contest, i: number): number {
  const e = c.list[i];
  if (!c.ev.gold || e.best === null) return c.ev.gold ? 0 : e.r + (9 - e.place) * 0.7 - 2.5;
  return goldLevel(c.year) + (e.best / curve(c.ev.gold, c.year) - 1) / c.ev.k!;
}
/** After the event: what counted most, best news and worst news first. */
export function verdict(c: Contest, i: number): Array<[string, number]> {
  const e = c.list[i], l = [...(e.why ?? [])]; if (e.dmg > 1.5) l.push(['Bouts already fought', -e.dmg]);
  if (c.ev.gold && e.best !== null) { const luck = perfRating(c, i) - e.r; if (Math.abs(luck) > 0.4) l.push([luck > 0 ? 'A good day' : 'A bad day', luck]); }
  return l.filter((x) => Math.abs(x[1]) >= 0.4).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 4);
}
/** A contest from a save: point it back at the event table. */
export function revive(c: Contest): Contest { c.ev = eventOf(c.ev.id); return c; }
export { COMBAT, eventOf, beats };
