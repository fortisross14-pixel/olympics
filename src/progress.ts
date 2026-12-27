import { sceneOf } from './data/scenes';
import type { Stars } from './sim/ladder';
import type { Game } from './sim/types';
import { starsRead, starsWrite } from './save';

/** The stars won in the campaign. Every copy is read and the best result of each level counts, so no copy can take a star away. */
const KEY = 'wos-challenges';
const parse = (t: string | null): Stars => { const o: Stars = {}; try { const x = JSON.parse(t ?? '{}') as Stars; if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) if (sceneOf(k) && typeof v === 'number' && v >= 1) o[k] = Math.min(3, Math.floor(v)); } catch { /* unreadable: another copy will do */ } return o; };
const best = (...l: Stars[]): Stars => { const o: Stars = {}; for (const x of l) for (const [k, v] of Object.entries(x)) o[k] = Math.max(o[k] ?? 0, v); return o; };
const near = () => { try { return parse(localStorage.getItem(KEY)); } catch { return {}; } };
let now: Stars = near();
export const stars = (): Stars => now;
function put(o: Stars): void { now = o; const j = JSON.stringify(o); try { localStorage.setItem(KEY, j); } catch { /* the other two places have it */ } void starsWrite(j); }
/** Add what is known from somewhere else: a saved game, or a file. */
export function addStars(o: unknown): void { const n = best(now, parse(JSON.stringify(o ?? {}))); if (JSON.stringify(n) !== JSON.stringify(now)) put(n); }
export function keepStars(id: string, n: number): void { if (n > (now[id] ?? 0)) put({ ...now, [id]: n }); }
/** Look in every place, and in the saved games, which remember their own level. */
export async function findStars(games: Array<Game | null | undefined>): Promise<Stars> {
  const far = await starsRead(), all = best(now, near(), ...far.map(parse), ...games.map((g) => (g?.sc?.grade ? { [g.sc.id]: g.sc.grade } : {}))), j = JSON.stringify(all);
  if (far.length < 2 || far.some((t) => JSON.stringify(parse(t)) !== j) || j !== JSON.stringify(now)) { if (Object.keys(all).length) put(all); } return now;
}
/** A saved file carries the stars too, so a campaign can move to another tablet. */
export const withStars = (json: string): string => { try { return JSON.stringify({ ...(JSON.parse(json) as object), stars: now }); } catch { return json; } };
export function takeStars(g: Game): Game { const x = g as Game & { stars?: unknown }; if (x.stars) { addStars(x.stars); delete x.stars; } return g; }
