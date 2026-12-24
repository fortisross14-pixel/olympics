import { country } from '../data/countries';
import { BUILDINGS, standardLevel } from '../data/buildings';
import { gamesT, hostOf, isWar, methodOf, type Method } from '../data/methods';
import { waysOf } from '../data/institution';
import { COMBAT, SPORTS, eventOf, eventsSoon, goldLevel, nextGames, type EventDef, type SportId } from '../data/sports';
import { HALF_DAYS, mixOf, spread, standardWeek, type Three } from '../data/training';
import { giftLift, giftOf } from '../data/gifts';
import { REGIONS, TRIALS, type Aim, type TrialId } from '../data/trials';
import { clamp, gauss, pick, weighted, type Rng } from './rng';
import { calm, coachEffect, coachOf, craftFor, teaching, teachingIn } from './coaching';
import type { Ask, Athlete, Building, Coach, Game, ProgId, Prospect, TraitId } from './types';
import { R, decYear, eventSex, makeName, monthOf, newId, yearOf } from './world';

export const ageOf = (g: Game, a: { born: number }) => Math.floor(decYear(g) - a.born);
export const mods = (g: Game): Method[] => g.methods.map(methodOf);
const sum = (g: Game, k: 'fatigue' | 'injury' | 'form' | 'nerve' | 'money' | 'prospects' | 'career' | 'gauge' | 'travel' | 'upkeep' | 'pot') => mods(g).reduce((s, m) => s + (m[k] ?? 0), 0);
export { sum as modSum };

