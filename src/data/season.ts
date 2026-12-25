import type { MeetKind } from '../sim/types';
import { gamesT, isWar } from './methods';
import type { SportId } from './sports';

/** The meetings between the Games. A few a year, each with its own reason to go. */
export interface MeetDef { kind: MeetKind; why: string; /** cost per athlete */ cost: number; /** how much weaker than an Olympic field */ weaker: number; tired: number; nerve: number; prize: [number, number, number]; abroad: boolean }
export const MEETS: Record<MeetKind, MeetDef> = {
  spring: { kind: 'spring', why: 'Strong field, good experience', cost: 3, weaker: 2, tired: 8, nerve: 4, prize: [12, 7, 4], abroad: true },
  nat: { kind: 'nat', why: 'Titles, and a look at club athletes', cost: 0.6, weaker: 0, tired: 5, nerve: 2, prize: [5, 3, 1], abroad: false },
  qual: { kind: 'qual', why: 'Top four, or the standard, go to the Games', cost: 2.5, weaker: 3, tired: 8, nerve: 3, prize: [0, 0, 0], abroad: true },
  major: { kind: 'major', why: 'The biggest prize between Games', cost: 3.5, weaker: 1, tired: 10, nerve: 6, prize: [24, 14, 8], abroad: true },
  tour: { kind: 'tour', why: 'Pays well, tires everyone', cost: 0, weaker: 0, tired: 24, nerve: 2.5, prize: [0, 0, 0], abroad: true },
};
/** National championships and Olympic qualifiers are held sport by sport. Smaller sports share one. */
export type Group = 'ath' | 'swim' | 'fight' | 'rest';
export const GROUPS: Array<{ id: Group; name: string; sports: SportId[] }> = [
  { id: 'rest', name: 'other sports', sports: ['tennis', 'shooting', 'gymnastics', 'cycling', 'archery', 'equestrian', 'climbing', 'football'] },
  { id: 'fight', name: 'strength and combat', sports: ['weightlifting', 'wrestling', 'fencing', 'boxing', 'judo'] },
  { id: 'swim', name: 'swimming and rowing', sports: ['swimming', 'rowing', 'triathlon'] },
  { id: 'ath', name: 'athletics', sports: ['athletics'] },
];
export const groupOf = (s: SportId): Group => GROUPS.find((x) => x.sports.includes(s))!.id;
export interface Meet { key: string; kind: MeetKind; name: string; t: number; /** week of the month */ w: number; y: number; city: string; nat: string; grp?: Group }
const CITIES: Array<[string, string]> = [['Paris', 'FRA'], ['London', 'GBR'], ['Budapest', 'HUN'], ['Stockholm', 'SWE'], ['Berlin', 'GER'], ['Rome', 'ITA'], ['New York', 'USA'], ['Vienna', 'AUT'], ['Amsterdam', 'NED'], ['Zurich', 'SUI'], ['Brussels', 'BEL'], ['Copenhagen', 'DEN'], ['Oslo', 'NOR'], ['Helsinki', 'FIN'], ['Prague', 'CZE'], ['Athens', 'GRE']];
const LATE: Array<[string, string]> = [['Tokyo', 'JPN'], ['Mexico City', 'MEX'], ['Sydney', 'AUS'], ['Toronto', 'CAN'], ['Seoul', 'KOR'], ['Nairobi', 'KEN'], ['Beijing', 'CHN'], ['Buenos Aires', 'ARG']];
const city = (y: number, k: number) => { const l = y < 1956 ? CITIES : [...CITIES, ...LATE]; return l[(y * 7 + k * 5) % l.length]; };
export function majorName(y: number): string {
  return y % 4 === 2 ? (y < 1930 ? 'International Meeting' : y < 1970 ? 'Grand International' : 'World Championships') : y < 1934 ? 'Autumn International' : 'Continental Championships';
}
/** Everything on the calendar of one year, for a campus aiming at the Games of `next`. */
export function meetsOf(y: number, next: number, home: string, cancelled = false): Meet[] {
  const out: Meet[] = [], G = gamesT(next), at = (m: number) => (y - 1893) * 12 + m;
  const add = (kind: MeetKind, name: string, m: number, c: [string, string], w = 0, grp?: Group) => { const t = at(m); if (m >= 0 && !isWar(y, m) && t > 1) out.push({ key: `${y}-${kind}${grp ? `-${grp}` : ''}`, kind, name, t, w, y, city: c[0], nat: c[1], grp }); };
  const last = Math.floor(G / 12) + 1893 === y && !cancelled, c = city(y, 0), nm = last ? (G % 12) - 4 : 5;
  add('spring', `${c[0]} Invitational`, last ? (G % 12) - 5 : 2, c, 2);
  GROUPS.forEach((q, i) => add('nat', q.id === 'rest' ? 'National Championships, other sports' : `National Championships, ${q.name}`, nm, ['', home], i, q.id));
  if (last && y >= 1924) { const p = city(y, 1); GROUPS.forEach((q, i) => add('qual', `Olympic qualifier, ${q.name}`, (G % 12) - 2, p, i, q.id)); }
  if (y % 4 === 2 || y % 4 === 3) { const m = city(y, 2); add('major', majorName(y), 8, m, 1); }
  if (y % 4 === 1) { const m = city(y, 3); add('tour', y < 1930 ? 'Exhibition tour' : 'Summer exhibition tour', 9, m, 1); }
  return out.filter((m) => !(last && m.t >= G)).sort((a, b) => a.t - b.t || a.w - b.w);
}
