import { SPORTS, type EventDef, type SportId } from './sports';

/** Three trainable abilities. Every event asks for a different mix, and every body has its own three ceilings. */
export type Three = [number, number, number];
export const HALF_DAYS = 12;
export const ABILITY = ['Strength', 'Fitness', 'Technique'] as const;
export const ABILITY_COLOR = ['#8a3b34', '#2c6fb0', '#c88d12'] as const;
const FAM: Record<string, Three> = {
  sprint: [0.36, 0.38, 0.26], distance: [0.1, 0.7, 0.2], throw: [0.5, 0.1, 0.4], swim: [0.24, 0.44, 0.32], lift: [0.62, 0.08, 0.3], wrest: [0.42, 0.26, 0.32], fence: [0.14, 0.3, 0.56],
  tennis: [0.2, 0.34, 0.46], shoot: [0.12, 0.14, 0.74], row: [0.4, 0.4, 0.2], bike: [0.28, 0.54, 0.18], track: [0.48, 0.34, 0.18], box: [0.34, 0.32, 0.34], bow: [0.3, 0.08, 0.62], horse: [0.14, 0.18, 0.68],
  gym: [0.4, 0.14, 0.46], judo: [0.34, 0.24, 0.42], tri: [0.12, 0.68, 0.2], climb: [0.46, 0.2, 0.34], foot: [0.3, 0.35, 0.35],
};
const EVENT: Record<string, Three> = {
  longjump: [0.32, 0.3, 0.38], longw: [0.32, 0.3, 0.38], highw: [0.34, 0.2, 0.46], polew: [0.34, 0.22, 0.44], '400m': [0.28, 0.54, 0.18], marathon: [0.05, 0.77, 0.18], marathonw: [0.05, 0.77, 0.18],
  sw1200: [0.14, 0.6, 0.26], sw1500: [0.14, 0.6, 0.26], sw400w: [0.18, 0.54, 0.28], rings: [0.56, 0.1, 0.34], pistol: [0.1, 0.1, 0.8], dressage: [0.08, 0.14, 0.78], javw: [0.4, 0.14, 0.46],
};
export const mixOf = (e: EventDef): Three => EVENT[e.id] ?? FAM[e.fam] ?? [0.33, 0.34, 0.33];

/** What the second kind of session is called in each sport. */
export const VENUE_WORK: Record<SportId, string> = {
  athletics: 'Track', swimming: 'Pool', weightlifting: 'Conditioning', wrestling: 'Mat', fencing: 'Piste', tennis: 'Court', shooting: 'Conditioning', gymnastics: 'Conditioning', cycling: 'Road', rowing: 'Lake', boxing: 'Ring',
  archery: 'Conditioning', football: 'Pitch', equestrian: 'Riding', judo: 'Mat', triathlon: 'Endurance', climbing: 'Wall',
};
export const LIKES = ['the gym', 'hard running', 'technical drills', 'free afternoons', 'competing'] as const;
export const likeText = (n: number, s: SportId) => (n === 1 && s !== 'athletics' ? `${VENUE_WORK[s].toLowerCase()} work` : LIKES[n]);
export const SPECIALTY = ['Strength specialist', 'Fitness specialist', 'Technique specialist'] as const;

/** Spread a number of half-days over the three kinds of work, by weight. */
export function spread(total: number, w: Three): Three {
  const sum = w[0] + w[1] + w[2] || 1, raw = w.map((x) => Math.min(7, (x / sum) * total)), out = raw.map(Math.floor) as Three;
  while (out[0] + out[1] + out[2] < total) { let k = 0; for (let i = 1; i < 3; i++) if (raw[i] - out[i] > raw[k] - out[k]) k = i; if (out[k] >= 9) break; out[k]++; }
  return out;
}
export const standardWeek = (e: EventDef): Three => spread(9, mixOf(e));
export const homeName = (s: SportId) => SPORTS[s].home;
