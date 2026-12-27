import { sizeOfPlan } from '../data/care';
import { CRAFT, type Craft } from '../data/coaching';
import { SPORTS, SPORT_LIST, eventLabel, eventOf, goldLevel, type SportId } from '../data/sports';
import { DAYS, NOTICE, REACH, REPORTS, TALKS, TALK_PEOPLE, type Days, type Job, type Reach, type Spec } from '../data/trials';
import { ageOf, costScale, drained, levelOf, makeCoach, placesOf, recruits, toast, trialEvents, trialKey, turnout } from './athletes';
import { bestMatch } from './coaching';
import { deskWhy, peopleOf } from './pact';
import { frozen } from './money';
import { clamp } from './rng';
import { sign, signWhy } from './game';
import type { Coach, Game } from './types';
import { MONTHS, R, newId, yearOf } from './world';

/** Trials and interviews are dates in the diary: planned, paid for, and then they happen. */
export const weekNow = (g: Game) => g.t * 4 + g.wk;
export const JOBS_MAX = 2;
const DATE = [5, 12, 19, 26];
export const dateOf = (w: number) => `${DATE[w % 4]} ${MONTHS[Math.floor(w / 4) % 12]} ${1893 + Math.floor(w / 48)}`;
export const maxEvents = (s: Pick<Spec, 'days'>) => DAYS[s.days].events;
/** The bill, line by line. */
export function bill(g: Game, s: Spec): Array<[string, number]> {
  const k = costScale(yearOf(g)), D = DAYS[s.days], c = (v: number) => Math.round(v * k);
  if (s.k === 'coach') return ([['Notice in the papers', c(5)], [D.name, c([3, 6, 11][s.days])], [TALKS[s.rep].name, c(TALKS[s.rep].cost)]] as Array<[string, number]>).filter((x) => x[1]);
  const f = sizeOfPlan('youth', g.plan.youth).cost;
  return ([[REACH[s.who].name, c(f * REACH[s.who].cost * D.cost)], [`${s.evs.length} events`, c(f * Math.max(0, s.evs.length - 1) * 3 * D.cost)], [REPORTS[s.rep].name, c(f * REPORTS[s.rep].cost * (0.7 + s.days * 0.3))]] as Array<[string, number]>).filter((x) => x[1]);
}
export const jobCost = (g: Game, s: Spec) => bill(g, s).reduce((n, x) => n + x[1], 0);
const heard = (s: Spec) => NOTICE.reduce((n, x) => (s.wait >= x.w ? x.crowd : n), 0.6);
/** About how many will come. */
export const expected = (g: Game, s: Spec) => (s.k === 'coach' ? TALK_PEOPLE[s.days] : turnout(g, s.evs, { who: s.who, days: s.days, rep: s.rep, crowd: heard(s) }));
export function reachWhy(g: Game, r: Reach): string | null { const n = REACH[r].needs; return n && !levelOf(g, n) ? (n === 'dorm' ? 'Needs a residence' : 'Needs a scouting office') : null; }
export function jobWhy(g: Game, s: Spec): string | null {
  if (frozen(g)) return frozen(g);
  if (g.jobs.length >= JOBS_MAX) return 'Two dates in the diary already';
  if (s.k === 'coach' && g.coaches.length >= g.pact.coaches) return deskWhy(g);
  if (s.k === 'trial') {
    const why = reachWhy(g, s.who); if (why) return why;
    if (!s.evs.length) return 'Choose an event';
    if (s.evs.length > maxEvents(s)) return `${maxEvents(s)} events at most in ${DAYS[s.days].name.toLowerCase()}`;
    const ok = new Set(trialEvents(g).map((e) => e.id)); if (s.evs.some((e) => !ok.has(e))) return 'No venue for that event yet';
  }
  return g.money < jobCost(g, s) ? 'Not enough money' : null;
}
export function plan(g: Game, s: Spec): string | null {
  const why = jobWhy(g, s); if (why) return why;
  g.money -= jobCost(g, s); let due = weekNow(g) + Math.max(1, s.wait); while (g.jobs.some((j) => j.due === due) || g.nats.some((n) => n.due === due)) due++;
  g.jobs.push({ ...s, evs: [...s.evs], id: newId(g), from: weekNow(g), due }); g.jobs.sort((a, b) => a.due - b.due); return null;
}
/** Called off: half the money comes back. */
export function callOff(g: Game, id: number): void { const j = g.jobs.find((x) => x.id === id); if (!j) return; g.money += Math.round(jobCost(g, j) / 2); g.jobs = g.jobs.filter((x) => x !== j); }
/** The day has come. */
export function runJobs(g: Game): void {
  for (const j of g.jobs.filter((x) => x.due <= weekNow(g))) {
    g.jobs = g.jobs.filter((x) => x !== j); const date = dateOf(j.due);
    if (j.k === 'coach') { const l = Array.from({ length: TALK_PEOPLE[j.days] }, (_, i) => candidate(g, j.craft !== undefined && j.craft >= 0 && (i === 0 || i % 2 === 0) ? j.craft : undefined, TALKS[j.rep].wide, i === 0 ? 0.6 : 0)); g.pool.push(...l); g.modals.push({ k: 'talks', ids: l.map((c) => c.id), date }); continue; }
    const ok = new Set(trialEvents(g).map((e) => e.id)), evs = j.evs.filter((e) => ok.has(e)), list = recruits(g, evs, { who: j.who, days: j.days, rep: j.rep, crowd: heard(j) });
    for (const e of evs) g.trialLog[trialKey(j.who, e)] = g.t;
    if (list.length) g.modals.push({ k: 'scout', list, title: trialName(g, evs), from: 'trial', show: { evs, date, who: REACH[j.who].name } });
    else toast(g, 'Nobody came to the trials.', 'bad');
  }
}
export const trialName = (g: Game, evs: string[]) => { const y = yearOf(g), s = [...new Set(evs.map((e) => eventOf(e).sport))]; return evs.length === 1 ? `Trials: ${eventLabel(eventOf(evs[0]), y).replace(/^([A-Z])(?=[a-z])/, (c) => c.toLowerCase())}` : s.length === 1 ? `${SPORTS[s[0]].name} trials` : 'Open trials'; };

