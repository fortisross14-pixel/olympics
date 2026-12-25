import { gamesT, windowT } from '../data/methods';
import { SPORTS, eventLabel, eventOf, eventsSoon, goldLevel, type EventDef } from '../data/sports';
import { dayRating, eligible, eventOffset, note, standardOf, toast, worldRank } from './athletes';
import { autoTactic, makeContest, recordable, stepContest } from './contest';
import { hash } from './rng';
import type { Athlete, Best, Entry, Game } from './types';
import { aside, beats, fmt, markValue, rivalNow, tryRecord, yearOf } from './world';

/** Results, qualification and rankings, always event by event. */
export const pbOf = (a: Athlete, ev = a.ev): Best | undefined => a.bests[ev];
export const tell = (a: Athlete, y: number, t: string) => { if (!a.story.some((s) => s.t === t)) a.story.push({ y, t }); if (a.story.length > 24) a.story.splice(1, 1); };

/** Enter a performance in the books of this one event. True if it is a personal best. */
export function addMark(g: Game, a: Athlete, ev: string, v: number, what: string, loud: boolean): boolean {
  const e = eventOf(ev), y = yearOf(g), crew = [a, ...(a.sport === 'rowing' ? g.athletes.filter((q) => q.id === a.partner) : [])];
  let best = false;
  for (const q of crew) {
    if (g.t >= windowT(g.next)) q.qs[ev] = Math.max(q.qs[ev] ?? 0, v);
    if (ev === q.ev && !q.team) note(g, q, v, 1);
    const s = q.sb[ev]; if (!s || s.y !== y || v > s.v) q.sb[ev] = { v, y };
    if (!e.gold) continue;
    const val = markValue(e, v, y), old = q.bests[ev];
    if (old && !beats(e, val, old.r)) continue;
    q.bests[ev] = { r: val, mark: fmt(e, val), y }; if (q === a) best = !!old;
  }
  if (!e.gold || !a.bests[ev]) return false;
  const val = markValue(e, v, y), txt = fmt(e, val);
  if (best && loud) toast(g, `${a.name} sets a personal best: ${txt} (${what}).`, 'good', a.id);
  if (recordable(e)) {
    if (tryRecord(g.ours, e, val, a.name, g.nat, y) && g.t - (g.from - 1893) * 12 > 40) { toast(g, `National record: ${a.name}, ${eventLabel(e, y)}, ${txt}.`, 'good', a.id); tell(a, y, `National record, ${eventLabel(e, y).toLowerCase()}`); if (g.side?.k === 'records') g.side.done++; }
    if (tryRecord(g.records, e, val, a.name, g.nat, y)) { toast(g, `World record! ${a.name}, ${eventLabel(e, y)}, ${txt}.`, 'good', a.id, 'World record'); tell(a, y, `World record, ${eventLabel(e, y).toLowerCase()}`); g.fame += 2; }
  }
  return best;
}
/** The event an athlete also competes in: the player's choice, or a sensible one from the same family. */
export function secondOf(g: Game, a: Athlete): EventDef | undefined {
  if (a.team || a.second === null || a.sport === 'rowing' || a.sport === 'tennis' || a.sport === 'equestrian') return undefined;
  const l = eventsSoon(yearOf(g)).filter((e) => e.id !== a.ev && eligible(a, e));
  if (a.second) return l.find((e) => e.id === a.second);
  const f = eventOf(a.ev).fam; return l.filter((e) => e.fam === f && eventOffset(a, e) > -6).sort((p, q) => eventOffset(a, q) - eventOffset(a, p))[0];
}
/** Nobody goes to the Games without a top three at a national championship. From 1924 there is a second door: top four or the standard at the Olympic qualifier.
 *  A top-four place at the autumn championships the year before opens both at once. Tennis goes by the world ranking. */
