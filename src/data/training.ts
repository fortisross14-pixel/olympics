import { SPORTS, type EventDef, type SportId } from './sports';

/** Three trainable abilities. Every event asks for a different mix, and every body has its own three ceilings. */
export type Three = [number, number, number];
export const ABILITY = ['Strength', 'Stamina', 'Technique'] as const;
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

/** What an athlete works on, month after month, until you change it. */
export type BlockId = 'all' | 'str' | 'fit' | 'tech' | 'race' | 'rest';
export interface BlockDef { id: BlockId; name: string; does: string; /** which ability it is about */ on: -1 | 0 | 1 | 2; color: string }
export const BLOCKS: BlockDef[] = [
  { id: 'all', name: 'All-round', does: 'A bit of everything the event needs. Never wears off.', on: -1, color: '#5a7d3c' },
  { id: 'str', name: 'Strength', does: 'Best for the first four months.', on: 0, color: ABILITY_COLOR[0] },
  { id: 'fit', name: 'Stamina', does: 'Best for the first four months.', on: 1, color: ABILITY_COLOR[1] },
  { id: 'tech', name: 'Technique', does: 'Best for the first four months.', on: 2, color: ABILITY_COLOR[2] },
  { id: 'race', name: 'Racing', does: 'Competes often. Form and nerve rise, little is learnt.', on: -1, color: '#c9482b' },
  { id: 'rest', name: 'Rest', does: 'Tiredness goes, and so does form.', on: -1, color: '#8a9aa6' },
];
export const blockOf = (id: BlockId): BlockDef => BLOCKS.find((b) => b.id === id)!;
/** How hard each month is. The same four levels for everybody; what a body can take is not the same. */
export const LOADS = ['', 'Light', 'Normal', 'Hard', 'Extreme'] as const;

/** What the venue work is called in each sport. */
export const VENUE_WORK: Record<SportId, string> = {
  athletics: 'Track', swimming: 'Pool', weightlifting: 'Conditioning', wrestling: 'Mat', fencing: 'Piste', tennis: 'Court', shooting: 'Conditioning', gymnastics: 'Conditioning', cycling: 'Road', rowing: 'Lake', boxing: 'Ring',
  archery: 'Conditioning', football: 'Pitch', equestrian: 'Riding', judo: 'Mat', triathlon: 'Endurance', climbing: 'Wall',
};
export const LIKES = ['strength work', 'stamina work', 'technique', 'an easy life', 'competing'] as const;
export const SPECIALTY = ['Strength specialist', 'Stamina specialist', 'Technique specialist'] as const;
export const homeName = (s: SportId) => SPORTS[s].home;
