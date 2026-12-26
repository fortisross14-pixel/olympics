import type { BuildingId, SportId } from './sports';

/** Challenges: a country, a starting campus and people, a deadline, and three grades to earn. Everybody in them is invented. */
export type Grade = 1 | 2 | 3;
export type Ask =
  | { k: 'medals'; n: number; sports?: SportId[]; gold?: boolean }
  | { k: 'cash'; n: number }
  | { k: 'noloan' }
  | { k: 'events'; n: number }
  | { k: 'grown'; n: number };
export interface Target { grade: Grade; ask: Ask; text: string }
/** Levels are rating points from what wins gold at the first Games of the challenge. */
export interface Hand { ev: string; age: number; now: number; top: number; far?: boolean; /** waits at the gate until there is a venue */ waits?: boolean }
export interface Scene {
  id: string; name: string; nat: string; /** first of January of this year */ from: number; /** the Games that decide it */ last: number;
  story: string; learn: string; money: number; trust: number; fame: number;
  put: Array<[BuildingId, number, number]>; crew: Hand[]; coach: Array<{ ev: string; q: number }>;
  /** the agreement; leave the sports out to let the player choose */ places: number; max: number; sports?: SportId[];
  /** a backer from day one, coins a month until the first Games */ patron?: number;
  goals: Target[]; tip: string;
}
export const SCENES: Scene[] = [
  { id: 'first-medal', name: 'The First Medal', nat: 'GRE', from: 1893, last: 1896, money: 190, trust: 55, fame: 8, places: 5, max: 2, sports: ['weightlifting', 'wrestling'],
    story: 'The Games are coming home to Athens. You have a strength hall, a coach and three promising people.', learn: 'Train, choose one big investment, pay for the trip',
    put: [['hq', 13, 11], ['gym', 8, 11]], crew: [{ ev: 'wltwo', age: 21, now: -10, top: 1 }, { ev: 'wlone', age: 18, now: -14, top: 2 }, { ev: 'wrest', age: 23, now: -9, top: -1 }], coach: [{ ev: 'wltwo', q: 2 }],
    goals: [{ grade: 1, ask: { k: 'medals', n: 1, sports: ['weightlifting', 'wrestling'] }, text: 'Win a medal in weightlifting or wrestling' }, { grade: 2, ask: { k: 'events', n: 3 }, text: 'Compete in all three of your events' }, { grade: 3, ask: { k: 'medals', n: 1, gold: true }, text: 'Win a gold medal' }],
    tip: 'A bigger hall, a residence or a canteen: you can afford one of them early. Pick the one your three people need.' },
  { id: 'against-odds', name: 'Against the Odds', nat: 'ESP', from: 1893, last: 1896, money: 300, trust: 45, fame: 4, places: 4, max: 2, patron: 3,
    story: 'Little money and no tradition. One good tennis player would join tomorrow, if only you had a court.', learn: 'Choose your sports, scout well, do not overbuild',
    put: [['hq', 13, 11], ['gym', 8, 11]], crew: [{ ev: 'tennis', age: 22, now: -7, top: 2, waits: true }], coach: [],
    goals: [{ grade: 1, ask: { k: 'medals', n: 1 }, text: 'Win any medal' }, { grade: 2, ask: { k: 'events', n: 2 }, text: 'Compete in two different events' }, { grade: 3, ask: { k: 'cash', n: 80 }, text: 'Have 80 coins left after the Games' }],
    tip: 'Courts cost less than a track. A second sport in the strength hall costs nothing to open.' },
  { id: 'nation-of-swords', name: 'A Nation of Swords', nat: 'HUN', from: 1897, last: 1908, money: 150, trust: 55, fame: 12, places: 5, max: 2, sports: ['fencing'],
    story: 'Your best fencer is 33 and nobody stands behind them. Three Games to build something that lasts.', learn: 'Specialize, and raise the next champion in time',
    put: [['hq', 13, 11], ['gym', 8, 11], ['combat', 4, 11]], crew: [{ ev: 'foil', age: 33, now: -6, top: -4 }, { ev: 'foil', age: 19, now: -19, top: -8 }], coach: [{ ev: 'foil', q: 2 }],
    goals: [{ grade: 1, ask: { k: 'medals', n: 3, sports: ['fencing'] }, text: 'Win three fencing medals by 1908' }, { grade: 2, ask: { k: 'medals', n: 1, sports: ['fencing'], gold: true }, text: 'One of them gold' }, { grade: 3, ask: { k: 'grown', n: 1 }, text: 'Someone who joined at 18 or younger wins a medal' }],
    tip: 'Hold trials for schools early. A fencer of 16 today is at their best in 1908.' },
];
export const sceneOf = (id: string) => SCENES.find((s) => s.id === id);
export const GRADE = ['', 'Bronze', 'Silver', 'Gold'] as const;