export const hasTicket = (g: Game, a: Athlete, ev = a.ev) => !!a.team || a.tix[ev] === g.next;
export function qualified(g: Game, a: Athlete, year: number, ev = a.ev): boolean {
  if (a.team && (year < 1960 || year < 1924)) return true;
  if (year < 1924) return a.tix[ev] === year;
  if (a.sport === 'tennis') return worldRank(a) <= 16;
  return a.inq[ev] === year;
}
/** How far along the road to the Games: nothing yet, a start at the qualifier, or in. */
export const stage = (g: Game, a: Athlete, ev = a.ev): 0 | 1 | 2 => (qualified(g, a, g.next, ev) ? 2 : hasTicket(g, a, ev) ? 1 : 0);
export function qualWhy(g: Game, a: Athlete, y: number, ev = a.ev): string {
  if (y < 1924) return hasTicket(g, a, ev) ? 'Has a place at the Games' : 'Needs a top three at your national championships';
  if (a.sport === 'tennis') return `World ranking ${worldRank(a)}, needs 16`;
  if (a.inq[ev] === y) return 'Has a place at the Games';
  const e = eventOf(ev), s = standardOf(y), mark = e.gold && e.unit !== 'pts' ? fmt(e, markValue(e, s, y)) : '';
  return hasTicket(g, a, ev) ? `At the qualifier: top four${mark ? `, or ${mark}` : ''}` : 'Needs a top three at your national championships';
}
/** Why this athlete may not start in this event; null when they may. The one rule book for screens, coaches and saves. */
export function entryWhy(g: Game, a: Athlete, e: EventDef, year: number): string | null {
  if (a.sport !== e.sport || !eligible(a, e)) return 'Different event';
  if (a.inj > 0) return 'Injured';
  if (a.up && a.up > g.t) return 'Unavailable';
  if (a.sport === 'rowing') { const p = g.athletes.find((q) => q.id === a.partner); if (!p) return 'No partner'; if (p.inj > 0 || (p.up && p.up > g.t)) return 'Partner out'; }
  if (a.sport === 'equestrian' && !a.horse) return 'No horse';
  return qualified(g, a, year, e.id) ? null : 'Not qualified';
}
export const canEnter = (g: Game, a: Athlete, e: EventDef, year: number) => entryWhy(g, a, e, year) === null;
export const perEvent = (e: { sport: string; kind: string }) => (e.kind === 'duel' || e.sport === 'rowing' ? 1 : 2);
/** Everyone who travels for these entries, rowing partners included. */
export function party(g: Game, entries: Entry[]): number[] {
  const s = new Set<number>(); for (const e of entries) for (const id of e.ids) { s.add(id); const a = g.athletes.find((q) => q.id === id); if (a?.sport === 'rowing' && a.partner) s.add(a.partner); }
  return [...s];
}
/** Seats needed: a football squad is more than one ticket. */
export const seats = (g: Game, ids: number[]) => ids.reduce((n, id) => n + (g.athletes.find((a) => a.id === id)?.team ? 3 : 1), 0);

/** Sensible default team for the Games: best entries first, nobody in more than two events. */
export function teamFrom(g: Game, y: number, evs: EventDef[], open = false): Entry[] {
  const out: Record<string, number[]> = {}, busy: Record<number, number> = {}, all: Array<{ a: Athlete; e: EventDef; v: number }> = [];
  for (const e of evs) for (const a of g.athletes) { const w = entryWhy(g, a, e, y); if (!w || (open && w === 'Not qualified')) all.push({ a, e, v: dayRating(g, a, y) + eventOffset(a, e) }); }
  all.sort((p, q) => q.v - p.v);
  for (const { a, e, v } of all) {
    const l = (out[e.id] ??= []);
    if (l.length >= perEvent(e) || (busy[a.id] ?? 0) >= (a.partner ? 1 : 2) || (a.ev !== e.id && v < goldLevel(y) - 14) || (a.partner && (busy[a.partner] ?? 0))) continue;
    l.push(a.id); busy[a.id] = (busy[a.id] ?? 0) + 1;
  }
  return Object.entries(out).filter(([, l]) => l.length).map(([ev, ids]) => ({ ev, ids }));
}

