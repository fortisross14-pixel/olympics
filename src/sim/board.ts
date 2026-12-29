import { BUILDINGS } from '../data/buildings';
import { CANCELLED, gamesT, hostOf, isWar, methodOf } from '../data/methods';
import { SPORTS, eventLabel, eventOf, goldLevel, type SportId } from '../data/sports';
import { ageOf, beds, boarders, costScale, homeOf, openSports, placesOf, quality, recruits, resum, toast, trialEvents, wingsAt } from './athletes';
import { coachOf, fit } from './coaching';
import { aheadBy, buildTime, canStudy, forks, projects, signWhy, upgradePrice, upgradeWhy } from './game';
import { tripNeed } from './meets';
import { frozen, ledger } from './money';
import { earn, inShort, placesLeft } from './pact';
import { clamp, rng, weighted } from './rng';
import type { Athlete, Deed, Game, Motion, MotionId, Seat } from './types';
import { MONTHS, R, makeName, monthOf, newId, yearOf } from './world';

/** Twice a year the committee meets. Its members bring proposals that follow from how things stand; the player backs one, or none. */
export const SEATS: Record<Seat, { name: string; color: string }> = { money: { name: 'Treasurer', color: '#b98412' }, works: { name: 'Head of works', color: '#2f5f9e' }, care: { name: 'Welfare officer', color: '#25a587' }, youth: { name: 'Youth officer', color: '#6a8a34' }, sport: { name: 'Sports director', color: '#c4452a' } };
const TERM = 14;
/** Who sits in a chair: the same person for fourteen years. */
export function member(g: Game, seat: Seat): { seed: number; name: string; sex: 'M' | 'W'; age: number } {
  const y = yearOf(g), k = Object.keys(SEATS).indexOf(seat), term = Math.floor((y - 1893 + k * 3) / TERM), r = rng(g.seed + k * 7717 + term * 104729), sex = y >= 1928 && r() < clamp((y - 1920) / 120, 0.1, 0.5) ? 'W' : 'M';
  return { seed: Math.floor(r() * 1e9), name: makeName(r, g.nat, sex), sex, age: 44 + Math.floor(r() * 8) + ((y - 1893 + k * 3) % TERM) };
}
const solo = (g: Game) => g.athletes.filter((a) => !a.team), find = (g: Game, id?: number) => g.athletes.find((a) => a.id === id), low = (s: string) => s.replace(/^([A-Z])(?=[a-z])/, (c) => c.toLowerCase());
const avg = (l: number[]) => (l.length ? l.reduce((n, x) => n + x, 0) / l.length : 0), sc = (g: Game, v: number) => Math.max(1, Math.round(v * costScale(yearOf(g)))), sc1 = (g: Game, v: number) => Math.round(v * costScale(yearOf(g)) * 10) / 10;
export const when = (t: number) => `${MONTHS[t % 12]} ${1893 + Math.floor(t / 12)}`;
const years = (m: number) => (m === 12 ? 'a year' : m % 12 ? `${m} months` : `${['', '', 'two', 'three'][m / 12]} years`), num = (n: number) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] ?? String(n);
const best = (g: Game, l = solo(g)) => [...l].sort((a, b) => b.skill - a.skill)[0], known = (a: Athlete) => a.medals[0] * 5 + a.medals[1] * 3 + a.medals[2] * 2 + a.skill / 30;
const sportsAt = (s: SportId) => { const l = BUILDINGS[SPORTS[s].home].sports!; return l.length > 1 ? BUILDINGS[SPORTS[s].home].name.toLowerCase() : SPORTS[s].name.toLowerCase(); };
type Draft = Omit<Motion, 'id' | 'seat'> & { /** how pressing it is */ w: number };
export interface Said { title: string; fact: string; gets: string; but?: string }
interface Def { id: MotionId; seat: Seat; look: (g: Game, left: number) => Draft | null; say: (g: Game, m: Motion) => Said; start?: (g: Game, m: Motion) => void; end?: (g: Game, d: Deed) => void }
const none = { cost: 0, per: 0, months: 0, n: 0 };
/** After a promise: kept, or paid back with something on top. */
function settle(g: Game, d: Deed, what: string): void {
  if (d.got >= d.n) { earn(g, 6); toast(g, `Promise kept: ${what}. The committee is pleased.`, 'good', undefined, 'A promise kept'); }
  else { const back = Math.round((d.gain ?? 0) * 1.4); g.money -= back; g.trust = clamp(g.trust - 8, 10, 100); toast(g, `Promise broken: ${d.got} of ${d.n}. You pay back ${back} coins and lose trust.`, 'bad', undefined, 'A promise broken'); }
}
/** Something borrowed goes back, and somebody is left without. */
const without = (g: Game, l: Athlete[], n: number, text: string) => { if (n <= 0 || !l.length) return; for (const a of [...l].sort((p, q) => q.since - p.since).slice(0, n)) a.mor = clamp(a.mor - 18, 5, 100); toast(g, text, 'bad'); };
const show = (g: Game, ev: string, who: 'school' | 'country', gifted?: boolean) => { const list = recruits(g, [ev], { who, days: 1, rep: 2, n: 3, lift: gifted ? 6 : 2.2 }); g.modals.push({ k: 'scout', list, title: who === 'school' ? 'Picked by their teachers' : 'The women’s trials' }); };