// ---------- coaches ----------
/** Someone looking for work. Until they are hired we only know the strengths we have seen. */
export function candidate(g: Game, main: number | undefined, see: number, extra = 0): Coach {
  const r = R(g), c = makeCoach(g, r, extra + (r() < 0.25 ? 0.5 : 0), main), best = c.sk.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  c.seen = see >= CRAFT.length ? best : best.slice(0, see); c.till = g.t + 9; return c;
}
/** The strengths as far as we know them: the rest is an average guess. */
export const seenCraft = (c: Coach): Craft => (c.seen && c.seen.length < CRAFT.length ? (c.sk.map((v, i) => (c.seen!.includes(i) ? v : Math.max(1, c.q - 2))) as Craft) : c.sk);
/** Two people write in every January, and nobody waits for ever. */
export function letters(g: Game): void { g.pool = g.pool.filter((c) => (c.till ?? 0) > g.t); while (g.pool.length < 2) g.pool.push(candidate(g, undefined, 2)); }
export { bestMatch };

// ---------- people who act for you ----------
/** A chief scout on duty plans a trial each spring for the event that needs it most. */
export function scoutPlans(g: Game): void {
  if (peopleOf(g) >= g.pact.places || !g.duty.scout || !g.staff.scout || g.jobs.some((j) => j.k === 'trial')) return;
  const ev = weakest(g); if (!ev) return; const s: Spec = { k: 'trial', who: levelOf(g, 'dorm') ? 'country' : 'local', evs: [ev], days: 0, rep: 1, wait: 4 };
  if (g.money < jobCost(g, s) * 3 || plan(g, s)) return;
  toast(g, `${g.staff.scout.name} is planning trials for ${eventLabel(eventOf(ev), yearOf(g)).toLowerCase()}.`, 'info');
}
/** The event, among those with free places, where our best person is furthest from the podium. */
export function weakest(g: Game): string | undefined {
  const y = yearOf(g), G = goldLevel(g.next); return trialEvents(g).filter((e) => !g.auto[e.sport] && placesOf(g, e.sport).used < placesOf(g, e.sport).of).map((e) => ({ id: e.id, v: Math.max(-40, ...g.athletes.filter((a) => a.ev === e.id && y - a.born < SPORTS[a.sport].peak[1]).map((a) => Math.max(a.skill, a.pot + a.fog - 6) - G)) })).sort((a, b) => a.v - b.v)[0]?.id;
}
/** Every March, coaches who run their own sport look for the people they lack. */
export function coachesRecruit(g: Game): void {
  for (const d of SPORT_LIST) {
    const s: SportId = d.id; if (!g.auto[s] || s === 'football' || !g.coaches.length) continue;
    const mine = g.athletes.filter((a) => a.sport === s), evs = trialEvents(g, s), q = placesOf(g, s), fee = Math.round(8 * costScale(yearOf(g)) * sizeOfPlan('youth', g.plan.youth).cost);
    const missing = evs.filter((e) => { const l = mine.filter((a) => a.ev === e.id && ageOf(g, a) < d.peak[1]); return s === 'rowing' ? l.length < 2 : !l.length; }).map((e) => e.id);
    if (peopleOf(g) >= g.pact.places || !missing.length || q.used >= q.of || g.money < fee * 4) continue;
    g.money -= fee;
    for (const p of recruits(g, missing.slice(0, 3), { who: 'local', days: 1, rep: 1, n: 5, lift: 1.8 }).sort((a, b) => b.a.pot + b.a.fog - a.a.pot - a.a.fog)) {
      const k = missing.indexOf(p.a.ev); if (k < 0 || signWhy(g, p) || g.money < p.fee * 2.5) continue;
      sign(g, p); toast(g, `${d.name} coach signs ${p.a.name}.`, 'info', p.a.id); if (s !== 'rowing' || mine.length % 2) missing.splice(k, 1); break;
    }
  }
}
export { clamp, drained };
export type { Days, Job, Reach, Spec };
