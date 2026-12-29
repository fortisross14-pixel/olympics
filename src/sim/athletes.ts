import { envelope, sizeOfPlan, wornBy } from '../data/care';
import { country } from '../data/countries';
import { BUILDINGS, LEVEL_NAME, standardLevel } from '../data/buildings';
import { gamesT, hostOf, isWar, methodOf, type Method } from '../data/methods';
import { waysOf } from '../data/institution';
import { COMBAT, SPORTS, eventOf, eventsSoon, goldLevel, nextGames, type BuildingId, type EventDef, type SportId } from '../data/sports';
import { BLOCKS, mixOf, type BlockId, type Three } from '../data/training';
import { giftLift, giftOf } from '../data/gifts';
import { DAYS, REACH, REPORTS, type Days, type Reach } from '../data/trials';
import { bond, bondOn, breakthrough, has } from './bond';
import { boardGrowth, boardRest, townPlaces, villageBeds } from './deeds';
import { grounds, linked } from './ground';
import { clamp, gauss, pick, weighted, type Rng } from './rng';
import { sizeOf } from './ground';
export { sizeOf };
import { calm, coachEffect, coachOf, craftFor, teaching, teachingIn } from './coaching';
import type { Ask, Athlete, Building, Coach, Game, Load, Prospect, TraitId } from './types';
import { R, decYear, eventSex, foreName, lastName, makeName, monthOf, newId, yearOf, fmt, markValue } from './world';

export const ageOf = (g: Game, a: { born: number }) => Math.floor(decYear(g) - a.born);
export const mods = (g: Game): Method[] => g.methods.map(methodOf);
const sum = (g: Game, k: 'fatigue' | 'injury' | 'form' | 'nerve' | 'money' | 'prospects' | 'career' | 'gauge' | 'travel' | 'upkeep' | 'pot') => mods(g).reduce((s, m) => s + (m[k] ?? 0), 0);
export { sum as modSum };

// ---------- the campus ----------
export const ready = (b: Building) => b.wip === 0 || b.lv > 0;
export const levelOf = (g: Game, id: string) => g.buildings.reduce((m, b) => (b.b === id ? Math.max(m, b.lv) : m), 0);
export function touching(g: Game, b: Building, id: string): number {
  const s = sizeOf(b); let best = 0;
  for (const o of g.buildings) {
    if (o.b !== id || o.lv < 1) continue;
    const q = sizeOf(o);
    const gx = Math.max(o.x - (b.x + s.w), b.x - (o.x + q.w)), gz = Math.max(o.z - (b.z + s.d), b.z - (o.z + q.d));
    if (Math.max(gx, gz) <= 1) best = Math.max(best, quality(g, o));
  }
  return best;
}
/** 1 = up to today's standard; lower when outdated, higher when ahead of its time. */
export const quality = (g: Game, b: Building) => clamp((1 + (BUILDINGS[b.b].max > 1 ? b.lv - standardLevel(yearOf(g)) : 0) * 0.24 + (b.fine ?? 0) * 0.06 - wornBy(b) / 100) * (b.wip > 0 && b.lv > 0 ? 0.85 : 1) * (linked(g, b) ? 1.05 : 1), 0.35, 1.6);
/** The same, part by part, for the building's own page. */
export function qualityParts(g: Game, b: Building): Array<{ t: string; v: number }> {
  const age = b.lv - standardLevel(yearOf(g)), o = [{ t: age < 0 ? `Built for ${LEVEL_NAME[b.lv].toLowerCase()} standards` : age > 0 ? 'Ahead of its time' : 'Up to the standard of the day', v: Math.round(age * 24) }];
  if (wornBy(b) >= 0.5) o.push({ t: 'Needs repairs', v: -Math.round(wornBy(b)) }); if (b.fine) o.push({ t: 'Finer equipment', v: b.fine * 6 }); if (!linked(g, b)) o.push({ t: 'No road to the gate', v: -5 }); if (b.wip > 0 && b.lv > 0) o.push({ t: 'Building works', v: -15 }); return o;
}
const levelQ = (g: Game, id: BuildingId) => g.buildings.reduce((n, b) => (b.b === id && b.lv > 0 ? Math.max(n, quality(g, b)) : n), 0);
/** How far a long-term programme has come, 0 to 1. */
export const progress = (g: Game, id: string) => g.progs[id]?.v ?? 0;
export const beds = (g: Game) => g.buildings.reduce((s, b) => s + (b.b === 'dorm' && b.lv > 0 ? 2 + b.lv * 2 : 0), villageBeds(g));
export const boarders = (g: Game) => g.athletes.filter((a) => a.far && !a.team).length;
const near1 = (b: Building, o: Building) => { const s = sizeOf(b), q = sizeOf(o); return Math.max(o.x - (b.x + s.w), b.x - (o.x + q.w), o.z - (b.z + s.d), b.z - (o.z + q.d)) <= 1; };
/** The venue an annex works for: the nearest thing it may join, one path away at most. */
export const wingOf = (g: Game, w: Building): Building | undefined => g.buildings.find((b) => b.lv > 0 && BUILDINGS[w.b].joins?.includes(b.b) && near1(w, b));
/** Open annexes of a venue. */
export const wingsAt = (g: Game, b: Building): Building[] => g.buildings.filter((w) => w.lv > 0 && BUILDINGS[w.b].joins?.includes(b.b) && wingOf(g, w)?.id === b.id);
export const WING = { places: 2, tech: 0.15, crowd: 1.4 };
/** The annex where an athlete does their technique, if their venue has one. */
export const annexFor = (g: Game, a: Athlete): Building | undefined => { const h = homeFor(g, a), e = eventOf(a.ev); return h && !a.team ? wingsAt(g, h).find((w) => BUILDINGS[w.b].helps?.(e)) : undefined; };
/** How many can train in one building. Without a road half the equipment never arrives. */
export function seats(g: Game, b: Building): number {
  const [base, per] = BUILDINGS[b.b].room ?? [99, 0]; if (b.lv < 1) return 0;
  return Math.ceil((base + per * (b.lv - 1) + 2 * (b.big ?? 0) + WING.places * wingsAt(g, b).filter((w) => BUILDINGS[w.b].helps).length) * (linked(g, b) ? 1 : 0.5));
}
/** How many athletes a sport's venues can train, and how many there are. Sports in one hall share the places. */
export function placesOf(g: Game, s: SportId): { of: number; used: number } {
  const id = SPORTS[s].home; const own = g.buildings.reduce((n, b) => n + (b.b === id ? seats(g, b) : 0), 0); return { of: own ? Math.max(1, own + townPlaces(g, id)) : 0, used: g.athletes.filter((a) => !a.team && SPORTS[a.sport].home === id).length };
}
/** Which of several venues of a kind an athlete uses: where they were put, or the best one with a place left. */
export function homeFor(g: Game, a: Athlete): Building | undefined {
  const id = SPORTS[a.sport].home, l = g.buildings.filter((b) => b.b === id && b.lv > 0); if (l.length < 2) return l[0]; const mine = l.find((b) => b.id === a.at); if (mine) return mine;
  return l.find((b) => b.id === roster(g, id).get(a.id)) ?? [...l].sort((p, q) => quality(g, q) - quality(g, p) || p.id - q.id)[0];
}
/** Everybody of one kind of venue at once: athlete to building. Whoever was put somewhere stays there; the rest fill the best one first. */
export function roster(g: Game, id: BuildingId): Map<number, number> {
  if (kept?.g !== g) return arrange(g, id); let m = kept.by.get(id); if (!m) kept.by.set(id, m = arrange(g, id)); return m;
}
let kept: { g: Game; by: Map<BuildingId, Map<number, number>> } | null = null;
/** While nobody moves and nothing is built, the places are worked out once. */
export function steady(g: Game, fn: () => void): void { kept = { g, by: new Map() }; try { fn(); } finally { kept = null; } }
function arrange(g: Game, id: BuildingId): Map<number, number> {
  const l = g.buildings.filter((b) => b.b === id && b.lv > 0), all = g.athletes.filter((x) => !x.team && SPORTS[x.sport].home === id), out = new Map<number, number>(); if (!l.length) return out;
  const left = new Map(l.map((b) => [b.id, seats(g, b) - all.filter((x) => x.at === b.id).length])), best = [...l].sort((p, q) => quality(g, q) - quality(g, p) || p.id - q.id);
  for (const x of all) { if (l.some((b) => b.id === x.at)) { out.set(x.id, x.at!); continue; } const b = best.find((q) => left.get(q.id)! > 0) ?? best[0]; out.set(x.id, b.id); left.set(b.id, left.get(b.id)! - 1); } return out;
}
/** Meals, doctors and scientists only stretch so far: how many are looked after, and how many need it. */
export function service(g: Game, id: BuildingId): { of: number; need: number; share: number } {
  const c = BUILDINGS[id].serves!, need = g.athletes.filter((a) => !a.team).length, of = g.buildings.reduce((n, b) => n + (b.b === id && b.lv > 0 ? c[b.lv - 1] * (linked(g, b) ? 1 : 0.5) : 0), 0); return { of, need, share: need ? Math.min(1, of / need) : 1 };
}
export const homeOf = (g: Game, s: SportId): Building | undefined => g.buildings.filter((b) => b.b === SPORTS[s].home && b.lv > 0).sort((a, b) => b.lv - a.lv)[0];
/** Sports whose stamina comes from the sport itself. Everybody else runs on the track. */
export const ENDURE: SportId[] = ['athletics', 'swimming', 'rowing', 'cycling', 'triathlon', 'football'];
export const trackOf = (g: Game): Building | undefined => g.buildings.find((b) => b.b === 'track' && b.lv > 0);
/** Sports we may work in: in the agreement, with a venue that stands. */
export const openSports = (g: Game): SportId[] => {
  const y = nextGames(yearOf(g)), soon = new Set(eventsSoon(yearOf(g)).map((e) => e.sport));
  return (Object.keys(SPORTS) as SportId[]).filter((s) => soon.has(s) && SPORTS[s].from <= y && g.pact.sports.includes(s) && homeOf(g, s));
};
export interface VenueFx { q: number; clinic: number; canteen: number; lab: number; garden: number; /** an annex for their event */ wing: number }
export function venueFx(g: Game, a: Athlete): VenueFx {
  const h = homeFor(g, a);
  if (!h) return { q: 0.35, clinic: 0, canteen: 0, lab: 0, garden: 0, wing: 0 };
  const near = (id: string) => { const t = touching(g, h, id); return (t || (g.buildings.some((b) => b.b === id && b.lv > 0) ? 0.35 : 0)) * service(g, id as BuildingId).share; };
  return { q: quality(g, h), clinic: near('clinic'), canteen: near('canteen'), lab: near('lab'), garden: grounds(g, h), wing: annexFor(g, a) ? WING.tech : 0 };
}

