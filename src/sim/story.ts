import { BUILDINGS } from '../data/buildings';
import { asksFor } from '../data/coaching';
import { goldLevel, SPORT_LIST, eventLabel, eventOf, eventsIn } from '../data/sports';
import { MONTHS } from './world';
import { MOST_TALENTS } from '../data/powers';
import { natName } from '../data/countries';
import * as A from './athletes';
import * as A2 from './care';
import { canLearn } from './powers';
import { inShort } from './pact';
import * as G from './game';
import type { Game, GamesResult } from './types';
import { yearOf } from './world';

/** What the campus is becoming known for, read from what was actually done. */
export function identity(g: Game): { name: string; why: string } | null {
  const n = G.people(g); if (n < 4) return null;
  const by = SPORT_LIST.map((d) => ({ d, n: g.athletes.filter((a) => a.sport === d.id && !a.team).length, m: [...g.legends, ...g.athletes].filter((a) => a.sport === d.id).reduce((k, a) => k + a.medals[0] * 2 + a.medals[1] + a.medals[2], 0) })), all = by.reduce((k, x) => k + x.m, 0), top = [...by].sort((a, b) => b.m * 3 + b.n - a.m * 3 - a.n)[0];
  const L = G.ledger(g), inc = L.in.reduce((k, x) => k + x[1], 0), own = L.in.filter(([k]) => !k.startsWith('State') && !k.startsWith('Tickets')).reduce((k, x) => k + x[1], 0), young = g.athletes.filter((a) => !a.team && A.ageOf(g, a) < 21).length / n;
  const progs = (g.progs.schools?.v ?? 0) + (g.progs.clubs?.v ?? 0) + (young > 0.45 ? 0.6 : 0), lab = g.methods.length / Math.max(4, (yearOf(g) - 1893) * 0.3), sports = by.filter((x) => x.n).length;
  const l: Array<[number, string, string]> = [
    [(all ? top.m / all : 0) + top.n / n - 0.75, `${/^[AEIOU]/.test(top.d.name) ? 'An' : 'A'} ${top.d.name.toLowerCase()} nation`, all ? `${Math.round((top.m / all) * 100)}% of the medals come from there` : 'Most of your people do it'],
    [progs - 0.7, 'A talent factory', 'Schools, clubs and teenagers everywhere'], [lab - 1, 'A house of science', `${g.methods.length} discoveries put to work`], [inc ? own / inc - 0.42 : -1, 'A commercial power', 'Backers and visitors pay most of the bills'], [(sports - 6) * 0.18, 'A broad church', `${sports} sports under one roof`], [n < 14 && g.athletes.filter((a) => a.skill > 70).length >= n * 0.4 ? 0.3 : -1, 'A small, sharp elite', 'Few people, high level'],
  ];
  const b = l.sort((x, y) => y[0] - x[0])[0]; return b[0] > 0 ? { name: b[1], why: b[2] } : null;
}
export type Go = { k: string; id?: number | string; tab?: string; key?: string };
export interface Todo { t: string; s?: string; go: Go; tone: 'bad' | 'warn' | 'good' | 'info' }
/** What deserves a look this month, most pressing first. */
export function todo(g: Game): Todo[] {
  const o: Todo[] = [], L = G.ledger(g), left = G.monthsToGames(g), add = (tone: Todo['tone'], t: string, go: Go, s?: string) => o.push({ t, s, go, tone }), nm = (l: Array<{ name: string }>) => (l.length === 1 ? l[0].name : `${l.length} athletes`), are = (l: unknown[]) => (l.length === 1 ? 'is' : 'are');
  if (g.admin > g.t) add('bad', `The state runs the books until ${MONTHS[g.admin % 12]} ${1893 + Math.floor(g.admin / 12)}`, { k: 'money' });
  else if (g.money < 0) add('bad', 'You are in debt', { k: 'money' }, 'Morale and trust fall every month');
  else if (L.net < 0 && g.money / -L.net < 14) add('bad', `Money for ${Math.max(0, Math.floor(g.money / -L.net))} more months`, { k: 'money' });
  const solo = g.athletes.filter((a) => !a.team), out = solo.filter((a) => a.fat > 62 && !a.inj && !g.auto[a.sport]), no = g.athletes.filter((a) => a.coach === undefined), room = g.coaches.some((c) => G.usedBy(g, c) < G.roomOf(c)), sad = solo.filter((a) => a.mor < 32);
  if (sad.length) add('bad', `${nm(sad)} ${are(sad)} unhappy and may leave`, sad.length === 1 ? { k: 'athlete', id: sad[0].id } : { k: 'squad' });
  const due = solo.filter((a) => a.due); if (due.length) add('good', due.length === 1 ? `${due[0].name} has a breakthrough` : `${due.length} breakthroughs to decide`, { k: 'athlete', id: due[0].id }, 'Choose a talent');
  if (canLearn(g).length) add('good', 'You can learn a new power', { k: 'powers' });
  const idle = G.giveBack(g); if (idle > 15) add('warn', `${idle * 2} coins lie idle`, { k: 'build' }, `In January the state takes ${idle} of them back`);
  if (out.length) add('warn', `${nm(out)} ${are(out)} exhausted`, out.length === 1 ? { k: 'athlete', id: out[0].id } : { k: 'squad' }, 'Risk of injury');
  if (g.wanted.some((w) => !G.signWhy(g, w.p))) add('good', 'Someone on your list is ready to join', { k: 'trials' });
  if (no.length && room) add('warn', `${nm(no)} ${no.length === 1 ? 'has' : 'have'} no coach`, { k: 'coaches' }, 'There is room with a coach'); else if (no.length && g.coaches.length < g.pact.coaches) add('warn', g.coaches.length ? `No coach has room for ${nm(no)}` : 'Nobody coaches your athletes', { k: 'coaches', tab: 'hire' });
  const bad = g.athletes.filter((a) => a.coach !== undefined && G.fit(G.coachOf(g, a)!, a.ev) < 2); if (bad.length) add('info', `${nm(bad)} ${are(bad)} with the wrong coach`, { k: 'coaches' }, bad.length === 1 ? `Needs ${asksFor(eventOf(bad[0].ev)).map((i) => ['speed', 'strength', 'stamina', 'agility', 'technique', 'precision', 'tactics', 'calm'][i]).join(' and ')}` : undefined);
  const row = solo.filter((a) => a.sport === 'rowing' && !a.partner), rid = solo.filter((a) => a.sport === 'equestrian' && !a.horse); if (row.length > 1) add('warn', 'Two rowers could share a boat', { k: 'athlete', id: row[0].id }); if (rid.length) add('warn', `${rid[0].name} needs a horse`, { k: 'athlete', id: rid[0].id });
  const gap = G.natGaps(g), late = G.natDeadline(g) - (g.t * 4 + g.wk);
  if (left > 0 && left <= 22 && gap.length) { const who = gap.flatMap((x) => G.unproven(g, x)); if (late > 3) add(left <= 9 ? 'bad' : 'warn', gap.length === 1 ? `Organise the ${SPORT_LIST.find((d) => d.id === gap[0])!.name.toLowerCase()} nationals` : `${gap.length} sports need national championships`, { k: 'season' }, `${nm(who)} cannot go to ${g.next} without a top three`); }
  if (g.next >= 1924 && left <= 6 && left > 1) { const w = solo.filter((a) => eventsIn(g.next).some((e) => e.id === a.ev) && G.stage(g, a) === 1); if (w.length) add('warn', `${nm(w)} still ${w.length === 1 ? 'has' : 'have'} to qualify`, { k: 'season' }, 'Top four at the Olympic qualifier'); }
  const bust = G.worn(g); if (bust.length) add(bust.some((b) => (b.cond ?? 100) < 45) ? 'warn' : 'info', bust.length === 1 ? `The ${BUILDINGS[bust[0].b].name.toLowerCase()} needs repairs` : `${bust.length} buildings need repairs`, { k: 'build' }, 'Worn buildings train people worse');
  const trip = G.tripNeed(g); if (left > 0 && left <= 18 && solo.length && (g.trip ?? 0) < trip * 0.6 && g.money > trip) add('info', `Keep ${trip} coins aside for the trip`, { k: 'money' }, 'So that nothing else can spend it');
  for (const d of g.board.on) if (G.isPromise(d) && d.until - g.t <= 9) add(d.until - g.t <= 4 ? 'bad' : 'warn', `${d.n - d.got} more ${d.id === 'pledge' ? 'newcomer' : 'national title'}${d.n - d.got === 1 ? '' : 's'} by ${G.when(d.until)}`, d.id === 'pledge' ? { k: 'trials' } : { k: 'season' }, 'You promised it to the committee');
  if (g.pact.sports.length < g.pact.max) add('info', 'Your agreement has room for another sport', { k: 'office', tab: 'pact' });
  const flat = solo.filter((a) => !g.auto[a.sport] && !a.led && ['str', 'fit', 'tech'].includes(a.block) && a.bt > 7); if (flat.length) add('info', `${nm(flat)} ${are(flat)} used to the programme`, flat.length === 1 ? { k: 'athlete', id: flat[0].id, tab: 'training' } : { k: 'squad' }, 'A change would help');
  for (const k of ['canteen', 'clinic', 'lab'] as const) { const v = G.service(g, k); if (v.of && v.share < 0.8) add('info', `The ${BUILDINGS[k].name.toLowerCase()} is too small: ${v.need} athletes, room for ${v.of}`, { k: 'building', id: g.buildings.find((b) => b.b === k && b.lv)!.id }); }
  const far = g.buildings.find((b) => BUILDINGS[b.b].joins && b.lv > 0 && !G.wingOf(g, b)); if (far) add('info', `The ${BUILDINGS[far.b].name.toLowerCase()} is too far from its venue`, { k: 'building', id: far.id });
  const lost = g.buildings.filter((b) => BUILDINGS[b.b].group !== 'looks' && b.lv > 0 && !G.linked(g, b)); if (lost.length) add('info', lost.length === 1 ? `No road to the ${BUILDINGS[lost[0].b].name.toLowerCase()}` : `${lost.length} buildings without a road`, { k: 'building', id: lost[0].id }, 'A road makes a building work better');
  const m = G.upcoming(g, 1)[0]; if (m && m.t - g.t <= 2 && m.kind !== 'tour') { const who = G.goers(g, m); if (who.length || m.kind !== 'spring') add('info', `${m.name}, ${MONTHS[m.t % 12]}`, { k: 'season', key: m.key }, who.length ? `${who.length} going` : 'Nobody is going'); }
  if (g.offers.length && g.deals.length < G.dealSlots(g)) add('good', `${g.offers.length} backers offer money`, { k: 'money', tab: 'backers' });
  if (!g.study.length && g.t > 8 && G.canStudy(g) && G.projects(g).some((x) => !G.studyWhy(g, x))) add('info', 'Nobody is researching', { k: 'research' });
  const free = G.placesLeft(g) > 0 && A.openSports(g).some((s) => s !== 'football' && G.placesOf(g, s).used < G.placesOf(g, s).of); if (!g.jobs.length && free && left > 5 && g.t - Math.max(-6, ...Object.values(g.trialLog)) > 11) add('info', `${G.placesLeft(g)} free place${G.placesLeft(g) === 1 ? '' : 's'} and no trials planned`, { k: 'trials' });
  const old = g.buildings.filter((b) => A.quality(g, b) < 0.8 && !G.upgradeWhy(g, b)); if (old.length) add('info', `The ${BUILDINGS[old[0].b].name.toLowerCase()} is outdated`, { k: 'building', id: old[0].id }, 'You can afford the upgrade');
  return o.slice(0, 8);
}
/** What is almost finished: the reason to play on, or to come back. */
export function hooks(g: Game): Array<{ t: string; i: string }> {
  const o: Array<{ t: string; i: string }> = [], add = (i: string, t: string) => o.push({ i, t }), solo = g.athletes.filter((a) => !a.team), mo = (n: number) => (n <= 1 ? 'next month' : `in ${n} months`);
  const due = solo.filter((a) => a.due); if (due.length) add('star', due.length === 1 ? `${due[0].name} has a talent to choose` : `${due.length} athletes have a talent to choose`);
  if (canLearn(g).length) add('medal', 'There is a new power to learn');
  const c = inShort(g) ? null : A2.climb(g), gap = c ? [...c.all, ...c.any].filter((s) => !s.ok) : [], last = c ? c.all.filter((s) => !s.ok) : []; if (c && (last.length === 1 && c.any.some((s) => s.ok) || (!last.length && gap.length))) { const s = last[0] ?? gap.sort((p, q) => q.have / q.of - p.have / p.of)[0]; add('up', `One thing missing for the next step: ${s.t.toLowerCase()}${s.of > 1 ? `, ${s.have} of ${s.of}` : ''}`); }
  const near = solo.filter((a) => !a.due && a.nxt !== undefined && (a.tal?.length ?? 0) < MOST_TALENTS && a.nxt - a.skill < 1.2 && a.pot > a.nxt).sort((p, q) => p.nxt! - p.skill - (q.nxt! - q.skill))[0]; if (near) add('star', `${near.name} is close to a breakthrough`);
  const b = g.buildings.filter((x) => x.wip > 0).sort((p, q) => p.wip - q.wip)[0]; if (b) add('b-crane', `The ${BUILDINGS[b.b].name.toLowerCase()} is ready ${mo(b.wip)}`);
  if (g.star && g.star.until > g.t) add('medal', `${g.star.name} trains here until ${G.when(g.star.until)}`);
  if (g.duel) add('flag', `${natName(g.duel.nat, g.next)} is the country to beat in ${g.next}`);
  const young = solo.filter((a) => A.ageOf(g, a) <= 20 && a.fog < 4 && a.pot > goldLevel(g.next) - 1).sort((p, q) => q.pot - p.pot)[0]; if (young) add('trials', `${young.name}, ${A.ageOf(g, young)}, could win gold one day`);
  if (!o.length && g.goal) add('medal', `${g.next}: ${g.goal.text.toLowerCase()}`); return o;
}
/** The story of a whole campaign in a few chapters. */
export function chapters(g: Game): Array<{ from: number; to: number; m: [number, number, number]; line: string }> {
  const cut: Array<[number, number, string]> = [[1893, 1914, 'The pioneers'], [1915, 1938, 'Between the wars'], [1939, 1968, 'Rebuilding'], [1969, 1992, 'Science and television'], [1993, 2030, 'The modern Games']];
  return cut.map(([from, to, name]) => {
    const l = g.history.filter((h) => h.y >= from && h.y <= to && !h.off), m: [number, number, number] = [0, 0, 0]; for (const h of l) (h.table[g.nat] ?? []).forEach((v, i) => { m[i] += v; });
    const hero = [...g.legends, ...g.athletes.map((a) => ({ ...a, from: Math.floor(1893 + a.since / 12), to: 0 }))].map((a) => ({ a, v: a.log.filter((x) => x.k === 'games' && x.y >= from && x.y <= to && x.place <= 3).reduce((n, x) => n + [0, 9, 3, 1][x.place], 0) })).sort((p, q) => q.v - p.v)[0];
    return { from, to, m, line: `${name}${hero?.v ? `: ${hero.a.name}, ${eventLabel(eventOf(hero.a.ev), to).toLowerCase()}` : ''}`, n: l.length };
  }).filter((c) => c.n > 0);
}
export const lastGames = (g: Game): GamesResult | undefined => g.history.filter((h) => !h.off).at(-1);
