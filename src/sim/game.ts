import { BUILDINGS, LAND, MOST, ROADS, standardLevel, upgradeCost } from '../data/buildings';
import { CARDS, type Card } from '../data/cards';
import { country } from '../data/countries';
import { CANCELLED, METHODS, gamesT, hostOf, isWar, methodOf, type Method } from '../data/methods';
import type { Scene } from '../data/scenes';
import { SPORTS, SPORT_LIST, eventLabel, eventOf, eventsIn, eventsSoon, goldLevel, nextGames, type BuildingId, type SportId } from '../data/sports';
import { mixOf, type Three } from '../data/training';
import { giftsFor, type Gifts } from '../data/gifts';
import { STAFF } from '../data/institution';
import { assign, assignBest, craftFrom } from './coaching';
import { recordable, revive } from './contest';
import { steady, ageOf, around, askMet, eventOffset, beds, boarders, coachFee, compOf, costScale, dayRating, delegate, eligible, homeOf, levelOf, lift, liftCap, makeCoach, placesOf, wingOf, note, progress, recruits, setEvent, sizeOf, starsFor, trialEvents, trialKey, makeTeam, modSum, openSports, pair, quality, toast, trainMonth, setBlock, suggestBlock } from './athletes';
import { addMark, project, qualWhy, qualified, secondOf, seats } from './marks';
import { closeMeet, keepTrip, fillClubs, finishEvent, holdMeets, playOut, simGames, startEvent, suggest } from './meets';
import { boardCount } from './deeds';
import { administration, count, dealsGames, dealsYear, debt, frozen, giveBack, ledger, newOffers, progsMonth, takeLoan, takeOffer } from './money';
import { sizeOfPlan } from '../data/care';
import { settle, tierMonth, wearMonth } from './care';
import { tidy } from './bond';
import { challenge, settleDuel } from './duel';
import { TRUST, agreed, awe, deskCount, deskWhy, earn, inShort, leastPlaces, makePact, offersFor, pactSports, peopleOf, placesLeft, sportsFor } from './pact';
import { coachesHold } from './nationals';
import { boardMonth, meeting } from './board';
import { newState, sceneCrew, sceneGames, sceneJoin } from './scene';
import { nationsYear, startNations, worldAnswers } from './nations';
import { clamp, gauss, pick, rng, shuffle, weighted } from './rng';
import { around4, isPaved, linked, roadTo, tile, tx, tz } from './ground';
import { coachesRecruit, letters, plan, runJobs, scoutPlans } from './work';
import type { Athlete, Building, Fx, Game, GamesState, Goal, Legend, Modal, Offer, Prospect, Role } from './types';
import { R, decYear, rivalNow, fillRivals, monthOf, natPower, newId, tryRecord, yearOf, markValue } from './world';

export * from './coaching';
export * from './marks';
export * from './meets';
export * from './money';
export * from './work';
export * from './ground';
export * from './pact';
export * from './nationals';
export * from './scene';
export * from './board';
export * from './care';
export { nationPower, topNations } from './nations';
export const VERSION = 8;

// ---------- a new game ----------
/** Where a story can begin. Later starts inherit a working campus and its people. */
export const STARTS = [{ y: 1893, name: 'The beginning', does: 'An empty field and a small gym' }, { y: 1949, name: 'After the war', does: 'A worn campus and a few hopefuls' }, { y: 1973, name: 'The television age', does: 'Science, sponsors and strong rivals' }, { y: 2001, name: 'The modern era', does: 'Over fifty events, everybody is good' }] as const;
export interface Setup { from?: number; hard?: 1 | 2 | 3; scene?: Scene }
export function newGame(nat: string, seed = Math.floor(Math.random() * 1e9), gifts: Gifts = giftsFor(nat), { from = 1893, hard = 2, scene }: Setup = {}): Game {
  const next = nextGames(from + 0.1);
  const g: Game = {
    v: VERSION, seed, tick: 0, nat, t: (from - 1893) * 12, money: 260, trust: 50, fame: 5, land: 0, buildings: [], athletes: [], coaches: [], auto: {}, pool: [], gifts: { ...gifts }, methods: [], study: [], ideas: [], trialLog: {}, wanted: [], monthly: [], rivals: {}, history: [], records: {}, ours: {}, legends: [], goal: null, next,
    modals: [], toasts: [], games: null, seen: [], book: [], route: 0, tips: [], ...extras(seed, from, hard),
  };
  const play = country(nat).play ?? 2;
  g.money = [0, 420, 395, 370][play] * [1, 1.2, 1, 0.9][hard];
  const put = (b: BuildingId, x: number, z: number, r: 0 | 1 = 0, lv = 1) => g.buildings.push({ id: newId(g), b, x, z, r, lv, wip: 0 });
  startNations(g, from);
  const known0 = (gap: number) => { for (const m of METHODS) if (m.from <= from - gap && (m.to ?? 9999) >= from) g.methods.push(m.id); };
  if (scene) g.sc = newState(scene.id);
  if (scene && !scene.any) {
    g.money = Math.round(scene.money * (from < 1949 && !scene.quick ? 1 : costScale(from))); g.trust = scene.trust; g.fame = scene.fame; g.land = scene.land ?? 0; if (from >= 1949 || scene.quick) known0(scene.behind ?? 6);
    // the plans for what already stands are in the drawer
    for (const m of METHODS) if (m.plan && m.plan <= Math.max(...scene.put.map((p) => p[3] ?? 1), ...(scene.more ?? []).map((p) => p[1])) && !g.methods.includes(m.id)) g.methods.push(m.id);
    for (const [b, x, z, lv] of [...scene.put, ...(scene.more ?? []).map(([b, lv]) => [b, -1, -1, lv] as const)]) { const p = x < 0 ? autoSpot(g, b) : [x, z, 0 as const]; if (p) put(b, p[0]!, p[1]!, p[2] as 0 | 1, lv ?? 1); }
    g.sc!.know = g.methods.length;
  }
  else if (from === 1893) { put('hq', 13, 11); put('gym', 8, 11); } // an empty field: the track is the player's first decision
  else {
    const std = standardLevel(from), lv = std - 1; g.land = from < 1960 ? 1 : 2; g.fame = from < 1960 ? 22 : 34; g.money = Math.round(g.money * costScale(from) * (from < 1960 ? 1.5 : 2.2));
    const ox = Math.floor(LAND[g.land].w / 2) - 10, oz = LAND[g.land].d - 14, set = (b: BuildingId, x: number, z: number, l: number) => put(b, x + ox, z + oz, 0, l);
    set('gym', 2, 6, std); set('hq', 7, 11, lv); set('track', 5, 5, std); set('dorm', 12, 6, lv); set('canteen', 12, 9, lv); set('dorm', 2, 9, lv); set('study', 5, 11, 1);
    known0(6);
    const love = [...SPORT_LIST].sort((a, b) => (country(nat).love[b.id] ?? 0) - (country(nat).love[a.id] ?? 0)).map((d) => d.home), homes = [...new Set(love)].filter((b) => !['track', 'gym', 'pitch', 'boathouse'].includes(b) && BUILDINGS[b].from <= from).slice(0, from < 1960 ? 1 : 2), at: Array<[number, number]> = [[15, 3], [15, 8]];
    homes.forEach((b, i) => set(b, at[i][0], at[i][1], lv)); for (const [x, z] of [[4, 5], [4, 8], [11, 10], [11, 5], [6, 10]]) set('tree', x, z, 1);
  }
  if (from > 1893 && !scene) { const have = pactSports(g).filter((s) => homeOf(g, s)); g.pact = makePact({ k: 1, places: leastPlaces(from) + 4, sports: have.length }, have); }
  const r = R(g);
  for (const b of g.buildings) if (BUILDINGS[b.b].group !== 'looks') g.roads = [...g.roads, ...(roadTo(g, b) ?? [])];
  letters(g);
  fillRivals(g, from);
  for (const e of eventsIn(next)) if (recordable(e)) tryRecord(g.records, e, markValue(e, goldLevel(from + 3) + (from === 1893 ? 1.5 : 3), from + 3), from === 1893 ? 'Before the Games' : g.rivals[e.id][0].name, from === 1893 ? 'GBR' : g.rivals[e.id][0].nat, from - 1);
  if (from > 1893 && !scene) {
    for (const s of openSports(g).filter((x) => x !== 'football')) for (const p of recruits(g, shuffle(r, trialEvents(g, s).map((e) => e.id)).slice(0, 4), { who: 'local', days: 1, rep: 1, n: 5, lift: 1.8 }).slice(0, s === 'athletics' ? 4 : 2)) { if (placesLeft(g) <= 0 || placesOf(g, s).used >= placesOf(g, s).of || (p.a.far && boarders(g) >= beds(g))) continue; p.a.since = g.t; p.a.led = true; g.athletes.push(p.a); addMark(g, p.a, p.a.ev, dayRating(g, p.a) - 1.5, 'Trials', false); }
    g.coaches = [makeCoach(g, r, 0.6, 0), makeCoach(g, r, 0.3, 4)]; assignBest(g, g.athletes); fillClubs(g);
  }
  if (from > 1893 && !scene?.quick) g.tier = 2;
  g.modals.push({ k: 'welcome' });
  startCycle(g); if (scene && !scene.any) sceneCrew(g, scene);
  return g;
}
/** Everything added since the first versions, with neutral values. */
const extras = (seed: number, from: number, hard: 1 | 2 | 3) => ({ wk: 0, jobs: [] as Game['jobs'], roads: [] as number[], rs: (seed * 2654435 + 97) >>> 0, hard, from, plans: {}, habit: {}, watch: {}, nats: [], natLog: [], purse: 0, pact: { k: 1, places: 0, max: 0, sports: [], coaches: 2, asked: [] } as Game['pact'], clubs: {}, circuit: [], deals: [], offers: [], loan: null, loans: -999, admin: 0, progs: {}, fund: {}, staff: {}, duty: {}, nations: {}, chase: {}, powers: [], uses: 0, beaten: {}, years: [], board: { on: [], last: [] } as Game['board'], read: 0, recent: [] as string[], plan: { sport: 1, youth: 1, lab: 1, care: 1 } as Game['plan'], tier: 1 });

