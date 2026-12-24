import type { Need, Role } from '../sim/types';
/** Long-term programmes: money every month, results only after years. */
export type ProgKind = 'schools' | 'clubs' | 'grants' | 'coaching' | 'open';
export const PROGRAMMES: Array<{ id: ProgKind; name: string; from: number; cost: number; months: number; does: string }> = [
  { id: 'clubs', name: 'Village clubs', from: 1893, cost: 2, months: 36, does: 'More people at trials, stronger club athletes.' },
  { id: 'schools', name: 'School sport', from: 1900, cost: 3, months: 48, does: 'Candidates with more potential.' },
  { id: 'open', name: 'Open days', from: 1893, cost: 1.5, months: 12, does: 'Fame and trust fade more slowly.' },
  { id: 'grants', name: 'Study and family grants', from: 1908, cost: 2.5, months: 12, does: 'Happier athletes who rarely leave.' },
  { id: 'coaching', name: 'Coaching school', from: 1920, cost: 3, months: 36, does: 'Better coaches to hire, and yours improve.' },
];
export const STAFF: Record<Role, { name: string; needs: string; building: 'scouts' | 'clinic' | 'hq'; lv: number; does: string; duty: string }> = {
  scout: { name: 'Chief scout', needs: 'Needs a scouting office', building: 'scouts', lv: 1, does: 'Judges potential better.', duty: 'Holds a trial for your weakest event every spring' },
  medic: { name: 'Team doctor', needs: 'Needs a clinic', building: 'clinic', lv: 1, does: 'Fewer injuries.', duty: 'Rests anyone who is exhausted' },
  manager: { name: 'Programme director', needs: 'Needs a level 2 headquarters', building: 'hq', lv: 2, does: 'One more backer, better terms.', duty: 'Accepts the best offer each January' },
};
const EARLY = ['Baron Lindqvist', 'Madame Orlova', 'Holm & Sons Mill', 'The Harbour Company', 'Dr Pemberley', 'Castellane Vineyards', 'The Tramway Society', 'Countess Varga'], MID = ['Northgate Bank', 'Meridian Watches', 'Alder Radio', 'Solenne Soap', 'Falke Bicycles', 'Orbis Insurance', 'Tiller Tractors', 'Marlow Biscuits'], LATE = ['Velo Nine', 'Kestrel Shoes', 'Lumen Telecom', 'Astra Air', 'Quill Software', 'Borealis Energy', 'Pico Phones', 'Harvest Foods'];
export const backers = (y: number) => (y < 1920 ? EARLY : y < 1972 ? MID : LATE);
export const needText = (n: Need): string => ({ abroad: `Compete abroad ${n.n === 1 ? 'once' : n.n === 2 ? 'twice' : `${n.n} times`} a year`, medal: `Win ${n.n === 1 ? 'a medal' : `${n.n} medals`} at the next Games`, young: `Keep ${n.n} athletes under 21`, title: `Win ${n.n === 1 ? 'a national title' : `${n.n} national titles`} a year`, host: 'Host the nationals every year' })[n.k];
/** What running this institution is like from country to country: money, crowds and people who play sport. */
export const WAYS: Record<string, { money: number; crowd: number; people: number; note: string }> = {
  USA: { money: 1.08, crowd: 1, people: 1.1, note: 'College sport feeds you people' }, GBR: { money: 1.05, crowd: 1.1, people: 1, note: 'Old clubs, full stands' }, FRA: { money: 1.06, crowd: 1, people: 1, note: 'A generous state' }, GER: { money: 1, crowd: 1, people: 1.12, note: 'A club in every town' },
  GRE: { money: 0.95, crowd: 1.3, people: 0.95, note: 'Crowds pay, the state cannot' }, HUN: { money: 1.05, crowd: 1.05, people: 0.95, note: 'Small, proud, well funded' }, SWE: { money: 1.05, crowd: 0.95, people: 1.05, note: 'Everyone does gymnastics' }, FIN: { money: 0.95, crowd: 1.1, people: 1.05, note: 'Little money, loyal crowds' },
  ITA: { money: 1, crowd: 1.15, people: 1, note: 'Champions sell newspapers' }, ESP: { money: 0.95, crowd: 1.2, people: 0.95, note: 'Crowds first, structures later' }, NED: { money: 1.08, crowd: 1, people: 1, note: 'Rich towns, short distances' }, POL: { money: 0.96, crowd: 1.05, people: 1.08, note: 'Army and factory clubs' },
  RUS: { money: 1.12, crowd: 0.85, people: 1.08, note: 'The state pays, crowds do not' }, CAN: { money: 1.05, crowd: 0.95, people: 0.98, note: 'Wealth and long distances' }, AUS: { money: 1, crowd: 1.1, people: 1.05, note: 'Everybody plays, travel is far' }, JPN: { money: 1.05, crowd: 1, people: 1.02, note: 'School clubs and patience' },
  CHN: { money: 1.05, crowd: 0.85, people: 1.2, note: 'Endless talent to look through' }, KOR: { money: 1.04, crowd: 0.95, people: 1, note: 'Few sports, done properly' }, IND: { money: 0.92, crowd: 1.05, people: 1.2, note: 'Endless people, little money' }, KEN: { money: 0.88, crowd: 1, people: 1.15, note: 'Runners everywhere, no budget' },
  JAM: { money: 0.88, crowd: 1.25, people: 1.05, note: 'School races fill the stadium' }, CUB: { money: 1.02, crowd: 1, people: 1.05, note: 'Boxing halls and big plans' }, BRA: { money: 0.95, crowd: 1.25, people: 1.05, note: 'Loud crowds, thin budgets' }, ARG: { money: 0.95, crowd: 1.2, people: 1, note: 'Clubs with their own fans' },
};
export const waysOf = (nat: string) => WAYS[nat] ?? { money: 1, crowd: 1, people: 1, note: '' };
