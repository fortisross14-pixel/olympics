import { awe, earn } from './pact';
import { country, natName } from '../data/countries';
import { sceneOf } from '../data/scenes';
import { CANCELLED, gamesT, hostOf, isWar, windowT } from '../data/methods';
import { GROUPS, MEETS, meetsOf, type Meet } from '../data/season';
import { PLACE, type Nat } from '../data/nationals';
import { natCost, natDone, natGate, natName2, natShare } from './nationals';
import { SPORTS, eventLabel, eventOf, eventsIn, eventsSoon, goldLevel, nextGames, type EventDef, type SportId } from '../data/sports';
import { giftLift, giftOf } from '../data/gifts';
import { ageOf, around, costScale, dayRating, eventOffset, guess, makeAthlete, modSum, openSports, progress, placesOf, quality, signFee, sizeOf, standardOf, toast } from './athletes';
import { bestMark, makeContest, perfRating, recordable, runAll, type Contest } from './contest';
import { mixOf } from '../data/training';
import { addMark, canEnter, entryWhy, hasTicket, party, perEvent, qualified, seats, secondOf, stage, teamFrom, tell } from './marks';
import { boardCount } from './deeds';
import { count } from './money';
import { clamp, gauss, hash } from './rng';
import type { Athlete, Entry, Game, GamesState, MeetKind, MeetPlan, Modal, NatRow, Podium, Prospect, Rival } from './types';
import { R, decYear, eventSex, lastName, makeName, newId, rivalNow, tryRecord, yearOf } from './world';