export function startCycle(g: Game, next = g.next): void {
  keepTrip(g, 0); g.next = next; g.duel = undefined; g.uses = 0; g.plans = {}; g.purse = 0;
  for (const a of g.athletes) { a.qs = {}; a.tix = {}; a.inq = {}; }
  g.route = Math.floor(R(g)() * 3) as 0 | 1 | 2;
  // no Games, no negotiation: the old agreement runs on
  const T = table(g, next); g.goal = T.offers[1].goal;
  if (inShort(g) && g.history.length) { g.pact.asked = []; g.goal = { kind: 'medals', n: 1, text: 'Win a medal' }; } // a short scenario has its own goals
  else if (!CANCELLED[next]) g.modals.push({ k: 'cycle', goal: g.goal, year: next, ...T }); else g.pact.asked = [];
}
/** The three agreements on the table. Targets follow the last Games, the people on campus now, and what a country this size expects. */
function table(g: Game, y: number): { offers: Offer[]; lines: Array<[string, number]> } {
  const past = g.history.filter((h) => !h.off).slice(-2).map((h) => h.table[g.nat] ?? [0, 0, 0]), last = past.length ? past[past.length - 1] : [0, 0, 0], tot = last[0] + last[1] + last[2];
  const now = g.athletes.length && g.t > 12 ? project(g, suggest(g, y).map((e) => ({ ev: e.ev, ids: e.ids })), 12).mean : tot, W = [0, 0.8, 1, 1.15][g.hard];
  const want = (tot * 0.5 + now * 0.3 + natPower(g.nat, y) / 60 * (y < 1908 ? 0 : 0.6)) * W, gold = last[0] >= 3 && now >= 3;
  const medals = (n: number): Goal => ({ kind: 'medals', n, text: n === 1 ? 'Win a medal' : `Win ${words(n)} medals` }), golds = (n: number): Goal => ({ kind: 'gold', n, text: n === 1 ? 'Win a gold medal' : `Win ${words(n)} gold medals` });
  const goal = (k: 0 | 1 | 2): Goal => {
    if (gold) { const mid = Math.max(2, Math.round(last[0] * 0.65 * W)); return golds([Math.max(1, Math.round(mid * 0.65)), mid, Math.max(mid + 1, Math.round(mid * 1.4))][k]); }
    const mid = Math.round(want); if (mid <= 0) return k === 2 ? medals(1) : k === 1 ? { kind: 'finish', place: 4, n: 1, text: 'Finish in the top four of any event' } : { kind: 'finish', place: 6, n: 1, text: 'Finish in the top six of any event' };
    return k === 0 ? (mid === 1 ? { kind: 'finish', place: 4, n: 1, text: 'Finish in the top four of any event' } : medals(Math.max(1, Math.round(mid * 0.6)))) : k === 1 ? medals(mid) : medals(Math.max(mid + 1, Math.round(mid * 1.45)));
  };
  return offersFor(g, y, goal);
}
/** Shake hands on one of the three. Sports left out of the list are closed, and their athletes go home. */
export function signPact(g: Game, k: 0 | 1 | 2, sports: SportId[]): string | null {
  const m = g.modals.find((x): x is Extract<Modal, { k: 'cycle' }> => x.k === 'cycle'), o = m?.offers?.[k]; if (!m || !o) return 'Nothing to sign';
  const ok = pactSports(g), l = [...new Set(sports)]; if (!l.length) return 'Choose a sport'; if (l.length > o.sports) return `This agreement covers ${o.sports} sport${o.sports > 1 ? 's' : ''}`; if (l.some((s) => !ok.includes(s))) return 'That sport is not possible yet';
  g.pact = makePact(o, l); if (g.tier >= 4) g.pact.coaches++; g.goal = o.goal; g.purse = o.prize; g.money += o.cash; g.modals = g.modals.filter((x) => x !== m);
  for (const a of [...g.athletes]) if (!l.includes(a.sport)) leave(g, a);
  for (const s of Object.keys(g.auto) as SportId[]) if (!l.includes(s)) delete g.auto[s];
  g.wanted = g.wanted.filter((w) => l.includes(w.p.a.sport)); g.nats = g.nats.filter((n) => l.includes(n.sport)); g.board.on = g.board.on.filter((d) => !d.s || l.includes(d.s)); foundTeams(g); tidy(g); challenge(g); return null;
}
const cap = (x: string) => x.replace(/^./, (c) => c.toUpperCase());
/** Before there is a research office, an idea seen at the Games is simply copied. */
export function bringHome(g: Game, id: string): void { if (canStudy(g) || yearOf(g) >= BUILDINGS.study.from) g.ideas.push(id); else g.study.push({ id, left: 6, total: 6 }); }
export const words = (n: number) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] ?? String(n);

