import { BUILDINGS } from '../data/buildings';
import { COUNTRIES } from '../data/countries';
import { EVENTS, SPORTS } from '../data/sports';
import { sceneOf } from '../data/scenes';
import { BLOCKS } from '../data/training';
import { POWERS, TALENTS } from '../data/powers';
import { motionIds } from './board';
import { VERSION, migrate } from './game';
import type { Game } from './types';

/** Reading a save: never trust it, never lose it. */
export type Read = { ok: true; g: Game; from: number } | { ok: false; why: 'newer' | 'broken' };
const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const EV = new Set(EVENTS.map((e) => e.id)), list = Array.isArray, obj = (x: unknown) => !!x && typeof x === 'object' && !list(x);
/** What is wrong with this game, or null. Checked after it has been brought up to date. */
export function faults(g: Game): string | null {
  if (!COUNTRIES.some((c) => c.code === g.nat)) return 'country';
  for (const k of ['seed', 'tick', 't', 'money', 'trust', 'fame', 'land', 'next', 'rs', 'hard', 'from', 'admin', 'read', 'wk', 'purse'] as const) if (!num(g[k])) return k;
  for (const k of ['buildings', 'athletes', 'coaches', 'pool', 'methods', 'study', 'ideas', 'wanted', 'monthly', 'history', 'legends', 'modals', 'toasts', 'seen', 'book', 'tips', 'deals', 'offers', 'circuit', 'years', 'recent', 'roads', 'jobs', 'nats', 'natLog'] as const) if (!list(g[k])) return k;
  for (const k of ['gifts', 'auto', 'rivals', 'records', 'ours', 'trialLog', 'plans', 'habit', 'watch', 'clubs', 'progs', 'fund', 'staff', 'duty', 'nations', 'chase', 'pact', 'board', 'plan'] as const) if (!obj(g[k])) return k;
  if (![g.pact.places, g.pact.max, g.pact.coaches].every(num) || !list(g.pact.sports) || g.pact.sports.some((s) => !SPORTS[s]) || !list(g.pact.asked)) return 'agreement';
  for (const n of g.nats) if (!SPORTS[n.sport] || !num(n.due) || !list(n.evs) || n.evs.some((e) => !EV.has(e))) return 'championship';
  for (const b of g.buildings) if (!BUILDINGS[b.b] || ![b.id, b.x, b.z, b.lv, b.wip].every(num)) return 'building';
  for (const k of ['sport', 'youth', 'lab', 'care'] as const) if (![0, 1, 2].includes(g.plan[k])) g.plan[k] = 1;
  g.tier = num(g.tier) ? Math.min(5, Math.max(1, Math.round(g.tier))) : 1; for (const b of g.buildings) if (b.cond !== undefined && !num(b.cond)) b.cond = undefined;
  if (!list(g.board.on) || !list(g.board.last) || g.board.on.some((d) => !motionIds.includes(d.id) || ![d.until, d.per, d.n].every(num))) g.board = { on: [], last: [] };
  // powers, talents and the country to beat: whatever does not make sense is left out, the game goes on
  g.powers = list(g.powers) ? g.powers.filter((p) => POWERS.some((q) => q.id === p)) : []; if (!num(g.uses)) g.uses = 0; if (!obj(g.beaten)) g.beaten = {};
  if (g.duel && (!COUNTRIES.some((c) => c.code === g.duel!.nat) || ![1, 2, 3].includes(g.duel.w))) g.duel = undefined; if (g.star && (!SPORTS[g.star.sport] || !num(g.star.until))) g.star = undefined;
  for (const a of g.athletes) { const ok = (t: unknown) => TALENTS.some((q) => q.id === t); if (a.tal) a.tal = list(a.tal) ? a.tal.filter(ok) : undefined; if (a.due && (!list(a.due) || a.due.length !== 2 || !a.due.every(ok))) a.due = undefined; if (a.nxt !== undefined && !num(a.nxt)) a.nxt = undefined; }
  if (g.sc && (!sceneOf(g.sc.id) || !list(g.sc.young))) g.sc = undefined; // the campus is worth more than its challenge
  if (g.trip !== undefined && !num(g.trip)) g.trip = undefined;
  const ids = new Set<number>();
  for (const a of g.athletes) {
    if (!SPORTS[a.sport] || !EV.has(a.ev) || typeof a.name !== 'string' || ids.has(a.id)) return 'athlete'; ids.add(a.id);
    if (![a.id, a.seed, a.born, a.skill, a.pot, a.form, a.fat, a.nerve, a.mor, a.inj, a.g, a.fog, a.wide, a.bt, a.load, ...a.ab, ...a.cap].every(num) || !list(a.log) || !list(a.medals) || !obj(a.bests) || !obj(a.qs) || !obj(a.sb) || !obj(a.tix) || !obj(a.inq) || !list(a.ms) || !BLOCKS.some((b) => b.id === a.block)) return 'athlete';
  }
  for (const c of [...g.coaches, ...g.pool]) if (!num(c.id) || !num(c.q) || !list(c.sk) || c.sk.length !== 8) return 'coach';
  if (g.games && (!list(g.games.order) || !list(g.games.entries) || !obj(g.games.res))) return 'games';
  return null;
}
export function readSave(text: string): Read {
  try {
    const g = JSON.parse(text) as Game | null; if (!g || !num(g.v)) return { ok: false, why: 'broken' };
    if (g.v > VERSION) return { ok: false, why: 'newer' };
    const from = g.v; if (from < 1 || !list(g.athletes) || !list(g.buildings) || typeof g.nat !== 'string') return { ok: false, why: 'broken' };
    const m = migrate(g); return faults(m) ? { ok: false, why: 'broken' } : { ok: true, g: m, from };
  } catch { return { ok: false, why: 'broken' }; }
}