// ---------- the calendar ----------
const labelOf = (y: number) => (y === 2021 ? 2020 : nextGames(y));
const natMeet = (g: Game, n: Nat): Meet => { const w = n.due, t = Math.floor(w / 4); return { key: `nat-${n.id}`, kind: 'nat', name: natName2(n.sport), t, w: w % 4, y: 1893 + Math.floor(t / 12), city: n.at ? 'The capital' : 'Your campus', nat: g.nat, own: n }; };
export const seasonOf = (g: Game, y: number): Meet[] => { const open = openSports(g); return [...meetsOf(y, labelOf(y), !!CANCELLED[labelOf(y)]).filter((m) => !m.grp || GROUPS.find((q) => q.id === m.grp)!.sports.some((s) => open.includes(s) && s !== 'football')), ...g.nats.map((n) => natMeet(g, n)).filter((m) => m.y === y)].sort((a, b) => a.t - b.t || a.w - b.w); };
const inGroup = (m: Meet, s: SportId) => (m.own ? m.own.sport === s : !m.grp || GROUPS.find((q) => q.id === m.grp)!.sports.includes(s));
/** The next meetings, soonest first. */
export function upcoming(g: Game, n: number): Meet[] { const y = yearOf(g), out: Meet[] = []; for (let q = y; q < y + 4 && out.length < n; q++) out.push(...seasonOf(g, q).filter((m) => m.t * 4 + m.w > g.t * 4 + g.wk)); return out.slice(0, n); }
const HABIT: Record<MeetKind, MeetPlan> = { spring: 'none', nat: 'all', qual: 'need', major: 'best', tour: 'none' };
export const planOf = (g: Game, m: Meet): MeetPlan => g.plans[m.key] ?? g.habit[m.kind] ?? HABIT[m.kind];
/** A choice for one kind of meeting becomes the standing order; picking names counts for that meeting only. */
export function setPlan(g: Game, m: Meet, p: MeetPlan): void { if (Array.isArray(p)) g.plans[m.key] = p; else { delete g.plans[m.key]; g.habit[m.kind] = p; } }
export const watching = (g: Game, k: MeetKind) => k !== 'tour' && (g.watch[k] ?? k === 'major');
const fit = (g: Game, a: Athlete) => a.inj <= 0 && !(a.up && a.up > g.t) && (a.sport !== 'rowing' || g.athletes.some((q) => q.id === a.partner && !q.inj && !(q.up && q.up > g.t))) && (a.sport !== 'equestrian' || !!a.horse);
export const canGo = (g: Game, a: Athlete, m: Meet) => fit(g, a) && eventsSoon(m.y).some((e) => e.id === a.ev) && !(a.team && (m.kind === 'nat' || m.kind === 'tour')) && inGroup(m, a.sport) && !(m.own && !evsOf(g, a).some((e) => m.own!.evs.includes(e))) && !(m.kind === 'qual' && (a.sport === 'tennis' || !evsOf(g, a).some((e) => hasTicket(g, a, e))));
const evsOf = (g: Game, a: Athlete) => [a.ev, ...(secondOf(g, a) ? [secondOf(g, a)!.id] : [])];
/** Who goes to a meeting under the current orders. */
export function goers(g: Game, m: Meet, plan = planOf(g, m)): Athlete[] {
  const able = g.athletes.filter((a) => canGo(g, a, m)), far = (a: Athlete) => dayRating(g, a, g.next) - goldLevel(g.next);
  if (Array.isArray(plan)) return able.filter((a) => plan.includes(a.id));
  if (plan === 'none') return [];
  const keen = able.filter((a) => a.block !== 'rest' && (a.comp > 0 || m.kind === 'qual' || m.kind === 'nat') && (a.fat < 70 || m.kind === 'qual'));
  return plan === 'all' ? keen : plan === 'need' ? keen.filter((a) => (m.kind === 'qual' ? evsOf(g, a).some((e) => stage(g, a, e) === 1) : !qualified(g, a, g.next) && far(a) > -16)) : keen.filter((a) => far(a) > -9.5);
}
export const headCost = (g: Game, k: MeetKind) => Math.max(k === 'tour' ? 0 : 1, Math.round(MEETS[k].cost * costScale(yearOf(g)) * (MEETS[k].abroad ? 1 + modSum(g, 'travel') : 1)));
export const meetCost = (g: Game, m: Meet, ids: number[]) => seats(g, ids) * headCost(g, m.kind);
/** What the exhibition tour pays: the best eight draw the crowds. */
export const tourPay = (g: Game, n: number) => Math.round(Math.min(8, n) * (1.6 + Math.sqrt(g.fame) * 0.5) * costScale(yearOf(g)));
// ---------- clubs at home ----------
/** Five good club athletes per event we have a venue for. They grow, age and can be signed after the nationals. */
export function fillClubs(g: Game): void {
  const r = R(g), y = yearOf(g), open: SportId[] = openSports(g).filter((s) => s !== 'football'), evs = eventsSoon(y).filter((e) => open.includes(e.sport)), on = new Set(evs.map((e) => e.id));
  for (const id of Object.keys(g.clubs)) if (!on.has(id)) delete g.clubs[id];
  for (const e of evs) {
    const d = SPORTS[e.sport], l = (g.clubs[e.id] ??= []).filter((q) => y - q.born < d.peak[1] + 1), fresh = !g.clubs[e.id].length;
    while (l.length < 5) {
      const age = fresh ? 17 + r() * 12 : 16 + r() * 4, sex = eventSex(r, e), at = d.peak[0] + r() * 4;
      l.push({ id: newId(g), seed: Math.floor(r() * 1e9), name: makeName(r, g.nat, sex), nat: g.nat, sex, born: Math.round((y - age) * 10) / 10, at: Math.round(at * 10) / 10, peak: Math.round(clamp(goldLevel(y + 3) - 13 + gauss(r) * 4.6 + (country(g.nat).love[e.sport] ?? 0) * 0.2 + giftLift(g.gifts[giftOf(e)]) * 0.8 + progress(g, 'clubs') * 3 + progress(g, 'schools') * 1.2, 34, 96) * 10) / 10, g: 0, s: 0, b: 0 });
    }
    g.clubs[e.id] = l;
  }
}
/** A club athlete as a candidate: what they do today is known, how far they can go is a guess. */
function fromClub(g: Game, q: Rival, ev: string, day: number): Prospect {
  const e = eventOf(ev), r = R(g), now = Math.min(q.peak - 1.5, rivalNow(q, e.sport, decYear(g))), a = makeAthlete(g, r, e, { age: decYear(g) - q.born, skill: now, pot: q.peak }), w = mixOf(e);
  a.id = q.id; a.name = q.name; a.seed = q.seed; a.sex = q.sex; a.born = q.born; a.cap = around(r, q.peak, w, 4, 99); a.ab = around(r, now, w, 3, 97).map((x, i) => Math.min(x, a.cap[i])) as typeof a.ab; a.skill = now; a.pot = q.peak; guess(g, r, a, 3.5); a.far = q.id % 10 < 6;
  const up = a.pot - goldLevel(yearOf(g) + 5);
  return { a, day, blur: 0.6, deep: 1, fee: signFee(g, a, up), pitch: `National championships, ${yearOf(g)}` };
}