// ---------- three abilities ----------
const dot = (w: Three, x: Three) => w[0] * x[0] + w[1] * x[1] + w[2] * x[2];
/** Recompute the two headline numbers from the three abilities. */
export function resum(a: Athlete): void { if (a.team) return; const w = mixOf(eventOf(a.ev)); a.skill = dot(w, a.ab); a.pot = dot(w, a.cap); }
/** Three values around a mean that still average out to it in this event's mix. */
export function around(r: Rng, mean: number, w: Three, spreadBy: number, hi: number): Three {
  const d = [0, 1, 2].map(() => gauss(r) * spreadBy) as Three, m = dot(w, d);
  return d.map((x) => clamp(mean + x - m, 12, hi)) as Three;
}
export function lift(a: Athlete, by: number): void { a.ab = a.ab.map((x) => clamp(x + by, 10, 99)) as Three; if (a.team) a.skill += by; else resum(a); }
export function liftCap(a: Athlete, by: number): void { a.cap = a.cap.map((x) => clamp(x + by, 10, 99)) as Three; if (a.team) a.pot += by; else resum(a); }
/** What the scouts believe each ceiling to be. */
export const seenCap = (a: Athlete, i: number) => clamp(a.cap[i] + a.fog * [1, -0.7, 0.8][(i + a.seed) % 3], a.ab[i], 99);
/** How far they can go, as far as anybody can tell: the truth is somewhere in between. */
export const seenPot = (a: Athlete): [number, number] => [Math.max(a.skill, a.pot + a.fog - a.wide), Math.max(a.skill + 0.5, a.pot + a.fog + a.wide)];
/** Five stars is what usually wins gold; every star less is about four rating points. */
export const starsFor = (v: number, y: number) => clamp(Math.round((5 - (goldLevel(y) - v) / 4.2) * 2) / 2, 0.5, 5);
export const starRange = (g: Game, a: Athlete): [number, number] => { const y = Math.max(g.next, yearOf(g) + 3), [lo, hi] = seenPot(a); return [starsFor(lo, y), starsFor(hi, y)]; };
/** A guess with a known margin: the scouts are never further off than they say. */
export function guess(g: Game, r: Rng, a: Athlete, wide: number): void { a.wide = Math.round(wide * (1 - 0.07 * (g.staff.scout?.q ?? 0)) * (1 - 0.06 * levelOf(g, 'scouts')) * 10) / 10; a.fog = (r() * 2 - 1) * a.wide * 0.9; }
export function setEvent(a: Athlete, id: string): void {
  if (a.ev === id) return;
  const same = eventOf(a.ev).fam === eventOf(id).fam; a.ev = id; if (a.second === id) a.second = undefined; a.ab[2] = Math.max(15, a.ab[2] - (same ? 2 : 6)); a.ms = []; a.bt = 0; resum(a);
}

// ---------- new people ----------
const TR: Array<[TraitId, number]> = [['none', 8], ['tough', 1], ['glass', 1], ['bigday', 1], ['nervy', 1], ['worker', 1.2], ['lazy', 1], ['leader', 0.8], ['late', 0.8], ['natural', 0.7]];
export const eraDiff = (y: number) => clamp(1 + (y - 1905) / 22, 1, 7);

