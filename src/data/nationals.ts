import type { SportId } from './sports';

/** National championships are yours to organise: one sport at a time, with a place, some publicity and a date. */
export interface Nat { id: number; sport: SportId; evs: string[]; at: 0 | 1; ad: 0 | 1 | 2; /** week since January 1893 */ due: number; /** hold them again a year later */ yearly: boolean; /** already paid */ paid: boolean; /** the player wants to be there */ watch: boolean; /** arranged by the coaches */ auto?: boolean }
export const PLACE = [
  { name: 'On your campus', does: 'Cheap. Everyone here gets a little tired.', cost: 7, ev: 1.5, crowd: 1, fame: 0.8 },
  { name: 'In the capital', does: 'A rented stadium. Twice the crowd, more fame.', cost: 24, ev: 2.5, crowd: 2, fame: 1.6 },
] as const;
export const ADS = [
  { name: 'Word of mouth', does: 'Costs nothing', cost: 0, crowd: 0.65 },
  { name: 'Posters', does: 'Half as many again', cost: 5, crowd: 1 },
  { name: 'Newspapers', does: 'Twice as many', cost: 13, crowd: 1.35 },
] as const;
/** People like to sit in the sun. */
export const seasonPull = (m: number) => (m >= 4 && m <= 8 ? 1 : m === 3 || m === 9 ? 0.75 : 0.45);
export const NAT_WAIT = [4, 8, 13, 26] as const;
export const NAT_WHEN = ['In a month', 'In two months', 'In three months', 'In half a year'] as const;
