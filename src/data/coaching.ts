import type { EventDef } from './sports';

/** What a coach can be good at, and how much of each an event asks for. */
export type Craft = [number, number, number, number, number, number, number, number];
export const CRAFT = ['Speed', 'Strength', 'Stamina', 'Agility', 'Technique', 'Precision', 'Tactics', 'Mindset'] as const;
export const CRAFT_COLOR = ['#c9482b', '#8a3b34', '#2c6fb0', '#c0569a', '#c88d12', '#3f7f5f', '#4b5a68', '#5d4a8a'] as const;
export const CRAFT_DOES = ['Sprints, short swims, track cycling', 'Lifts, throws, rowing, rings', 'Distance, road, triathlon', 'Gymnastics, climbing, judo, high jump', 'Jumps, throws, swimming', 'Shooting, archery, fencing', 'Reads opponents and helps on the day', 'Calmer athletes at the Games'] as const;
export const TACTICS = 6, MIND = 7;
/** Percentages: speed, strength, stamina, agility, technique, precision, tactics, mindset. */
const FAM: Record<string, Craft> = {
  sprint: [55, 20, 0, 5, 20, 0, 0, 0],
  distance: [15, 0, 60, 0, 0, 0, 20, 5],
  throw: [5, 50, 0, 10, 35, 0, 0, 0],
  swim: [40, 10, 20, 0, 30, 0, 0, 0],
  lift: [5, 60, 0, 0, 25, 0, 0, 10],
  wrest: [0, 35, 10, 30, 10, 0, 15, 0],
  fence: [20, 0, 0, 10, 0, 30, 30, 10],
  tennis: [10, 0, 20, 20, 10, 20, 20, 0],
  shoot: [0, 0, 0, 0, 5, 60, 0, 35],
  row: [0, 35, 40, 0, 25, 0, 0, 0],
  bike: [0, 10, 55, 0, 0, 0, 30, 5],
  track: [55, 25, 0, 0, 5, 0, 15, 0],
  box: [20, 15, 20, 15, 0, 0, 25, 5],
  bow: [0, 10, 0, 0, 10, 60, 0, 20],
  horse: [0, 0, 0, 20, 25, 20, 0, 35],
  gym: [0, 20, 0, 45, 25, 0, 0, 10],
  judo: [0, 25, 10, 35, 10, 0, 20, 0],
  tri: [0, 0, 70, 0, 15, 0, 15, 0],
  climb: [0, 35, 0, 45, 0, 0, 15, 5],
  foot: [15, 0, 20, 15, 10, 0, 40, 0],
};
const EVENT: Record<string, Craft> = {
  '400m': [45, 10, 35, 0, 10, 0, 0, 0],
  marathon: [0, 0, 70, 0, 0, 0, 20, 10],
  longjump: [45, 15, 0, 10, 30, 0, 0, 0],
  highw: [10, 15, 0, 40, 35, 0, 0, 0],
  polew: [20, 15, 0, 35, 30, 0, 0, 0],
  javw: [10, 30, 0, 15, 45, 0, 0, 0],
  sw1200: [0, 0, 65, 0, 25, 0, 10, 0],
  sw400w: [15, 0, 55, 0, 30, 0, 0, 0],
  fly: [20, 15, 30, 0, 35, 0, 0, 0],
  rings: [0, 50, 0, 25, 15, 0, 0, 10],
  dressage: [0, 0, 0, 10, 40, 30, 0, 20],
  marathonw: [0, 0, 70, 0, 0, 0, 20, 10],
  longw: [45, 15, 0, 10, 30, 0, 0, 0],
  sw1500: [0, 0, 65, 0, 25, 0, 10, 0],
};
export const craftOf = (e: EventDef): Craft => EVENT[e.id] ?? FAM[e.fam];
/** The one or two things that matter most in an event, for a short label. */
export const asksFor = (e: EventDef): number[] => craftOf(e).map((v, i) => [v, i] as const).sort((a, b) => b[0] - a[0]).filter(([v], n) => n === 0 || (n === 1 && v >= 25)).map((x) => x[1]);
/** How good this coach is for this event, in stars from 0 to 5. */
export const fitOf = (sk: Craft, e: EventDef): number => craftOf(e).reduce((n, w, i) => n + (w / 100) * sk[i], 0);
/** What a coach adds to every month of training, in percent, compared with having nobody. */
export const teachesBy = (v: number) => Math.round(((v * 0.165) / 0.68) * 100);
export const fitWord = (v: number) => (v >= 4 ? 'Perfect match' : v >= 3 ? 'Good match' : v >= 2 ? 'Fair match' : 'Poor match');
export const bestCraft = (sk: Craft) => sk.indexOf(Math.max(...sk));
export const coachTitle = (sk: Craft) => `${CRAFT[bestCraft(sk)]} coach`;
