import { BUILDINGS, upgradeCost } from '../data/buildings';
import { sizeOfPlan } from '../data/care';
import { country } from '../data/countries';
import { PROGRAMMES, backers, waysOf } from '../data/institution';
import { gamesT, isWar } from '../data/methods';
import { sceneOf } from '../data/scenes';
import { SPORT_LIST, type BuildingId, type SportId } from '../data/sports';
import { ageOf, coachWage, compCost, costScale, levelOf, leverCost, modSum, quality, stipend, toast } from './athletes';
import { coachOf, placesTaken, usedBy } from './coaching';
import { tripNeed } from './meets';
import { inShort } from './pact';
import { clamp, pick } from './rng';
import { boardMoney } from './deeds';
import type { Deal, Game, Need } from './types';
import { R, monthOf, yearOf } from './world';

/** Income, spending, backers, long-term programmes and what happens when the money runs out. */
export interface Ledger { in: Array<[string, number]>; out: Array<[string, number]>; net: number }
const r1 = (x: number) => Math.round(x * 10) / 10;
export const deskOf = (g: Game) => g.buildings.filter((b) => b.b === 'press' && b.lv).reduce((m, b) => m + quality(g, b), 0);
export const progCost = (g: Game, id: string) => r1(PROGRAMMES.find((p) => p.id === id)!.cost * costScale(yearOf(g)));
const upkeepAt = (g: Game, id: BuildingId, lv: number, s: number) => BUILDINGS[id].upkeep * (0.6 + lv * 0.4) * (0.45 + s * 0.3) * (1 + modSum(g, 'upkeep')) * sizeOfPlan('care', g.plan.care).cost;
/** What a building costs every month. */
export const upkeepOf = (g: Game, id: BuildingId, lv = 1) => Math.round(upkeepAt(g, id, lv, costScale(yearOf(g))) * 10) / 10;
/** In some challenges the state pays less and less. */
function stateShare(g: Game, t: number): number { const l = g.sc && !g.sc.end ? sceneOf(g.sc.id)?.state : undefined; if (!l) return 1; const y = 1893 + t / 12; if (y <= l[0][0]) return l[0][1]; for (let i = 1; i < l.length; i++) if (y <= l[i][0]) return l[i - 1][1] + ((y - l[i - 1][0]) / (l[i][0] - l[i - 1][0])) * (l[i][1] - l[i - 1][1]); return l[l.length - 1][1]; }
/** Everyone gives less to an institution sitting on a fortune. */
const richness = (g: Game, money: number) => { const y = yearOf(g); return clamp(1.2 - Math.max(0, money) / (700 * costScale(y) * (1 + (y - 1893) / 80)), 0.12, 1); };
/** The month's books, now or (for the forecast) with another amount of money and at a later date. */
export function ledger(g: Game, money = g.money, t = g.t): Ledger {
  const y = yearOf(g), play = country(g.nat).play ?? 2, s = costScale(y), W = waysOf(g.nat);
  const hq = g.buildings.find((b) => b.b === 'hq'), hqQ = hq ? quality(g, hq) : 0.6, war = isWar(y, monthOf(g)) ? 0.8 : 1;
  // everyone gives less to an institution sitting on a fortune
  const rich = richness(g, money);
  const grant = [0, 18, 17, 16][play] * [1, 1.15, 1, 0.92][g.hard] * W.money * s * (0.78 + (g.trust / 100) * 0.44) * (0.72 + 0.28 * hqQ) * war * (0.6 + g.pact.places * 0.055) * rich * stateShare(g, t) * (g.tier >= 5 ? 1.12 : g.tier >= 2 ? 1.06 : 1);
  const press = deskOf(g), gate = (0.8 + Math.sqrt(g.fame) * 0.85) * W.crowd * s * war * (1 + 0.3 * press) * (1 + (y - 1893) / 130) * rich;
  const spons = y >= 1972 ? press * Math.sqrt(g.fame) * 0.62 * s * clamp((y - 1970) / 14, 0.15, 1) * rich : 0;
  const mus = g.buildings.find((b) => b.b === 'museum' && b.lv), sumOf = (l: Array<{ medals: number[] }>) => l.reduce((n, x) => n + x.medals[0] * 2 + x.medals[1] + x.medals[2], 0);
  const museum = mus ? Math.min(26, 1 + Math.sqrt(sumOf(g.legends) + sumOf(g.athletes)) * 1.5) * quality(g, mus) * s * 0.7 : 0;
  const inn: Ledger['in'] = [['State grant', r1(grant)], ['Tickets and donations', r1(gate)]];
  for (const d of g.deals) if (d.until > t) inn.push([d.name, r1(d.monthly)]);
  if (spons > 0.05) inn.push(['Advertising', r1(spons)]);
  const deeds = boardMoney(g, t); if (deeds.in) inn.push(['Open Sundays', r1(deeds.in)]);
  if (museum > 0) inn.push(['Museum visitors', r1(museum)]);
  const mm = modSum(g, 'money') + g.monthly.filter((x) => x.until > t).reduce((n, x) => n + x.v, 0);
  if (mm) inn.push(['Patrons and rights', r1(mm)]);
  const up = g.buildings.reduce((n, b) => n + (b.lv ? upkeepAt(g, b.b, b.lv, s) : 0), 0);
  const sum = (f: (a: Game['athletes'][0]) => number) => r1(g.athletes.reduce((n, a) => n + f(a), 0));
  const out: Ledger['out'] = [
    ['Athletes', sum((a) => stipend(g, a))], ['Local competitions', sum((a) => compCost(g, a))], ['Buildings', r1(up)],
    ['Coaches and staff', r1(g.coaches.reduce((n, c) => n + coachWage(g, c), 0) + Object.values(g.staff).reduce((n, c) => n + (c ? (0.8 + c.q * 0.6) * s : 0), 0))],
    ['Equipment and partners', sum((a) => leverCost(g, a))], ['Programmes', r1(PROGRAMMES.reduce((n, p) => n + (g.progs[p.id]?.on ? progCost(g, p.id) : 0), 0))],
    ['Committee decisions', r1(deeds.out)],
    ['Loan', g.loan && g.loan.left > t - g.t ? g.loan.monthly : 0],
  ];
  return { in: inn, out: out.filter((x) => x[1] > 0), net: r1(inn.reduce((n, x) => n + x[1], 0) - out.reduce((n, x) => n + x[1], 0)) };
}
/** Cash month by month if nothing changes, with the meetings already planned. */
export function outlookMoney(g: Game, months: number, planned: Array<{ t: number; cost: number }>): Array<[number, number]> {
  let m = g.money; const out: Array<[number, number]> = [[g.t, Math.round(m)]];
  for (let i = 1; i <= months; i++) { m += ledger(g, m, g.t + i - 1).net; for (const p of planned) if (p.t === g.t + i) m -= p.cost; if ((g.t + i) % 12 === 0) m -= giveBack(g, m); out.push([g.t + i, Math.round(m)]); }
  return out;
}
/** What each sport costs a month: people, travel, equipment and its coaches. */
export function sportBook(g: Game): Array<{ s: SportId; cost: number; n: number }> {
  return SPORT_LIST.map((d) => { const l = g.athletes.filter((a) => a.sport === d.id), c = l.reduce((n, a) => { const q = coachOf(g, a); return n + (q ? (coachWage(g, q) * placesTaken(a)) / Math.max(1, usedBy(g, q)) : 0); }, 0); return { s: d.id, n: l.length, cost: r1(l.reduce((n, a) => n + stipend(g, a) + compCost(g, a) + leverCost(g, a), 0) + c) }; }).filter((x) => x.cost > 0).sort((a, b) => b.cost - a.cost);
}