// ---------- the campus ----------
export const sizeOf = (b: Building) => { const d = BUILDINGS[b.b]; return b.r ? { w: d.d, d: d.w } : { w: d.w, d: d.d }; };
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
export const quality = (g: Game, b: Building) => clamp((1 + (b.lv - standardLevel(yearOf(g))) * 0.24 + (b.fine ?? 0) * 0.06) * (b.wip > 0 && b.lv > 0 ? 0.85 : 1), 0.35, 1.6);
/** How far a long-term programme has come, 0 to 1. */
export const progress = (g: Game, id: string) => g.progs[id]?.v ?? 0;
export const beds = (g: Game) => g.buildings.reduce((s, b) => s + (b.b === 'dorm' && b.lv > 0 ? 2 + b.lv * 2 : 0), 0);
export const boarders = (g: Game) => g.athletes.filter((a) => a.far && !a.team).length;
/** How many athletes a sport's venue can train, and how many it has. Sports in one hall share the places. */
export function placesOf(g: Game, s: SportId): { of: number; used: number } {
  const id = SPORTS[s].home, [base, per] = BUILDINGS[id].room ?? [99, 0], lv = levelOf(g, id);
  return { of: lv ? base + per * (lv - 1) + 2 * Math.max(0, ...g.buildings.filter((b) => b.b === id).map((b) => b.big ?? 0)) : 0, used: g.athletes.filter((a) => !a.team && SPORTS[a.sport].home === id).length };
}
export const homeOf = (g: Game, s: SportId): Building | undefined => g.buildings.filter((b) => b.b === SPORTS[s].home && b.lv > 0).sort((a, b) => b.lv - a.lv)[0];
export const openSports = (g: Game): SportId[] => {
  const y = nextGames(yearOf(g)), soon = new Set(eventsSoon(yearOf(g)).map((e) => e.sport));
  return (Object.keys(SPORTS) as SportId[]).filter((s) => soon.has(s) && SPORTS[s].from <= y && homeOf(g, s));
};
export interface VenueFx { q: number; clinic: number; canteen: number; lab: number; garden: number }
export function venueFx(g: Game, s: SportId): VenueFx {
  const h = homeOf(g, s);
  if (!h) return { q: 0.35, clinic: 0, canteen: 0, lab: 0, garden: 0 };
  const near = (id: string) => { const t = touching(g, h, id); return t || (g.buildings.some((b) => b.b === id && b.lv > 0) ? 0.35 : 0); };
  return { q: quality(g, h), clinic: near('clinic'), canteen: near('canteen'), lab: near('lab'), garden: touching(g, h, 'garden') ? 1 : 0 };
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
export const freeOf = (a: Athlete) => HALF_DAYS - a.plan[0] - a.plan[1] - a.plan[2];
export function setEvent(a: Athlete, id: string): void {
  if (a.ev === id) return;
  const same = eventOf(a.ev).fam === eventOf(id).fam; a.ev = id; if (a.second === id) a.second = undefined; a.ab[2] = Math.max(15, a.ab[2] - (same ? 2 : 6)); a.plan = standardWeek(eventOf(id)); resum(a);
}

// ---------- new people ----------
const TR: Array<[TraitId, number]> = [['none', 8], ['tough', 1], ['glass', 1], ['bigday', 1], ['nervy', 1], ['worker', 1.2], ['lazy', 1], ['leader', 0.8], ['late', 0.8], ['natural', 0.7]];
export const eraDiff = (y: number) => clamp(1 + (y - 1905) / 22, 1, 7);

/** A name nobody on campus, on the waiting list or in the room already has. */
function newName(g: Game, r: Rng, sex: 'M' | 'W'): string {
  const has = (n: string) => g.recent.includes(n) || g.athletes.some((a) => a.name === n) || g.wanted.some((w) => w.p.a.name === n) || g.pool.some((c) => c.name === n) || g.coaches.some((c) => c.name === n) || g.legends.some((l) => l.name === n);
  let n = makeName(r, g.nat, sex); for (let i = 0; i < 12 && has(n); i++) n = makeName(r, g.nat, sex);
  g.recent = [...g.recent.slice(-7), n]; return n;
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
    ab, cap, plan: standardWeek(e), likes: Math.floor(r() * 5),
    id: newId(g), seed: Math.floor(r() * 1e9), name: newName(g, r, sex), sex, sport: e.sport, ev: e.id, born: Math.round((y - age) * 10) / 10, since: g.t,
    skill, pot, form: 50, fat: 12, nerve: 20 + r() * 25, mor: 65, inj: 0, load: 2, comp: 1, lever: d.levers[0]?.id ?? '', g: 40, trait,
    fog: Math.max(1, (8 - (scouts ? scouts.lv * 1.3 : 0)) * (1 - (g.staff.scout?.q ?? 0) * 0.1)) * (0.6 + r() * 0.4) * (r() < 0.5 ? -1 : 1), medals: [0, 0, 0], games: [], bests: {}, qs: {}, sb: {}, story: [], hist: [], vs: [], log: [],
  };
  if (e.sport === 'boxing') a.g = 92;
  if (e.sport === 'tennis') a.g = 18;
  if (e.sport === 'fencing' || e.sport === 'cycling') a.g = 30;
  if (e.sport === 'shooting') a.g = 24 + r() * 18;
  if (e.sport === 'equestrian') a.g = 0;
  if (e.sport === 'judo') a.g = 10;
  if (e.sport === 'gymnastics') { a.diff = Math.max(1, Math.round(eraDiff(y) - 1)); a.g = 62; }
  if (e.sport === 'triathlon') a.legs = [0, 0, 0].map(() => Math.round(-9 + r() * 10)) as [number, number, number];
  if (e.sport === 'climbing') a.sty = [0, 0, 0].map(() => Math.round(25 + r() * 25)) as [number, number, number];
  resum(a); return a;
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
export const FUND = [{ cost: 0.7, gain: 0.92 }, { cost: 1, gain: 1 }, { cost: 1.5, gain: 1.08 }];
export const fundOf = (g: Game, s: SportId) => FUND[g.fund[s] ?? 1];
export const stipend = (g: Game, a: Athlete) => Math.round(fundOf(g, a.sport).cost * (a.team ? 2.5 : 0.45 + a.skill / 110 + (yearOf(g) >= 1984 ? Math.max(0, a.skill - 70) * 0.03 : 0)) * costScale(yearOf(g)) * 10) / 10;
export const compCost = (g: Game, a: Athlete) => Math.round(([0, 0.5, 1.25][a.comp] * (isWar(yearOf(g), monthOf(g)) ? 0 : 1)) * (a.team ? 2 : 1) * costScale(yearOf(g)) * (1 + sum(g, 'travel')) * 10) / 10;
export const leverCost = (g: Game, a: Athlete) => Math.round((SPORTS[a.sport].levers.find((l) => l.id === a.lever)?.cost ?? 0) * 0.55 * costScale(yearOf(g)) * 10) / 10;

/** Why good people want to come and train here, sport by sport. Out of 100. */
export function appeal(g: Game, s: SportId): { total: number; parts: Array<{ n: string; v: number; max: number }> } {
  const h = homeOf(g, s), dorm = g.buildings.filter((b) => b.b === 'dorm' && b.lv > 0).sort((a, b) => b.lv - a.lv)[0], c = teachingIn(g, s, eventsSoon(yearOf(g)).map((e) => e.id));
  const parts = [
    { n: BUILDINGS[SPORTS[s].home].name, v: h ? 28 * Math.min(1.25, quality(g, h)) : 0, max: 35 }, { n: 'Coach', v: c * 5, max: 25 },
    { n: 'Village clubs', v: progress(g, 'clubs') * 8, max: 8 }, { n: 'Residence', v: dorm ? 12 * Math.min(1.25, quality(g, dorm)) : 0, max: 15 }, { n: 'Fame', v: Math.min(25, Math.sqrt(g.fame) * 2.6), max: 25 },
  ];
  return { total: Math.round(parts.reduce((n, p) => n + p.v, 0)), parts };
}
export const trialNames = (g: Game, k: TrialId, m: Aim = {}) => m.ev ? `${eventOf(m.ev).name}: ${TRIALS[k].name.toLowerCase()}, ${yearOf(g)}` : k === 'trip' && m.region ? `Back from ${REGIONS[m.region].name.toLowerCase()}` : k === 'gate' ? TRIALS.gate.name : `${TRIALS[k].name}, ${yearOf(g)}`;
export const trialKey = (k: TrialId, m: Aim = {}) => `${k}${m.ev ?? m.sport ?? m.region ?? ''}`;
/** The same well cannot be drawn from every season: 0 fresh, 1 just used. */
export const drained = (g: Game, key: string) => clamp(1 - (g.t - (g.trialLog[key] ?? -99)) / 14, 0, 1);
export const trialEvents = (g: Game, m: Aim = {}) => { const open: SportId[] = openSports(g).filter((s) => s !== 'football'); return eventsSoon(yearOf(g)).filter((e) => open.includes(e.sport) && (!m.ev || e.id === m.ev) && (!m.sport || e.sport === m.sport) && (!m.region || REGIONS[m.region].fams.includes(e.fam))); };
/** The people who turn up. Better facilities, coaches and fame bring more of them, and better ones.
 *  At a trial for one event all ages come: the older ones are better today, the younger ones have further to go. */
export function recruits(g: Game, k: TrialId, m: Aim = {}): Prospect[] {
  const r = R(g), T = TRIALS[k], evs = trialEvents(g, m); if (!evs.length) return [];
  const dry = drained(g, trialKey(k, m)), y = yearOf(g), pull = (s: SportId) => (appeal(g, s).total - 45) * 0.06, avg = evs.reduce((n, e) => n + pull(e.sport), 0) / evs.length;
  const n = k === 'gate' ? 1 : clamp(Math.round((T.n + avg * 0.5 + sum(g, 'prospects') + progress(g, 'clubs') * 1.2 - dry * 2) * waysOf(g.nat).people), 2, 8), used = new Set<string>(), out: Prospect[] = [];
  for (let i = 0; i < n; i++) {
    const e = weighted(r, evs, (x) => (used.has(x.id) ? (m.sport ? 0.4 : 0.05) : used.has(x.sport) && !m.sport ? 0.35 : 1) * (g.athletes.some((a) => a.ev === x.id) ? 0.6 : 1) * (0.6 + g.gifts[giftOf(x)] * 0.4));
    used.add(e.id); used.add(e.sport);
    const far = r() > T.near, top = SPORTS[e.sport].peak[0], ripe = T.one ? clamp((i + 0.15 + r() * 0.7) / n, 0, 1) : undefined;
    const a = makeAthlete(g, r, e, { lift: T.lift + pull(e.sport) + (far ? 1 : -0.6) - dry * 3 + (ripe === undefined ? 0 : 3.2 - ripe * 6.4), age: ripe !== undefined ? 15 + ripe * (top + 3 - 15) : T.young ? 14.2 + r() * 2.4 : undefined, ripe });
    if (T.young) a.ab = a.ab.map((x) => Math.max(15, x - 3)) as Three;
    // a teenager is a guess, a grown athlete is what you see
    a.fog *= T.young ? 1.5 : ripe === undefined ? 1 : 1.5 - ripe * 1.1; resum(a);
    a.far = far;
    const up = a.pot - goldLevel(y + 5), p: Prospect = { a, day: dayRating(g, a) + gauss(r) * 1.2, fee: signFee(g, a, up), pitch: pick(r, up + a.fog > 2 ? PITCH.hot : up + a.fog > -6 ? PITCH.good : PITCH.ok) };
    // the good ones can afford to be choosy
    if (r() < clamp(0.24 + (up + 6) * 0.05, 0.1, 0.8)) { const ask = wish(g, r, a, up); if (ask === 'study') a.study = true; else if (ask) p.ask = ask; }
    out.push(p);
  }
  if (T.one) out.sort((a, b) => b.day! - a.day!).forEach((p, i) => { p.rank = i + 1; });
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
  return swing + (f ? -1.5 - Math.abs(h) * 3 : -11 - Math.abs(h) * 5);
}

// ---------- one month of training ----------
export interface Month { hurt: boolean; load: number; free: number; /** monthly change of each ability */ gain: Three; fat: number; form: number; mor: number; like: number }
/** Where the current week is taking an athlete. The screen shows this and the month applies it. */
export function forecast(g: Game, a: Athlete): Month {
  const d = SPORTS[a.sport], w = mixOf(eventOf(a.ev)), age = decYear(g) - a.born, v = venueFx(g, a.sport), auto = !!g.auto[a.sport], hurt = a.inj > 0, load = hurt ? 0 : a.load;
  const free = freeOf(a), work = HALF_DAYS - free, idle = load === 0, s = idle ? ([0, 0, 0] as Three) : a.plan;
  // tiredness
  const rest = 6 * v.canteen + 2 * v.clinic - sum(g, 'fatigue') + (a.trait === 'lazy' ? 6 : 0), cut = a.sport === 'judo' && a.lever === 'cut';
  const fat = clamp(work * [0, 1.8, 4.7, 9.3][load] + (hurt ? 0 : [0, 7, 17][a.comp]) + (cut ? 24 : 0) + Math.max(0, age - 30) * 0.6 - rest, 0, 100);
  // happiness: free time, and doing what they like
  const doing = [s[0] >= 4, s[1] >= 4, s[2] >= 4, free >= 5 || idle, a.comp === 2][a.likes], missing = [s[0] === 0, s[1] === 0, s[2] === 0, free < 3 && !idle, a.comp === 0][a.likes], like = doing ? 1 : missing ? -1 : 0;
  const leisure = idle ? 6 : free >= 3 ? Math.min(12, (free - 3) * 4) : (free - 3) * 8;
  const mor = clamp(58 + 9 * v.garden + 5 * v.canteen + leisure + like * 9 - (load === 3 ? 8 : 0) + campusCheer(g) - (hurt ? 8 : 0) + progress(g, 'grants') * 7 - (a.study && free < 5 && !idle ? 22 : 0), 8, 98);
  const form = a.trait === 'natural' ? 66 : clamp(46 + [0, 9, 17][a.comp] + [-14, 4, 8, 3][load] + (a.mor - 60) * 0.15 - Math.max(0, a.fat - 30) * 0.42 + sum(g, 'form') - (hurt ? 22 : 0), 8, 96);
  // progress
  const late = (a.trait === 'late' ? 3 : 0) + sum(g, 'career') * 0.5;
  const ageF = age < d.peak[0] - 4 ? 0.85 : age <= d.peak[0] + 1 + late ? 1.15 : age <= d.peak[1] + late ? 0.72 : 0.2;
  // the right coach for this event, a wrong one, or nobody
  const coach = coachEffect(g, a);
  let boost = 1;
  for (const m of mods(g)) if (m.growth && (!m.sports || m.sports.includes(a.sport))) boost += m.growth;
  const sharp = a.sport === 'wrestling' ? 0.72 + a.g * 0.0055 : a.sport === 'archery' ? (a.lever === 'calm' ? 1.1 : 0.85) : a.sport === 'shooting' ? (load ? 1.1 / [1, 0.9, 1, 1.45][load] : 1) : 1;
  const eff = [0, 0.5, 1, 1.45][load] * coach * ageF * boost * sharp * (a.trait === 'worker' ? 1.15 : a.trait === 'lazy' ? 0.88 : 1) * (auto ? 0.92 : a.prog === 'peak' ? 0.97 : 1) * fundOf(g, a.sport).gain * (0.75 + a.mor / 240) * (a.fat > 62 ? 0.7 : 1);
  const hall = g.buildings.filter((b) => b.b === 'gym' && b.lv > 0).sort((p, q) => q.lv - p.lv)[0], place = [hall ? quality(g, hall) ** 0.8 : 0.5, v.q ** 0.8, v.q ** 0.5 * (1 + 0.16 * v.lab)];
  const over = age - d.peak[1] - late - sum(g, 'career') * 0.5, gain: Three = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    // a fifth half-day of the same thing is worth much less than the first
    const dose = s[i] ? (s[i] / Math.max(1.5, 9 * w[i])) ** 0.6 : 0;
    const spare = a.cap[i] + 2 - a.ab[i];
    gain[i] = dose ? 0.0235 * eff * place[i] * Math.min(1.45, dose) * Math.max(0, spare) : a.ab[i] > a.cap[i] * 0.55 ? -0.09 : 0;
    if (over > 0) gain[i] -= (0.045 + over * 0.034) * [1.2, 1.25, 0.65][i];
  }
  return { hurt, load, free, gain, fat, form, mor, like };
}
export function trainMonth(g: Game, a: Athlete): void {
  const r = R(g), d = SPORTS[a.sport], age = decYear(g) - a.born, v = venueFx(g, a.sport);
  if (a.up && g.t >= a.up) a.up = undefined;
  if (a.team) return teamMonth(g, a, r);
  const M = forecast(g, a), { hurt, load } = M;
  a.fat += (M.fat - a.fat) * 0.42;
  if (hurt) { a.inj = Math.max(0, a.inj - (v.clinic > 0.6 ? 1.35 : 1)); if (a.inj < 0.5) a.inj = 0; }
  else if (load || a.comp) {
    // heavy gym weeks on a tired body are what breaks people
    const risk = (0.0035 + Math.max(0, a.fat - 42) ** 1.45 * 0.00026) * d.injury * (1 + Math.max(0, a.plan[0] - 5) * 0.12) * (a.trait === 'tough' ? 0.5 : a.trait === 'glass' ? 1.8 : 1) * Math.max(0.3, 1 + sum(g, 'injury')) * (1 - 0.32 * v.clinic) * (1 - 0.06 * (g.staff.medic?.q ?? 0)) * (1 + Math.max(0, age - d.peak[1]) * 0.06);
    if (r() < risk && g.t - a.since > 3) { a.inj = 1 + Math.floor(r() * 4 + a.fat / 45); a.form -= 14; a.mor -= 6; toast(g, `${a.name} is injured: out for ${a.inj} month${a.inj > 1 ? 's' : ''}.`, 'bad', a.id); }
  }
  a.ab = a.ab.map((x, i) => clamp(x + M.gain[i], 12, 99)) as Three; resum(a);
  a.fog *= 0.985;
  a.form += (M.form - a.form) * 0.4;
  a.mor += (M.mor - a.mor) * 0.12;
  if (a.comp && !hurt) a.nerve = clamp(a.nerve + [0, 0.35, 0.8][a.comp] * calm(g, a) * (1 + sum(g, 'nerve')) * (1 - a.nerve / 110), 0, 100);
  gaugeMonth(g, a, r, load, hurt);
}
export const campusCheer = (g: Game) => Math.min(8, g.buildings.filter((b) => b.b === 'statue' && b.lv).length * 3) + (g.athletes.some((x) => x.trait === 'leader') ? 4 : 0);