const DEFS: Def[] = [
  { id: 'rooms', seat: 'works', look: (g) => { const full = boarders(g) >= beds(g) && beds(g) > 0, wait = g.wanted.filter((w) => signWhy(g, w.p)?.k === 'bed').length; return full || wait ? { ...none, n: 4, per: sc1(g, 2.2), months: 24, w: wait ? 4 : 2.4 } : null; },
    say: (g, m) => ({ title: 'Rent rooms in the village', fact: beds(g) ? `All ${beds(g)} beds are taken` : 'Good people wait for a bed', gets: `${m.n} more beds for ${years(m.months)}`, but: 'After that they need a bed of yours' }),
    end: (g) => without(g, g.athletes.filter((a) => a.far && !a.team), boarders(g) - beds(g), 'The rooms in the village are gone, and not everybody has a bed.') },
  { id: 'hall', seat: 'works', look: (g) => { if (placesLeft(g) <= 0) return null; const s = openSports(g).find((x) => { const p = placesOf(g, x); return x !== 'football' && p.of > 0 && p.used >= p.of; }); return s ? { ...none, s, n: 3, per: sc1(g, 2.4), months: 24, w: 3 } : null; },
    say: (g, m) => ({ title: 'Borrow a hall in town', fact: `The ${BUILDINGS[SPORTS[m.s!].home].name.toLowerCase()} is full`, gets: `${m.n} more places for ${years(m.months)}`, but: 'After that you need the room yourself' }),
    end: (g, d) => { const p = placesOf(g, d.s!); without(g, solo(g).filter((a) => SPORTS[a.sport].home === SPORTS[d.s!].home), p.used - p.of, `The town wants its hall back. It is crowded in the ${BUILDINGS[SPORTS[d.s!].home].name.toLowerCase()} now.`); } },
  { id: 'works', seat: 'works', look: (g) => { const l = g.buildings.filter((b) => BUILDINGS[b.b].room && b.lv > 0 && quality(g, b) < 0.9 && [null, 'Not enough money'].includes(upgradeWhy(g, b))).sort((a, b) => quality(g, a) - quality(g, b)), b = l[0]; return b ? { ...none, b: b.id, n: 2, cost: Math.round(upgradePrice(g, b) / 2), months: 24, w: 3 } : null; },
    say: (g, m) => { const b = g.buildings.find((x) => x.id === m.b)!, n = BUILDINGS[b.b].name.toLowerCase(); return { title: `Half the bill for the ${n}`, fact: `The ${n} is behind the times`, gets: `Level ${b.lv + 1} at half price, starting now`, but: `Two places go to the town for ${years(m.months)}` }; },
    start: (g, m) => { const b = g.buildings.find((x) => x.id === m.b)!; if (forks(b)) b.adds = 'fine'; b.wip = buildTime(b.b, b.lv + 1); b.since = g.t * 4 + g.wk; } },
  { id: 'masseur', seat: 'care', look: (g) => { const l = solo(g), f = avg(l.map((a) => a.fat)), worn = l.filter((a) => a.fat > 44).length, hurt = l.filter((a) => a.inj > 0).length; return l.length > 1 && (worn >= Math.max(1, l.length / 4) || hurt > 1) ? { ...none, n: hurt, per: sc1(g, 0.8 + l.length * 0.12), months: 12, w: (f - 26) / 9 + hurt * 0.4 } : null; },
    say: (g, m) => ({ title: 'Hire a masseur', fact: m.n > 1 ? `${m.n} athletes are injured` : `${solo(g).filter((a) => a.fat > 44).length} of ${solo(g).length} athletes are tired`, gets: `Everybody recovers faster for ${years(m.months)}` }) },
  { id: 'home', seat: 'care', look: (g) => { const l = solo(g), f = avg(l.map((a) => a.mor)); return l.length > 1 && f < 52 ? { ...none, cost: sc(g, 2 + l.length * 0.8), w: (58 - f) / 4 } : null; },
    say: (g) => ({ title: 'Two weeks at home', fact: `${solo(g).filter((a) => a.mor < 50).length} of ${solo(g).length} athletes are unhappy`, gets: 'Everybody comes back happier and rested', but: 'Everybody loses some form' }),
    start: (g) => { for (const a of solo(g)) { a.mor = clamp(a.mor + 16, 0, 100); a.fat = clamp(a.fat - 14, 0, 100); a.form = clamp(a.form - 10, 0, 100); } } },
  { id: 'guest', seat: 'sport', look: (g) => { const l = [...new Set(solo(g).map((a) => a.sport))].map((s) => { const q = solo(g).filter((a) => a.sport === s), v = avg(q.map((a) => { const c = coachOf(g, a); return c ? fit(c, a.ev) : 0; })); return { s, v, n: q.length }; }).filter((x) => x.v < 3).sort((a, b) => b.n * (4 - b.v) - a.n * (4 - a.v)); return l[0] ? { ...none, s: l[0].s, n: Math.round(l[0].v), cost: sc(g, 16), per: sc1(g, 1.5), months: 18, w: 2.2 } : null; },
    say: (g, m) => ({ title: 'A guest coach from abroad', fact: m.n < 1 ? `Nobody really teaches ${SPORTS[m.s!].name.toLowerCase()}` : `${SPORTS[m.s!].name} has only ${num(m.n)}-star teaching`, gets: `${SPORTS[m.s!].name} learns 15% faster for ${years(m.months)}` }) },
  { id: 'camp', seat: 'sport', look: (g, left) => { const top = goldLevel(g.next), a = best(g, solo(g).filter((x) => x.inj <= 0 && !x.partner && x.skill > top - 15 && x.skill < x.pot - 1.5)); return a && left >= 6 ? { ...none, a: a.id, cost: sc(g, 20), months: 2, w: 2.2 } : null; },
    say: (g, m) => { const a = find(g, m.a)!; return { title: 'Train with the best abroad', fact: `${a.name} is close to the top`, gets: 'Two months abroad, and clearly better after it', but: 'Comes home tired' }; }, start: (g, m) => { find(g, m.a)!.up = g.t + 2; },
    end: (g, d) => { const a = find(g, d.a); if (!a) return; a.ab = a.ab.map((x, i) => Math.max(x, Math.min(a.cap[i], x + (d.free ? 5 : 2)))) as Athlete['ab']; resum(a); a.fat = clamp(a.fat + (d.free ? 10 : 18), 0, 100); a.nerve = clamp(a.nerve + 5, 0, 100); toast(g, `${a.name} is back from the camp abroad: better, and tired.`, 'good', a.id); } },
  { id: 'watch', seat: 'sport', look: (g, left) => { const a = best(g, solo(g).filter((x) => x.nerve < 65 && x.skill > goldLevel(g.next) - 10)); return a && left >= 3 && left <= 15 ? { ...none, a: a.id, cost: sc(g, 8), w: 1.8 } : null; },
    say: (g, m) => ({ title: 'Watch the rivals', fact: `${find(g, m.a)!.name} could win a medal, but is nervous`, gets: 'Knows every rival, and stays calmer at the Games' }), start: (g, m) => { const a = find(g, m.a)!; a.nerve = clamp(a.nerve + 16, 0, 100); } },
  { id: 'heir', seat: 'youth', look: (g) => { for (const a of solo(g).sort((p, q) => known(q) - known(p))) { if (ageOf(g, a) < SPORTS[a.sport].peak[1] - 1) continue; const o = solo(g).filter((x) => x.sport === a.sport && x.id !== a.id && ageOf(g, x) < 23).sort((p, q) => q.pot + q.fog - p.pot - p.fog)[0]; if (o) return { ...none, a: a.id, o: o.id, months: 12, w: 2.4 }; } return null; },
    say: (g, m) => { const a = find(g, m.a)!, o = find(g, m.o)!; return { title: 'Raise the next one', fact: `${a.name} is ${ageOf(g, a)}`, gets: `${o.name} learns 20% faster for a year`, but: `${a.name} loses some form` }; }, start: (g, m) => { const a = find(g, m.a)!; a.form = clamp(a.form - 14, 0, 100); } },
  { id: 'school', seat: 'youth', look: (g, left) => { if (placesLeft(g) <= 0 || left < 6) return null; const l = trialEvents(g).filter((e) => e.sex !== 'W' && placesOf(g, e.sport).used < placesOf(g, e.sport).of), free = l.filter((e) => !solo(g).some((a) => a.ev === e.id)), o = free.length ? free : l; return o.length ? { ...none, ev: weighted(R(g), o, () => 1).id, n: 3, cost: sc(g, 8), w: free.length ? 2.2 : 1.2 } : null; },
    say: (g, m) => ({ title: 'Ask the schools', fact: `You have room for ${placesLeft(g) === 1 ? 'one more athlete' : `${placesLeft(g)} more athletes`}`, gets: `Three pupils for ${low(eventLabel(eventOf(m.ev!), g.next))}, picked by their teachers`, but: 'Years away from their best' }), start: (g, m) => show(g, m.ev!, 'school', !!m.free) },
  { id: 'women', seat: 'youth', look: (g, left) => { if (g.next < 1924 || placesLeft(g) <= 0 || left < 6) return null; const l = trialEvents(g).filter((e) => e.sex === 'W' && placesOf(g, e.sport).used < placesOf(g, e.sport).of && !solo(g).some((a) => a.ev === e.id)); return l.length ? { ...none, ev: weighted(R(g), l, () => 1).id, n: 3, cost: sc(g, 8), w: 2.4 } : null; },
    say: (g, m) => ({ title: 'A trial for women', fact: `You have nobody for ${low(eventLabel(eventOf(m.ev!), g.next))}`, gets: 'Three women from all over the country try out' }), start: (g, m) => show(g, m.ev!, 'country') },
  { id: 'pledge', seat: 'youth', look: (g, left) => { const n = Math.min(3, placesLeft(g)); return n >= 2 && left > 8 && openSports(g).some((s) => s !== 'football' && placesOf(g, s).used < placesOf(g, s).of) ? { ...none, n, gain: sc(g, 13 * n), months: 24, w: 1.5 } : null; },
    say: (g, m) => ({ title: 'Promise a new generation', fact: `The state wants ${num(m.n)} newcomers under 19`, gets: 'The money comes now', but: `Not kept by ${when(g.t + m.months)}: pay back ${Math.round(m.gain! * 1.4)} and lose trust` }), end: (g, d) => settle(g, d, `${d.n} newcomers under 19`) },
  { id: 'titles', seat: 'money', look: (g, left) => { const l = solo(g).filter((a) => a.sport !== 'football'), n = Math.max(1, Math.min(8, Math.round(l.length / 4))); return l.length > 2 && left > 5 ? { ...none, n, gain: sc(g, 24 + n * 8), months: 18, w: g.money < 60 * costScale(yearOf(g)) ? 2.4 : 1 } : null; },
    say: (g, m) => ({ title: `Promise ${m.n === 1 ? 'a national title' : `${num(m.n)} national titles`}`, fact: 'A newspaper will pay for good stories', gets: 'The money comes now', but: `Not kept by ${when(g.t + m.months)}: pay back ${Math.round(m.gain! * 1.4)} and lose trust` }), end: (g, d) => settle(g, d, d.n === 1 ? 'a national title' : `${d.n} national titles`) },
  { id: 'sundays', seat: 'money', look: (g) => { const L = ledger(g), s = costScale(yearOf(g)); return L.net < 0 || g.money < 45 * s ? { ...none, per: -sc1(g, 2 + Math.sqrt(g.fame) * 0.5), months: 12, w: L.net < 0 ? 4 : 2.2 } : null; },
    say: (g, m) => { const n = ledger(g).net; return { title: 'Open the gates on Sundays', fact: n < 0 ? `You lose ${Math.round(-n)} coins a month` : 'There is little money left', gets: `${Math.round(-m.per)} more coins a month for ${years(m.months)}`, but: 'No quiet Sundays: everybody gets more tired' }; } },
  { id: 'fund', seat: 'money', look: (g, left) => { const need = tripNeed(g), a = [...solo(g)].sort((p, q) => known(q) - known(p))[0]; return a && left >= 3 && left <= 18 && g.money + (g.trip ?? 0) < need * 1.05 ? { ...none, a: a.id, n: Math.max(1, Math.round(need * 0.4)), w: 4 } : null; },
    say: (g, m) => ({ title: `Collect money for ${hostOf(g.next).city}`, fact: `The trip costs about ${tripNeed(g)}, you have ${Math.round(g.money + (g.trip ?? 0))}`, gets: `${m.n} coins, kept for the trip`, but: `${find(g, m.a)!.name} gives speeches and loses form` }), start: (g, m) => { const a = find(g, m.a)!; g.trip = (g.trip ?? 0) + m.n; a.form = clamp(a.form - 14, 0, 100); a.fat = clamp(a.fat + 8, 0, 100); } },
  { id: 'host', seat: 'money', look: (g, left) => { const s = openSports(g).filter((x) => x !== 'football' && solo(g).some((a) => a.sport === x)).map((x) => ({ x, b: homeOf(g, x)! })).filter((q) => quality(g, q.b) >= 0.95).sort((a, b) => quality(g, b.b) - quality(g, a.b))[0], cost = sc(g, 42); return s && g.fame >= 12 && left > 10 && g.money > cost * 1.5 ? { ...none, s: s.x, b: s.b.id, cost, months: 8, w: 2 } : null; },
    say: (g, m) => { const [a, b] = takings(g, m); return { title: `Host ${/^[aeiou]/i.test(SPORTS[m.s!].name) ? 'an' : 'a'} ${SPORTS[m.s!].name.toLowerCase()} gala`, fact: `The ${BUILDINGS[SPORTS[m.s!].home].name.toLowerCase()} is worth showing off`, gets: `${a} to ${b} coins back in eight months, and fame`, but: 'Rain could spoil it' }; },
    end: (g, d) => { const [a, b] = takings(g, d), v = Math.round(a + R(g)() * (b - a)); g.money += v; g.fame += 5 / (1 + g.fame / 140); for (const x of solo(g)) if (x.sport === d.s) { x.nerve = clamp(x.nerve + 6, 0, 100); x.fat = clamp(x.fat + 6, 0, 100); } toast(g, `The ${SPORTS[d.s!].name.toLowerCase()} gala brought ${v} coins.${d.free ? '' : ` It cost ${d.cost}.`}`, d.free || v >= d.cost ? 'good' : 'bad', undefined, v >= d.cost ? 'A full house' : 'Rain on the gala'); } },
  { id: 'visit', seat: 'sport', look: (g) => { if (!canStudy(g)) return null; const l = projects(g).filter((m) => aheadBy(g, m) <= 4 && !g.ideas.includes(m.id) && !g.study.some((x) => x.id === m.id) && (!m.after || g.methods.includes(m.after)) && (!m.sports || m.sports.some((s) => openSports(g).includes(s)))).sort((a, b) => b.size - a.size), m = l.length ? weighted(R(g), l, (x) => x.size) : undefined; return m ? { ...none, m: m.id, cost: sc(g, 6 * m.size), w: 1.7 } : null; },
    say: (g, m) => { const q = methodOf(m.m!), k = aheadBy(g, q); return { title: 'Visit a foreign laboratory', fact: k > 0 ? `${q.name} is only starting abroad` : `Others already use ${low(q.name)}`, gets: `${q.name}: research at half the price and time` }; }, start: (g, m) => { g.ideas.push(m.m!); } },
  { id: 'dinner', seat: 'money', look: (g) => (g.trust < 42 ? { ...none, cost: sc(g, 14), w: 3 } : null), say: (g) => ({ title: 'Dinner with the minister', fact: `The committee’s trust is only ${Math.round(g.trust)}`, gets: 'Trust +10, and with it a bigger grant' }), start: (g) => { g.trust = clamp(g.trust + 10, 10, 100); } },
];
const BY = new Map(DEFS.map((d) => [d.id, d]));
/** What a gala may bring in: a grandstand and a name sell tickets. */
export function takings(g: Game, m: Motion): [number, number] { const b = g.buildings.find((x) => x.id === m.b), k = m.cost * (0.75 + (b && wingsAt(g, b).some((w) => w.b === 'stand') ? 0.35 : 0) + Math.min(0.25, g.fame / 400)); return [Math.round(k), Math.round(k * 1.9)]; }
export const motionIds = DEFS.map((d) => d.id);
/** Set a decision going that did not come from the table. */
export function runMotion(g: Game, m: Motion): void { if (m.months) g.board.on.push({ ...m, uid: newId(g), from: g.t, until: g.t + m.months, got: 0 }); BY.get(m.id)!.start?.(g, m); }
export const saying = (g: Game, m: Motion): Said => BY.get(m.id)!.say(g, m);
/** Short enough for a list of what is under way. */
export const deedName = (d: Deed): string => ({ rooms: 'Rooms in the village', hall: `A hall in town for ${d.s ? sportsAt(d.s) : ''}`, works: 'Two places lent to the town', masseur: 'A masseur', guest: `Guest coach, ${d.s ? SPORTS[d.s].name.toLowerCase() : ''}`, camp: 'Training camp abroad', heir: 'Learning from a champion', pledge: `Promise: ${d.n} newcomers under 19`, titles: `Promise: ${d.n === 1 ? 'a national title' : `${d.n} national titles`}`, sundays: 'Open on Sundays', host: `${d.s ? SPORTS[d.s].name : ''} gala` } as Partial<Record<MotionId, string>>)[d.id] ?? '';
export const isPromise = (d: Pick<Motion, 'id'>) => d.id === 'pledge' || d.id === 'titles';

