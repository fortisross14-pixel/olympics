import { country } from './countries';
import type { EventDef, SportId } from './sports';

/** What a nation is naturally good at. The player shares out points when the game starts. */
export type GiftId = 'track' | 'field' | 'water' | 'strength' | 'combat' | 'aim' | 'ball' | 'road' | 'grace';
export type Gifts = Record<GiftId, number>;
export const GIFTS: Array<{ id: GiftId; name: string; does: string; sports: SportId[]; color: string }> = [
  { id: 'track', name: 'Track', does: 'Sprints to marathon', sports: ['athletics'], color: '#c4452a' },
  { id: 'field', name: 'Field', does: 'Jumps and throws', sports: ['athletics'], color: '#d08a1e' },
  { id: 'water', name: 'Swimming', does: 'Pool, later triathlon', sports: ['swimming', 'triathlon'], color: '#2c8fc4' },
  { id: 'strength', name: 'Strength', does: 'Weightlifting', sports: ['weightlifting'], color: '#6b4d8f' },
  { id: 'combat', name: 'Combat', does: 'Wrestling, fencing, later boxing and judo', sports: ['wrestling', 'fencing', 'boxing', 'judo'], color: '#8a3b34' },
  { id: 'aim', name: 'Precision', does: 'Shooting, later archery', sports: ['shooting', 'archery'], color: '#5b7a3a' },
  { id: 'ball', name: 'Ball games', does: 'Tennis, later football', sports: ['tennis', 'football'], color: '#4f9a4a' },
  { id: 'road', name: 'Boats and bikes', does: 'Rowing and cycling, from 1900', sports: ['rowing', 'cycling'], color: '#2f7f86' },
  { id: 'grace', name: 'Balance', does: 'Gymnastics and riding from 1912, climbing', sports: ['gymnastics', 'equestrian', 'climbing'], color: '#b0567f' },
];
export const GIFT_MAX = 5;
/** Every country has its own specialization, and some points for the player to add. Harder countries get less of both. */
const FIXED = [0, 8, 6, 4], FREE = [0, 6, 5, 4], play = (nat: string) => country(nat).play ?? 2;
export const giftPoints = (nat: string) => FREE[play(nat)];
export const giftOf = (e: Pick<EventDef, 'sport' | 'fam' | 'kind'>): GiftId => (e.sport === 'athletics' ? (e.kind === 'race' ? 'track' : 'field') : GIFTS.find((q) => q.sports.includes(e.sport))!.id);
function along(nat: string, n: number): Gifts {
  const love = country(nat).love, out = Object.fromEntries(GIFTS.map((q) => [q.id, 0])) as Gifts, w = GIFTS.map((q) => Math.max(...q.sports.map((s) => love[s] ?? 0)) ** 1.5);
  for (let i = n; i > 0; i--) { let k = 0, best = -1; GIFTS.forEach((q, j) => { const v = out[q.id] >= GIFT_MAX - 1 ? -1 : w[j] / (out[q.id] + 0.6); if (v > best) { best = v; k = j; } }); out[GIFTS[k].id]++; }
  return out;
}
/** What the country is known for: fixed. */
export const giftBase = (nat: string): Gifts => along(nat, FIXED[play(nat)]);
/** The same with the free points spent along tradition, for anyone who does not choose. */
export const giftsFor = (nat: string): Gifts => along(nat, FIXED[play(nat)] + FREE[play(nat)]);
/** Rating points added to everyone who turns up: none at all is a real handicap, five a golden generation. */
export const giftLift = (n: number) => [-2, -0.4, 0.9, 2.1, 3.2, 4.2][n] ?? 0;