function gaugeMonth(g: Game, a: Athlete, r: Rng, load: number, hurt: boolean): void {
  const st = standardWeek(eventOf(a.ev)), which = ({ swimming: 1, triathlon: 1, weightlifting: 2, gymnastics: 2, archery: 2, climbing: 2 } as Partial<Record<SportId, number>>)[a.sport], dose = which === undefined ? 1 : clamp(a.plan[which] / Math.max(1, st[which]), 0, 1.4);
  const k = (1 + sum(g, 'gauge')) * dose, go = hurt ? 0 : 1, add = (x: number) => { a.g = clamp(a.g + (x > 0 ? x * k : x), 0, 100); };
  switch (a.sport) {
    case 'athletics': a.g += (clamp([25, 52, 78][a.comp] + [-10, 4, 8, 0][load], 0, 100) - a.g) * 0.25; break;
    case 'swimming': add(hurt ? -4 : [-3.6, -1, 2, 6][load === 3 && dose < 0.6 ? 2 : load] * (load >= 2 ? 1 - a.g / 125 : 1)); break;
    case 'weightlifting': add(go * [-1, 0.6, 2.6, 0.8][load] * (1 - a.g / 118)); if (hurt) add(-1.5); break;
    case 'wrestling': {
      const mates = g.athletes.filter((x) => x.id !== a.id && COMBAT.includes(x.sport) && x.inj === 0).length;
      const t = Math.min(100, 14 + Math.min(mates, 4) * 17 + (a.lever === 'guests' ? 30 : 0)); a.g += (t - a.g) * 0.22; break;
    }
    case 'fencing': add(go * [0, 2.6, 5.4][a.comp] * (1 - a.g / 120) - 1.05); break;
    case 'tennis': { const t = clamp((a.skill - goldLevel(yearOf(g)) + 32) * 2.9, 4, 100) * [0.05, 0.66, 1][hurt ? 0 : a.comp]; a.g += (t - a.g) * 0.105 * k; break; }
    case 'shooting': add(go * [0.05, 0.6, 1.35][a.comp] * (1.25 - a.g / 110)); break;
    case 'gymnastics': if (a.lever === 'learn') { if (load) add(go * [0, 1.4, 3.4, 5][load] * 0.9); if (a.g >= 85 && (a.diff ?? 1) < 8) { a.diff = (a.diff ?? 1) + 1; a.g = 34; toast(g, `${a.name} lands a level ${a.diff} routine for the first time. Now it needs polish.`, 'good', a.id); a.lever = 'polish'; } } else add(go * [-1, 2, 4.6, 5.6][load] * (1 - a.g / 112)); break;
    case 'cycling': add(-1.15 + (a.lever === 'tune' ? 2.5 : a.lever === 'frame' ? 6 : 0) * (1 - a.g / 130)); break;
    case 'rowing': { const p = g.athletes.find((x) => x.id === a.partner); if (!p) { a.partner = undefined; a.g = Math.max(0, a.g - 5); } else add(p.load === a.load && go && !p.inj ? [0.5, 2.2, 3.6, 4.2][load] * (1 - a.g / 115) : -3); break; }
    case 'boxing': { add(hurt ? 0.6 : -[0, 0.75, 1.9][a.comp] - [0, 0, 0.15, 0.9][load]); const cap = 100 - Math.max(0, decYear(g) - a.born - 24) * 3.2; if (a.comp === 0 && load <= 1 && a.g < cap) add(1.7); break; }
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

/** A sensible week: what the event needs, tilted towards whatever has most room to grow. */
export function suggestWeek(a: Athlete): Three {
  const w = mixOf(eventOf(a.ev)), free = a.study || a.fat > 56 || a.mor < 42 || a.likes === 3 ? 5 : 3;
  return spread(HALF_DAYS - free, w.map((x, i) => x * (0.45 + Math.max(0, seenCap(a, i) - a.ab[i]) / 16)) as Three);
}
/** What a coach left in charge does each month. */
export function delegate(g: Game, a: Athlete): void {
  a.plan = suggestWeek(a);
  const y = g.next, m = gamesT(y) - g.t;
  a.load = a.fat > 58 ? 1 : m <= 1 ? 1 : a.sport === 'swimming' ? (m <= 2 ? 1 : a.fat > 50 ? 2 : 3) : 2;
  a.comp = a.sport === 'tennis' ? 2 : a.sport === 'boxing' ? (m < 18 && m > 4 ? 1 : 0) : a.sport === 'fencing' || a.sport === 'shooting' ? 2 : 1;
  if (a.sport === 'gymnastics') a.lever = m > 14 && (a.diff ?? 1) < eraDiff(y) ? 'learn' : 'polish';
  if (a.sport === 'cycling') a.lever = a.g < 62 ? 'tune' : 'keep';
  if (a.sport === 'judo') a.lever = m <= 3 && m > 0 ? 'cut' : 'natural';
  if (a.sport === 'archery') a.lever = hostOf(y).wind > 0.45 && m < 20 ? 'wind' : 'calm';
  if (a.sport === 'triathlon' && a.legs) a.lever = ['swim', 'bike', 'run'][a.legs.indexOf(Math.min(...a.legs))];
  if (a.sport === 'climbing') a.lever = ['power', 'balance', 'endure'][g.route];
  if (a.sport === 'rowing' && !a.partner) { const p = g.athletes.find((x) => x.id !== a.id && x.sport === 'rowing' && x.sex === a.sex && !x.partner); if (p) pair(a, p); }
}
/** Standing plans: set once, and the week, load and competitions look after themselves. */
export const PROGS: Array<{ id: ProgId; name: string; does: string }> = [
  { id: 'peak', name: 'Olympic plan', does: 'Builds up, races, then rests just in time for the Games' }, { id: 'grow', name: 'Development', does: 'Steady work on the weakest ability' }, { id: 'tech', name: 'Technique', does: 'Drills first' }, { id: 'race', name: 'Race season', does: 'Full calendar, light training' }, { id: 'rest', name: 'Recovery', does: 'Rest until fresh, then back to development' },
];
export function follow(g: Game, a: Athlete): void {
  if (a.team || !a.prog) return;
  if (a.prog === 'rest') { a.load = 0; a.comp = 0; if (a.fat < 20 && !a.inj) { a.prog = 'grow'; toast(g, `${a.name} is fresh again and back in training.`, 'info', a.id); } else return; }
  if (a.prog === 'peak') { const lever = a.lever; delegate(g, a); if (!['judo', 'gymnastics', 'cycling', 'triathlon', 'climbing', 'archery'].includes(a.sport)) a.lever = lever; return; }
  a.plan = suggestWeek(a); a.load = a.fat > 56 ? 1 : a.prog === 'race' ? 1 : 2; a.comp = a.prog === 'race' ? 2 : 1;
  if (a.prog === 'tech') a.plan = spread(HALF_DAYS - freeOf(a), mixOf(eventOf(a.ev)).map((x, i) => x * (i === 2 ? 3 : 0.7)) as Three);
}
export function pair(a: Athlete, p: Athlete): void { a.partner = p.id; p.partner = a.id; a.g = p.g = 8; }
