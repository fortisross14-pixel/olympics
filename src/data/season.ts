import type { MeetKind } from '../sim/types';
import { gamesT, isWar } from './methods';

/** The meetings between the Games. A few a year, each with its own reason to go. */
export interface MeetDef { kind: MeetKind; why: string; /** cost per athlete */ cost: number; /** how much weaker than an Olympic field */ weaker: number; tired: number; nerve: number; prize: [number, number, number]; abroad: boolean }
export const MEETS: Record<MeetKind, MeetDef> = {
  spring: { kind: 'spring', why: 'Strong field, good experience', cost: 3, weaker: 2, tired: 8, nerve: 3, prize: [10, 6, 4], abroad: true },
  nat: { kind: 'nat', why: 'Titles, and a look at club athletes', cost: 0.7, weaker: 0, tired: 6, nerve: 1.5, prize: [4, 2, 1], abroad: false },
  qual: { kind: 'qual', why: 'Last chance to qualify', cost: 2.5, weaker: 3, tired: 9, nerve: 2, prize: [0, 0, 0], abroad: true },
  major: { kind: 'major', why: 'The biggest prize between Games', cost: 3.5, weaker: 1, tired: 10, nerve: 4, prize: [20, 12, 7], abroad: true },
  tour: { kind: 'tour', why: 'Pays well, tires everyone', cost: 0, weaker: 0, tired: 24, nerve: 2.5, prize: [0, 0, 0], abroad: true },
};
export interface Meet { key: string; kind: MeetKind; name: string; t: number; y: number; city: string; nat: string }
const CITIES: Array<[string, string]> = [['Paris', 'FRA'], ['London', 'GBR'], ['Budapest', 'HUN'], ['Stockholm', 'SWE'], ['Berlin', 'GER'], ['Rome', 'ITA'], ['New York', 'USA'], ['Vienna', 'AUT'], ['Amsterdam', 'NED'], ['Zurich', 'SUI'], ['Brussels', 'BEL'], ['Copenhagen', 'DEN'], ['Oslo', 'NOR'], ['Helsinki', 'FIN'], ['Prague', 'CZE'], ['Athens', 'GRE']];
const LATE: Array<[string, string]> = [['Tokyo', 'JPN'], ['Mexico City', 'MEX'], ['Sydney', 'AUS'], ['Toronto', 'CAN'], ['Seoul', 'KOR'], ['Nairobi', 'KEN'], ['Beijing', 'CHN'], ['Buenos Aires', 'ARG']];
const city = (y: number, k: number) => { const l = y < 1956 ? CITIES : [...CITIES, ...LATE]; return l[(y * 7 + k * 5) % l.length]; };
export function majorName(y: number): string {
  return y % 4 === 2 ? (y < 1930 ? 'International Meeting' : y < 1970 ? 'Grand International' : 'World Championships') : y < 1934 ? 'Autumn International' : 'Continental Championships';
}
/** Everything on the calendar of one year, for a campus aiming at the Games of `next`. */
export function meetsOf(y: number, next: number, home: string, cancelled = false): Meet[] {
  const out: Meet[] = [], at = (m: number) => (y - 1893) * 12 + m, G = gamesT(next), add = (kind: MeetKind, name: string, m: number, c: [string, string]) => { const t = at(m); if (!isWar(y, m) && t > 1) out.push({ key: `${y}-${kind}`, kind, name, t, y, city: c[0], nat: c[1] }); };
  const last = Math.floor(G / 12) + 1893 === y && !cancelled, c = city(y, 0);
  add('spring', `${c[0]} Invitational`, 2, c);
  add('nat', 'National Championships', last ? 3 : 5, ['', home]);
  if (last && y >= 1924) { const q = city(y, 1); add('qual', 'Olympic qualifier', (G % 12) - 2, q); }
  if (y % 4 === 2 || y % 4 === 3) { const m = city(y, 2); add('major', majorName(y), 8, m); }
  if (y % 4 === 1) { const m = city(y, 3); add('tour', y < 1930 ? 'Exhibition tour' : 'Summer exhibition tour', 9, m); }
  return out.filter((m) => !(last && (m.t >= G))).sort((a, b) => a.t - b.t);
}