/** A name whose surname nobody on campus, on the waiting list or in the room already has. */
function newName(g: Game, r: Rng, sex: 'M' | 'W'): string {
  const last = new Set([...g.recent, ...g.athletes.map((a) => a.name), ...g.wanted.map((w) => w.p.a.name), ...g.pool.map((c) => c.name), ...g.coaches.map((c) => c.name)].map((n) => lastName(n, g.nat))), first = new Set(g.athletes.map((a) => foreName(a.name, g.nat))), full = new Set(g.legends.map((l) => l.name));
  let n = makeName(r, g.nat, sex); for (let i = 0; i < 40 && (last.has(lastName(n, g.nat)) || full.has(n) || (i < 20 && first.has(foreName(n, g.nat)))); i++) n = makeName(r, g.nat, sex);
  g.recent = [...g.recent.slice(-19), n]; return n;
}
export function makeAthlete(g: Game, r: Rng, e: EventDef, o: { age?: number; skill?: number; pot?: number; lift?: number; /** 0 raw teenager, 1 fully grown */ ripe?: number } = {}): Athlete {
  const y = decYear(g), d = SPORTS[e.sport], G = goldLevel(y + 4), sex = eventSex(r, e);
  const age = o.age ?? d.peak[0] - 5.5 + r() * 4.5 + (d.peak[0] > 25 ? 1.5 : 0);
  const scouts = g.buildings.find((b) => b.b === 'scouts' && b.lv > 0);
  const love = country(g.nat).love[e.sport] ?? 0;
  // nobody has ever looked for talent here, so the first few trials find the obvious ones
  const virgin = clamp((40 - g.t) / 12, 0, 1) * [1, 1, 0.8, 0.55][country(g.nat).play ?? 2], raw = o.pot ?? G - 10.6 + virgin * 4.3 + gauss(r) * 5 + love * 0.22 + giftLift(g.gifts[giftOf(e)]) + (o.lift ?? 0) + (scouts ? 0.5 + quality(g, scouts) * 1.2 : 0) + sum(g, 'pot') + progress(g, 'schools') * 1.9;
  // true champions stay rare however good the campus is
  const pot = clamp(raw > G - 1.5 ? G - 1.5 + (raw - G + 1.5) * 0.4 : raw, 38, 98);
  const skill = o.skill ?? clamp(o.ripe !== undefined ? pot - 21 + o.ripe * 17 + virgin * 3 + gauss(r) * 2 : pot - 13 + virgin * 5 - r() * 9 - Math.max(0, d.peak[0] - 1 - age) * 1.4, 22, pot - 3);
  const trait = weighted(r, TR, (t) => t[1])[0];
  const w = mixOf(e), cap = around(r, pot, w, 5.5, 99), ab = around(r, skill, w, 4.5, 97).map((x, i) => Math.min(x, cap[i] - 1)) as Three;
  const a: Athlete = {
    ab, cap, block: 'all', bt: 0, b0: skill, aim: 3, likes: Math.floor(r() * 5),
    id: newId(g), seed: Math.floor(r() * 1e9), name: newName(g, r, sex), sex, sport: e.sport, ev: e.id, born: Math.round((y - age) * 10) / 10, since: g.t,
    skill, pot, form: 50, fat: 12, nerve: 20 + r() * 25, mor: 65, inj: 0, load: 2, comp: 1, lever: d.levers[0]?.id ?? '', g: 40, trait,
    fog: 0, wide: 0, tix: {}, inq: {}, medals: [0, 0, 0], games: [], bests: {}, qs: {}, sb: {}, story: [], ms: [], vs: [], log: [],
  };
  guess(g, r, a, 5);
  aheadGauge(g, a, r); resum(a); return a;
}
/** Where the sport's own gauge starts for somebody new to it. */
export function aheadGauge(g: Game, a: Athlete, r: Rng = R(g)): void {
  const e = eventOf(a.ev), y = decYear(g); a.g = 40;
  if (e.sport === 'boxing') a.g = 92;
  if (e.sport === 'tennis') a.g = 18;
  if (e.sport === 'fencing' || e.sport === 'cycling') a.g = 30;
  if (e.sport === 'shooting') a.g = 24 + r() * 18;
  if (e.sport === 'equestrian') a.g = 0;
  if (e.sport === 'judo') a.g = 10;
  if (e.sport === 'gymnastics') { a.diff = Math.max(1, Math.round(eraDiff(y) - 1)); a.g = 62; }
  if (e.sport === 'triathlon') a.legs = [0, 0, 0].map(() => Math.round(-9 + r() * 10)) as [number, number, number];
  if (e.sport === 'climbing') a.sty = [0, 0, 0].map(() => Math.round(25 + r() * 25)) as [number, number, number];
}
export function makeTeam(g: Game, r: Rng, e: EventDef): Athlete {
  const a = makeAthlete(g, r, e, { age: 25, skill: goldLevel(yearOf(g)) - 24, pot: goldLevel(yearOf(g)) - 20 });
  a.skill = goldLevel(yearOf(g)) - 24; a.pot = a.skill + 4; a.team = true; a.trait = 'none'; a.comp = 1; a.g = 40; a.fog = 0; a.nerve = 40; a.squad = { age: 25, chem: 45, pol: 'blend' };
  return a;
}
export function makeCoach(g: Game, r: Rng, minQ = 0, main?: number): Coach {
  const hq = levelOf(g, 'hq'), sex = yearOf(g) > 1960 && r() < 0.35 ? 'W' : 'M';
  const q = clamp(Math.round(1 + r() * 2.2 + (hq - standardLevel(yearOf(g))) * 0.4 + minQ + progress(g, 'coaching') * 0.9 + (r() < 0.12 ? 1.4 : 0)), 1, 5);
  return { id: newId(g), seed: Math.floor(r() * 1e9), name: newName(g, r, sex), sex, q, wage: 0, born: yearOf(g) - 34 - Math.floor(r() * 22), sk: craftFor(r, q, main) };
}
export const costScale = (y: number) => (y < 1920 ? 1 : y < 1950 ? 1.35 : y < 1976 ? 1.9 : y < 2000 ? 2.7 : 3.4);
export const coachWage = (g: Game, c: Coach) => Math.round((0.5 + c.q * 0.75) * (g.athletes.some((a) => a.coach === c.id) ? 1 : 0.4) * costScale(yearOf(g)) * 10) / 10;
export const coachFee = (g: Game, c: Coach) => Math.round(((8 + c.q * c.q * 6) * costScale(yearOf(g))) / 5) * 5;
/** What each sport may spend: thrifty, normal or generous, and what that does to progress. */
export const FUND = envelope('sport').size;
export const fundOf = (g: Game, s: SportId) => FUND[g.fund[s] ?? g.plan.sport];
export const stipend = (g: Game, a: Athlete) => Math.round(fundOf(g, a.sport).cost * (a.team ? 2.5 : 0.45 + a.skill / 110 + (yearOf(g) >= 1984 ? Math.max(0, a.skill - 70) * 0.03 : 0)) * costScale(yearOf(g)) * 10) / 10;
export const compCost = (g: Game, a: Athlete) => Math.round(([0, 0.5, 1.25][compOf(a)] * (isWar(yearOf(g), monthOf(g)) ? 0 : 1)) * (a.team ? 2 : 1) * costScale(yearOf(g)) * (1 + sum(g, 'travel')) * 10) / 10;
export const leverCost = (g: Game, a: Athlete) => Math.round((SPORTS[a.sport].levers.find((l) => l.id === a.lever)?.cost ?? 0) * 0.55 * costScale(yearOf(g)) * 10) / 10;