/** The proposals on the table today: what presses most, from different chairs, and nothing from the last two meetings. */
export function propose(g: Game): Motion[] {
  const left = gamesT(g.next) - g.t, r = R(g), old = g.board.last.flat(), busy = new Set(g.board.on.map((d) => d.id)), debts = g.board.on.filter(isPromise).length;
  let l = DEFS.filter((d) => !old.includes(d.id) && !busy.has(d.id) && !(debts && isPromise(d))).map((d) => ({ d, q: d.look(g, left) })).filter((x): x is { d: Def; q: Draft } => !!x.q && x.q.w > 0);
  const out: Motion[] = [];
  while (out.length < 3 && l.length) { const x = weighted(r, l, (z) => z.q.w ** 1.5), { w: _w, ...m } = x.q; out.push({ id: x.d.id, seat: x.d.seat, ...m }); l = l.filter((z) => z.d.seat !== x.d.seat && !(isPromise(x.d) && isPromise(z.d))); }
  return out;
}
export const MEETING = [3, 9];
/** April and October, unless there is a war, or the Games are upon us. One proposal is not a choice, so then nobody meets. */
export function meeting(g: Game): void {
  if (inShort(g) || !MEETING.includes(monthOf(g)) || g.t - (g.from - 1893) * 12 < 8 || isWar(yearOf(g), monthOf(g)) || CANCELLED[g.next] || g.admin > g.t || gamesT(g.next) - g.t < 3 || !g.athletes.length) return;
  const l = propose(g); if (l.length < 2) return;
  g.board.last = [...g.board.last.slice(-1), l.map((m) => m.id)]; g.modals.push({ k: 'board', list: l });
}
/** Are the people and the building a proposal is about still here? Somebody may have left while it waited. */
export const stands = (g: Game, m: Motion): boolean => [m.a, m.o].every((id) => id === undefined || g.athletes.some((a) => a.id === id)) && (m.b === undefined || g.buildings.some((b) => b.id === m.b)) && (!m.s || g.pact.sports.includes(m.s));
export function motionWhy(g: Game, m: Motion): string | null { if (!stands(g, m)) return 'No longer possible'; return frozen(g) ?? (m.cost > g.money ? 'Not enough money' : null); }
/** Back one of the proposals on the table. The others are off it. */
export function backMotion(g: Game, i: number): string | null {
  const at = g.modals.findIndex((x) => x.k === 'board'), q = g.modals[at]; if (q?.k !== 'board') return 'The meeting is over'; const m = q.list[i]; if (!m) return 'Not on the table';
  const why = motionWhy(g, m); if (why) return why; g.modals.splice(at, 1);
  g.money += (m.gain ?? 0) - m.cost; if (m.months) g.board.on.push({ ...m, uid: newId(g), from: g.t, until: g.t + m.months, got: 0 }); BY.get(m.id)!.start?.(g, m); return null;
}
export function closeBoard(g: Game): void { g.modals = g.modals.filter((x) => x.k !== 'board'); }
/** Every month: promises that have been kept, and decisions that have run their course. */
export function boardMonth(g: Game): void {
  for (const d of [...g.board.on]) if (d.until <= g.t || (isPromise(d) && d.got >= d.n)) { g.board.on = g.board.on.filter((x) => x !== d); BY.get(d.id)?.end?.(g, d); if (['masseur', 'guest', 'sundays'].includes(d.id)) toast(g, `${deedName(d)}: the time is up.`, 'info'); }
}