// ---------- time ----------
/** Advance one week. Every fourth one closes the month. Anything that needs the player lands in g.modals. */
export function week(g: Game): void {
  if (g.modals.length || g.games) return;
  if (++g.wk >= 4) { g.wk = 0; turn(g); }
  runJobs(g); if (!g.modals.some((m) => m.k === 'select')) holdMeets(g);
}
/** Weeks until the month is over, or until somebody has to decide something. */
export function month(g: Game): void { do week(g); while (g.wk && !g.modals.length && !g.games); }
function turn(g: Game): void {
  const L = ledger(g), run = g.admin > g.t;
  g.money = Math.round((g.money + (run ? Math.max(1, L.net) : L.net)) * 10) / 10;
  if (g.loan && --g.loan.left <= 0) { g.loan = null; toast(g, 'The state loan is paid back.', 'good'); }
  const io: [number, number] = [Math.round(L.in.reduce((n, x) => n + x[1], 0)), Math.round(L.out.reduce((n, x) => n + x[1], 0))];
  g.book.push({ t: g.t, in: io[0], out: io[1] }); if (g.book.length > 48) g.book.shift();
  steady(g, () => { for (const a of g.athletes) { if (g.auto[a.sport] && !a.team) delegate(g, a); else if (a.led && !a.team) delegate(g, a); if (g.duty.medic && g.staff.medic && a.fat > 60 && !a.team) { a.load = 1; if (a.fat > 74) a.comp = 0; } } });
  if (g.coaches.length) assignBest(g, g.athletes.filter((a) => a.coach === undefined && g.auto[a.sport]));
  steady(g, () => { for (const a of g.athletes) trainMonth(g, a); });
  for (const b of worksNow(g)) if (--b.wip === 0) { b.since = undefined; b.lv++; b.cond = undefined; if (b.adds) { b[b.adds] = (b[b.adds] ?? 0) + 1; b.adds = undefined; } toast(g, `${BUILDINGS[b.b].name} ${b.lv === 1 ? 'is open' : `now at level ${b.lv}`}.`, 'good'); foundTeams(g); }
  g.t++;
  const y = yearOf(g), m = monthOf(g), r = R(g), war = isWar(y, m), G = gamesT(g.next);
  smallMeets(g);
  studyMonth(g); wantedMonth(g); moods(g); progsMonth(g);
  if (g.money < 0 && g.trip) keepTrip(g, 0); if (g.money < 0) debt(g);
  if (run && g.admin <= g.t) toast(g, 'The books are yours again.', 'good');
  if (m === 0) newYear(g);
  if (m === 1 && !war) scoutPlans(g);
  if (m === 2 && !(war && r() < 0.5)) coachesRecruit(g);
  if (!war && G - g.t < 16 && G - g.t > 4) coachesHold(g);
  if (!war && g.t - (g.from - 1893) * 12 > 14 && r() < 0.008 + g.fame * 0.0006) { gate1(g); }
  if (g.t - (g.from - 1893) * 12 > 5 && [1, 7].includes(m) && r() < 0.5 || (y === 1980 || y === 1984) && m === 3 && !g.sc) dealCard(g);
  boardMonth(g); meeting(g); wearMonth(g); tierMonth(g);
  const off = CANCELLED[g.next];
  if (g.t === G - 1 && g.next >= 1924 && !off && !g.skipGames) g.modals.push({ k: 'qualify', lines: g.athletes.filter((a) => eventsIn(g.next).some((e) => e.id === a.ev)).flatMap((a) => [a.ev, ...(secondOf(g, a) ? [secondOf(g, a)!.id] : [])].map((ev) => ({ id: a.id, ev, ok: qualified(g, a, g.next, ev), why: qualWhy(g, a, g.next, ev) }))) });
  if (g.t >= G) {
    if (off) cancelled(g, off);
    else if (g.skipGames) { g.history.push({ y: g.next, city: hostOf(g.next).city, table: {}, ev: simGames(g, g.next), off: 'boycott' }); tallyTable(g); g.skipGames = undefined; endCycle(g); }
    else { keepTrip(g, 0); g.modals.push({ k: 'select' }); }
  }
}
/** Somebody knocks at the gate and asks for a chance, usually somebody good. */
function gate1(g: Game): void { const evs = trialEvents(g); if (!evs.length) return; const l = recruits(g, [pick(R(g), evs).id], { who: 'local', days: 0, rep: 1, n: 1, lift: 3.8 }); if (l.length) g.modals.push({ k: 'scout', list: l, title: 'A knock at the gate' }); }
/** Monthly local competitions: personal bests and qualifying marks, in both of an athlete's events. */
function smallMeets(g: Game): void {
  const r = R(g);
  for (const a of g.athletes) {
    const off = a.inj > 0 || !!(a.up && a.up > g.t);
    if (off || r() > [0, 0.45, 0.85][compOf(a)]) { if (!off && a.block !== 'rest' && !a.team) note(g, a, dayRating(g, a) - 1 + gauss(r) * SPORTS[a.sport].luck * 0.35, 0); else if (a.team) note(g, a, a.skill, 0); continue; }
    const base = dayRating(g, a) - 0.8, luck = SPORTS[a.sport].luck * 1.8, two = secondOf(g, a);
    addMark(g, a, a.ev, base + (r() - 0.5) * luck, 'local meeting', false);
    if (two && r() < 0.5) addMark(g, a, two.id, base + eventOffset(a, two) + (r() - 0.5) * luck, 'local meeting', false);
  }
}
function newYear(g: Game): void {
  const y = yearOf(g), r = R(g), keep = progress(g, 'open') * 0.05, last = g.book.slice(-12);
  const back = giveBack(g); g.money -= back;
  g.years.push({ y: y - 1, in: last.reduce((n, x) => n + x.in, 0), out: last.reduce((n, x) => n + x.out, 0), money: Math.round(g.money), people: people(g) });
  g.fame = Math.max(3, g.fame * (0.87 + keep));
  g.trust += (48 - g.trust) * (0.1 - keep);
  nationsYear(g); fillRivals(g, y); if (y - g.from > 0) fillClubs(g);
  dealsYear(g); if (!isWar(y, 0)) { newOffers(g); if (g.duty.manager && g.staff.manager && g.offers.length) { const best = [...g.offers].filter((o) => o.need.k !== 'medal').sort((a, b) => b.monthly - a.monthly)[0]; if (best && !takeOffer(g, best.id)) toast(g, `${g.staff.manager.name} signs ${best.name}.`, 'good'); } } else g.offers = [];
  // the rest of the world improves its records between Games too
  for (const e of eventsIn(g.next)) if (recordable(e) && g.rivals[e.id]?.length) { const q = [...g.rivals[e.id]].sort((a, b) => rivalNow(b, e.sport, y) - rivalNow(a, e.sport, y))[0]; tryRecord(g.records, e, markValue(e, Math.max(goldLevel(y) + 0.3, rivalNow(q, e.sport, y) + 0.8), y), q.name, q.nat, y - 1); }
  letters(g);
  // what everybody has known for twenty years no longer needs a study
  const old = METHODS.filter((m) => !known(g, m.id) && m.from <= y - TOO_FAR && (m.to ?? 9999) >= y); for (const m of old) { g.methods.push(m.id); g.study = g.study.filter((x) => x.id !== m.id); } if (old.length) toast(g, `${old.map((m) => m.name).join(', ')}: common knowledge by now, so you have it too.`, 'good');
  // a good school teaches the teachers, and a person of forty has years to learn
  if (r() < progress(g, 'coaching') * 0.45) { const l = g.coaches.filter((c) => c.q < 5 && y - c.born < 62); if (l.length) { const c = pick(r, l); c.q++; c.sk = c.sk.map((v) => Math.min(5, v + 1)) as typeof c.sk; toast(g, `${c.name} finishes the coaching school: ${c.q} stars now.`, 'good'); } }
  for (const c of [...g.coaches]) if (y - c.born > 72) { fireCoach(g, c.id); toast(g, `${c.name} retires from coaching.`, 'info'); }
  for (const [k, c] of Object.entries(g.staff) as Array<[Role, NonNullable<Game['staff'][Role]>]>) if (c && y - c.born > 72) { delete g.staff[k]; toast(g, `${c.name}, your ${STAFF[k].name.toLowerCase()}, retires.`, 'info'); }
  // new sports and events appear when their cycle opens
  if (y === g.next - 3 && y > g.from) {
    const now = eventsIn(g.next), before = new Set(eventsIn(g.next - 4).map((e) => e.id)), fresh = now.filter((e) => !before.has(e.id));
    if (fresh.length && !CANCELLED[g.next]) {
      const women = g.next === 1924;
      g.modals.push({ k: 'news', tone: 'good', title: women ? 'Women’s events join your programme' : `New for ${g.next}`, text: `${women ? 'A few women have competed at the Games since 1900. From now on women come to your trials too. ' : ''}Added: ${fresh.map((e) => eventLabel(e, g.next)).join(', ')}. That makes ${now.length} events.` });
    }
  }
  if (y === 1920) toast(g, 'Venues built in the 1890s now look tired. Buildings below the level of the day train more slowly and attract fewer people.', 'info', undefined, 'Standards are rising');
  if (y === 1921) g.modals.push({ k: 'news', title: 'A second step to the Games', text: 'From 1924 a top three at your national championships is no longer enough. It opens the door to the Olympic qualifier: top four there, or the standard, and you are in. Tennis goes by world ranking.' });
  if (y === 1981) toast(g, 'Athletes may now have sponsors. A good Press and sponsors office turns fame into serious money.', 'good', undefined, 'The amateur era ends');
  if ([1952, 1980, 2006].includes(y)) toast(g, `The world has moved on. Buildings below level ${standardLevel(y)} now count as outdated.`, 'info', undefined, 'Standards are rising');
  // people who are done
  const out: number[] = [];
  for (const a of g.athletes) {
    if (a.team) continue;
    const d = SPORTS[a.sport], age = decYear(g) - a.born;
    if (age > d.retire + (a.medals[0] ? 1 : 0) || (age > d.peak[1] + 2 && a.skill < goldLevel(y) - 22) || (age > d.peak[1] && r() < 0.05)) out.push(a.id);
    else if (!eventsSoon(y).some((e) => e.id === a.ev)) { const alt = eventsSoon(y).find((e) => eligible(a, e)); if (alt) setEvent(a, alt.id); else out.push(a.id); }
    else if (age > d.retire - 1.5) toast(g, `${a.name} is thinking about one last season.`, 'info', a.id);
  }
  if (out.length) g.modals.push({ k: 'retire', ids: out });
  yearCard(g, back);
  if (y >= 2029 && !g.ended) { g.ended = true; g.modals.push({ k: 'end' }); }
}
/** Every January: who moved, who stands still, and how the books look. */
function yearCard(g: Game, back: number): void {
  const y = yearOf(g), l = g.athletes.filter((a) => !a.team && a.ms.length > 7).map((a) => { const old = a.ms.filter((m) => m[0] <= g.t - 9 && m[0] > g.t - 18).slice(-3), now = a.ms.slice(-4), top = (q: typeof old) => Math.max(...q.map((m) => m[1])); return old.length ? { a, from: top(old), to: top(now) } : null; }).filter((x) => !!x);
  if (g.t - (g.from - 1893) * 12 < 13 || !g.athletes.length) return; l.sort((p, q) => q.to - q.from - p.to + p.from); const b = l[0], last = l.filter((x) => !g.auto[x.a.sport]).at(-1);
  g.modals.push({ k: 'year', y, best: b && b.to > b.from ? { id: b.a.id, from: b.from, to: b.to } : undefined, flat: last && last !== b && last.to - last.from < 1 ? last.a.id : undefined, net: Math.round(g.money - (g.years.at(-2)?.money ?? g.money)), people: people(g), back: back || undefined });
}
export function staffWhy(g: Game, k: Role): string | null { const d = STAFF[k]; return levelOf(g, d.building) < d.lv ? d.needs : null; }
export const staffFee = (g: Game) => Math.round((45 * costScale(yearOf(g))) / 5) * 5;
export function hireStaff(g: Game, k: Role): string | null {
  const why = frozen(g) ?? staffWhy(g, k), fee = staffFee(g); if (why) return why;
  if (g.money < fee) return 'Not enough money';
  g.money -= fee; g.staff[k] = makeCoach(g, R(g), 1); g.duty[k] = true; return null;
}
export function fireStaff(g: Game, k: Role): void { delete g.staff[k]; delete g.duty[k]; }
function cancelled(g: Game, why: string): void {
  g.modals.push({ k: 'news', tone: 'war', title: `The ${g.next} Games are cancelled`, text: `Because of ${why}, there will be no Games in ${hostOf(g.next).city}. Some of your athletes will never get this chance again. Hold the campus together until it is over.` });
  g.history.push({ y: g.next, city: '', table: {}, ev: {}, off: 'war' });
  endCycle(g, true);
}