// ---------- running a meeting ----------
const ORDER: SportId[] = ['swimming', 'shooting', 'fencing', 'archery', 'judo', 'rowing', 'cycling', 'weightlifting', 'gymnastics', 'triathlon', 'climbing', 'tennis', 'equestrian', 'wrestling', 'boxing', 'athletics', 'football'];
const inOrder = (l: EventDef[]) => l.slice().sort((a, b) => ORDER.indexOf(a.sport) - ORDER.indexOf(b.sport) || a.from - b.from).map((e) => e.id);
/** Who starts in what: main events first, then second events where there is room. */
export function entriesFor(g: Game, m: Meet, who: Athlete[]): Entry[] {
  const out: Record<string, number[]> = {}, max = m.kind === 'nat' ? 5 : m.kind === 'qual' ? 3 : 2, may = (a: Athlete, ev: string) => (m.own ? m.own.evs.includes(ev) : m.kind !== 'qual') || (hasTicket(g, a, ev) && !qualified(g, a, g.next, ev)), sorted = [...who].sort((a, b) => dayRating(g, b) - dayRating(g, a)), done = new Set<number>();
  for (const a of sorted) { if (done.has(a.id) || !may(a, a.ev)) continue; const l = (out[a.ev] ??= []); if (l.length < max) { l.push(a.id); if (a.partner && a.sport === 'rowing') done.add(a.partner); } }
  for (const a of sorted) { const e = secondOf(g, a); if (!e || !may(a, e.id)) continue; const l = (out[e.id] ??= []); if (l.length < max && !l.includes(a.id)) l.push(a.id); }
  return Object.entries(out).filter(([, l]) => l.length).map(([ev, ids]) => ({ ev, ids }));
}
const blank = (g: Game, y: number, name: string, city: string, host: string, entries: Entry[], order: string[]): GamesState => ({ y, name, city, host, entries, order, i: 0, res: { y, city, table: {}, ev: {}, mine: [] }, phase: 'open', best: 9 });
/** The month of a meeting has come. */
export function holdMeets(g: Game): void {
  for (const m of seasonOf(g, yearOf(g))) if (!m.own && m.t === g.t && m.w === g.wk) holdMeet(g, m);
  const n = g.games ? undefined : [...g.nats].sort((p, q) => p.due - q.due).find((x) => x.due <= g.t * 4 + g.wk); if (n) holdNat(g, n);
}
/** The day of one of our own championships. Club athletes fill the field, whether or not we enter anybody. */
function holdNat(g: Game, n: Nat): void {
  const m = natMeet(g, n), cost = natCost(g, n), can = openSports(g).includes(n.sport) && !isWar(yearOf(g), g.t % 12) && !(g.admin > g.t), evs = n.evs.filter((e) => eventsSoon(m.y).some((q) => q.id === e));
  if (!can || !evs.length || (!n.paid && g.money < cost)) { g.nats = g.nats.filter((x) => x !== n); toast(g, `The ${m.name} are called off${can ? ': there is no money' : ''}.`, 'bad'); return; }
  if (!n.paid) g.money -= cost; fillClubs(g);
  const who = goers(g, m), entries = entriesFor(g, m, who); delete g.plans[m.key];
  const S = blank(g, m.y, m.name, m.city, g.nat, entries, inOrder(evs.map(eventOf))); S.meet = { kind: 'nat', key: m.key, weaker: 0, gate: natGate(g, n, n.due), cost, at: n.at, sport: n.sport, auto: n.auto }; S.prize = 0; S.pbs = []; g.games = S; natDone(g, n);
  for (const a of who) { a.fat = clamp(a.fat + MEETS.nat.tired, 0, 100); a.nerve = clamp(a.nerve + MEETS.nat.nerve, 0, 100); if (a.sport === 'fencing') a.g = clamp(a.g + 3, 0, 100); if (a.sport === 'shooting') a.g = clamp(a.g + 1.5, 0, 100); }
  if (!n.watch || !entries.length) { playOut(g); closeMeet(g); }
}
export function holdMeet(g: Game, m: Meet): void {
  const D = MEETS[m.kind]; let who = goers(g, m);
  delete g.plans[m.key];
  if (g.admin > g.t && D.abroad) return;
  // never spend what is not there: the best go first
  who.sort((a, b) => dayRating(g, b) - dayRating(g, a)); const all = who.length; while (who.length && meetCost(g, m, who.map((a) => a.id)) > Math.max(0, g.money)) who = who.slice(0, -1);
  if (who.length < all) toast(g, `There was money for only ${who.length} of ${all} at the ${m.name}.`, 'bad');
  if (!who.length) return;
  if (m.kind === 'tour') { const pay = tourPay(g, who.length); g.money += pay; g.fame += 1; for (const a of who) { a.fat = clamp(a.fat + D.tired, 0, 100); a.nerve = clamp(a.nerve + D.nerve, 0, 100); } count(g, 'abroad'); toast(g, `The tour earned ${pay} coins. ${who.length} tired athletes are back.`, 'good'); return; }
  const cost = meetCost(g, m, who.map((a) => a.id)); g.money -= cost;
  if (D.abroad) count(g, 'abroad');
  const entries = entriesFor(g, m, who), S = blank(g, m.y, m.name, m.city || natName(g.nat, m.y), m.nat, entries, inOrder(entries.map((e) => eventOf(e.ev))));
  S.meet = { kind: m.kind, key: m.key, weaker: D.weaker }; S.prize = 0; S.pbs = []; g.games = S;
  for (const a of who) { a.fat = clamp(a.fat + D.tired, 0, 100); a.nerve = clamp(a.nerve + D.nerve, 0, 100); if (a.sport === 'fencing') a.g = clamp(a.g + (D.abroad ? 9 : 3), 0, 100); if (a.sport === 'shooting') a.g = clamp(a.g + 1.5, 0, 100); }
  if (!watching(g, m.kind) || !entries.length) { playOut(g); closeMeet(g); }
}
/** Run everything that is left without the player. */
export function playOut(g: Game): void { for (let id = skipToMine(g); id; id = skipToMine(g)) finishEvent(g, runAll(g, startEvent(g, id))); }
export function closeMeet(g: Game): void {
  const S = g.games!, M = S.meet!, y = S.y; if (M.kind === 'nat') return closeNat(g);
  const lines: Extract<Modal, { k: 'meet' }>['lines'] = [];
  for (const o of S.res.mine ?? []) { const w = S.res.ev[o.ev][0], a = g.athletes.find((x) => x.id === o.ids[0]); lines.push({ got: a && y >= 1923 && !a.team && a.sport !== 'tennis' && a.inq[o.ev] === g.next ? 'in' : undefined, id: o.ids[0], ev: o.ev, place: o.place, mark: o.mark, pb: S.pbs!.includes(`${o.ids[0]}|${o.ev}`), win: w?.n ?? '', nat: w?.c ?? g.nat }); }
  const prize = Math.round(S.prize ?? 0); g.money += prize;
  g.trust = clamp(g.trust, 0, 100); g.games = null;
  g.circuit.push({ key: M.key, name: S.name, y, city: S.city, pod: S.res.ev }); if (g.circuit.length > 36) g.circuit.shift();
  // a sport the coaches run by themselves reports in one line
  const hands = lines.some((x) => { const a = g.athletes.find((q) => q.id === x.id); return a && !g.auto[a.sport]; }), top = lines.filter((x) => x.place <= 3).length;
  if (lines.length && !hands) toast(g, `${S.name}: ${lines.filter((x) => x.place === 1).length} titles, ${top} in the top three.`, top ? 'good' : 'info');
  if (lines.length && hands) g.modals.push({ k: 'meet', name: `${S.name} ${y}`, lines: lines.sort((a, b) => a.place - b.place), money: prize, kind: M.kind });
}
/** After our own championships: the gate, the fame, who may go to the Games, and who caught the eye. */
function closeNat(g: Game): void {
  const S = g.games!, M = S.meet!, y = S.y, gate = M.gate ?? 0, k = natShare(g, g.t * 4 + g.wk), s = M.sport ?? eventOf(S.order[0]).sport;
  g.money += gate + Math.round(S.prize ?? 0); earn(g, 1.5 * k); g.fame += PLACE[M.at ?? 0].fame * k; if (!M.at) { count(g, 'host'); for (const a of g.athletes) a.fat = clamp(a.fat + 2, 0, 100); } g.games = null;
  g.circuit.push({ key: M.key, name: S.name, y, city: S.city, pod: S.res.ev }); if (g.circuit.length > 36) g.circuit.shift();
  const rows: NatRow[] = S.order.filter((e) => S.res.ev[e]).map((ev) => ({ ev, pod: S.res.ev[ev], mine: (S.res.mine ?? []).filter((o) => o.ev === ev).map((o) => ({ id: o.ids[0], place: o.place, mark: o.mark, pb: S.pbs!.includes(`${o.ids[0]}|${ev}`) || undefined })) }));
  if (M.auto || g.auto[s]) { const won = rows.filter((r) => r.pod[0]?.me).length; toast(g, `${S.name}: ${won === 1 ? 'one title' : `${won} titles`} for your people.`, won ? 'good' : 'info'); return; }
  g.modals.push({ k: 'nat', name: S.name, y, rows, gate, cost: M.cost ?? 0, sport: s }); clubTalk(g, S);
}
/** After the nationals: club athletes who looked like something. */
function clubTalk(g: Game, S: GamesState): void {
  const l: Prospect[] = [], y = yearOf(g);
  for (const [ev, qs] of Object.entries(g.clubs)) {
    if (!S.res.ev[ev] || g.auto[eventOf(ev).sport] || placesOf(g, eventOf(ev).sport).used >= placesOf(g, eventOf(ev).sport).of) continue;
    for (const q of qs) { const pl = S.res.ev[ev].findIndex((p) => p.s === q.seed), age = y - q.born; if (pl < 0 || age > SPORTS[eventOf(ev).sport].peak[1] - 3 || q.peak < goldLevel(y + 4) - 8 || g.athletes.some((a) => lastName(a.name, g.nat) === lastName(q.name, g.nat)) || g.athletes.some((a) => a.id === q.id) || g.wanted.some((w) => w.p.a.id === q.id)) continue; const p = { ...fromClub(g, q, ev, rivalNow(q, eventOf(ev).sport, decYear(g))), rank: pl + 1 }; p.a.tix[ev] = g.next; l.push(p); }
  }
  if (l.length) g.modals.push({ k: 'scout', title: `Club athletes who caught the eye, ${y}`, list: l.sort((a, b) => b.a.pot + b.a.fog - a.a.pot - a.a.fog).slice(0, 3), from: 'nat' });
}

