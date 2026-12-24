import { BUILDINGS, LAND, standardLevel, upgradeCost } from '../data/buildings';
import { CARDS, type Card } from '../data/cards';
import { country } from '../data/countries';
import { CANCELLED, METHODS, hostOf, isWar, methodOf, type Method } from '../data/methods';
import { SPORTS, SPORT_LIST, eventLabel, eventOf, eventsIn, eventsSoon, goldLevel, nextGames, type BuildingId, type SportId } from '../data/sports';
import { mixOf, standardWeek, type Three } from '../data/training';
import { giftsFor, type Gifts } from '../data/gifts';
import { TRIALS, type Aim, type TrialId } from '../data/trials';
import { autoTactic, bestMark, canEnter, makeContest, nextTitle, perfRating, recordable, runAll, stepContest, type Contest } from './contest';
import { ageOf, around, askMet, beds, boarders, coachFee, freeOf, suggestWeek, coachWage, compCost, costScale, dayRating, delegate, eligible, eventOffset, homeOf, leverCost, levelOf, lift, liftCap, makeCoach, placesOf, recruits, setEvent, trialEvents, trialKey, trialNames, makeTeam, modSum, openSports, pair, quality, qualified, sizeOf, standardOf, stipend, toast, trainMonth, worldRank } from './athletes';
import { clamp, pick, rng, weighted } from './rng';
import type { Athlete, Building, Fx, Game, GamesState, Goal, Legend, Modal, Podium, Prospect, Sponsor } from './types';
import { R, decYear, rivalNow, fillRivals, monthOf, natPower, newId, tryRecord, yearOf, markValue, fmt } from './world';

export const VERSION = 2;

// ---------- a new game ----------
export function newGame(nat: string, seed = Math.floor(Math.random() * 1e9), gifts: Gifts = giftsFor(nat)): Game {
  const g: Game = {
    v: VERSION, seed, tick: 0, nat, t: 0, money: 260, trust: 50, fame: 5, land: 0, buildings: [], athletes: [], coaches: {}, auto: {}, pool: [], gifts: { ...gifts }, methods: [], study: [], ideas: [], trial: null, trialLog: {}, wanted: [], monthly: [], rivals: {}, history: [], records: {}, ours: {}, legends: [], goal: null, next: 1896,
    modals: [], toasts: [], games: null, seen: [], book: [], route: 0, tips: [],
  };
  const c = country(nat), hard = c.play ?? 2;
  g.money = [0, 420, 395, 370][hard];
  const put = (b: BuildingId, x: number, z: number, r: 0 | 1 = 0) => g.buildings.push({ id: newId(g), b, x, z, r, lv: 1, wip: 0 });
  // an empty field: the track is the player's first decision
  put('gym', 2, 6); put('hq', 6, 2);
  const r = rng(seed);
  g.pool = [makeCoach(g, r), makeCoach(g, r), makeCoach(g, r, -0.6)];
  fillRivals(g, 1893);
  for (const e of eventsIn(1896)) if (recordable(e)) tryRecord(g.records, e, markValue(e, goldLevel(1896) + 1.5, 1896), 'Before the Games', 'GBR', 1892);
  g.modals.push({ k: 'welcome' });
  startCycle(g);
  return g;
}

export function startCycle(g: Game): void {
  const y = nextGames(yearOf(g) + (yearOf(g) % 4 === 0 && monthOf(g) >= 6 ? 1 : 0));
  g.next = y;
  const past = g.history.filter((h) => !h.off).slice(-2).map((h) => h.table[g.nat] ?? [0, 0, 0]);
  const last = past.length ? past[past.length - 1] : [0, 0, 0], tot = last[0] + last[1] + last[2];
  const power = natPower(g.nat, y);
  const want = Math.round(tot * 0.72 + power / 60 * (y < 1908 ? 0 : 0.6));
  g.goal = want <= 0 ? { kind: 'top8', n: y === 1896 ? 1 : 2, text: y === 1896 ? 'Finish in the top four of any event' : 'Two finishes in the top four' }
    : last[0] >= 3 ? { kind: 'gold', n: Math.max(1, Math.round(last[0] * 0.65)), text: `Win ${words(Math.max(1, Math.round(last[0] * 0.65)))} gold medal${Math.round(last[0] * 0.65) > 1 ? 's' : ''}` }
    : { kind: 'medals', n: want, text: `Win ${words(want)} medal${want > 1 ? 's' : ''}` };
  if (y !== 1944) g.modals.push({ k: 'cycle', goal: g.goal, year: y });
  for (const a of g.athletes) a.qr = 0;
  g.route = Math.floor(R(g)() * 3) as 0 | 1 | 2;
}
export const words = (n: number) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] ?? String(n);

// ---------- money ----------
export interface Ledger { in: Array<[string, number]>; out: Array<[string, number]>; net: number }
export function ledger(g: Game): Ledger {
  const y = yearOf(g), hard = country(g.nat).play ?? 2, s = costScale(y), r1 = (x: number) => Math.round(x * 10) / 10;
  const hq = g.buildings.find((b) => b.b === 'hq'), hqQ = hq ? quality(g, hq) : 0.6;
  const war = isWar(y, monthOf(g)) ? 0.8 : 1;
  // everyone gives less to an institution sitting on a fortune
  const rich = clamp(1.2 - Math.max(0, g.money) / (700 * s * (1 + (y - 1893) / 80)), 0.12, 1);
  const grant = [0, 18, 17, 16][hard] * s * (0.78 + (g.trust / 100) * 0.44) * (0.72 + 0.28 * hqQ) * war * (1 + (y - 1893) / 42) * rich;
  const press = g.buildings.filter((b) => b.b === 'press' && b.lv).reduce((m, b) => m + quality(g, b), 0);
  const gate = (0.8 + Math.sqrt(g.fame) * 0.85) * s * war * (1 + 0.3 * press) * (1 + (y - 1893) / 130) * rich;
  const spons = y >= 1972 ? press * Math.sqrt(g.fame) * 1.05 * s * clamp((y - 1970) / 14, 0.15, 1) * rich : 0;
  const mus = g.buildings.find((b) => b.b === 'museum' && b.lv);
  const medals = g.legends.concat().reduce((n, l) => n + l.medals[0] * 2 + l.medals[1] + l.medals[2], 0) + g.athletes.reduce((n, a) => n + a.medals[0] * 2 + a.medals[1] + a.medals[2], 0);
  const museum = mus ? Math.min(26, 1 + Math.sqrt(medals) * 1.5) * quality(g, mus) * s * 0.7 : 0;
  const inn: Ledger['in'] = [['State grant', r1(grant)], ['Tickets and donations', r1(gate)]];
  if (spons > 0.05) inn.push(['Sponsors', r1(spons)]);
  if (museum > 0) inn.push(['Museum visitors', r1(museum)]);
  const mm = modSum(g, 'money') + g.monthly.filter((x) => x.until > g.t).reduce((n, x) => n + x.v, 0);
  if (mm) inn.push(['Patrons and rights', r1(mm)]);
  const up = g.buildings.reduce((n, b) => n + (b.lv ? BUILDINGS[b.b].upkeep * (0.6 + b.lv * 0.4) : 0), 0) * (0.45 + s * 0.3) * (1 + modSum(g, 'upkeep'));
  const out: Ledger['out'] = [
    ['Athletes', r1(g.athletes.reduce((n, a) => n + stipend(g, a), 0))],
    ['Competition travel', r1(g.athletes.reduce((n, a) => n + compCost(g, a), 0))],
    ['Buildings', r1(up)],
    ['Coaches', r1(Object.values(g.coaches).reduce((n, c) => n + (c ? coachWage(g, c) : 0), 0))],
    ['Equipment and partners', r1(g.athletes.reduce((n, a) => n + leverCost(g, a), 0))],
  ];
  const net = r1(inn.reduce((n, x) => n + x[1], 0) - out.reduce((n, x) => n + x[1], 0));
  return { in: inn, out: out.filter((x) => x[1] > 0), net };
}