/** Why good people want to come and train here, sport by sport. Out of 100. */
export function appeal(g: Game, s: SportId): { total: number; parts: Array<{ n: string; v: number; max: number }> } {
  const h = homeOf(g, s), dorm = g.buildings.filter((b) => b.b === 'dorm' && b.lv > 0).sort((a, b) => b.lv - a.lv)[0], c = teachingIn(g, s, eventsSoon(yearOf(g)).map((e) => e.id));
  const parts = [
    { n: BUILDINGS[SPORTS[s].home].name, v: h ? 26 * Math.min(1.25, quality(g, h)) : 0, max: 32 }, { n: 'Coach', v: c * 5, max: 25 },
    { n: 'Road to the gate', v: h && linked(g, h) ? 4 : 0, max: 4 }, { n: 'Gardens and trees', v: Math.min(6, h ? grounds(g, h) * 6 : 0), max: 6 },
    { n: 'Village clubs', v: progress(g, 'clubs') * 8, max: 8 }, { n: 'Residence', v: dorm ? 10 * Math.min(1.25, quality(g, dorm)) : 0, max: 12 }, { n: 'Fame', v: Math.min(25, Math.sqrt(g.fame) * 2.6), max: 25 },
    ...(g.star && g.star.sport === s && g.star.until > g.t ? [{ n: 'A champion trains here', v: 8, max: 8 }] : []),
  ];
  return { total: Math.round(parts.reduce((n, p) => n + p.v, 0)), parts };
}
/** The same well cannot be drawn from every season: 0 fresh, 1 just used. */
export const trialKey = (who: Reach, ev: string) => `${who}|${ev}`;
export const drained = (g: Game, key: string) => clamp(1 - (g.t - (g.trialLog[key] ?? -99)) / 14, 0, 1);
/** Events somebody could be tried out for: there is a venue, and the event is or will soon be on the programme. */
export const trialEvents = (g: Game, sport?: SportId) => { const open: SportId[] = openSports(g).filter((s) => s !== 'football'); return eventsSoon(yearOf(g)).filter((e) => open.includes(e.sport) && (!sport || e.sport === sport)); };
export interface Call { who: Reach; days: Days; rep: Days; /** how many hear of it in time */ crowd?: number; /** exactly this many */ n?: number; lift?: number }
/** How many people will come, all events together. */
export function turnout(g: Game, evs: string[], c: Call): number {
  if (!evs.length) return 0; const W = REACH[c.who], dry = evs.reduce((n, e) => n + drained(g, trialKey(c.who, e)), 0) / evs.length, pull = evs.reduce((n, e) => n + (appeal(g, eventOf(e).sport).total - 45) * 0.03, 0) / evs.length;
  return clamp(Math.round((DAYS[c.days].people * W.crowd * (c.crowd ?? 1) + pull + sum(g, 'prospects') + progress(g, 'clubs') * 1.2) * waysOf(g.nat).people * (1 - dry * 0.35)), c.who === 'scouts' ? 1 : 2, 12);
}
/** The people who turn up, and only for the events that were announced. Better facilities, coaches and fame bring more of them, and better ones.
 *  All ages come: the older ones are better today, the younger ones have further to go. */
export function recruits(g: Game, evs: string[], c: Call): Prospect[] {
  const r = R(g), W = REACH[c.who], D = DAYS[c.days], P = REPORTS[c.rep], y = yearOf(g), out: Prospect[] = []; if (!evs.length) return [];
  const n = c.n ?? turnout(g, evs, c), of = evs.map((_, i) => Math.floor(n / evs.length) + (i < n % evs.length ? 1 : 0));
  evs.forEach((id, k) => { for (let i = 0; i < of[k]; i++) {
    const e = eventOf(id), dry = drained(g, trialKey(c.who, id)), far = r() > W.near, top = SPORTS[e.sport].peak[0], ripe = W.young ? undefined : clamp((i + 0.15 + r() * 0.7) / of[k], 0, 1);
    const a = makeAthlete(g, r, e, { lift: W.lift + (c.lift ?? 0) + sizeOfPlan('youth', g.plan.youth).gain + (g.tier >= 3 ? 0.5 : 0) + (appeal(g, e.sport).total - 45) * 0.06 + (far ? 1 : -0.6) - dry * 3 + (ripe === undefined ? 0 : 3.2 - ripe * 6.4), age: ripe !== undefined ? 15 + ripe * (top + 3 - 15) : 14.2 + r() * 2.4, ripe });
    if (W.young) a.ab = a.ab.map((x) => Math.max(15, x - 3)) as Three;
    // a teenager is a guess, a grown athlete is what you see
    resum(a); guess(g, r, a, P.wide * D.blur * (ripe === undefined ? 1.25 : 1.25 - ripe * 0.55)); a.far = far;
    const up = a.pot - goldLevel(y + 5), see = up + a.fog, p: Prospect = { a, day: dayRating(g, a) + gauss(r) * 1.2, blur: P.now * D.blur, deep: c.rep, fee: signFee(g, a, see), pitch: pick(r, see > 2 ? PITCH.hot : see > -6 ? PITCH.good : PITCH.ok) };
    // the good ones can afford to be choosy
    if (r() < clamp(0.2 + (up + 6) * 0.05, 0.08, 0.75)) { const ask = wish(g, r, a, up); if (ask === 'study') a.study = true; else if (ask) p.ask = ask; }
    out.push(p);
  } });
  for (const id of evs) out.filter((p) => p.a.ev === id).sort((a, b) => b.day! - a.day!).forEach((p, i) => { p.rank = i + 1; });
  return out;
}
export const signFee = (g: Game, a: Athlete, up: number) => Math.round((4 + Math.max(0, a.skill - 35) * 0.42 + Math.max(0, up + 12) * 0.5) * costScale(yearOf(g)));
function wish(g: Game, r: Rng, a: Athlete, up: number): Ask | 'study' | null {
  const o: Array<Ask | 'study'> = ['study'], h = homeOf(g, a.sport), cq = Math.floor(teaching(g, a.ev));
  if (cq < 4) o.push({ k: 'coach', n: Math.min(4, Math.max(2, cq + 1, up > 2 ? 3 : 0)) });
  if (h && h.lv < 5 && (h.lv < standardLevel(yearOf(g) + 4) || up > 0)) o.push({ k: 'venue', n: h.lv + 1 });
  if (!levelOf(g, 'canteen')) o.push({ k: 'canteen', n: 1 });
  if (!levelOf(g, 'clinic') && yearOf(g) >= 1902) o.push({ k: 'clinic', n: 1 });
  return pick(r, o);
}
export const askText = (a: Athlete, k: Ask): string => k.k === 'coach' ? `Wants a coach worth ${k.n} stars in this event` : k.k === 'venue' ? `Wants a level ${k.n} ${BUILDINGS[SPORTS[a.sport].home].name.toLowerCase()}` : k.k === 'canteen' ? 'Wants a canteen' : 'Wants a clinic on campus';
export const askMet = (g: Game, a: Athlete, k?: Ask): boolean => !k || (k.k === 'coach' ? teaching(g, a.ev) >= k.n : k.k === 'venue' ? (homeOf(g, a.sport)?.lv ?? 0) >= k.n : levelOf(g, k.k) > 0);
const PITCH = {
  hot: ['The scouts stopped talking when this one started.', 'Won in borrowed shoes.', 'Coaches from three regions are asking.', 'A once-in-a-decade find, if the scouts are right.'],
  good: ['Raw, quick to learn.', 'Second at the national championships.', 'Trains before work, every day.', 'Good hands, good head.'],
  ok: ['Solid and cheap to keep.', 'Would make up the numbers well.', 'Keen. Very keen.', 'Local favourite, honest effort.'],
};