// ---------- the Games ----------
export const travelCost = (g: Game, y: number) => Math.round((hostOf(y).nat === g.nat ? 4 : 15) * (y === 1896 ? 1.7 : y === 1904 || y === 1932 || y === 1956 ? 1.7 : 1) * costScale(y) * (1 + modSum(g, 'travel')) * ((g.sc && !g.sc.end && sceneOf(g.sc.id)?.travel) || 1));
/** The best team. Until the qualifiers are over nobody is ruled out yet, so forecasts may count on everyone. */
export const undecided = (g: Game, y: number) => g.t < gamesT(y) - (y >= 1924 ? 1 : 0);
export function suggest(g: Game, y: number): Entry[] {
  const l = teamFrom(g, y, eventsIn(y), undecided(g, y)); if (undecided(g, y)) return l;
  // one wild card: the committee may name somebody who missed out
  const rest = teamFrom(g, y, eventsIn(y), true).flatMap((e) => e.ids.map((id) => ({ ev: e.ev, id }))).filter(({ ev, id }) => { const a = g.athletes.find((q) => q.id === id)!; return !a.team && a.ev === ev && !a.partner && !qualified(g, a, y, ev) && !l.some((e) => e.ids.includes(id)); }).map((x) => ({ ...x, v: dayRating(g, g.athletes.find((q) => q.id === x.id)!, y) })).sort((a, b) => b.v - a.v)[0];
  if (rest && rest.v > goldLevel(y) - 12) { const e = l.find((q) => q.ev === rest.ev); if (!e) l.push({ ev: rest.ev, ids: [rest.id] }); else if (e.ids.length < perEvent(eventOf(rest.ev))) e.ids.push(rest.id); }
  return l;
}
export const teamCost = (g: Game, entries: Entry[], y = g.next) => seats(g, party(g, entries)) * travelCost(g, y);
/** What the trip would cost if everybody went. */
export const tripNeed = (g: Game) => Math.max(1, g.athletes.reduce((n, a) => n + (a.team ? 4 : 1), 0)) * travelCost(g, g.next);
/** Put money aside for the trip, or take all of it back with 0. */
export function keepTrip(g: Game, to = tripNeed(g)): string | null { g.money += g.trip ?? 0; g.trip = undefined; if (!to) return null; const n = Math.min(to, Math.floor(g.money)); if (n < 1) return 'Not enough money'; g.money -= n; g.trip = n; return null; }
/** The best team the travel money allows. */
export function affordable(g: Game, y: number, floor = -99): Entry[] {
  const all = suggest(g, y), rate = (id: number) => dayRating(g, g.athletes.find((a) => a.id === id)!, y); let ids = [...new Set(all.flatMap((e) => e.ids))].sort((a, b) => rate(b) - rate(a)).filter((id) => rate(id) > floor);
  const cut = () => all.map((e) => ({ ev: e.ev, ids: e.ids.filter((i) => ids.includes(i)) })).filter((e) => e.ids.length); let out = cut();
  while (ids.length > 1 && teamCost(g, out, y) > g.money) { ids = ids.slice(0, -1); out = cut(); }
  // two rowers need two tickets: with money for one, somebody else travels
  if (seats(g, party(g, out)) > 1 && teamCost(g, out, y) > g.money) { ids = [...new Set(all.flatMap((e) => e.ids))].filter((id) => rate(id) > floor).sort((a, b) => rate(b) - rate(a)); for (const id of ids) { const one = all.map((e) => ({ ev: e.ev, ids: e.ids.filter((i) => i === id) })).filter((e) => e.ids.length); if (seats(g, party(g, one)) <= 1) return one; } return []; }
  return out;
}
/** Check a team against every rule. Returns the first problem, or null. */
export function teamWhy(g: Game, entries: Entry[], y = g.next): string | null {
  let wild = 0; const on = new Set(eventsIn(y).map((e) => e.id)), seen = new Set<string>(), busy: Record<number, number> = {};
  for (const { ev, ids } of entries) {
    if (!ids.length) continue;
    if (!on.has(ev)) return 'That event is not on the programme';
    const e = eventOf(ev); if (seen.has(ev)) return `${e.name} is entered twice`; seen.add(ev);
    if (new Set(ids).size !== ids.length || ids.length > perEvent(e)) return `Too many entries in ${eventLabel(e, y)}`;
    for (const id of ids) { const a = g.athletes.find((q) => q.id === id); if (!a) return 'Somebody on the list has left'; const w = entryWhy(g, a, e, y); if (w === 'Not qualified' && !a.team && !a.partner) { if (++wild > 1) return 'Only one wild card'; } else if (w) return `${a.name}: ${w.toLowerCase()}`; for (const q of a.sport === 'rowing' && a.partner ? [id, a.partner] : [id]) if ((busy[q] = (busy[q] ?? 0) + 1) > (a.sport === 'rowing' ? 1 : 2)) return `${a.name} has too many events`; }
  }
  // the committee always finds one ticket, however empty the till
  if (seats(g, party(g, entries)) > 1 && teamCost(g, entries, y) > g.money) return 'More than you can pay';
  return null;
}
export function openGames(g: Game, list: Entry[]): string | null {
  const y = g.next, entries = list.filter((e) => e.ids.length).map((e) => ({ ev: e.ev, ids: [...e.ids] })), why = g.games ? 'The Games are already on' : teamWhy(g, entries, y); if (why) return why;
  const who = party(g, entries), h = hostOf(y);
  g.money -= Math.min(Math.max(0, g.money), teamCost(g, entries, y));
  g.games = blank(g, y, `${h.city} ${y}`, h.city, h.nat, entries, inOrder(eventsIn(y)));
  for (const id of who) { const a = g.athletes.find((x) => x.id === id)!; if (!a.games.length) tell(a, y, `First Games, in ${h.city}`); a.games.push(y); }
  return null;
}
const addMedal = (t: Record<string, [number, number, number]>, nat: string, k: number) => { (t[nat] ??= [0, 0, 0])[k]++; };
/** Set up one of our events, or pick up the one that was interrupted. */
export function startEvent(g: Game, id: string): Contest {
  const S = g.games!; if (S.live && S.live.ev.id === id) return S.live;
  const e = eventOf(id), ids = S.entries.find((x) => x.ev === id)?.ids ?? [], c = S.meet ? makeContest(g, e, ids, { big: 1, weaker: S.meet.weaker, clubs: S.meet.kind === 'nat' }) : makeContest(g, e, ids, { big: 2, venue: S.y });
  for (const x of c.list) if (x.me && x.ath && S.entries.filter((q) => q.ids.includes(x.ath!)).length > 1 && !g.athletes.find((q) => q.id === x.ath)?.tal?.includes('both')) { x.r -= 1.2; x.why?.push(['Two events', -1.2]); }
  S.live = c; return c;
}
/** The state pays the first five medals of a Games in full, the next five at half, the rest at a quarter. */
export const medalPrize = (y: number, place: number, won: number[] = [1, 0, 0]) => { const n = won[0] + won[1] + won[2]; return Math.round(([0, 60, 34, 22][place] * costScale(y) * (n <= 5 ? 1 : n <= 10 ? 0.5 : 0.25)) / 5) * 5; };
/** The better known you already are, the less each success adds. */
const famed = (g: Game, x: number) => { g.fame += x / (1 + g.fame / 140); };
/** Write down the result of one event. Doing it twice changes nothing. */
export function finishEvent(g: Game, c: Contest): Podium[] {
  const S = g.games!, y = S.y, e = c.ev, M = S.meet, D = M && MEETS[M.kind]; if (S.res.ev[e.id]) { S.live = undefined; return S.res.ev[e.id]; }
  const now = yearOf(g), what = M ? S.name : `${S.city} Games`, k = M ? M.kind : ('games' as const);
  const pod: Podium[] = c.order.slice(0, 3).map((i) => { const x = c.list[i]; return { n: e.sport === 'football' ? natName(x.nat, y) : x.name, c: x.nat, s: x.seed, m: bestMark(c, i) || undefined, me: x.me ? 1 : undefined, b: Math.round(x.born) }; });
  pod.forEach((p, n) => addMedal(S.res.table, p.c, n));
  S.res.ev[e.id] = pod; S.live = undefined; S.i = Math.max(S.i, S.order.indexOf(e.id) + 1);
  c.list.forEach((x, i) => {
    if (x.rival && !M) { const q = g.rivals[e.id]?.find((r) => r.id === x.rival); if (q && x.place <= 3) q[(['g', 's', 'b'] as const)[x.place - 1]]++; }
    if (recordable(e) && x.best !== null && x.best !== undefined && !x.me && M?.kind !== 'nat' && tryRecord(g.records, e, x.best, x.name, x.nat, now)) c.rec = 'World record';
    if (!x.me || !x.ath) return;
    const a = g.athletes.find((q) => q.id === x.ath); if (!a) return;
    const crew = [a, ...(a.partner && a.sport === 'rowing' ? g.athletes.filter((q) => q.id === a.partner) : [])], mark = bestMark(c, i) || undefined;
    if (!M) S.best = Math.min(S.best, x.place);
    (S.res.mine ??= []).push({ ev: e.id, ids: crew.map((q) => q.id), n: x.name, place: x.place, mark });
    const before = g.records[e.id]?.v; if (addMark(g, a, e.id, perfRating(c, i), what, false)) S.pbs?.push(`${a.id}|${e.id}`); if (g.records[e.id]?.v !== before) c.rec = 'World record';
    const title = eventLabel(e, y), low = title.charAt(0).toLowerCase() + title.slice(1);
    if (M && M.kind === 'nat' && x.place <= 3) for (const q of crew) q.tix[e.id] = g.next;
    if (M && ((M.kind === 'qual' && (x.place <= 4 || perfRating(c, i) >= standardOf(g.next))) || (M.kind === 'major' && y === g.next - 1 && x.place <= 4))) for (const q of crew) { q.tix[e.id] = g.next; q.inq[e.id] = g.next; }
    for (const q of crew) {
      q.log.push({ y, what, ev: e.id, place: x.place, mark, k }); if (q.log.length > 70) { const n = q.log.findIndex((l) => l.k !== 'games'); if (n >= 0) q.log.splice(n, 1); }
      if (q.sport === 'boxing') q.g = clamp(q.g - x.dmg * (M ? 0.6 : 1), 0, 100);
      if (!M) { if (x.place <= 3) { q.medals[x.place - 1]++; tell(q, y, `Olympic ${['gold', 'silver', 'bronze'][x.place - 1]}, ${low}`); } q.nerve = clamp(q.nerve + 9, 0, 100); q.mor = clamp(q.mor + (x.place <= 3 ? 25 : x.place <= 5 ? 6 : -8), 0, 100); }
      else { q.mor = clamp(q.mor + (M.kind === 'nat' ? (x.place === 1 ? 6 : x.place <= 3 ? 1 : -2) : x.place <= 3 ? 8 : x.place <= 5 ? 1 : -3), 0, 100); if (q.sport === 'tennis' && D!.abroad) q.g = clamp(q.g + (9 - x.place) * (M.kind === 'major' ? 1.1 : 0.6), 0, 100);
        if (x.place === 1) tell(q, y, M.kind === 'nat' ? `First national title, ${low}` : `Won the ${S.name}, ${low}`); }
    }
    if (x.place <= 3) for (const q of crew) if (q.tal?.includes('crowd')) famed(g, M ? (M.kind === 'nat' ? 1.2 : 2.2) : 5);
    if (M?.kind !== 'nat' && e.sport !== 'football') meetRivals(g, a, c, i);
    if (!M) { if (x.place <= 3) { famed(g, [0, 9, 5, 3][x.place]); g.money += medalPrize(y, x.place, S.res.table[g.nat]); } }
    else if (x.place <= 3) { S.prize = (S.prize ?? 0) + (D!.prize[x.place - 1] * costScale(now)) / (1 + Math.max(0, g.money) / (900 * costScale(now))); if (M.kind === 'nat') { if (x.place === 1) { earn(g, 0.5 * awe(g)); famed(g, 0.6); count(g, 'title'); boardCount(g, 'titles'); } } else { famed(g, [0, 1.8, 0.9, 0.5][x.place]); earn(g, [0, 2, 1, 0.5][x.place] * awe(g) ** 2); } }
  });
  return pod;
}
/** Remember who our people keep running into. */
function meetRivals(g: Game, a: Athlete, c: Contest, i: number): void {
  const x = c.list[i];
  for (const o of c.list.filter((q) => q.rival && Math.abs(q.place - x.place) <= 2)) {
    let v = a.vs.find((q) => q.id === o.rival); if (!v) { v = { id: o.rival!, n: o.name, c: o.nat, w: 0, l: 0 }; a.vs.push(v); }
    if (x.place < o.place) { if (!v.w && v.l >= 2) { toast(g, `At the ${ord(v.l + 1)} meeting, ${a.name} finally beats ${o.name}.`, 'good', a.id, 'At last'); tell(a, yearOf(g), `Beat ${o.name} at the ${ord(v.l + 1)} attempt`); } v.w++; } else v.l++;
  }
  a.vs.sort((p, q) => q.w + q.l - p.w - p.l); a.vs.length = Math.min(8, a.vs.length);
}
const ord = (n: number) => ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][n] ?? `${n}th`;
/** Run every event up to the player's next one. */
export function skipToMine(g: Game): string | null {
  const S = g.games!; if (S.live && !S.res.ev[S.live.ev.id]) return S.live.ev.id;
  while (S.i < S.order.length) {
    const id = S.order[S.i]; if (S.res.ev[id]) { S.i++; continue; }
    if (S.entries.some((x) => x.ev === id)) return id;
    finishEvent(g, runAll(g, makeContest(g, eventOf(id), [], S.meet ? { big: 1, weaker: S.meet.weaker, clubs: S.meet.kind === 'nat' } : { big: 2, venue: S.y })));
  }
  return null;
}
/** The Games without us. */
export function simGames(g: Game, y: number): Record<string, Podium[]> {
  g.games = blank(g, y, `${hostOf(y).city} ${y}`, hostOf(y).city, hostOf(y).nat, [], eventsIn(y).map((e) => e.id)); skipToMine(g); const ev = g.games!.res.ev; g.games = null; return ev;
}
export const inWindow = (g: Game) => g.next >= 1924 && g.t >= windowT(g.next) && g.t < gamesT(g.next);
export { MEETS, canEnter, eventOffset, hash };