// ---------- time ----------
/** Advance one month. Anything that needs the player lands in g.modals. */
export function month(g: Game): void {
  if (g.modals.length || g.games) return;
  const L = ledger(g);
  g.money = Math.round((g.money + L.net) * 10) / 10;
  g.book.push({ t: g.t, in: Math.round(L.in.reduce((n, x) => n + x[1], 0)), out: Math.round(L.out.reduce((n, x) => n + x[1], 0)) });
  if (g.book.length > 48) g.book.shift();
  for (const a of g.athletes) if (g.auto[a.sport] && !a.team) delegate(g, a);
  for (const a of g.athletes) trainMonth(g, a);
  for (const b of g.buildings) if (b.wip > 0 && --b.wip === 0) { b.lv++; toast(g, `${BUILDINGS[b.b].name} ${b.lv === 1 ? 'is open' : `now at level ${b.lv}`}.`, 'good'); foundTeams(g); }
  g.t++;
  const y = yearOf(g), m = monthOf(g), r = R(g);
  smallMeets(g);
  studyMonth(g); trialMonth(g); wantedMonth(g); moods(g);
  if (g.money < 0) debt(g);
  if (m === 0) newYear(g);
  const war = isWar(y, m);
  if (m === 2 && !(war && r() < 0.5)) coachesRecruit(g);
  if (!war && g.t > 14 && r() < 0.008 + g.fame * 0.0006) { const l = recruits(g, 'gate'); if (l.length) g.modals.push({ k: 'scout', list: l, title: trialNames(g, 'gate') }); }
  if (m === 8 && !war && (y % 4 === 2 || y % 4 === 3) && g.athletes.length) bigMeet(g, y % 4 === 2 ? (y < 1930 ? 'International Meeting' : 'World Championships') : y < 1930 ? 'Autumn International' : 'Continental Championships', y % 4 === 3 ? 3.5 : 1);
  if (g.t > 5 && [1, 4, 10].includes(m) && r() < 0.62 || (y === 1980 || y === 1984) && m === 3) dealCard(g);
  if (y === g.next && !g.skipGames) {
    const off = CANCELLED[y];
    if (m === 3 && y >= 1924 && !off) g.modals.push({ k: 'qualify', lines: g.athletes.filter((a) => eventsIn(y).some((e) => eligible(a, e))).map((a) => ({ id: a.id, ok: qualified(g, a, y), why: qualWhy(g, a, y) })) });
    if (m === 6) { if (off) cancelled(g, off); else g.modals.push({ k: 'select' }); }
  } else if (y === g.next && m === 6) { g.history.push({ y, city: hostOf(y).city, table: {}, ev: simGames(g, y), off: 'boycott' }); tallyTable(g); g.skipGames = undefined; endCycle(g); }
}
export function qualWhy(g: Game, a: Athlete, y: number): string {
  if (a.sport === 'tennis') return `World ranking ${worldRank(a)}, needs 16`;
  const e = eventOf(a.ev), s = standardOf(y);
  if (e.gold && e.unit !== 'pts') return a.qr ? `Best ${fmt(e, markValue(e, a.qr, y))}, standard ${fmt(e, markValue(e, s, y))}` : `No result yet, standard ${fmt(e, markValue(e, s, y))}`;
  return a.qr >= s ? 'Through the qualifying tournament' : a.qr ? 'Fell short in the qualifying tournaments' : 'Has not competed yet';
}
/** Monthly local competitions: personal bests, qualifying marks. */
function smallMeets(g: Game): void {
  const r = R(g), y = yearOf(g);
  for (const a of g.athletes) {
    if (!a.comp || a.inj || (a.up && a.up > g.t) || r() > [0, 0.45, 0.85][a.comp]) continue;
    const e = eventOf(a.ev), v = dayRating(g, a) - 0.8 + (r() - 0.5) * SPORTS[a.sport].luck * 1.8;
    notePerf(g, a, v, 'Local meeting', false);
    if (y >= g.next - 1) a.qr = Math.max(a.qr, v);
    void e;
  }
}
export function notePerf(g: Game, a: Athlete, v: number, what: string, tell: boolean): boolean {
  const e = eventOf(a.ev), y = yearOf(g);
  if (!e.gold) return false;
  const val = markValue(e, v, y), txt = fmt(e, val), old = a.pb;
  if (old && !(e.k! < 0 ? val < old.r : val > old.r)) return false;
  a.pb = { r: val, mark: txt, y };
  if (old && tell) toast(g, `${a.name} sets a personal best: ${txt} (${what}).`, 'good', a.id);
  if (recordable(e)) {
    if (tryRecord(g.ours, e, val, a.name, g.nat, y) && g.t > 40) toast(g, `National record: ${a.name}, ${eventLabel(e, y)}, ${txt}.`, 'good', a.id);
    if (tryRecord(g.records, e, val, a.name, g.nat, y)) { toast(g, `World record! ${a.name}, ${eventLabel(e, y)}, ${txt}.`, 'good', a.id); g.fame += 2; }
  }
  return true;
}
function bigMeet(g: Game, name: string, weaker: number): void {
  const y = yearOf(g), lines: Extract<Modal, { k: 'meet' }>['lines'] = [];
  let money = 0;
  const seenPair = new Set<number>();
  for (const a of g.athletes) {
    const e = eventOf(a.ev);
    if (!a.comp || a.inj || (a.up && a.up > g.t) || seenPair.has(a.id) || (a.sport === 'rowing' && !a.partner) || !eventsSoon(y).includes(e)) continue;
    if (a.partner) seenPair.add(a.partner);
    const c = runAll(g, makeContest(g, e, [a.id], { big: 1, weaker }));
    const i = c.mine[0], pl = c.list[i].place, w = c.list[c.order[0]];
    const v = perfRating(c, i), pb = notePerf(g, a, v, name, false);
    if (y === g.next - 1) a.qr = Math.max(a.qr, v);
    a.nerve = clamp(a.nerve + 3, 0, 100); a.mor = clamp(a.mor + (pl <= 3 ? 8 : pl <= 5 ? 1 : -3), 0, 100);
    if (a.sport === 'fencing') a.g = clamp(a.g + 9, 0, 100);
    if (a.sport === 'boxing') a.g = clamp(a.g - c.list[i].dmg * 0.6, 0, 100);
    a.log.push({ y, what: name, ev: e.id, place: pl, mark: bestMark(c, i) || undefined });
    if (pl <= 3) { money += [0, 14, 8, 5][pl] * costScale(y); g.fame += [0, 1.6, 0.8, 0.4][pl]; g.trust += [0, 2, 1, 0.5][pl]; }
    lines.push({ id: a.id, ev: e.id, place: pl, mark: bestMark(c, i) || undefined, pb, win: a.team ? country(w.nat).name : w.name, nat: w.nat });
  }
  if (!lines.length) return;
  g.money += Math.round(money); g.trust = clamp(g.trust, 0, 100);
  g.modals.push({ k: 'meet', name, lines: lines.sort((a, b) => a.place - b.place), money: Math.round(money) });
}
function debt(g: Game): void {
  g.trust = clamp(g.trust - 1, 10, 100);
  for (const a of g.athletes) a.mor = Math.max(10, a.mor - 2);
  const s = costScale(yearOf(g));
  if (g.money < -70 * s) {
    g.money = 20 * s; g.trust = clamp(g.trust - 12, 10, 100);
    g.modals.push({ k: 'news', title: 'The state pays your debts', text: 'The committee has cleared the books, this once, and trusts you less for it. Cut travel, release an athlete or pause the upgrades until the monthly balance is positive.' });
    return;
  }
  if (g.t % 3 === 0) toast(g, 'You are in debt. Morale and the committee’s trust fall every month.', 'bad');
}
function newYear(g: Game): void {
  const y = yearOf(g), r = R(g);
  g.fame = Math.max(3, g.fame * 0.87);
  g.trust += (48 - g.trust) * 0.1;
  fillRivals(g, y);
  // the rest of the world improves its records between Games too
  for (const e of eventsIn(g.next)) if (recordable(e) && g.rivals[e.id]?.length) { const q = [...g.rivals[e.id]].sort((a, b) => rivalNow(b, e.sport, y) - rivalNow(a, e.sport, y))[0]; tryRecord(g.records, e, markValue(e, Math.max(goldLevel(y) + 0.3, rivalNow(q, e.sport, y) + 0.8), y), q.name, q.nat, y - 1); }
  g.pool = [makeCoach(g, r), makeCoach(g, r), makeCoach(g, r, r() < 0.3 ? 0.8 : -0.5)];
  // new sports and events appear when their cycle opens
  if (y % 4 === 1 && y > 1893) {
    const now = eventsIn(g.next), before = new Set(eventsIn(g.next - 4).map((e) => e.id)), fresh = now.filter((e) => !before.has(e.id));
    if (fresh.length && !CANCELLED[g.next]) {
      const women = g.next === 1924;
      g.modals.push({ k: 'news', tone: 'good', title: women ? 'Women join the Games' : `New for ${g.next}`, text: `${women ? 'From now on women come to your trials as well as men. ' : ''}Added to the programme: ${fresh.map((e) => eventLabel(e, g.next)).join(', ')}. That makes ${now.length} events.` });
    }
  }
  if (y === 1914 || y === 1939) { /* war news comes with the months */ }
  if (y === 1920) g.modals.push({ k: 'news', title: 'Standards are rising', text: 'Venues built in the 1890s now look tired. Buildings below the level of the day train more slowly and attract fewer people, so plan some renovations.' });
  if (y === 1924 - 3) g.modals.push({ k: 'news', title: 'You will have to qualify', text: 'From 1924 athletes must earn their place. Results from January of the year before count. Tennis goes by world ranking.' });
  if (y === 1981) g.modals.push({ k: 'news', tone: 'good', title: 'The amateur era ends', text: 'Athletes may now have sponsors. A good Press and sponsors office turns fame into serious money.' });
  if ([1952, 1980, 2006].includes(y)) toast(g, `The world has moved on. Buildings below level ${standardLevel(y)} now count as outdated.`, 'info');
  // people who are done
  const out: number[] = [];
  for (const a of g.athletes) {
    if (a.team) continue;
    const d = SPORTS[a.sport], age = decYear(g) - a.born;
    if (age > d.retire + (a.medals[0] ? 1 : 0) || (age > d.peak[1] + 2 && a.skill < goldLevel(y) - 22) || (age > d.peak[1] && r() < 0.05)) out.push(a.id);
    else if (a.sport !== 'football' && !eventsSoon(y).some((e) => e.id === a.ev)) { const alt = eventsSoon(y).find((e) => eligible(a, e)); if (alt) setEvent(a, alt.id); else out.push(a.id); }
  }
  if (out.length) g.modals.push({ k: 'retire', ids: out });
  if (y >= 2029 && !g.ended) { g.ended = true; g.modals.push({ k: 'end' }); }
}
function cancelled(g: Game, why: string): void {
  g.modals.push({ k: 'news', tone: 'war', title: `The ${g.next} Games are cancelled`, text: `Because of ${why}, there will be no Games in ${hostOf(g.next).city}. Some of your athletes will never get this chance again. Hold the campus together until it is over.` });
  g.history.push({ y: g.next, city: '', table: {}, ev: {}, off: 'war' });
  endCycle(g, true);
}