// ---------- looking ahead ----------
export interface Odds { gold: number; medal: number; top4: number }
export interface Projection { per: Record<string, Odds>; /** a likely range of medals */ lo: number; hi: number; mean: number; golds: number; top4: number }
let memo: { k: string; g: Game; p: Projection } | null = null;
/** Play every entered event many times over, as if the Games were today, and count what comes home. Uses none of the game's own luck. */
/** What an event will look like, without starting it or touching the luck. */
export const peek = (g: Game, ev: string, ids: number[]) => aside(g, hash(ev), () => makeContest(g, eventOf(ev), ids, { big: 1 }));
export function project(g: Game, entries: Entry[], n = 24): Projection {
  const k = `${g.t}|${g.next}|${n}|${JSON.stringify(entries)}|${g.athletes.map((a) => `${Math.round(a.skill * 4)}${Math.round(a.form)}${a.inj}`).join()}`;
  if (memo && memo.g === g && memo.k === k) return memo.p;
  const per: Projection['per'] = {}, tot: number[] = Array(n).fill(0); let golds = 0, top4 = 0;
  for (const { ev, ids } of entries) {
    const o: Odds = { gold: 0, medal: 0, top4: 0 };
    aside(g, hash(ev) + g.t * 31, () => { for (let i = 0; i < n; i++) {
      const c = makeContest(g, eventOf(ev), ids, { big: 2, venue: g.next }), keep = g.rs; let s = keep; const r = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
      while (!c.done) stepContest(g, c, Object.fromEntries(c.mine.map((m) => [m, autoTactic(c, m, r)])));
      const pl = c.mine.map((m) => c.list[m].place), m = pl.filter((p) => p <= 3).length; tot[i] += m; if (pl.some((p) => p === 1)) o.gold++; if (m) o.medal++; if (pl.some((p) => p <= 4)) o.top4++;
    } });
    o.gold /= n; o.medal /= n; o.top4 /= n; per[ev] = o; golds += o.gold; top4 += o.top4;
  }
  tot.sort((a, b) => a - b);
  const p = { per, lo: tot[Math.floor(n * 0.12)] ?? 0, hi: tot[Math.floor(n * 0.88)] ?? 0, mean: tot.reduce((a, b) => a + b, 0) / n, golds, top4 }; memo = { k, g, p }; return p;
}

// ---------- the world ranking ----------
export interface Ranked { id: number; name: string; nat: string; seed: number; born: number; sex: 'M' | 'W'; v: number; txt: string; me: boolean; medals: number; /** change since last year */ up: number }
/** Season standings in one event: marks where there are marks, points elsewhere. */
export function ranking(g: Game, ev: string): Ranked[] {
  const e = eventOf(ev), y = yearOf(g), show = (v: number) => (e.gold && e.unit !== 'pts' ? fmt(e, markValue(e, v, y)) : `${Math.max(0, Math.round(1000 + (v - goldLevel(y)) * 32))} pts`), wob = (id: number, q: number) => ((hash(`${id}${q}`) % 100) / 100 - 0.5) * 2.4;
  const l: Ranked[] = (g.rivals[ev] ?? []).map((q) => { const v = rivalNow(q, e.sport, y + 0.5) + wob(q.id, y); return { id: q.id, name: q.name, nat: q.nat, seed: q.seed, born: q.born, sex: q.sex, v, txt: show(v), me: false, medals: q.g + q.s + q.b, up: v - rivalNow(q, e.sport, y - 0.5) - wob(q.id, y - 1) }; });
  for (const a of g.athletes) {
    const s = a.sb[ev]; if (!s || s.y < y - 1 || (a.partner && a.partner < a.id && a.sport === 'rowing')) continue;
    const mate = a.sport === 'rowing' ? g.athletes.find((q) => q.id === a.partner) : undefined;
    l.push({ id: a.id, name: mate ? `${a.name} and ${mate.name}` : a.name, nat: g.nat, seed: a.seed, born: a.born, sex: a.sex, v: s.v, txt: show(s.v), me: true, medals: a.medals[0] + a.medals[1] + a.medals[2], up: 0 });
  }
  l.sort((a, b) => b.v - a.v);
  if (e.sport === 'tennis') for (const m of l.filter((x) => x.me)) { const a = g.athletes.find((x) => x.id === m.id)!, n = worldRank(a) - 1; l.splice(l.indexOf(m), 1); l.splice(Math.min(n, l.length), 0, { ...m, txt: `No. ${n + 1}` }); }
  return l;
}
export const monthsToGames = (g: Game) => gamesT(g.next) - g.t;
void SPORTS;
