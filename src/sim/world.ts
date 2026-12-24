import { COUNTRIES, NAMES, country } from '../data/countries';
import { EVENTS, SPORTS, eventsIn, goldLevel, type EventDef, type SportId } from '../data/sports';
import { clamp, curve, gauss, pick, rng, weighted, type Rng } from './rng';
import type { Game, Rec, Rival } from './types';

export const yearOf = (g: { t: number }) => 1893 + Math.floor(g.t / 12);
export const monthOf = (g: { t: number }) => g.t % 12;
export const decYear = (g: { t: number }) => 1893 + g.t / 12;
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
let live: { g: Game; r: Rng } | null = null;
/** Random stream tied to the save, so a reload does not reroll the past. */
export function R(g: Game): Rng {
  if (!live || live.g !== g) live = { g, r: rng(g.seed + g.t * 7919 + g.tick) };
  return live.r;
}
export const newId = (g: Game) => ++g.tick;

export function makeName(r: Rng, nat: string, sex: 'M' | 'W'): string {
  const c = country(nat), b = NAMES[c.bank], f = pick(r, sex === 'M' ? b.m : b.f), s = pick(r, b.s);
  return c.bank === 'chinese' || c.bank === 'korean' ? `${s} ${f}` : `${f} ${s}`;
}
export const lastName = (n: string, nat?: string) => { const p = n.split(' '); return nat && ['chinese', 'korean'].includes(country(nat).bank) ? p[0] : p[p.length - 1]; };
export const natPower = (nat: string, year: number) => curve(country(nat).power, year);

export const eventSex = (r: Rng, e: EventDef): 'M' | 'W' => (e.sex === 'X' ? (r() < 0.5 ? 'M' : 'W') : e.sex);

export function newRival(g: Game, r: Rng, e: EventDef, year: number, ageNow?: number): Rival {
  const def = SPORTS[e.sport];
  const nat = weighted(r, COUNTRIES, (c) => (c.code === g.nat ? 0 : (natPower(c.code, year) ** 1.45) * (0.35 + ((c.love[e.sport] ?? 0) / 6) ** 1.6))).code;
  const sex = eventSex(r, e);
  const at = def.peak[0] + r() * Math.min(9, def.peak[1] - def.peak[0]) + 1;
  // when one nation wins everything, the others study it
  const last = g.history[g.history.length - 1], golds = last ? Object.keys(last.ev).length : 0;
  const lead = golds ? Math.max(0, (last.table[g.nat]?.[0] ?? 0) / golds - 0.1) : 0;
  const G = goldLevel(year + 3) + Math.min(7, lead * 26);
  const star = r() < 0.12;
  const peak = clamp(G - 1.2 - Math.abs(gauss(r)) * 7 + (star ? 6 + r() * 4 : 0) + ((country(nat).love[e.sport] ?? 0) - 4) * 0.22, 30, 101);
  const age = ageNow ?? def.peak[0] - 2 + r() * 3;
  return { id: newId(g), seed: Math.floor(r() * 1e9), name: makeName(r, nat, sex), nat, sex, born: Math.round((year - age) * 10) / 10, peak: Math.round(peak * 10) / 10, at: Math.round(at * 10) / 10, g: 0, s: 0, b: 0 };
}
export function rivalNow(q: Rival, sport: SportId, year: number): number {
  const d = SPORTS[sport], age = year - q.born, w = Math.max(4, (d.peak[1] - d.peak[0]) * 0.9);
  const off = age < q.at ? (q.at - age) / 5.2 : Math.max(0, age - q.at - w * 0.35) / w;
  return q.peak - off * off * 7 - (age < q.at ? (q.at - age) * 0.5 : 0);
}
const FIELD = 11;
export function fillRivals(g: Game, year: number): void {
  const r = R(g);
  const on = new Set(eventsIn(year + 3).map((e) => e.id));
  for (const id of Object.keys(g.rivals)) if (!on.has(id)) delete g.rivals[id];
  for (const e of EVENTS) {
    if (!on.has(e.id)) continue;
    const def = SPORTS[e.sport];
    const list = (g.rivals[e.id] ??= []);
    const fresh = list.length === 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const age = year - list[i].born;
      if (age > Math.min(def.retire, 60) - 1 + (list[i].id % 4) || (age > def.peak[1] + 1 && r() < 0.22)) list.splice(i, 1);
    }
    while (list.length < FIELD) list.push(newRival(g, r, e, year, fresh ? def.peak[0] - 1 + r() * (Math.min(def.peak[1], 40) - def.peak[0] + 3) : undefined));
  }
}

/** The mark a rating is worth, in the event's own unit. */
export function markValue(e: EventDef, rating: number, year: number): number {
  const gold = curve(e.gold!, year);
  return gold * (1 + e.k! * (rating - goldLevel(year)));
}
export function fmt(e: EventDef, v: number): string {
  switch (e.unit) {
    case 's': return v.toFixed(2);
    case 'm': return `${v.toFixed(2)} m`;
    case 'kg': return `${Math.round(v * 2) / 2} kg`;
    case 'pts': return e.sport === 'gymnastics' ? v.toFixed(2) : v.toFixed(1);
    case 'time': {
      const h = Math.floor(v / 3600), m = Math.floor((v % 3600) / 60), s = v % 60;
      if (h) return `${h}:${String(m).padStart(2, '0')}:${String(Math.floor(s)).padStart(2, '0')}`;
      return m ? `${m}:${s.toFixed(v < 700 ? 1 : 0).padStart(v < 700 ? 4 : 2, '0')}` : s.toFixed(1);
    }
    default: return '';
  }
}
export const lowerWins = (e: EventDef) => (e.k ?? 0) < 0;
export const beats = (e: EventDef, a: number, b: number) => (lowerWins(e) ? a < b : a > b);

export function tryRecord(book: Record<string, Rec>, e: EventDef, v: number, n: string, c: string, y: number): boolean {
  const old = book[e.id];
  if (old && !beats(e, v, old.v)) return false;
  book[e.id] = { v, m: fmt(e, v), n, c, y };
  return true;
}