// ---------- decision cards ----------
export function cardPerson(g: Game, c: Card): Athlete | undefined {
  const r = R(g), l = g.athletes.filter((a) => !a.team && !(a.up && a.up > g.t) && (!c.when || c.when(g, a)));
  if (!l.length) return undefined;
  if (c.who === 'star') return [...l].sort((a, b) => b.skill - a.skill)[0];
  if (c.who === 'young') return l.filter((a) => ageOf(g, a) <= 22)[0];
  if (c.who === 'old') return l.filter((a) => ageOf(g, a) >= SPORTS[a.sport].peak[1])[0];
  return pick(r, l);
}
function dealCard(g: Game): void {
  const y = yearOf(g), r = R(g), war = isWar(y, monthOf(g)), G = gamesT(g.next) <= g.t;
  const east = ['RUS', 'HUN', 'BUL', 'POL', 'CUB', 'CZE'].includes(g.nat);
  const ok = CARDS.filter((c) => c.from <= y && (c.to ?? 9999) >= y && !!c.war === war && !(c.once && g.seen.includes(c.id)) && !g.seen.slice(-16).includes(c.id) && !(c.id === 'boycott80' && (east || G)) && !(c.id === 'boycott84' && (!east || G)) && (!c.when || c.who || c.when(g)) && (!c.who || cardPerson(g, c)));
  const top = ok.filter((c) => (c.weight ?? 1) > 50);
  if (monthOf(g) === 3 && !top.length) return;
  // something that is really happening on campus beats a stock story
  const c = top[0] ?? weighted(r, ok, (x) => (x.weight ?? 1) * (x.when ? 2.2 : 1));
  if (!c) return;
  g.seen.push(c.id); if (g.seen.length > 60) g.seen.splice(g.seen.findIndex((id) => !CARDS.find((x) => x.id === id)?.once), 1);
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
  if (fx.prospect) gate1(g);
  if (fx.skip) g.skipGames = g.next;
  if (fx.risk && r() < fx.risk[0]) { applyFx(g, fx.risk[1], a); return fx.risk[2]; }
  return null;
}