// ---------- how good are they today ----------
export function sportEffect(g: Game, a: Athlete, year = g.next): number {
  const G = a.g;
  switch (a.sport) {
    case 'athletics': return (G - 50) * 0.04;
    case 'swimming': return (G - 50) * 0.12 - Math.max(0, a.fat - 18) * 0.13;
    case 'weightlifting': return (G - 50) * 0.03;
    case 'wrestling': return (G - 45) * 0.11;
    case 'fencing': return (G - 45) * 0.09;
    case 'tennis': return (G - 60) * 0.06;
    case 'shooting': return (G - 52) * 0.17;
    case 'gymnastics': return clamp(((a.diff ?? 1) - eraDiff(year)) * 3.1, -9, 6) + (G - 72) * 0.12;
    case 'cycling': return (G - 58) * 0.13;
    case 'rowing': return a.partner ? (G - 45) * 0.13 : -30;
    case 'boxing': return (G - 66) * 0.14;
    case 'archery': return (G - 45) * 0.2 * hostOf(year).wind + (G - 45) * 0.03;
    case 'football': return a.squad ? (a.squad.chem - 55) * 0.07 - Math.abs(a.squad.age - 27) * 0.75 + 0.8 : 0;
    case 'equestrian': { if (!a.horse) return -24; const h = decYear(g) - a.horse.born; const prime = h < 7 ? -4 : h <= 15 ? 0 : -(h - 15) * 2; return (a.horse.q - 60) * 0.26 + prime + (G - 50) * 0.08; }
    case 'judo': return G * 0.075 - Math.max(0, a.fat - 30) * 0.05;
    case 'triathlon': return Math.min(...(a.legs ?? [0, 0, 0])) * 0.75;
    case 'climbing': return ((a.sty ?? [0, 0, 0])[g.route] - 55) * 0.13;
  }
}
export function dayRating(g: Game, a: Athlete, year?: number): number {
  const d = SPORTS[a.sport];
  const p = a.partner ? g.athletes.find((x) => x.id === a.partner) : undefined;
  const base = p ? (a.skill + p.skill) / 2 : a.skill;
  const fat = a.sport === 'swimming' ? 0 : Math.max(0, a.fat - 35) * 0.07;
  return base + (a.form - 50) * d.form + sportEffect(g, a, year) - fat - (a.inj > 0 ? 9 : 0) + (a.mor - 60) * 0.02;
}
/** The same sum, item by item, for explaining a result. */
export function rateParts(g: Game, a: Athlete, year: number): Array<[string, number]> {
  const d = SPORTS[a.sport], l: Array<[string, number]> = [[a.form >= 50 ? 'In form' : 'Out of form', (a.form - 50) * d.form], [a.team ? (a.squad && a.squad.chem >= 55 ? 'Settled team' : 'Unsettled team') : d.gauge, sportEffect(g, a, year)], ['Tired', a.sport === 'swimming' ? 0 : -Math.max(0, a.fat - 35) * 0.07]];
  if (a.inj > 0) l.push(['Injured', -9]); return l;
}
/** Place in the world ranking (tennis), from the gauge. */
export const worldRank = (a: Athlete) => Math.max(1, Math.round(1 + ((100 - a.g) / 100) ** 1.7 * 120));

/** Olympic qualification, asked for from 1924. */
export const standardOf = (year: number) => goldLevel(year) - 14;
export const eligible = (a: Athlete, e: EventDef) => a.sport === e.sport && (e.sex === 'X' || e.sex === a.sex);
/** Doubling up: same family costs a little, another family a lot. */
export function eventOffset(a: Athlete, e: EventDef): number {
  if (a.ev === e.id) return 0;
  const f = eventOf(a.ev).fam === e.fam;
  const h = ((a.seed ^ (e.id.length * 7919 + e.from * 31)) % 100) / 100;
  const swing = a.team ? 0 : clamp(dot(mixOf(e), a.ab) - a.skill, -12, 5);
  return swing + (f ? (has(a, 'both') ? -0.4 : -1.5 - Math.abs(h) * 3) : (-11 - Math.abs(h) * 5) * (has(a, 'both') ? 0.7 : 1));
}