// ---------- money that lies idle ----------
/** What may wait in the bank: half a year of income, or enough for the dearest building work. Above that the state takes half back every January.
 * What the trip to the next Games still needs, and what will be lost on the way there, is never idle. */
export function reserve(g: Game): number { const y = yearOf(g), s = costScale(y), inc = ledger(g, 0).in.reduce((n, x) => n + x[1], 0), work = g.buildings.reduce((n, b) => (b.lv < 5 ? Math.max(n, upgradeCost(b.b, b.lv + 1)) : n), 0); const base = Math.max(300 * s, inc * 6, work * 1.1), left = clamp(gamesT(g.next) - g.t, 0, 24), need = left ? Math.max(0, tripNeed(g) - (g.trip ?? 0)) - Math.min(0, ledger(g, base).net) * left : 0; return Math.round((base + need) / 10) * 10; }
export const giveBack = (g: Game, money = g.money): number => (inShort(g) || g.t - (g.from - 1893) * 12 < 23 ? 0 : Math.max(0, Math.round((money - reserve(g)) / 2)));

// ---------- backers ----------
export const dealSlots = (g: Game) => 1 + (levelOf(g, 'press') ? 1 : 0) + (g.staff.manager ? 1 : 0) + (g.tier >= 4 ? 1 : 0);
export function newOffers(g: Game): void {
  const r = R(g), y = yearOf(g), s = costScale(y), press = deskOf(g), base = (1.6 + Math.sqrt(g.fame) * 0.5 + press * 1.1) * s * (1 + (y - 1893) / 90) * (1 + (g.staff.manager?.q ?? 0) * 0.05) * waysOf(g.nat).crowd * richness(g, g.money);
  const mine = g.athletes.filter((a) => !a.team), needs: Array<[Need, number]> = [[{ k: 'abroad', n: r() < 0.5 ? 1 : 2 }, 1], [{ k: 'title', n: Math.max(1, Math.min(4, Math.round(mine.length / 6))) }, 1.05], [{ k: 'young', n: Math.max(2, Math.min(5, Math.round(mine.length / 6))) }, 0.9], [{ k: 'host', n: 1 }, 1.15], [{ k: 'medal', n: Math.max(1, Math.round((g.goal?.kind === 'medals' ? g.goal.n : 1) * 0.6)) }, 1.35]];
  g.offers = [];
  for (let i = 0; i < 2 + (press ? 1 : 0); i++) {
    const free = backers(y).filter((n) => !g.deals.some((d) => d.name === n) && !g.offers.some((d) => d.name === n)), left = needs.filter(([n]) => !g.offers.some((d) => d.need.k === n.k)); if (!free.length || !left.length) break;
    const [need, worth] = pick(r, left), months = need.k === 'medal' ? Math.max(6, gamesT(g.next) - g.t + 2) : pick(r, [24, 36, 48]), monthly = Math.max(1, r1(base * worth * (0.85 + r() * 0.4)));
    g.offers.push({ id: ++g.tick, name: pick(r, free), who: '', monthly, months, need, done: 0, until: 0, bonus: need.k === 'medal' ? Math.round(monthly * 8) : 0 });
  }
}
export function takeOffer(g: Game, id: number): string | null {
  const d = g.offers.find((x) => x.id === id); if (!d) return 'No longer on the table';
  if (g.deals.length >= dealSlots(g)) return 'No room for another backer';
  g.offers = g.offers.filter((x) => x !== d); g.deals.push({ ...d, until: g.t + d.months }); return null;
}
export function dropDeal(g: Game, id: number): void { const d = g.deals.find((x) => x.id === id); if (!d) return; g.deals = g.deals.filter((x) => x !== d); g.trust = clamp(g.trust - 2, 10, 100); }
export const count = (g: Game, k: Need['k'], n = 1) => { for (const d of g.deals) if (d.need.k === k) d.done += n; };
/** Every January the backers check what they were promised. */
export function dealsYear(g: Game): void {
  for (const d of [...g.deals]) {
    if (d.until <= g.t) { g.deals = g.deals.filter((x) => x !== d); toast(g, `The agreement with ${d.name} has run its course.`, 'info'); continue; }
    if (d.need.k === 'young') d.done = g.athletes.filter((a) => !a.team && ageOf(g, a) < 21).length;
    if (d.need.k !== 'medal' && g.t - (d.until - d.months) >= 11 && d.done < d.need.n && !isWar(yearOf(g) - 1, 6)) { g.deals = g.deals.filter((x) => x !== d); g.trust = clamp(g.trust - 3, 10, 100); toast(g, `${d.name} did not get what was promised and leaves.`, 'bad'); }
    if (d.need.k !== 'medal') d.done = 0;
  }
}
export function dealsGames(g: Game, medals: number): void {
  for (const d of g.deals.filter((x) => x.need.k === 'medal')) { g.deals = g.deals.filter((x) => x !== d); if (medals >= d.need.n) { g.money += d.bonus; toast(g, `${d.name} pays a bonus of ${d.bonus} for the medals.`, 'good'); } else toast(g, `${d.name} hoped for more at the Games and leaves.`, 'bad'); }
}

