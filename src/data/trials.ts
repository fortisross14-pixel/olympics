import type { SportId } from './sports';
/** Ways to find athletes. The player decides when to hold them, and for which event. */
export type TrialId = 'open' | 'sport' | 'school' | 'trip' | 'national' | 'gate';
export interface TrialDef { id: TrialId; name: string; does: string; months: number; cost: number; n: number; /** share who live nearby */ near: number; /** extra talent */ lift: number; needs?: 'scouts' | 'dorm'; /** one event chosen by the player */ one?: boolean; young?: boolean }
export const TRIALS: Record<TrialId, TrialDef> = {
  open: { id: 'open', name: 'Local trials', does: 'One event. People from the neighbourhood, few need a bed.', months: 1, cost: 10, n: 5, near: 0.85, lift: -0.8, one: true },
  national: { id: 'national', name: 'National trials', does: 'One event. More people and better ones, from all over the country.', months: 2, cost: 45, n: 7, near: 0.12, lift: 3, needs: 'dorm', one: true },
  school: { id: 'school', name: 'School tour', does: 'All your sports, ages 14 to 16. Years of work, high ceilings, hard to judge.', months: 2, cost: 24, n: 5, near: 0.45, lift: 2.4, young: true },
  trip: { id: 'trip', name: 'Scouting trip', does: 'Your scouts search one region. Few names, all worth a look.', months: 3, cost: 42, n: 3, near: 0, lift: 3.6, needs: 'scouts' },
  sport: { id: 'sport', name: 'Coach’s choice', does: '', months: 0, cost: 0, n: 5, near: 0.4, lift: 1 },
  gate: { id: 'gate', name: 'A knock at the gate', does: '', months: 0, cost: 0, n: 1, near: 0.4, lift: 3 },
};
export const TRIAL_LIST = [TRIALS.open, TRIALS.national, TRIALS.school, TRIALS.trip];
/** What a trial is looking for. */
export interface Aim { sport?: SportId; region?: RegionId; ev?: string }
export type RegionId = 'coast' | 'hills' | 'farms' | 'cities';
export const REGIONS: Record<RegionId, { name: string; does: string; fams: string[] }> = {
  coast: { name: 'The coast', does: 'Swimmers and rowers', fams: ['swim', 'row', 'tri'] },
  hills: { name: 'The hills', does: 'Distance runners, cyclists, climbers', fams: ['distance', 'bike', 'climb', 'tri'] },
  farms: { name: 'The farmland', does: 'Lifters, wrestlers, throwers, riders, marksmen', fams: ['lift', 'wrest', 'throw', 'horse', 'shoot', 'bow'] },
  cities: { name: 'The cities', does: 'Sprinters, fencers, boxers, tennis players, gymnasts', fams: ['sprint', 'fence', 'box', 'tennis', 'gym', 'judo', 'track'] },
};
export interface TrialRun extends Aim { k: TrialId; from: number; due: number }
