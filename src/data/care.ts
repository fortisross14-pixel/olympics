import type { Building, Envelope, Level } from '../sim/types';
import { BUILDINGS } from './buildings';

/** The four envelopes of the yearly budget. Each has three sizes: what it costs and what it does, next to the usual amount. */
export interface Size { cost: number; gain: number; says: string }
export interface EnvelopeDef { id: Envelope; name: string; icon: string; pays: string; size: [Size, Size, Size] }
export const ENVELOPES: EnvelopeDef[] = [
  { id: 'sport', name: 'Athletes', icon: 'squad', pays: 'Every athlete, every month', size: [{ cost: 0.7, gain: 0.92, says: 'Train 8% slower' }, { cost: 1, gain: 1, says: 'As usual' }, { cost: 1.5, gain: 1.08, says: 'Train 8% faster' }] },
  { id: 'youth', name: 'Finding talent', icon: 'trials', pays: 'Every trial', size: [{ cost: 0.65, gain: -1.4, says: 'Weaker people come' }, { cost: 1, gain: 0, says: 'As usual' }, { cost: 1.7, gain: 1.1, says: 'Better people come' }] },
  { id: 'lab', name: 'Research', icon: 'b-atom', pays: 'Every project', size: [{ cost: 0.75, gain: 1.5, says: 'Takes 50% longer' }, { cost: 1, gain: 1, says: 'As usual' }, { cost: 1.4, gain: 0.7, says: '30% quicker' }] },
  { id: 'care', name: 'Buildings', icon: 'wrench', pays: 'All buildings, every month', size: [{ cost: 0.6, gain: 2, says: 'Wear out twice as fast' }, { cost: 1, gain: 1, says: 'Need repairs now and then' }, { cost: 1.6, gain: 0, says: 'Never wear out' }] },
];
export const envelope = (id: Envelope) => ENVELOPES.find((e) => e.id === id)!;
export const sizeOfPlan = (id: Envelope, v: Level) => envelope(id).size[v];

/** How sound a building is, from 0 to 100. Above FAIR nobody notices; below it, everything inside works worse. */
export const FAIR = 70;
export const soundOf = (b: Building) => b.cond ?? 100;
export const wears = (b: Building) => b.lv > 0 && (BUILDINGS[b.b].group === 'venue' || BUILDINGS[b.b].group === 'support');
export const wornBy = (b: Building) => (wears(b) ? Math.max(0, FAIR - soundOf(b)) * 0.4 : 0);
export const stateName = (c: number) => (c >= 90 ? 'Like new' : c >= FAIR ? 'Good' : c >= 50 ? 'Worn' : c >= 30 ? 'Shabby' : 'Falling apart');

/** The five steps from a room above a shop to a name the whole world knows. */
export interface TierDef { name: string; line: string; perks: string[] }
export const TIERS: TierDef[] = [
  { name: 'Founding committee', line: 'A field, a few friends and an idea.', perks: [] },
  { name: 'Recognised club', line: 'The country knows your name.', perks: ['One more athlete in every agreement', 'State grant up 6%'] },
  { name: 'National training centre', line: 'The best in the country want to train here.', perks: ['One more building gang', 'One more sport in every agreement', 'Better people at your trials'] },
  { name: 'Elite academy', line: 'Other countries send people to look.', perks: ['One more research project at a time', 'One more coach', 'One more backer'] },
  { name: 'Olympic powerhouse', line: 'The world measures itself against you.', perks: ['Two more athletes in every agreement', 'State grant up another 6%', 'Repairs at half price'] },
];