// ---------- long-term programmes ----------
export function progsMonth(g: Game): void { for (const p of PROGRAMMES) { const q = g.progs[p.id]; if (!q) continue; q.v = clamp(q.v + (q.on ? 1 / p.months : -1 / (p.months * 0.8)), 0, 1); if (!q.on && q.v <= 0) delete g.progs[p.id]; } if (g.progs.open?.on) { g.fame += 0.12 * g.progs.open.v; g.trust = clamp(g.trust + 0.12 * g.progs.open.v, 0, 100); } }
export function toggleProg(g: Game, id: string): string | null { const q = g.progs[id]; if (!q?.on && g.admin > g.t) return 'The state runs the books'; g.progs[id] = { on: !q?.on, v: q?.v ?? 0 }; return null; }

// ---------- out of money ----------
/** While the state runs the books, nothing new may be started. */
export const frozen = (g: Game): string | null => (g.admin > g.t ? 'The state runs the books' : null);
export const canLoan = (g: Game) => !g.loan && g.t - g.loans > 240;
export function debt(g: Game): void {
  if (g.admin > g.t) return;
  g.trust = clamp(g.trust - 1, 10, 100); for (const a of g.athletes) a.mor = Math.max(10, a.mor - 2);
  if (g.money < -70 * costScale(yearOf(g))) { if (!g.modals.some((m) => m.k === 'crisis')) g.modals.push({ k: 'crisis' }); }
  else if (g.t % 3 === 0) toast(g, 'You are in debt. Morale and the committee’s trust fall every month.', 'bad');
}
export const loanTerms = (g: Game) => { const cash = Math.round(35 * costScale(yearOf(g))), owed = cash - g.money; return { cash, monthly: r1((owed * 1.12) / 48) }; };
export function takeLoan(g: Game): string | null { if (!canLoan(g)) return 'The state lends once in twenty years'; const T = loanTerms(g); g.money = T.cash; g.loan = { left: 48, monthly: T.monthly }; g.loans = g.t; g.trust = clamp(g.trust - 8, 10, 100); return null; }
/** Twelve months in which income covers costs, and nothing else happens. */
export function administration(g: Game): void { g.money = 0; g.admin = g.t + 12; g.trust = clamp(g.trust - 16, 10, 100); for (const p of Object.values(g.progs)) p.on = false; g.study = []; for (const a of g.athletes) a.mor = Math.max(10, a.mor - 8); }