// ---------- one month of training ----------
/** Tiredness follows the work slowly: a few hard months are free, a hard year is not. */
const TIRE = 0.27;
export interface Month { hurt: boolean; /** 0 when resting */ load: number; /** monthly change of each ability */ gain: Three; /** monthly change of the rating in their event */ up: number; fat: number; form: number; mor: number; like: number; /** chance of an injury this month */ risk: number }
/** 0 when resting or injured, else how hard they work. */
export const effort = (a: Athlete) => (a.inj > 0 || (a.block === 'rest' && !a.team) ? 0 : a.load);
export const compOf = (a: Athlete) => (a.block === 'rest' && !a.team ? 0 : a.block === 'race' ? 2 : a.comp);
/** Months after which one kind of work begins to wear off. */
export const good = (a: Athlete) => (has(a, 'fresh') ? 7 : 3);
/** How much of each ability a month works on: 1 is an ordinary month for this event. */
export function doses(a: Athlete): Three {
  const w = mixOf(eventOf(a.ev)), on = BLOCKS.find((b) => b.id === a.block)!.on;
  if (a.block === 'rest') return [0, 0, 0]; if (a.block === 'race') return [0.4, 0.4, 0.4]; if (on < 0) return [1, 1, 1];
  // one thing at a time goes deeper, but the body gets used to it after a few months
  const fresh = clamp(1.2 - Math.max(0, a.bt - good(a)) * 0.1, 0.66, 1.2); return w.map((x, i) => (i === on ? 1 + 1.15 * (1 - x) : 0.6) * fresh) as Three;
}
/** Where the current programme is taking an athlete. The screen shows this and the month applies it. */
export function forecast(g: Game, a: Athlete, v = venueFx(g, a), beside = bond(g, a).k): Month {
  const d = SPORTS[a.sport], w = mixOf(eventOf(a.ev)), age = decYear(g) - a.born, hurt = a.inj > 0, load = effort(a), comp = compOf(a), idle = load === 0, s = idle ? ([0, 0, 0] as Three) : doses(a);
  // tiredness: hard work, travel, age; a canteen, a clinic and a good coach take the edge off
  const rest = 8 * v.canteen + 5 * v.clinic - sum(g, 'fatigue') + boardRest(g) + (a.trait === 'lazy' ? 6 : 0) + (a.trait === 'tough' ? 4 : 0), cut = a.sport === 'judo' && a.lever === 'cut';
  const fat = clamp([0, 14, 36, 62, has(a, 'iron') ? 66 : 88][load] + (hurt ? 0 : [0, 6, 14][comp]) + (cut ? 24 : 0) + Math.max(0, age - 29) * 1.1 + Math.max(0, 18 - age) * 2.5 - rest, 0, 100);
  // happiness: an easier life, and doing what they like
  const on = BLOCKS.find((b) => b.id === a.block)!.on, like = a.likes < 3 ? (on === a.likes ? 1 : on >= 0 ? -0.4 : 0) : a.likes === 3 ? (load <= 1 ? 1 : load >= 3 ? -1 : 0) : comp === 2 ? 1 : comp === 0 ? -1 : 0;
  const mor = clamp(59 + 9 * v.garden + 6 * v.canteen + [6, 7, 2, -6, -18][load] + like * 9 + campusCheer(g) - (hurt ? 8 : 0) + progress(g, 'grants') * 7 - (a.study && load >= 3 ? 22 : 0), 8, 98);
  const form = a.trait === 'natural' ? 66 : clamp(47 + [0, 8, 17][comp] + (a.block === 'race' ? 6 : 0) + [has(a, 'sharp') ? 9 : -14, 4, 6, 1, -8][load] + (a.mor - 60) * 0.15 - Math.max(0, a.fat - 32) * 0.4 + sum(g, 'form') - (hurt ? 22 : 0), 8, 97);
  // progress
  const late = (a.trait === 'late' ? 3 : 0) + sum(g, 'career') * 0.5;
  const ageF = age < d.peak[0] - 4 ? 0.9 : age <= d.peak[0] + 1 + late ? 1.15 : age <= d.peak[1] + late ? 0.72 : 0.2;
  let boost = 1;
  for (const m of mods(g)) if (m.growth && (!m.sports || m.sports.includes(a.sport))) boost += m.growth;
  if (age < 20) boost += 0.12 * levelQ(g, 'academy');
  boost += boardGrowth(g, a);
  const sharp = a.sport === 'wrestling' ? 0.72 + a.g * 0.0055 : a.sport === 'archery' ? (a.lever === 'calm' ? 1.1 : 0.85) : 1;
  const eff = [0, 0.6, 1, 1.5, 1.9][load] * coachEffect(g, a) * ageF * boost * (1 + beside) * sharp * (a.trait === 'worker' ? 1.15 : a.trait === 'lazy' ? 0.88 : 1) * (g.auto[a.sport] ? 0.88 : a.led ? 0.91 : 1) * fundOf(g, a.sport).gain * (0.7 + a.mor / 200) * clamp(1 - (a.fat - 48) * 0.013, 0.45, 1);
  const hall = g.buildings.filter((b) => b.b === 'gym' && b.lv > 0).sort((p, q) => q.lv - p.lv)[0], run = trackOf(g), place = [hall ? quality(g, hall) : 0.45, ENDURE.includes(a.sport) || !run ? v.q * (ENDURE.includes(a.sport) ? 1 : 0.9) : quality(g, run), v.q ** 0.6 * (1 + 0.16 * v.lab + v.wing)];
  const over = age - d.peak[1] - late - sum(g, 'career') * 0.5, gain: Three = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    gain[i] = s[i] ? 0.0185 * eff * place[i] * s[i] * Math.max(0, a.cap[i] + 2 - a.ab[i]) : a.ab[i] > a.cap[i] * 0.55 ? -0.09 : 0;
    if (over > 0) gain[i] -= (0.045 + over * 0.034) * [1.2, 1.25, 0.65][i];
  }
  // a tired body breaks, and heavy strength work on top of it breaks it sooner
  const risk = idle && !comp ? 0 : clamp((0.003 + Math.max(0, a.fat - 44) ** 1.45 * 0.0003) * d.injury * (a.block === 'str' ? 1.25 : 1) * (a.trait === 'tough' ? 0.5 : a.trait === 'glass' ? 1.8 : 1) * Math.max(0.3, 1 + sum(g, 'injury')) * (1 - 0.34 * v.clinic) * (1 - 0.06 * (g.staff.medic?.q ?? 0)) * (1 + Math.max(0, age - d.peak[1]) * 0.06), 0, 0.5);
  return { hurt, load, gain, up: dot(w, gain), fat, form, mor, like, risk };
}
/** The next few months on this programme: progress and the chance of getting hurt, as numbers to compare choices with. */
export const AHEAD = 4;
export function ahead(g: Game, a: Athlete, n = AHEAD): { up: number; risk: number; fat: number; mor: number } {
  const x: Athlete = { ...a, ab: [...a.ab], inj: 0 }; let safe = 1; const from = a.skill, v = venueFx(g, a), k = bond(g, a).k;
  for (let m = 0; m < n; m++) { const M = forecast(g, x, v, k); x.fat += (M.fat - x.fat) * TIRE; x.mor += (M.mor - x.mor) * 0.12; x.ab = x.ab.map((v, i) => clamp(v + M.gain[i], 12, 99)) as Three; x.bt++; safe *= 1 - M.risk; x.skill = dot(mixOf(eventOf(x.ev)), x.ab); }
  return { up: x.skill - from, risk: 1 - safe, fat: x.fat, mor: x.mor };
}
/** After four months on one thing: what it brought, and whether to go on. */
function report(g: Game, a: Athlete): void {
  const e = eventOf(a.ev), up = a.skill - a.b0!, y = yearOf(g), word = (v: number) => (e.gold && e.unit !== 'pts' ? fmt(e, markValue(e, v, y)) : `${Math.round(v * 10) / 10}`), next = suggestBlock(a), n = (id: BlockId) => BLOCKS.find((b) => b.id === id)!.name.toLowerCase();
  toast(g, `${a.name}, ${good(a) > 3 ? 'eight' : 'four'} months of ${n(a.block)}: ${word(a.b0!)} to ${word(a.skill)}. ${next === a.block ? 'Still worth it.' : `Time for ${next === 'all' ? 'all-round work' : n(next)}.`}`, up > 0.4 ? 'good' : 'info', a.id);
}
export function trainMonth(g: Game, a: Athlete): void {
  const r = R(g), v = venueFx(g, a);
  if (a.up && g.t >= a.up) a.up = undefined;
  if (a.team) return teamMonth(g, a, r);
  if (!a.led && !g.auto[a.sport]) sharpen(g, a); else a.hold = undefined;
  const M = forecast(g, a, v), { hurt, load } = M, comp = compOf(a);
  a.fat += (M.fat - a.fat) * TIRE; a.bt++;
  if (hurt) { a.inj = Math.max(0, a.inj - (v.clinic > 0.6 ? 1.35 : 1)); if (a.inj < 0.5) a.inj = 0; }
  else if (M.risk && r() < M.risk && g.t - a.since > 3) { a.inj = 1 + Math.floor(r() * 4 + a.fat / 45); a.form -= 14; a.mor -= 6; toast(g, `${a.name} is injured: out for ${a.inj} month${a.inj > 1 ? 's' : ''}.`, 'bad', a.id); }
  a.ab = a.ab.map((x, i) => clamp(x + M.gain[i], 12, 99)) as Three; resum(a); breakthrough(g, a);
  a.fog *= 0.97; a.wide *= 0.97;
  if (a.bt === good(a) + 1 && a.b0 !== undefined && !a.led && !g.auto[a.sport] && ['str', 'fit', 'tech'].includes(a.block)) report(g, a);
  a.form += (M.form - a.form) * 0.4;
  a.mor += (M.mor - a.mor) * 0.12;
  if (comp && !hurt) a.nerve = clamp(a.nerve + [0, 0.35, 0.8][comp] * calm(g, a) * (1 + sum(g, 'nerve')) * (1 - a.nerve / 110), 0, 100);
  gaugeMonth(g, a, r, Math.min(3, load), hurt);
}
export const campusCheer = (g: Game) => Math.min(8, g.buildings.filter((b) => b.b === 'statue' && b.lv).length * 3) + (g.athletes.some((x) => x.trait === 'leader') ? 4 : 0);