// ---------- decision cards ----------
export function cardPerson(g: Game, c: Card): Athlete | undefined {
  const r = R(g), l = g.athletes.filter((a) => !a.team && !(a.up && a.up > g.t));
  if (!l.length) return undefined;
  if (c.who === 'star') return [...l].sort((a, b) => b.skill - a.skill)[0];
  if (c.who === 'young') return l.filter((a) => ageOf(g, a) <= 22)[0];
  if (c.who === 'old') return l.filter((a) => ageOf(g, a) >= SPORTS[a.sport].peak[1])[0];
  return pick(r, l);
}
function dealCard(g: Game): void {
  const y = yearOf(g), r = R(g), war = isWar(y, monthOf(g));
  const east = ['RUS', 'HUN', 'BUL', 'POL', 'CUB', 'CZE'].includes(g.nat);
  const ok = CARDS.filter((c) => c.from <= y && (c.to ?? 9999) >= y && !!c.war === war && !(c.once && g.seen.includes(c.id)) && !g.seen.slice(-9).includes(c.id) && !(c.id === 'boycott80' && (east || monthOf(g) >= 6)) && !(c.id === 'boycott84' && (!east || monthOf(g) >= 6)) && !(c.war && !war) && (!c.who || cardPerson(g, c)));
  const top = ok.filter((c) => (c.weight ?? 1) > 50);
  if (monthOf(g) === 3 && !top.length) return;
  const c = top[0] ?? weighted(r, ok, (x) => x.weight ?? 1);
  if (!c) return;
  g.seen.push(c.id);
  g.modals.push({ k: 'card', id: c.id, ath: c.who ? cardPerson(g, c)?.id : undefined });
}
export function cardMoney(g: Game, v: number) { return Math.round((v * costScale(yearOf(g))) / 5) * 5; }
export function applyFx(g: Game, fx: Fx, a?: Athlete): string | null {
  const r = R(g), all = a ? [a] : g.athletes;
  if (fx.money) g.money += cardMoney(g, fx.money);
  if (fx.trust) g.trust = clamp(g.trust + fx.trust, 0, 100);
  if (fx.fame) g.fame = Math.max(1, g.fame + fx.fame);
  for (const x of all) {
    if (fx.morale) x.mor = clamp(x.mor + fx.morale, 0, 100);
    if (fx.form) x.form = clamp(x.form + fx.form, 0, 100);
    if (fx.fat) x.fat = clamp(x.fat + fx.fat, 0, 100);
    if (fx.nerve) x.nerve = clamp(x.nerve + fx.nerve, 0, 100);
  }
  const one = a ?? (g.athletes.filter((x) => !x.team).length ? pick(r, g.athletes.filter((x) => !x.team)) : undefined);
  if (one) {
    if (fx.skill) lift(one, fx.skill);
    if (fx.pot) for (const x of g.athletes) if (ageOf(g, x) < 22) liftCap(x, fx.pot);
    if (fx.injury) one.inj = Math.max(one.inj, fx.injury);
    if (fx.ban) one.up = g.t + fx.ban;
    if (fx.leave) { leave(g, one, false); }
  }
  if (fx.prospect) { const l = recruits(g, 'gate'); if (l.length) g.modals.push({ k: 'scout', list: l, title: trialNames(g, 'gate') }); }
  if (fx.skip) g.skipGames = yearOf(g);
  if (fx.risk && r() < fx.risk[0]) { applyFx(g, fx.risk[1], a); return fx.risk[2]; }
  return null;
}