// ---------- the player's actions ----------
export const landOf = (g: Game) => LAND[g.land];
/** Venues that could still take this annex: one of each kind per venue. */
export function freeSides(g: Game, w: BuildingId, ignore?: number): Building[] {
  const d = BUILDINGS[w], has = new Set(g.buildings.filter((o) => o.b === w && o.id !== ignore).map((o) => { const s = sizeOf(o); return g.buildings.find((q) => { const z = sizeOf(q); return d.joins!.includes(q.b) && Math.max(q.x - (o.x + s.w), o.x - (q.x + z.w), q.z - (o.z + s.d), o.z - (q.z + z.d)) <= 1; })?.id; }));
  return g.buildings.filter((q) => d.joins?.includes(q.b) && !has.has(q.id));
}
export function canPlace(g: Game, b: BuildingId, x: number, z: number, r: 0 | 1, ignore?: number): string | null {
  const d = BUILDINGS[b], w = r ? d.d : d.w, h = r ? d.w : d.d, L = landOf(g);
  if (x < 0 || z < 0 || x + w > L.w || z + h > L.d) return 'Outside the grounds';
  if (d.lake && z !== 0) return 'Must stand on the lake shore';
  if (d.joins) { const l = freeSides(g, b, ignore); if (!l.some((o) => { const s = sizeOf(o); return Math.max(o.x - (x + w), x - (o.x + s.w), o.z - (z + h), z - (o.z + s.d)) <= 1; })) return `Must stand beside the ${l[0] ? BUILDINGS[l[0].b].name.toLowerCase() : 'venue'}`; }
  for (const o of g.buildings) { if (o.id === ignore) continue; const s = sizeOf(o); if (x < o.x + s.w && x + w > o.x && z < o.z + s.d && z + h > o.z) return 'Something is already here'; }
  return null;
}
export function placeCost(g: Game, b: BuildingId): number { const c = upgradeCost(b, 1) * (0.55 + 0.45 * costScale(yearOf(g))); return c < 12 ? Math.max(1, Math.round(c)) : Math.round(c / 5) * 5; }
/** Builders: two gangs to begin with, and one more with every level of the headquarters. The rest waits its turn. */
export const gangs = (g: Game) => 1 + Math.max(1, levelOf(g, 'hq')) + (g.tier >= 3 ? 1 : 0);
const works = (g: Game) => g.buildings.filter((b) => b.wip > 0).sort((a, b) => (a.since ?? 0) - (b.since ?? 0) || a.id - b.id);
export const worksNow = (g: Game): Building[] => works(g).slice(0, gangs(g));
export const waiting = (g: Game, b: Building) => b.wip > 0 && !worksNow(g).includes(b);
export function buildTime(b: BuildingId, lv: number) { return BUILDINGS[b].group === 'looks' ? 1 : BUILDINGS[b].group === 'wing' ? 2 : 2 + Math.min(4, lv) + (BUILDINGS[b].w > 4 ? 1 : 0); }
export function build(g: Game, b: BuildingId, x: number, z: number, r: 0 | 1): string | null {
  const why = canPlace(g, b, x, z, r) ?? whyNot(g, b);
  if (why) return why;
  g.money -= placeCost(g, b);
  const n: Building = { id: newId(g), b, x, z, r, lv: 0, wip: buildTime(b, 1), since: g.t * 4 + g.wk };
  // the first venue goes up quickly: the whole town comes to help
  if (g.next === 1896 && BUILDINGS[b].group === 'venue' && !g.buildings.some((q) => q.b !== 'gym' && BUILDINGS[q.b].group === 'venue')) n.wip = 1;
  if (b === 'statue') { const best = champions(g)[0]; if (best) n.who = { seed: best.seed, name: best.name, year: Math.round(best.to || yearOf(g)), born: best.born, sex: best.sex, ev: best.ev }; n.lv = 1; n.wip = 0; }
  if (BUILDINGS[b].group === 'looks') { n.lv = 1; n.wip = 0; }
  g.buildings.push(n); clearRoad(g, n);
  return null;
}
export function whyNot(g: Game, b: BuildingId): string | null {
  const d = BUILDINGS[b], y = yearOf(g);
  if (frozen(g)) return frozen(g);
  if (y < d.from) return d.sports ? `The sport arrives in ${d.from}` : `Opens in ${d.from}`;
  if (d.sports && !d.sports.some((s) => agreed(g, s))) return inShort(g) ? 'Not a sport of this scenario' : 'Not in your agreement';
  if (d.after && !levelOf(g, d.after)) return `Needs a ${BUILDINGS[d.after].name.toLowerCase()} first`;
  if (b === 'museum' && !totals(g).some(Boolean)) return 'Needs an Olympic medal';
  if (d.tech && !g.methods.includes(d.tech)) return `Research needed: ${methodOf(d.tech).name}`;
  if (!d.many && d.group !== 'wing' && g.buildings.some((x) => x.b === b)) return 'You already have one';
  if (d.sports && g.buildings.filter((x) => x.b === b).length >= MOST) return `${MOST} is the most you can run`;
  if (d.joins && !g.buildings.some((x) => d.joins!.includes(x.b))) return `Needs a ${d.joins.map((x) => BUILDINGS[x].name.toLowerCase()).slice(0, 2).join(' or ')}`;
  if (d.joins && !freeSides(g, b).length) return 'Your venues have one already';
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
/** Every upgrade lifts the level; venues also choose between two more places and finer equipment. */
export const forks = (b: Building) => BUILDINGS[b.b].group === 'venue' && !!BUILDINGS[b.b].room;
export function upgrade(g: Game, id: number, how: 'big' | 'fine' = 'fine'): string | null {
  const b = g.buildings.find((x) => x.id === id)!, why = upgradeWhy(g, b);
  if (why) return why;
  if (forks(b)) b.adds = how;
  g.money -= upgradePrice(g, b); b.wip = buildTime(b.b, b.lv + 1); b.since = g.t * 4 + g.wk;
  return null;
}
export const upgradePrice = (g: Game, b: Building) => upgradeCost(b.b, b.lv + 1);
/** The first free spot that suits a building, near whatever it works with. */
export function autoSpot(g: Game, b: BuildingId, move?: number): [number, number, 0 | 1] | null {
  const L = LAND[g.land], pals = g.buildings.filter((o) => o.id !== move && (['canteen', 'clinic', 'lab', 'garden'].includes(b) ? !!BUILDINGS[o.b].sports : BUILDINGS[b].sports ? ['canteen', 'clinic', 'lab', 'garden'].includes(o.b) : false)); let best: [number, number, 0 | 1] | null = null, top = -1e9;
  for (const r of [0, 1] as const) for (let z = 0; z < L.d; z++) for (let x = 0; x < L.w; x++) {
    if (canPlace(g, b, x, z, r, move)) continue; const v = -Math.hypot(x - L.w / 2, z - L.d / 2) * 0.2 - r * 0.5 + pals.reduce((n, o) => { const s = sizeOf(o), w = r ? BUILDINGS[b].d : BUILDINGS[b].w, h = r ? BUILDINGS[b].w : BUILDINGS[b].d; return n + (Math.max(o.x - (x + w), x - (o.x + s.w), o.z - (z + h), z - (o.z + s.d)) <= 1 ? 3 : 0); }, 0);
    if (v > top) { top = v; best = [x, z, r]; }
  }
  return best;
}
export function upgradeWhy(g: Game, b: Building): string | null {
  if (frozen(g)) return frozen(g);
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
  if (g.buildings.some((w) => BUILDINGS[w.b].joins?.includes(b.b) && (wingOf(g, w)?.id === id))) return 'Take its annexes down first';
  if (BUILDINGS[b.b].sports?.some((s) => g.athletes.some((a) => a.sport === s) && !g.buildings.some((o) => o.id !== id && BUILDINGS[o.b].sports?.includes(s)))) return 'Athletes train here';
  g.buildings = g.buildings.filter((x) => x.id !== id);
  g.money += BUILDINGS[b.b].group === 'looks' ? placeCost(g, b.b) : Math.round(upgradeCost(b.b, Math.max(1, b.lv)) * 0.3);
  return null;
}
export function moveBuilding(g: Game, id: number, x: number, z: number, r: 0 | 1): string | null {
  const b = g.buildings.find((q) => q.id === id)!, why = canPlace(g, b.b, x, z, r, id), cost = moveCost(g, b);
  if (why) return why;
  if (g.money < cost) return 'Not enough money';
  g.money -= cost; b.x = x; b.z = z; b.r = r; clearRoad(g, b); return null;
}
/** Moving is free: finding the right spot is the fun part. */
export const moveCost = (_g: Game, _b: Building) => 0;
export function buyLand(g: Game): string | null {
  const n = LAND[g.land + 1];
  if (frozen(g)) return frozen(g);
  if (!n) return 'You own the whole valley';
  if (g.money < n.cost) return 'Not enough money';
  // the new land goes on around the old: everything keeps its place, and the drive is made longer
  const o = LAND[g.land], dx = Math.floor((n.w - o.w) / 2), g0 = Math.floor(o.w / 2) + dx; g.money -= n.cost; g.land++;
  for (const b of g.buildings) b.x += dx;
  g.roads = g.roads.map((t) => t + dx); const had = g.roads.some((t) => tx(t) === g0 && tz(t) === o.d - 1); if (had) for (let z = o.d; z < n.d; z++) g.roads.push(tile(g0, z, true));
  return null;
}
// ---------- roads and small things ----------
/** A building on top of a road takes the road away. */
function clearRoad(g: Game, b: Building): void { const s = sizeOf(b), on = (t: number) => tx(t) >= b.x && tx(t) < b.x + s.w && tz(t) >= b.z && tz(t) < b.z + s.d; if (!g.roads.some(on)) return; const had = g.buildings.filter((q) => q.id !== b.id && BUILDINGS[q.b].group !== 'looks' && linked(g, q)); g.roads = g.roads.filter((t) => !on(t)); /* a road that was cut goes around */ for (const q of had) if (!linked(g, q)) g.roads = [...g.roads, ...(roadTo(g, q) ?? [])]; }
export const roadCost = (kind: 0 | 1) => ROADS[kind].cost;
const taken = (g: Game, x: number, z: number) => g.buildings.find((b) => { const s = sizeOf(b); return x >= b.x && x < b.x + s.w && z >= b.z && z < b.z + s.d; });
/** One stroke of the brush on one tile. True when something changed. What is painted can be wiped out for its full price. */
export function paint(g: Game, what: 0 | 1 | 'wipe' | BuildingId, x: number, z: number): boolean {
  const L = LAND[g.land]; if (x < 0 || z < 0 || x >= L.w || z >= L.d || frozen(g)) return false;
  const here = g.roads.findIndex((t) => tx(t) === x && tz(t) === z), b = taken(g, x, z);
  if (what === 'wipe') {
    if (here >= 0) { g.money += roadCost(isPaved(g.roads[here]) ? 1 : 0); g.roads = g.roads.filter((_, i) => i !== here); return true; }
    if (b && BUILDINGS[b.b].group === 'looks' && b.b !== 'statue') { g.money += placeCost(g, b.b); g.buildings = g.buildings.filter((q) => q !== b); return true; }
    return false;
  }
  if (b) return false;
  if (typeof what === 'string') { if (here >= 0 || whyNot(g, what)) return false; return build(g, what, x, z, 0) === null; }
  const was = here >= 0 ? (isPaved(g.roads[here]) ? 1 : 0) : -1, cost = roadCost(what) - (was >= 0 ? roadCost(was as 0 | 1) : 0); if (was === what || g.money < cost) return false;
  g.money -= cost; g.roads = [...g.roads.filter((_, i) => i !== here), tile(x, z, what === 1)]; return true;
}
/** Draw the shortest road from the gate to a building. */
export function connect(g: Game, id: number): string | null {
  const b = g.buildings.find((q) => q.id === id); if (!b) return null; if (frozen(g)) return frozen(g);
  const l = roadTo(g, b); if (!l) return 'There is no way through'; if (g.money < l.length) return 'Not enough money'; g.money -= l.length; g.roads = [...g.roads, ...l]; return null;
}
export function foundTeams(g: Game): void {
  if (!homeOf(g, 'football')) return;
  if (!agreed(g, 'football')) return;
  for (const e of eventsSoon(yearOf(g))) if (e.sport === 'football' && !g.athletes.some((a) => a.team && a.ev === e.id)) {
    const a = makeTeam(g, R(g), e); a.name = e.sex === 'W' ? "Women's national team" : 'National team'; g.athletes.push(a);
    toast(g, `The ${e.sex === 'W' ? "women's" : 'national'} football team is founded.`, 'good', a.id);
  }
}
export const people = (g: Game) => g.athletes.filter((a) => !a.team).length;
/** What stands between a candidate and a signature, most important first. */
export function signWhy(g: Game, p: Prospect): { k: 'venue' | 'limit' | 'place' | 'bed' | 'ask' | 'money'; t: string } | null {
  const q = placesOf(g, p.a.sport);
  if (!agreed(g, p.a.sport)) return { k: 'venue', t: inShort(g) ? 'Not a sport of this scenario' : 'Sport not in your agreement' };
  if (!q.of) return { k: 'venue', t: `Needs a ${BUILDINGS[SPORTS[p.a.sport].home].name.toLowerCase()}` };
  if (placesLeft(g) <= 0) return { k: 'limit', t: `All ${g.pact.places} places are taken` };
  if (q.used >= q.of) return { k: 'place', t: 'Venue is full' };
  if (p.a.far && boarders(g) >= beds(g)) return { k: 'bed', t: 'Needs a bed' };
  if (!askMet(g, p.a, p.ask)) return { k: 'ask', t: 'Condition not met' };
  if (frozen(g)) return { k: 'money', t: 'The state runs the books' };
  if (g.money < p.fee) return { k: 'money', t: 'Too expensive' };
  return null;
}
export function sign(g: Game, p: Prospect): string | null {
  const why = signWhy(g, p); if (why) return why.t;
  if (g.athletes.some((a) => a.id === p.a.id)) return 'Already on campus';
  if (ageOf(g, p.a) < 19) boardCount(g, 'pledge');
  for (const l of Object.values(g.clubs)) { const i = l.findIndex((q) => q.id === p.a.id); if (i >= 0) l.splice(i, 1); }
  g.money -= p.fee; p.a.since = g.t; g.athletes.push(p.a); sceneJoin(g, p.a); forget(g, p);
  addMark(g, p.a, p.a.ev, p.day ?? dayRating(g, p.a) - 1.5, 'trials', false);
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
export function testAgain(g: Game, p: Prospect): string | null { const c = testCost(g); if (g.money < c) return 'Too expensive'; if (p.tested) return null; g.money -= c; p.tested = true; const k = Math.min(1, 1.8 / p.a.wide); p.a.fog *= k; p.a.wide *= k; p.blur = Math.min(p.blur ?? 1, 0.8); p.deep = 2; return null; }
function wantedMonth(g: Game): void {
  for (const w of [...g.wanted]) {
    if (w.until <= g.t || !eventsSoon(yearOf(g)).some((e) => e.id === w.p.a.ev)) { g.wanted = g.wanted.filter((x) => x !== w); toast(g, `${w.p.a.name} stopped waiting and found work elsewhere.`, 'info'); continue; }
    const why = signWhy(g, w.p), open = !why || why.k === 'money';
    if (open && !w.told) { w.told = true; toast(g, `${w.p.a.name} is ready to join you now.`, 'good'); } else if (!open) w.told = false;
  }
}

// ---------- moods ----------
/** People who are miserable for long enough go home. */
function moods(g: Game): void {
  const r = R(g);
  for (const a of [...g.athletes]) {
    if (a.team || a.mor >= 30 || g.t - a.since < 6) continue;
    if (a.mor < 24 && r() < 0.16 * (1 - progress(g, 'grants') * 0.7)) { leave(g, a); g.modals.push({ k: 'news', title: `${a.name} has gone home`, text: `Months of unhappiness ended with a packed suitcase. ${a.study && a.load >= 3 ? 'The time to study you promised never came.' : 'More free time, a garden or a canteen would have helped.'}` }); }
    else if (r() < 0.25) toast(g, `${a.name} is unhappy and talks about leaving.`, 'bad', a.id);
  }
}

// ---------- research ----------
export const known = (g: Game, id: string) => g.methods.includes(id);
/** Years before (positive) or after (negative) the rest of the world gets there. */
export const aheadBy = (g: Game, m: Method) => m.from - Math.floor(decYear(g));
/** Pioneers pay more and wait longer; latecomers copy cheaply. */
export function studyPrice(g: Game, m: Method): { cost: number; months: number; factor: number; idea: boolean } {
  const y = yearOf(g), k = aheadBy(g, m), idea = g.ideas.includes(m.id), room = levelOf(g, 'study'), lab = g.buildings.filter((b) => b.b === 'lab' && b.lv > 0).reduce((n, b) => Math.max(n, quality(g, b)), 0);
  const factor = k > 0 ? 1 + (k / 13) ** 1.3 : Math.max(0.3, 1 + k * 0.035), slow = k > 0 ? 1 + k / 16 : Math.max(0.4, 1 + k * 0.03), speed = 1 + 0.12 * Math.max(0, room - 1) + 0.5 * lab;
  const P = sizeOfPlan('lab', g.plan.lab);
  return { cost: Math.max(5, Math.round((32 * m.size * costScale(y) * (1 + Math.max(0, y - 1900) / 70) * factor * P.cost * (idea ? 0.5 : 1)) / 5) * 5), months: Math.max(1, Math.round(((3 + m.size * 2.2) * slow * P.gain * (idea ? 0.5 : 1)) / speed)), factor, idea };
}
export const studySlots = (g: Game) => (levelOf(g, 'lab') ? 2 : 1) + (g.tier >= 4 ? 1 : 0);
export const TOO_FAR = 20;
/** Projects worth showing: not done, not past their time, and close enough to imagine. */
export const projects = (g: Game): Method[] => METHODS.filter((m) => !known(g, m.id) && (m.to ?? 9999) >= yearOf(g) && Math.abs(aheadBy(g, m)) <= TOO_FAR);
export const canStudy = (g: Game) => levelOf(g, 'study') > 0 || levelOf(g, 'lab') > 0;
export function studyWhy(g: Game, m: Method): string | null {
  if (g.study.some((x) => x.id === m.id)) return 'In progress';
  if (frozen(g)) return frozen(g);
  if (!canStudy(g)) return 'Needs a research office';
  if (m.after && !known(g, m.after)) return `First: ${methodOf(m.after).name}`;
  if (g.study.length >= studySlots(g)) return studySlots(g) > 1 ? `All ${studySlots(g)} teams are busy` : 'One project at a time';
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
  g.plan ??= { sport: 1, youth: 1, lab: 1, care: 1 }; g.tier ??= 1;
  if (g.v < 5 && !g.pact) { g.pact = { k: 1, places: 999, max: 99, sports: SPORT_LIST.map((d) => d.id), coaches: 99, asked: [] }; g.nats = []; g.natLog = []; g.purse = 0; }
  if (g.v < 3) Object.assign(g, { ...extras(g.seed + g.t * 7919 + g.tick, 1893, 2), ...g });
  if (g.v === 1) {
    const y = yearOf(g), r = rng(g.seed + 5);
    g.gifts = giftsFor(g.nat); g.study = []; g.ideas = []; g.trialLog = {}; g.wanted = [];
    for (const m of METHODS) if (m.from <= y && (m.plan || ['scouting', 'sportsmed', 'pressoffice', 'science', 'diary'].includes(m.id)) && !g.methods.includes(m.id)) g.methods.push(m.id);
    for (const c of [...Object.values(g.coaches), ...g.pool]) if (c) (c as { sp?: number }).sp = c.id % 3;
    let bed = beds(g);
    const up = (a: Athlete) => {
      const w = mixOf(eventOf(a.ev)); a.cap = around(r, Math.max(a.pot, a.skill), w, 4, 99); a.ab = around(r, a.skill, w, 3, 99).map((x, i) => Math.min(x, a.cap[i])) as Three; a.likes = a.seed % 5;
      const off = a.skill - (w[0] * a.ab[0] + w[1] * a.ab[1] + w[2] * a.ab[2]); a.ab = a.ab.map((x) => clamp(x + off, 10, 99)) as Three; a.cap = a.cap.map((x, i) => Math.max(x, a.ab[i])) as Three;
    };
    for (const a of g.athletes) { up(a); a.far = !a.team && bed-- > 0; }
    g.modals = g.modals.filter((m) => m.k !== 'scout' && m.k !== 'method');
    g.modals.push({ k: 'news', tone: 'good', title: 'The campus has changed', text: 'You now plan each athlete’s week, hold your own trials and choose what to research. Everything you built is still here.' });
    g.v = 2;
  }
  if (g.v === 2) toV3(g);
  if (g.v === 3) toV4(g);
  if (g.v === 4) toV5(g);
  if (g.v === 5) { g.board ??= { on: [], last: [] }; g.v = 6; }
  if (g.v === 6) { settle(g); g.v = 7; }
  if (g.v === 7) { Object.assign(g, { powers: g.powers ?? [], uses: 0, beaten: g.beaten ?? {} }); delete (g as unknown as { side?: unknown }).side; for (const m of g.modals) if (m.k === 'cycle') delete (m as unknown as { sides?: unknown }).sides; g.v = 8; }
  if (g.games?.live) revive(g.games.live);
  return g;
}
/** Version 2 kept one mark and one qualifying result per athlete. They belong to the main event, and only there. */
function toV3(g: Game): void {
  const people = [...g.athletes, ...g.wanted.map((w) => w.p.a), ...g.modals.flatMap((m) => (m.k === 'scout' ? m.list.map((p) => p.a) : []))] as Array<Athlete & { pb?: { r: number; mark: string; y: number }; qr?: number }>;
  for (const a of people) {
    a.bests = a.pb ? { [a.ev]: a.pb } : {}; a.qs = a.qr ? { [a.ev]: a.qr } : {}; a.sb = {}; a.story = []; a.vs = [];
    if (a.team) a.squad = { age: 26, chem: 55, pol: 'blend' };
    for (const l of a.log) if (l.what.includes('Games')) { l.k = 'games'; if (l.place <= 3) a.story.push({ y: l.y, t: `Olympic ${['gold', 'silver', 'bronze'][l.place - 1]}` }); }
    delete a.pb; delete a.qr;
  }
  for (const l of g.legends) for (const q of l.log) if (q.what.includes('Games')) q.k = 'games';
  for (const x of g.toasts) x.t ??= g.t; g.read = g.toasts.at(-1)?.id ?? 0;
  const old = g.goal as { kind: string } | null; if (old?.kind === 'top8') { old.kind = 'finish'; g.goal!.place = 4; }
  g.modals = g.modals.filter((m) => m.k !== 'qualify' && m.k !== 'meet');
  if (g.games) {
    // a Games interrupted in version 2: its finished events stand, and the rest is played
    const S = g.games, h = hostOf(S.y); S.name = `${h.city} ${S.y}`; S.city = h.city; S.host = h.nat; S.res.mine = [];
    for (const a of g.athletes) for (const l of a.log) if (l.k === 'games' && l.y === S.y && !(a.partner && a.sport === 'rowing' && a.partner < a.id)) S.res.mine.push({ ev: l.ev, ids: [a.id], n: a.name, place: l.place, mark: l.mark });
  }
  // one coach per sport becomes a staff of coaches, each still looking after the people they had
  const r = R(g), was = g.coaches as unknown as Partial<Record<SportId, Game['coaches'][0]>>; g.coaches = [];
  for (const [s, c] of Object.entries(was) as Array<[SportId, Game['coaches'][0]]>) { if (!c) continue; const mine = g.athletes.filter((a) => a.sport === s); c.sk = craftFrom(r, c.q, mine[0]?.ev ?? eventsSoon(yearOf(g)).find((e) => e.sport === s)!.id); c.room = Math.max(3 + c.q, mine.reduce((n, a) => n + (a.team ? 3 : 1), 0)); g.coaches.push(c); for (const a of mine) a.coach = c.id; }
  g.pool = [];
  startNations(g, yearOf(g));
  g.modals.push({ k: 'news', tone: 'good', title: 'There is a season now', text: 'National championships, invitationals and world titles fill the years between Games. The Season page shows them all, and the Office tells you what needs you.' });
  g.v = 3;
}
/** Version 3 had a weekly plan, a small field and one championship for everybody. */
function toV4(g: Game): void {
  const old = g as unknown as { trial?: unknown; plans: Game['plans'] }, LO = [{ w: 16, d: 11 }, { w: 20, d: 13 }, { w: 24, d: 15 }, { w: 28, d: 17 }][g.land], L = LAND[g.land], dx = Math.floor((L.w - LO.w) / 2);
  type Old = Athlete & { plan?: Three; prog?: string; hist?: Array<[number, number]>; load: number };
  const up = (a: Old) => {
    const p = a.plan ?? [3, 3, 3], k = p.indexOf(Math.max(...p)); a.block = a.prog === 'rest' || !a.load ? 'rest' : a.prog === 'race' ? 'race' : a.prog === 'tech' ? 'tech' : a.prog ? 'all' : p[k] >= 6 ? (['str', 'fit', 'tech'] as const)[k] : 'all';
    a.led = a.prog === 'peak' || a.prog === 'grow' || undefined; a.bt = 0; a.load = (a.load || 2) as Athlete['load']; a.wide = Math.max(1, Math.abs(a.fog) * 1.3);
    a.ms = (a.hist ?? []).map(([t, v]) => [t, v, 0, 0, 2]); a.tix = {}; a.inq = {}; for (const ev of Object.keys(a.qs)) if (a.qs[ev] >= goldLevel(g.next) - 14) { a.tix[ev] = g.next; a.inq[ev] = g.next; }
    delete a.plan; delete a.prog; delete a.hist;
  };
  for (const a of [...g.athletes, ...g.wanted.map((w) => w.p.a), ...g.modals.flatMap((m) => (m.k === 'scout' ? m.list.map((p) => p.a) : []))]) up(a as Old);
  g.wk = 0; g.jobs = []; g.roads = []; g.trialLog = {}; g.plans = {}; delete old.trial;
  for (const b of g.buildings) b.x += dx;
  // the paths people walked become real roads
  for (const b of [...g.buildings].sort((p, q) => q.z - p.z)) if (BUILDINGS[b.b].group !== 'looks') g.roads = [...g.roads, ...(roadTo(g, b) ?? [])];
  if ((g.study.length || g.methods.length) && !g.buildings.some((b) => b.b === 'study' || b.b === 'lab')) { const q = autoSpot(g, 'study'); if (q) { const b: Building = { id: newId(g), b: 'study', x: q[0], z: q[1], r: q[2], lv: 1, wip: 0 }; g.buildings.push(b); g.roads = [...g.roads, ...(roadTo(g, b) ?? [])]; } }
  for (const c of g.pool) { c.seen = [0, 1, 2, 3, 4, 5, 6, 7]; c.till = g.t + 9; }
  letters(g); g.habit = {}; g.modals = g.modals.filter((m) => m.k !== 'qualify');
  if (g.games?.meet) g.games.meet.key = `${g.games.y}-${g.games.meet.kind}`;
  g.modals.push({ k: 'news', tone: 'good', title: 'A bigger valley', text: 'There is much more land, and you can draw roads and plant trees. Athletes now follow monthly programmes, trials are dates in the diary, and each sport has its own championships.' });
  g.v = 4;
}
/** Version 4 had no agreement with the committee, and the nationals held themselves. */
function toV5(g: Game): void {
  const old = g as unknown as { host?: boolean }, have = pactSports(g).filter((s) => homeOf(g, s) || g.athletes.some((a) => a.sport === s)), odd = [...new Set(g.athletes.map((a) => a.sport))].filter((s) => !have.includes(s)), sports = [...have, ...odd], places = Math.max(leastPlaces(g.next), peopleOf(g));
  delete old.host; delete g.habit.nat; g.nats = []; g.natLog = []; g.purse = 0; g.pact = { k: 1, places, max: Math.max(sports.length, sportsFor(places)), sports, coaches: Math.max(g.coaches.length, deskCount(places)), asked: [] };
  for (const a of [...g.athletes, ...g.wanted.map((w) => w.p.a), ...g.modals.flatMap((m) => (m.k === 'scout' ? m.list.map((p) => p.a) : []))]) { a.aim = 3; a.b0 = a.skill; if (a.block === 'race' && !a.led && !g.auto[a.sport] && !a.team) setBlock(a, suggestBlock(a)); }
  // nobody loses a place they were counting on: the first championships of your own are for the next Games but one, or for newcomers
  for (const a of g.athletes) if (!a.team && (g.next < 1924 || gamesT(g.next) - g.t < 18)) for (const ev of [a.ev, secondOf(g, a)?.id]) if (ev) a.tix[ev] = g.next;
  if (g.games?.meet?.kind === 'nat') g.games.meet.sport = g.games.order.length ? eventOf(g.games.order[0]).sport : 'athletics';
  for (const m of g.modals) if (m.k === 'cycle' && g.goal) Object.assign(m, table(g, g.next));
  g.modals.push({ k: 'news', tone: 'good', title: 'New rules from the committee', text: 'Every four years you now agree on how many athletes you may have, in which sports, and for which target. National championships are yours to organise, on the Season page. This time your athletes keep the places they have.' });
  g.v = 5;
}
export function toLegend(g: Game, a: Athlete): void {
  if (!a.medals.some(Boolean) && !a.log.some((l) => l.k === 'games' && l.place <= 8)) return;
  g.legends.push({ id: a.id, seed: a.seed, name: a.name, sex: a.sex, sport: a.sport, ev: a.ev, born: a.born, from: Math.floor(1893 + a.since / 12), to: yearOf(g), medals: a.medals, log: a.log.filter((l) => l.k === 'games').slice(-12), pb: a.bests[a.ev]?.mark, team: a.team });
}
export function leave(g: Game, a: Athlete, legend = true): void {
  if (legend) toLegend(g, a);
  for (const x of g.athletes) if (x.partner === a.id) x.partner = undefined;
  g.athletes = g.athletes.filter((x) => x.id !== a.id);
}
export function retireAs(g: Game, id: number, coach: boolean): string | null {
  const a = g.athletes.find((x) => x.id === id);
  if (!a) return null;
  if (coach && g.coaches.length < g.pact.coaches) {
    const q = coachQ(g, a);
    g.coaches.push({ id: newId(g), seed: a.seed, name: a.name, sex: a.sex, q, wage: 0, born: a.born, sk: craftFrom(rng(a.seed), q, a.ev), ex: a.medals.some(Boolean) ? 'Olympic medallist' : 'Former athlete', was: a.ev });
  }
  leave(g, a);
  return null;
}
/** A champion is not always a teacher: some of it is a gift of their own. */
export const coachQ = (g: Game, a: Athlete) => clamp(Math.round(1.7 + ((a.seed >> 4) % 5 - 2) * 0.5 + a.medals[0] * 0.45 + a.medals[1] * 0.3 + a.medals[2] * 0.2 + (a.skill - goldLevel(yearOf(g)) + 14) / 12 + (a.trait === 'leader' ? 1 : 0)), 1, 5);
export function hire(g: Game, id: number): string | null {
  if (frozen(g)) return frozen(g);
  const c = g.pool.find((x) => x.id === id); if (!c) return null; if (g.coaches.length >= g.pact.coaches) return deskWhy(g);
  const fee = coachFee(g, c); if (g.money < fee) return 'Not enough money';
  g.money -= fee; delete c.seen; delete c.till; g.coaches.push(c); g.pool = g.pool.filter((x) => x !== c); return null;
}
export function fireCoach(g: Game, id: number): void { g.coaches = g.coaches.filter((c) => c.id !== id); for (const a of g.athletes) if (a.coach === id) a.coach = undefined; if (!g.coaches.length) g.auto = {}; }
export const HORSES = [{ n: 'Farm horse', q: 48, cost: 15 }, { n: 'Cavalry horse', q: 62, cost: 55 }, { n: 'Thoroughbred', q: 76, cost: 140 }, { n: 'Champion bloodline', q: 89, cost: 330 }];
export function buyHorse(g: Game, a: Athlete, i: number): string | null {
  const h = HORSES[i], cost = Math.round((h.cost * costScale(yearOf(g))) / 5) * 5, r = R(g);
  if (g.money < cost) return 'Not enough money';
  g.money -= cost; a.g = 5;
  a.horse = { name: pick(r, ['Bucephalus', 'Marengo', 'Copper', 'Juno', 'Halcyon', 'Storm', 'Pepper', 'Orion', 'Duchess', 'Baltic', 'Saffron', 'Mistral']), q: Math.round(h.q + r() * 8 - 4), born: decYear(g) - 6 - r() * 4, coat: Math.floor(r() * 5) };
  return null;
}
export { pair };

// ---------- after the Games ----------
function tallyTable(g: Game): void {
  const h = g.history[g.history.length - 1];
  for (const p of Object.values(h.ev)) p.forEach((x, k) => { (h.table[x.c] ??= [0, 0, 0])[k]++; });
}
export const tableOf = (t: Record<string, [number, number, number]>) => Object.entries(t).sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1] || b[1][2] - a[1][2]);
/** A crew or a team counts once: targets are about entries, not people. */
export function goalMet(g: Game, res = g.games?.res): boolean {
  if (!g.goal || !res) return false;
  const m = res.table[g.nat] ?? [0, 0, 0];
  if (g.goal.kind === 'gold') return m[0] >= g.goal.n;
  if (g.goal.kind === 'medals') return m[0] + m[1] + m[2] >= g.goal.n;
  return (res.mine ?? []).filter((o) => o.place <= (g.goal!.place ?? 4)).length >= g.goal.n;
}
export function closeGames(g: Game): void {
  const S = g.games!; if (S.meet) return closeMeet(g);
  const m = S.res.table[g.nat] ?? [0, 0, 0], met = goalMet(g), had = g.trust;
  g.history.push(S.res);
  g.pact.met = met; if (met && g.purse) { g.money += g.purse; toast(g, `Target met: the committee pays ${g.purse} coins.`, 'good', undefined, 'A promise kept'); } g.purse = 0;
  earn(g, (met ? TRUST.met : TRUST.miss)[g.pact.k] + (m[0] * 3 + m[1] * 1.5 + m[2]) * awe(g)); const duel = settleDuel(g, S.res);
  dealsGames(g, m[0] + m[1] + m[2]);
  g.modals.push({ k: 'review', y: S.y, duel, trust: Math.round(g.trust) - Math.round(had) });
  g.games = null;
  sceneGames(g, S.y);
  worldAnswers(g);
  endCycle(g);
}
function endCycle(g: Game, war = false): void {
  const r = R(g);
  // ideas picked up at the Games: near future, or things we have been missing
  const early = yearOf(g) < BUILDINGS.study.from, opts = projects(g).filter((m) => !m.plan && !(early && aheadBy(g, m) > 6) && !g.ideas.includes(m.id) && !g.study.some((x) => x.id === m.id) && aheadBy(g, m) <= TOO_FAR && (!m.after || known(g, m.after)) && (!m.sports || m.sports.some((s) => openSports(g).includes(s)))), ids: string[] = [];
  while (ids.length < 3 && ids.length < opts.length) { const m = weighted(r, opts, (x) => (ids.includes(x.id) ? 0 : 1)); if (!ids.includes(m.id)) ids.push(m.id); }
  if (ids.length && !war) g.modals.push({ k: 'method', ids });
  for (const a of g.athletes) { a.fat = clamp(a.fat + 15, 0, 100); a.form = 45; }
  startCycle(g, g.next + 4);
  foundTeams(g);
}
/** Legacy points: a single number for how great the institution is. */
export const legacy = (g: Game) => g.history.reduce((n, h) => { const m = h.table[g.nat]; return n + (m ? m[0] * 5 + m[1] * 3 + m[2] : 0); }, 0);
export const totals = (g: Game): [number, number, number] => g.history.reduce((t, h) => { const m = h.table[g.nat]; return m ? [t[0] + m[0], t[1] + m[1], t[2] + m[2]] : t; }, [0, 0, 0] as [number, number, number]);