function gaugeMonth(g: Game, a: Athlete, r: Rng, load: number, hurt: boolean): void {
  const comp = compOf(a), which = ({ swimming: 1, triathlon: 1, weightlifting: 2, gymnastics: 2, archery: 2, climbing: 2 } as Partial<Record<SportId, number>>)[a.sport], dose = which === undefined || !load ? 1 : clamp(doses(a)[which] + 0.25, 0, 1.4);
  const k = (1 + sum(g, 'gauge')) * dose, go = hurt ? 0 : 1, add = (x: number) => { a.g = clamp(a.g + (x > 0 ? x * k : x), 0, 100); };
  switch (a.sport) {
    case 'athletics': a.g += (clamp([25, 52, 78][comp] + [-10, 4, 8, 0][load], 0, 100) - a.g) * 0.25; break;
    case 'swimming': add(hurt ? -4 : [-3.6, -1, 2, 6][load === 3 && dose < 0.6 ? 2 : load] * (load >= 2 ? 1 - a.g / 125 : 1)); break;
    case 'weightlifting': add(go * [-1, 0.6, 2.6, 0.8][load] * (1 - a.g / 118)); if (hurt) add(-1.5); break;
    case 'wrestling': {
      const mates = g.athletes.filter((x) => x.id !== a.id && COMBAT.includes(x.sport) && x.inj === 0).length;
      const t = Math.min(100, 14 + Math.min(mates, 4) * 17 + (a.lever === 'guests' ? 30 : 0)); a.g += (t - a.g) * 0.22; break;
    }
    case 'fencing': add(go * [0, 2.6, 5.4][comp] * (1 - a.g / 120) - 1.05); break;
    case 'tennis': { const t = clamp((a.skill - goldLevel(yearOf(g)) + 32) * 2.9, 4, 100) * [0.05, 0.66, 1][hurt ? 0 : comp]; a.g += (t - a.g) * 0.105 * k; break; }
    case 'shooting': add(go * [0.05, 0.6, 1.35][comp] * (1.25 - a.g / 110)); break;
    case 'gymnastics': if (a.lever === 'learn') { if (load) add(go * [0, 1.4, 3.4, 5][load] * 0.9); if (a.g >= 85 && (a.diff ?? 1) < 8) { a.diff = (a.diff ?? 1) + 1; a.g = 34; toast(g, `${a.name} lands a level ${a.diff} routine for the first time. Now it needs polish.`, 'good', a.id); a.lever = 'polish'; } } else add(go * [-1, 2, 4.6, 5.6][load] * (1 - a.g / 112)); break;
    case 'cycling': add(-1.15 + (a.lever === 'tune' ? 2.5 : a.lever === 'frame' ? 6 : 0) * (1 - a.g / 130)); break;
    case 'rowing': { const p = g.athletes.find((x) => x.id === a.partner); if (!p) { a.partner = undefined; a.g = Math.max(0, a.g - 5); } else add(p.load === a.load && go && !p.inj ? [0.5, 2.2, 3.6, 4.2][load] * (1 - a.g / 115) : -3); break; }
    case 'boxing': { add(hurt ? 0.6 : -[0, 0.75, 1.9][comp] - [0, 0, 0.15, 0.9][load]); const cap = 100 - Math.max(0, decYear(g) - a.born - 24) * 3.2; if (comp === 0 && load <= 1 && a.g < cap) add(1.7); break; }
    case 'archery': add(go * (a.lever === 'wind' ? [0, 1.6, 3.6, 4.4][load] * (1 - a.g / 115) : -0.7)); break;
    case 'equestrian': if (a.horse) { add(go * [0.8, 2, 3.4, 3.6][load] * (1 - a.g / 112)); if (decYear(g) - a.horse.born > 19) { toast(g, `${a.horse.name} retires to the paddock. ${a.name} needs a new horse.`, 'info', a.id); a.horse = undefined; a.g = 0; } } break;
    case 'judo': add(a.lever === 'cut' ? 11 : -6); if (a.lever === 'cut' && a.fat > 74 && r() < 0.12 && !a.inj) { a.inj = 2; a.lever = 'natural'; toast(g, `${a.name} faints on the scales. The weight cut went too far.`, 'bad', a.id); } break;
    case 'triathlon': if (a.legs) { const i = ['swim', 'bike', 'run'].indexOf(a.lever); a.legs = a.legs.map((x, j) => clamp(x + (j === i ? go * [0, 0.5, 1, 1.35][load] * k * (x > 4 ? 0.4 : 1) : -0.14), -18, 9)) as [number, number, number]; a.g = clamp((Math.min(...a.legs) + 14) * 4.6, 0, 100); } break;
    case 'climbing': if (a.sty) { const i = ['power', 'balance', 'endure'].indexOf(a.lever); a.sty = a.sty.map((x, j) => clamp(x + (j === i ? go * [0, 1.5, 3.2, 4][load] * k * (1 - x / 115) : -0.55), 0, 100)) as [number, number, number]; a.g = a.sty[g.route]; } break;
    case 'football': break;
  }
}
function teamMonth(g: Game, a: Athlete, r: Rng): void {
  // g is the youth system; potential drifts towards it, with golden generations on top
  const home = homeOf(g, 'football'), G = goldLevel(yearOf(g));
  a.g = clamp(a.g + ({ none: -0.35, regional: 0.4, national: 0.95 }[a.lever] ?? 0) * (1 + sum(g, 'gauge')) * (1 - a.g / 125) + (home ? (quality(g, home) - 0.9) * 0.1 : -0.2), 0, 100);
  const wave = Math.sin((g.t / 12 / 13 + (a.seed % 100) / 100) * Math.PI * 2) * 5;
  if (a.squad) {
    // keep the same eleven and they grow together, and older; bring in youngsters and start again
    const s = a.squad, to = s.pol === 'keep' ? 92 : s.pol === 'blend' ? 62 : 22; s.chem = clamp(s.chem + (to - s.chem) * 0.05 + a.comp * 0.25, 0, 100); s.age = clamp(s.age + (s.pol === 'keep' ? 0.075 : s.pol === 'blend' ? (26.5 - s.age) * 0.03 : -0.17), 20, 35);
  }
  a.pot = clamp(G - 25.4 + giftLift(g.gifts.ball) + a.g * 0.27 + (country(g.nat).love.football ?? 0) * 0.8 + wave, 25, 98);
  const c = coachOf(g, a);
  a.skill += (a.pot + (c ? (coachEffect(g, a) - 0.9) * 9.8 - 1.5 : -2.5) - a.skill) * 0.03;
  a.nerve = clamp(a.nerve + a.comp * 0.25, 0, 90);
  a.form += (50 + a.comp * 8 - a.form) * 0.3; a.fat = 15 + a.comp * 8; a.mor = 62;
}
/** A line in the news: shown on screen for a moment, and kept in the office inbox. */
export function toast(g: Game, text: string, tone: 'good' | 'bad' | 'info' = 'info', ath?: number, head?: string): void {
  g.toasts.push({ id: newId(g), t: g.t, text, tone, ath, head });
  if (g.toasts.length > 90) g.toasts.shift();
}