// ---------- the player's actions ----------
export const landOf = (g: Game) => LAND[g.land];
export function canPlace(g: Game, b: BuildingId, x: number, z: number, r: 0 | 1, ignore?: number): string | null {
  const d = BUILDINGS[b], w = r ? d.d : d.w, h = r ? d.w : d.d, L = landOf(g);
  if (x < 0 || z < 0 || x + w > L.w || z + h > L.d) return 'Outside the grounds';
  if (d.lake && z !== 0) return 'Must stand on the lake shore';
  for (const o of g.buildings) { if (o.id === ignore) continue; const s = sizeOf(o); if (x < o.x + s.w && x + w > o.x && z < o.z + s.d && z + h > o.z) return 'Something is already here'; }
  return null;
}
export function placeCost(g: Game, b: BuildingId): number { return Math.round((upgradeCost(b, 1) * (0.55 + 0.45 * costScale(yearOf(g)))) / 5) * 5; }
export function buildTime(b: BuildingId, lv: number) { return BUILDINGS[b].group === 'looks' ? 1 : 2 + Math.min(4, lv) + (BUILDINGS[b].w > 4 ? 1 : 0); }
export function build(g: Game, b: BuildingId, x: number, z: number, r: 0 | 1): string | null {
  const why = canPlace(g, b, x, z, r) ?? whyNot(g, b);
  if (why) return why;
  g.money -= placeCost(g, b);
  const n: Building = { id: newId(g), b, x, z, r, lv: 0, wip: buildTime(b, 1) };
  // the first venue goes up quickly: the whole town comes to help
  if (g.next === 1896 && BUILDINGS[b].group === 'venue' && !g.buildings.some((q) => q.b !== 'gym' && BUILDINGS[q.b].group === 'venue')) n.wip = 1;
  if (b === 'statue') { const best = champions(g)[0]; if (best) n.who = { seed: best.seed, name: best.name, year: Math.round(best.to || yearOf(g)), born: best.born, sex: best.sex }; n.lv = 1; n.wip = 0; }
  if (b === 'garden') { n.lv = 1; n.wip = 0; }
  g.buildings.push(n);
  return null;
}
export function whyNot(g: Game, b: BuildingId): string | null {
  const d = BUILDINGS[b], y = yearOf(g);
  if (y < d.from) return `The sport arrives in ${d.from}`;
  if (d.tech && !g.methods.includes(d.tech)) return `Research needed: ${methodOf(d.tech).name}`;
  if (!d.many && g.buildings.some((x) => x.b === b)) return 'You already have one';
  if (b === 'statue' && !champions(g).length) return 'Needs an Olympic champion';
  if (g.money < placeCost(g, b)) return 'Not enough money';
  return null;
}
export const champions = (g: Game): Legend[] => {
  const used = new Set(g.buildings.filter((b) => b.who).map((b) => b.who!.seed));
  const live: Legend[] = g.athletes.filter((a) => a.medals[0]).map((a) => ({ id: a.id, seed: a.seed, name: a.name, sex: a.sex, sport: a.sport, ev: a.ev, born: a.born, from: 0, to: a.games[a.games.length - 1] ?? 0, medals: a.medals, log: a.log, team: a.team }));
  return [...g.legends.filter((l) => l.medals[0]), ...live].filter((l) => !used.has(l.seed) && !l.team).sort((a, b) => b.medals[0] * 9 + b.medals[1] * 3 + b.medals[2] - (a.medals[0] * 9 + a.medals[1] * 3 + a.medals[2]));
};
/** Highest building level your plans allow. Set by research, never by the calendar. */
export const maxLevelNow = (g: Game) => g.methods.reduce((m, id) => Math.max(m, methodOf(id)?.plan ?? 1), 1);
export function upgrade(g: Game, id: number): string | null {
  const b = g.buildings.find((x) => x.id === id)!, why = upgradeWhy(g, b);
  if (why) return why;
  g.money -= upgradePrice(g, b); b.wip = buildTime(b.b, b.lv + 1);
  return null;
}
export const upgradePrice = (g: Game, b: Building) => upgradeCost(b.b, b.lv + 1);
export function upgradeWhy(g: Game, b: Building): string | null {
  if (b.wip) return 'Work in progress';
  if (b.lv >= BUILDINGS[b.b].max) return 'Fully upgraded';
  if (b.lv + 1 > maxLevelNow(g)) return `Research needed: ${METHODS.find((m) => m.plan === b.lv + 1)!.name}`;
  if (g.money < upgradePrice(g, b)) return 'Not enough money';
  return null;
}
export function demolish(g: Game, id: number): string | null {
  const b = g.buildings.find((x) => x.id === id)!;
  if (b.b === 'hq') return 'You need an office';
  if (b.b === 'dorm' && beds(g) - (b.lv ? 2 + b.lv * 2 : 0) < boarders(g)) return 'Athletes live here';
  if (BUILDINGS[b.b].sports?.some((s) => g.athletes.some((a) => a.sport === s) && !g.buildings.some((o) => o.id !== id && BUILDINGS[o.b].sports?.includes(s)))) return 'Athletes train here';
  g.buildings = g.buildings.filter((x) => x.id !== id);
  g.money += Math.round(upgradeCost(b.b, Math.max(1, b.lv)) * 0.3);
  return null;
}
export function moveBuilding(g: Game, id: number, x: number, z: number, r: 0 | 1): string | null {
  const b = g.buildings.find((q) => q.id === id)!, why = canPlace(g, b.b, x, z, r, id), cost = moveCost(g, b);
  if (why) return why;
  if (g.money < cost) return 'Not enough money';
  g.money -= cost; b.x = x; b.z = z; b.r = r; return null;
}
export const moveCost = (g: Game, b: Building) => Math.round((upgradeCost(b.b, Math.max(1, b.lv)) * 0.12) / 5) * 5;
export function buyLand(g: Game): string | null {
  const n = LAND[g.land + 1];
  if (!n) return 'You own the whole valley';
  if (g.money < n.cost) return 'Not enough money';
  g.money -= n.cost; g.land++; return null;
}
export function foundTeams(g: Game): void {
  if (!homeOf(g, 'football')) return;
  for (const e of eventsSoon(yearOf(g))) if (e.sport === 'football' && !g.athletes.some((a) => a.team && a.ev === e.id)) {
    const a = makeTeam(g, R(g), e); a.name = e.sex === 'W' ? "Women's national team" : 'National team'; g.athletes.push(a);
    toast(g, `The ${e.sex === 'W' ? "women's" : 'national'} football team is founded.`, 'good', a.id);
  }
}
export const people = (g: Game) => g.athletes.filter((a) => !a.team).length;
/** What stands between a candidate and a signature, most important first. */
export function signWhy(g: Game, p: Prospect): { k: 'venue' | 'place' | 'bed' | 'ask' | 'money'; t: string } | null {
  const q = placesOf(g, p.a.sport);
  if (!q.of) return { k: 'venue', t: `Needs a ${BUILDINGS[SPORTS[p.a.sport].home].name.toLowerCase()}` };
  if (q.used >= q.of) return { k: 'place', t: 'Venue is full' };
  if (p.a.far && boarders(g) >= beds(g)) return { k: 'bed', t: 'Needs a bed' };
  if (!askMet(g, p.a, p.ask)) return { k: 'ask', t: 'Condition not met' };
  if (g.money < p.fee) return { k: 'money', t: 'Too expensive' };
  return null;
}
export function sign(g: Game, p: Prospect): string | null {
  const why = signWhy(g, p); if (why) return why.t;
  g.money -= p.fee; p.a.since = g.t; if (p.a.study) p.a.plan = suggestWeek(p.a); g.athletes.push(p.a); forget(g, p);
  notePerf(g, p.a, p.day ?? dayRating(g, p.a) - 1.5, 'Trials', false);
  return null;
}
function forget(g: Game, p: Prospect): void {
  const n = g.modals[0]; if (n?.k === 'scout') n.list = n.list.filter((x) => x.a.id !== p.a.id);
  g.wanted = g.wanted.filter((x) => x.p.a.id !== p.a.id);
}
export const WANTED_MAX = 6;
/** Keep in touch with someone who cannot join yet. They wait about a year and a half. */
export function shortlist(g: Game, p: Prospect): string | null {
  if (g.wanted.length >= WANTED_MAX) return 'Your list is full';
  forget(g, p); g.wanted.push({ p, until: g.t + 18 }); return null;
}
export const dropWanted = (g: Game, id: number) => { g.wanted = g.wanted.filter((x) => x.p.a.id !== id); };
export const testCost = (g: Game) => Math.round(3 * costScale(yearOf(g)));
/** A second look: the scouts' guess gets much closer to the truth. */
export function testAgain(g: Game, p: Prospect): string | null { const c = testCost(g); if (g.money < c) return 'Too expensive'; if (p.tested) return null; g.money -= c; p.tested = true; p.a.fog *= 0.25; return null; }
function wantedMonth(g: Game): void {
  for (const w of [...g.wanted]) {
    if (w.until <= g.t || !eventsSoon(yearOf(g)).some((e) => e.id === w.p.a.ev)) { g.wanted = g.wanted.filter((x) => x !== w); toast(g, `${w.p.a.name} stopped waiting and found work elsewhere.`, 'info'); continue; }
    const why = signWhy(g, w.p), open = !why || why.k === 'money';
    if (open && !w.told) { w.told = true; toast(g, `${w.p.a.name} is ready to join you now.`, 'good'); } else if (!open) w.told = false;
  }
}