export type { GamesState, Goal };
export { recruits, starsFor, linked, around4 };
export { annexFor, homeFor, seats, service, wingsAt, WING } from './athletes';
export { wingOf, compOf, ageOf, beds, boarders, placesOf, trialEvents, trialKey, levelOf, playOut, finishEvent, startEvent };

/** A lively campus to look at behind the title. Never played. */
export function showcase(nat: string): Game {
  const g = newGame(nat); g.t = 14; g.modals = [];
  for (const b of g.buildings) b.wip = 0;
  const put = (b: BuildingId, x: number, z: number) => g.buildings.push({ id: newId(g), b, x, z, r: 0, lv: 1, wip: 0 });
  put('dorm', 16, 7); put('track', 7, 5); put('fountain', 14, 8); for (const [x, z] of [[6, 5], [6, 7], [14, 5], [13, 10], [18, 10], [9, 14], [15, 14], [18, 8]]) put('tree', x, z); for (const [x, z] of [[14, 7], [15, 10], [11, 9]]) put('flowers', x, z);
  for (const b of g.buildings) if (BUILDINGS[b.b].group !== 'looks') g.roads = [...g.roads, ...(roadTo(g, b) ?? [])];
  g.athletes = recruits(g, ['100m', '1500m', 'discus', 'wrest'], { who: 'local', days: 2, rep: 1, n: 9 }).map((p) => p.a);
  return g;
}
export { delegate, doses, effort, seenPot, setBlock, starRange, suggestBlock, ahead, AHEAD, turnout, forecast } from './athletes';