/** Change the programme. The body starts fresh with a new one. */
export function setBlock(a: Athlete, b: BlockId): void { if (a.block !== b) { a.block = b; a.bt = 0; a.b0 = a.skill; } }
/** The player's own choice of work or effort: it also ends any fine-tuning. */
export function choose(a: Athlete, o: { block?: BlockId; load?: Load }): void { if (a.hold) { const h = a.hold; a.hold = undefined; if (!o.block) setBlock(a, h.block); if (!o.load) a.load = h.load; } a.led = undefined; if (o.block) setBlock(a, o.block); if (o.load) { a.load = o.load; if (a.block === 'rest') setBlock(a, suggestBlock(a)); } }
/** The big days this athlete is preparing for, in months. */
export function bigDays(g: Game, a: Athlete): number[] {
  const o: number[] = [], G = gamesT(g.next); if (a.aim & 1) for (const n of g.nats) if (n.sport === a.sport && n.evs.includes(a.ev)) o.push(Math.floor(n.due / 4));
  if (a.aim & 2) { o.push(G); if (g.next >= 1924 && a.tix[a.ev] === g.next && a.inq[a.ev] !== g.next) o.push(G - 2); } return o.filter((t) => t >= g.t).sort((p, q) => p - q);
}
/** Two months before a big day the work gets light and the races many; afterwards the old plan goes on. */
function sharpen(g: Game, a: Athlete): void {
  const d = (bigDays(g, a)[0] ?? 999) - g.t, on = d >= 1 && d <= 2 && a.inj <= 0;
  if (on && !a.hold && a.block !== 'race' && a.block !== 'rest') { a.hold = { block: a.block, bt: a.bt, load: a.load }; setBlock(a, a.sport === 'boxing' ? 'all' : 'race'); a.load = a.sport === 'swimming' || a.sport === 'boxing' || a.fat > 50 ? 1 : 2; }
  else if (!on && a.hold) { const h = a.hold; a.hold = undefined; setBlock(a, h.block); a.bt = Math.max(0, h.bt - 2); a.load = h.load; }
}
/** What suits this athlete now: the part with most to gain, or a rest. */
/** With the campus given, it also counts who is already there to train beside. */
export function suggestBlock(a: Athlete, g?: Game, keen = 1): BlockId {
  const w = mixOf(eventOf(a.ev)), room = w.map((x, i) => x * Math.max(0, seenCap(a, i) + 2 - a.ab[i])), pal = (id: BlockId) => (g ? 1 + bondOn(g, a, id).k * keen : 1), all = (room[0] + room[1] + room[2]) * pal('all');
  let best: BlockId = 'all', top = all; (['str', 'fit', 'tech'] as const).forEach((id, on) => { const f = clamp(1.2 - Math.max(0, (a.block === id ? a.bt : 0) - good(a)) * 0.1, 0.66, 1.2), v = room.reduce((n, x, i) => n + x * (i === on ? 1 + 1.15 * (1 - w[i]) : 0.6) * f, 0) * pal(id); if (v > top * (a.block === id ? 1 : 1.02)) { top = v; best = id; } });
  return best;
}
/** The plan a sensible coach would write down, and the reason in a few words. */
export function advise(g: Game, a: Athlete): { block: BlockId; load: Load; aim: 0 | 1 | 2 | 3; why: string } {
  const h = a.hold ?? a, base = { ...a, block: h.block, bt: h.bt }, age = ageOf(g, a), aim = g.next < 1924 || a.sport !== 'tennis' ? 3 : 2, first = a.name.split(' ')[0];
  if (a.inj > 0) return { block: h.block, load: 1, aim, why: `${first} is hurt. Nothing to change until that heals.` };
  if (a.fat > 62 || (h.block === 'rest' && a.fat > 30)) return { block: 'rest', load: h.load, aim, why: `${first} is worn out. Rest until the tiredness is gone.` };
  const block = suggestBlock(base, g), pal = bondOn(g, a, block), fit = age > 17 && age < SPORTS[a.sport].peak[1] && a.mor > 45 && !a.study, load = (fit && forecast(g, { ...base, block, load: 3 }, undefined, 0).fat < 56 ? 3 : 2) as Load;
  return { block, load, aim, why: h.bt >= 4 && h.block !== 'all' && block !== h.block ? `${BLOCKS.find((b) => b.id === h.block)!.name} work has worn off. Time for something else.` : block !== h.block && pal.who && pal.k >= 0.12 ? `${BLOCKS.find((b) => b.id === block)!.name}, beside ${pal.who.name.split(' ')[0]}: they pull each other along.` : block === 'all' ? 'No weak spot: work on everything.' : `${BLOCKS.find((b) => b.id === block)!.name} has the most to give in this event.` };
}
/** What a coach left in charge does each month. */
export function delegate(g: Game, a: Athlete): void {
  const y = g.next, m = gamesT(y) - g.t, age = decYear(g) - a.born;
  setBlock(a, a.fat > 70 || (a.block === 'rest' && a.fat > 30) ? 'rest' : m <= 5 && m > 0 && ageOf(g, a) > 18 ? 'race' : suggestBlock(a, g, 0.5));
  const fit = a.fat < 46 && age > 17 && age < SPORTS[a.sport].peak[1] && a.mor > 45 && !a.study;
  a.load = (a.fat > 58 || m <= 1 ? 1 : a.sport === 'swimming' ? (m <= 2 ? 1 : fit ? 3 : 2) : a.sport === 'shooting' ? 2 : fit && forecast(g, { ...a, load: 3 }, undefined, 0).fat < 56 ? 3 : 2) as Load;
  a.comp = a.sport === 'tennis' ? 2 : a.sport === 'boxing' ? (m < 18 && m > 4 ? 1 : 0) : a.sport === 'fencing' || a.sport === 'shooting' ? 2 : 1;
  if (a.sport === 'boxing' && a.block === 'race') setBlock(a, 'all');
  if (a.sport === 'gymnastics') a.lever = m > 14 && (a.diff ?? 1) < eraDiff(y) ? 'learn' : 'polish';
  if (a.sport === 'cycling') a.lever = a.g < 62 ? 'tune' : 'keep';
  if (a.sport === 'judo') a.lever = m <= 3 && m > 0 ? 'cut' : 'natural';
  if (a.sport === 'archery') a.lever = hostOf(y).wind > 0.45 && m < 20 ? 'wind' : 'calm';
  if (a.sport === 'triathlon' && a.legs) a.lever = ['swim', 'bike', 'run'][a.legs.indexOf(Math.min(...a.legs))];
  if (a.sport === 'climbing') a.lever = ['power', 'balance', 'endure'][g.route];
  if (a.sport === 'rowing' && !a.partner) { const p = g.athletes.find((x) => x.id !== a.id && x.sport === 'rowing' && x.sex === a.sex && !x.partner); if (p) pair(a, p); }
}
export function pair(a: Athlete, p: Athlete): void { a.partner = p.id; p.partner = a.id; a.g = p.g = 8; }
/** Write down the best of this month: one line per month, a competition counts before a test. */
export function note(g: Game, a: Athlete, v: number, real: 0 | 1): void {
  const l = a.ms.at(-1), b = BLOCKS.findIndex((x) => x.id === a.block), x = Math.round(v * 10) / 10;
  if (l && l[0] === g.t) { if (real > l[2] || (real === l[2] && x > l[1])) { l[1] = x; l[2] = real; } return; }
  a.ms.push([g.t, x, real, b, effort(a)]); if (a.ms.length > 96) a.ms.shift();
}