// ---------- trials ----------
export const trialCost = (g: Game, k: TrialId) => Math.round(TRIALS[k].cost * costScale(yearOf(g)));
export function trialWhy(g: Game, k: TrialId, m: Aim = {}): string | null {
  if (g.trial) return 'One trial at a time';
  if (TRIALS[k].needs === 'scouts' && !levelOf(g, 'scouts')) return 'Needs a scouting office';
  if (TRIALS[k].needs === 'dorm' && !levelOf(g, 'dorm')) return 'Needs a residence';
  if (!trialEvents(g, m).length) return 'No venue for these sports yet';
  if (g.money < trialCost(g, k)) return 'Not enough money';
  return null;
}
export function holdTrial(g: Game, k: TrialId, m: Aim = {}): string | null {
  const why = trialWhy(g, k, m); if (why) return why;
  g.money -= trialCost(g, k); g.trial = { k, ...m, from: g.t, due: g.t + TRIALS[k].months };
  return null;
}
function trialMonth(g: Game): void {
  const T = g.trial; if (!T || T.due > g.t) return;
  const aim: Aim = { ev: T.ev, sport: T.sport, region: T.region }, list = recruits(g, T.k, aim); g.trial = null; g.trialLog[trialKey(T.k, aim)] = g.t;
  if (list.length) g.modals.push({ k: 'scout', list, title: trialNames(g, T.k, aim), from: T.k });
}
/** Every March, coaches who run their own sport look for the people they lack. */
function coachesRecruit(g: Game): void {
  for (const d of SPORT_LIST) {
    const s = d.id; if (!g.auto[s] || s === 'football' || !g.coaches[s]) continue;
    const mine = g.athletes.filter((a) => a.sport === s), evs = trialEvents(g, { sport: s }), q = placesOf(g, s), fee = Math.round(8 * costScale(yearOf(g)));
    const missing = evs.filter((e) => { const l = mine.filter((a) => a.ev === e.id && ageOf(g, a) < d.peak[1]); return s === 'rowing' ? l.length < 2 : !l.length; });
    if (!missing.length || q.used >= q.of || g.money < fee * 4) continue;
    g.money -= fee;
    for (const p of recruits(g, 'sport', { sport: s }).sort((a, b) => b.a.pot + b.a.fog - a.a.pot - a.a.fog)) {
      const k = missing.findIndex((e) => e.id === p.a.ev); if (k < 0 || signWhy(g, p) || g.money < p.fee * 2.5) continue;
      sign(g, p); toast(g, `${d.name} coach signs ${p.a.name}.`, 'info', p.a.id); if (s !== 'rowing' || mine.length % 2) missing.splice(k, 1); break;
    }
  }
}
/** People who are miserable for long enough go home. */
function moods(g: Game): void {
  const r = R(g);
  for (const a of [...g.athletes]) {
    if (a.team || a.mor >= 30 || g.t - a.since < 6) continue;
    if (a.mor < 24 && r() < 0.16) { leave(g, a); g.modals.push({ k: 'news', title: `${a.name} has gone home`, text: `Months of unhappiness ended with a packed suitcase. ${a.study && freeOf(a) < 5 ? 'The time to study you promised never came.' : 'More free time, a garden or a canteen would have helped.'}` }); }
    else if (r() < 0.25) toast(g, `${a.name} is unhappy and talks about leaving.`, 'bad', a.id);
  }
}

// ---------- research ----------
export const known = (g: Game, id: string) => g.methods.includes(id);
/** Years before (positive) or after (negative) the rest of the world gets there. */
export const aheadBy = (g: Game, m: Method) => m.from - Math.floor(decYear(g));
/** Pioneers pay more and wait longer; latecomers copy cheaply. */
export function studyPrice(g: Game, m: Method): { cost: number; months: number; factor: number; idea: boolean } {
  const y = yearOf(g), k = aheadBy(g, m), idea = g.ideas.includes(m.id), hq = levelOf(g, 'hq'), lab = g.buildings.filter((b) => b.b === 'lab' && b.lv > 0).reduce((n, b) => Math.max(n, quality(g, b)), 0);
  const factor = k > 0 ? 1 + (k / 13) ** 1.3 : Math.max(0.3, 1 + k * 0.035), slow = k > 0 ? 1 + k / 16 : Math.max(0.4, 1 + k * 0.03), speed = 1 + 0.08 * (hq - 1) + 0.5 * lab;
  return { cost: Math.max(5, Math.round((32 * m.size * costScale(y) * (1 + Math.max(0, y - 1900) / 70) * factor * (idea ? 0.5 : 1)) / 5) * 5), months: Math.max(1, Math.round(((3 + m.size * 2.2) * slow * (idea ? 0.5 : 1)) / speed)), factor, idea };
}
export const studySlots = (g: Game) => (levelOf(g, 'lab') ? 2 : 1);
export const TOO_FAR = 40;
/** Projects worth showing: not done, not past their time, and close enough to imagine. */
export const projects = (g: Game): Method[] => METHODS.filter((m) => !known(g, m.id) && (m.to ?? 9999) >= yearOf(g) && aheadBy(g, m) <= TOO_FAR);
export function studyWhy(g: Game, m: Method): string | null {
  if (g.study.some((x) => x.id === m.id)) return 'In progress';
  if (m.after && !known(g, m.after)) return `First: ${methodOf(m.after).name}`;
  if (g.study.length >= studySlots(g)) return studySlots(g) > 1 ? 'Both teams are busy' : 'One project at a time';
  if (g.money < studyPrice(g, m).cost) return 'Not enough money';
  return null;
}
export function startStudy(g: Game, id: string): string | null {
  const m = methodOf(id), why = studyWhy(g, m); if (why) return why;
  const q = studyPrice(g, m); g.money -= q.cost; g.study.push({ id, left: q.months, total: q.months }); return null;
}
function studyMonth(g: Game): void {
  for (const x of [...g.study]) if (--x.left <= 0) { g.study = g.study.filter((z) => z !== x); g.methods.push(x.id); g.ideas = g.ideas.filter((z) => z !== x.id); const m = methodOf(x.id), k = aheadBy(g, m); g.fame += k > 4 ? 1.5 : 0; toast(g, `${m.name}: research finished${k > 4 ? `, ${k} years before anyone else` : ''}. ${m.does}`, 'good'); }
}

/** Bring a game from an older version up to date. */
export function migrate(o: Game): Game {
  const g = o as Game & { v: number };
  if (g.v === 1) {
    const y = yearOf(g), r = rng(g.seed + 5);
    g.gifts = giftsFor(g.nat); g.study = []; g.ideas = []; g.trial = null; g.trialLog = {}; g.wanted = [];
    for (const m of METHODS) if (m.from <= y && (m.plan || ['scouting', 'sportsmed', 'pressoffice', 'science', 'diary'].includes(m.id)) && !g.methods.includes(m.id)) g.methods.push(m.id);
    for (const c of [...Object.values(g.coaches), ...g.pool]) if (c) c.sp = c.id % 3;
    let bed = beds(g);
    const up = (a: Athlete) => {
      const w = mixOf(eventOf(a.ev)); a.cap = around(r, Math.max(a.pot, a.skill), w, 4, 99); a.ab = around(r, a.skill, w, 3, 99).map((x, i) => Math.min(x, a.cap[i])) as Three; a.plan = standardWeek(eventOf(a.ev)); a.likes = a.seed % 5;
      const off = a.skill - (w[0] * a.ab[0] + w[1] * a.ab[1] + w[2] * a.ab[2]); a.ab = a.ab.map((x) => clamp(x + off, 10, 99)) as Three; a.cap = a.cap.map((x, i) => Math.max(x, a.ab[i])) as Three;
    };
    for (const a of g.athletes) { up(a); a.far = !a.team && bed-- > 0; }
    g.modals = g.modals.filter((m) => m.k !== 'scout' && m.k !== 'method');
    g.modals.push({ k: 'news', tone: 'good', title: 'The campus has changed', text: 'You now plan each athlete’s week, hold your own trials and choose what to research. Everything you built is still here.' });
    g.v = 2;
  }
  return g;
}
export function toLegend(g: Game, a: Athlete): void {
  if (!a.medals.some(Boolean) && !a.log.some((l) => l.what.includes('Games') && l.place <= 8)) return;
  g.legends.push({ id: a.id, seed: a.seed, name: a.name, sex: a.sex, sport: a.sport, ev: a.ev, born: a.born, from: Math.floor(1893 + a.since / 12), to: yearOf(g), medals: a.medals, log: a.log.filter((l) => l.what.includes('Games')).slice(-12), pb: a.pb?.mark, team: a.team });
}
export function leave(g: Game, a: Athlete, legend = true): void {
  if (legend) toLegend(g, a);
  for (const x of g.athletes) if (x.partner === a.id) x.partner = undefined;
  g.athletes = g.athletes.filter((x) => x.id !== a.id);
}
export function retireAs(g: Game, id: number, coach: boolean): string | null {
  const a = g.athletes.find((x) => x.id === id);
  if (!a) return null;
  if (coach) {
    const q = coachQ(g, a);
    g.coaches[a.sport] = { id: newId(g), seed: a.seed, name: a.name, sex: a.sex, q, wage: 0, born: a.born, sp: a.ab.indexOf(Math.max(...a.ab)), ex: a.medals.some(Boolean) ? 'Olympic medallist' : 'Former athlete' };
  }
  leave(g, a);
  return null;
}
export const coachQ = (g: Game, a: Athlete) => clamp(Math.round(1.4 + a.medals[0] * 0.9 + a.medals[1] * 0.5 + a.medals[2] * 0.4 + (a.skill - goldLevel(yearOf(g)) + 14) / 12 + (a.trait === 'leader' ? 1 : 0)), 1, 5);
export function hire(g: Game, s: SportId, id: number): string | null {
  const c = g.pool.find((x) => x.id === id); if (!c) return null;
  const fee = coachFee(g, c); if (g.money < fee) return 'Not enough money';
  g.money -= fee; g.coaches[s] = c; g.pool = g.pool.filter((x) => x !== c); return null;
}
export function fireCoach(g: Game, s: SportId): void { delete g.coaches[s]; delete g.auto[s]; }
export const HORSES = [{ n: 'Farm horse', q: 48, cost: 15 }, { n: 'Cavalry horse', q: 62, cost: 55 }, { n: 'Thoroughbred', q: 76, cost: 140 }, { n: 'Champion bloodline', q: 89, cost: 330 }];
export function buyHorse(g: Game, a: Athlete, i: number): string | null {
  const h = HORSES[i], cost = Math.round((h.cost * costScale(yearOf(g))) / 5) * 5, r = R(g);
  if (g.money < cost) return 'Not enough money';
  g.money -= cost; a.g = 5;
  a.horse = { name: pick(r, ['Bucephalus', 'Marengo', 'Copper', 'Juno', 'Halcyon', 'Storm', 'Pepper', 'Orion', 'Duchess', 'Baltic', 'Saffron', 'Mistral']), q: Math.round(h.q + r() * 8 - 4), born: decYear(g) - 6 - r() * 4, coat: Math.floor(r() * 5) };
  return null;
}
export { pair };

// ---------- the Games ----------
const ORDER: SportId[] = ['swimming', 'shooting', 'fencing', 'archery', 'judo', 'rowing', 'cycling', 'weightlifting', 'gymnastics', 'triathlon', 'climbing', 'tennis', 'equestrian', 'wrestling', 'boxing', 'athletics', 'football'];
export const travelCost = (g: Game, y: number) => Math.round((hostOf(y).nat === g.nat ? 4 : 15) * (y === 1896 ? 2.6 : y === 1904 || y === 1932 || y === 1956 ? 1.7 : 1) * costScale(y) * (1 + modSum(g, 'travel')));
export const perEvent = (e: { sport: SportId; kind: string }) => (e.kind === 'duel' || e.sport === 'rowing' ? 1 : 2);
/** Sensible default team: best entries first. */
export function suggest(g: Game, y: number): Array<{ ev: string; ids: number[] }> {
  const out: Record<string, number[]> = {}, busy: Record<number, number> = {};
  const all: Array<{ a: Athlete; e: string; v: number }> = [];
  for (const e of eventsIn(y)) for (const a of g.athletes) if (canEnter(g, a, e, y)) all.push({ a, e: e.id, v: dayRating(g, a, y) + eventOffset(a, e) });
  all.sort((p, q) => q.v - p.v);
  for (const { a, e, v } of all) {
    const def = eventOf(e), l = (out[e] ??= []);
    if (l.length >= perEvent(def) || (busy[a.id] ?? 0) >= (def.id === a.ev ? 2 : a.partner ? 0 : 2) || (a.ev !== e && v < goldLevel(y) - 14) || (a.partner && l.includes(a.partner)) || (a.partner && (busy[a.partner] ?? 0))) continue;
    l.push(a.id); busy[a.id] = (busy[a.id] ?? 0) + 1;
  }
  return Object.entries(out).filter(([, l]) => l.length).map(([ev, ids]) => ({ ev, ids }));
}
export function openGames(g: Game, entries: Array<{ ev: string; ids: number[] }>): void {
  const y = g.next, evs = eventsIn(y);
  const who = new Set(entries.flatMap((e) => e.ids));
  g.money -= who.size * travelCost(g, y);
  const order = evs.slice().sort((a, b) => ORDER.indexOf(a.sport) - ORDER.indexOf(b.sport) || a.from - b.from).map((e) => e.id);
  g.games = { y, entries: entries.filter((e) => e.ids.length), order, i: 0, res: { y, city: hostOf(y).city, table: {}, ev: {} }, phase: 'open', best: 9 };
  for (const id of who) { const a = g.athletes.find((x) => x.id === id); if (a) a.games.push(y); }
}
const addMedal = (t: Record<string, [number, number, number]>, nat: string, k: number) => { (t[nat] ??= [0, 0, 0])[k]++; };

/** Set up the next event of the Games; doubling up tires an athlete a little. */
export function startEvent(g: Game, id: string): Contest {
  const G = g.games!, e = eventOf(id), ids = G.entries.find((x) => x.ev === id)?.ids ?? [];
  const c = makeContest(g, e, ids, { big: 2, venue: G.y });
  for (const x of c.list) if (x.me && x.ath && G.entries.filter((q) => q.ids.includes(x.ath!)).length > 1) x.r -= 1.2;
  return c;
}
export function finishEvent(g: Game, c: Contest): Podium[] {
  const G = g.games!, y = G.y, e = c.ev;
  const pod: Podium[] = c.order.slice(0, 3).map((i) => { const x = c.list[i]; return { n: e.sport === 'football' ? country(x.nat).name : x.name, c: x.nat, s: x.seed, m: bestMark(c, i) || undefined, me: x.me ? 1 : undefined, b: Math.round(x.born) }; });
  pod.forEach((p, k) => addMedal(G.res.table, p.c, k));
  G.res.ev[e.id] = pod;
  c.list.forEach((x, i) => {
    if (x.rival) { const q = g.rivals[e.id]?.find((r) => r.id === x.rival); if (q && x.place <= 3) q[(['g', 's', 'b'] as const)[x.place - 1]]++; }
    if (recordable(e) && x.best !== null && x.best !== undefined && tryRecord(g.records, e, x.best, x.name, x.nat, y)) c.rec = 'World record';
    if (!x.me || !x.ath) return;
    const a = g.athletes.find((q) => q.id === x.ath)!, team = [a, ...(a.partner && a.sport === 'rowing' ? g.athletes.filter((q) => q.id === a.partner) : [])];
    G.best = Math.min(G.best, x.place);
    for (const q of team) {
      q.log.push({ y, what: `${G.res.city} Games`, ev: e.id, place: x.place, mark: bestMark(c, i) || undefined });
      if (x.place <= 3) q.medals[x.place - 1]++;
      q.nerve = clamp(q.nerve + 9, 0, 100); q.mor = clamp(q.mor + (x.place <= 3 ? 25 : x.place <= 5 ? 6 : -8), 0, 100);
      if (q.sport === 'boxing') q.g = clamp(q.g - x.dmg, 0, 100);
    }
    if (e.id === a.ev) notePerf(g, a, perfRating(c, i), 'Games', false);
    if (x.place <= 3) { g.fame += [0, 9, 5, 3][x.place]; g.money += medalPrize(y, x.place); }
  });
  return pod;
}
export const medalPrize = (y: number, place: number) => Math.round(([0, 60, 34, 22][place] * costScale(y)) / 5) * 5;
/** Run every event up to the player's next one. */
export function skipToMine(g: Game): string | null {
  const G = g.games!;
  while (G.i < G.order.length) {
    const id = G.order[G.i];
    if (G.entries.some((x) => x.ev === id)) return id;
    finishEvent(g, runAll(g, makeContest(g, eventOf(id), [], { big: 2 }))); G.i++;
  }
  return null;
}
function simGames(g: Game, y: number): Record<string, Podium[]> {
  g.games = { y, entries: [], order: eventsIn(y).map((e) => e.id), i: 0, res: { y, city: hostOf(y).city, table: {}, ev: {} }, phase: 'run', best: 9 };
  skipToMine(g); const ev = g.games.res.ev; g.games = null; return ev;
}
function tallyTable(g: Game): void {
  const h = g.history[g.history.length - 1];
  for (const p of Object.values(h.ev)) p.forEach((x, k) => addMedal(h.table, x.c, k));
}
export const tableOf = (t: Record<string, [number, number, number]>) => Object.entries(t).sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1] || b[1][2] - a[1][2]);
export function goalMet(g: Game, res = g.games?.res, top4?: number): boolean {
  if (!g.goal || !res) return false;
  const m = res.table[g.nat] ?? [0, 0, 0];
  if (g.goal.kind === 'gold') return m[0] >= g.goal.n;
  if (g.goal.kind === 'medals') return m[0] + m[1] + m[2] >= g.goal.n;
  const n = top4 ?? g.athletes.reduce((s, a) => s + a.log.filter((l) => l.y === res.y && l.what.includes('Games') && l.place <= 4).length, 0);
  return n >= g.goal.n;
}
export function closeGames(g: Game): void {
  const G = g.games!, m = G.res.table[g.nat] ?? [0, 0, 0], met = goalMet(g);
  g.history.push(G.res);
  g.trust = clamp(g.trust + (met ? 14 : -11) + m[0] * 3 + m[1] * 1.5 + m[2], 10, 100);
  g.modals.push({ k: 'review', y: G.y });
  g.games = null;
  endCycle(g);
}
function endCycle(g: Game, war = false): void {
  const r = R(g), y = yearOf(g);
  // ideas picked up at the Games: near future, or things we have been missing
  const opts = projects(g).filter((m) => !m.plan && !g.ideas.includes(m.id) && !g.study.some((x) => x.id === m.id) && aheadBy(g, m) <= 24 && (!m.after || known(g, m.after)) && (!m.sports || m.sports.some((s) => openSports(g).includes(s)))), ids: string[] = [];
  while (ids.length < 3 && ids.length < opts.length) { const m = weighted(r, opts, (x) => (ids.includes(x.id) ? 0 : 1)); if (!ids.includes(m.id)) ids.push(m.id); }
  if (ids.length && !war) g.modals.push({ k: 'method', ids });
  for (const a of g.athletes) { a.fat = clamp(a.fat + 15, 0, 100); a.form = 45; }
  startCycle(g);
  foundTeams(g);
}
/** Legacy points: a single number for how great the institution is. */
export const legacy = (g: Game) => g.history.reduce((n, h) => { const m = h.table[g.nat]; return n + (m ? m[0] * 5 + m[1] * 3 + m[2] : 0); }, 0);
export const totals = (g: Game): [number, number, number] => g.history.reduce((t, h) => { const m = h.table[g.nat]; return m ? [t[0] + m[0], t[1] + m[1], t[2] + m[2]] : t; }, [0, 0, 0] as [number, number, number]);

export type { Contest, GamesState, Goal, Sponsor };
export { ageOf, autoTactic, beds, boarders, placesOf, trialEvents, trialKey, levelOf, nextTitle };

/** A lively campus to look at behind the title. Never played. */
export function showcase(nat: string): Game {
  const g = newGame(nat); g.t = 14; g.modals = [];
  for (const b of g.buildings) b.wip = 0;
  g.buildings.push({ id: newId(g), b: 'dorm', x: 12, z: 6, r: 0, lv: 1, wip: 0 } as Building);
  g.buildings.push({ id: newId(g), b: 'track', x: 5, z: 5, r: 0, lv: 1, wip: 0 } as Building);
  g.athletes = [...recruits(g, 'school'), ...recruits(g, 'sport')].slice(0, 9).map((p) => p.a);
  return g;
}
