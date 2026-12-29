import { QUICK } from './scenarios';
import type { BuildingId, SportId } from './sports';

/** Challenges: a country, a starting campus and people, a deadline, and three grades to earn. Everybody in them is invented. */
export type Grade = 1 | 2 | 3;
export type Ask =
  | { k: 'medals'; n: number; sports?: SportId[]; evs?: string[]; gold?: boolean; sex?: 'M' | 'W'; /** winners no older, or older, than this */ young?: number; old?: number; /** at these Games only */ at?: number }
  /** medals at this many different Games */
  | { k: 'games'; n: number }
  /** medals in this many different sports */
  | { k: 'spread'; n: number; at?: number; gold?: boolean; sports?: SportId[] }
  /** medals won by one and the same person */
  | { k: 'same'; n: number; gold?: boolean; sports?: SportId[] }
  /** above this country in the medal table, this many times */
  | { k: 'ahead'; nat: string; n: number }
  /** medals won by men and by women */
  | { k: 'both'; evs?: string[] }
  /** this high in the medal table, this many times */
  | { k: 'table'; top: number; n: number }
  /** more medals at the last Games than at the first */
  | { k: 'more' }
  /** newcomers of 18 or younger */
  | { k: 'juniors'; n: number }
  /** research finished since the start */
  | { k: 'finds'; n: number }
  /** different venues that are up to date */
  | { k: 'fresh'; n: number }
  /** coins a month that do not come from the state */
  | { k: 'income'; n: number }
  | { k: 'cash'; n: number }
  | { k: 'noloan' }
  | { k: 'events'; n: number }
  | { k: 'grown'; n: number };
export interface Target { grade: Grade; ask: Ask; text: string }
/** Levels are rating points from what wins gold at the first Games of the challenge. */
export interface Hand { ev: string; age: number; now: number; top: number; far?: boolean; /** waits at the gate until there is a venue */ waits?: boolean; /** months until fit again */ hurt?: number }
export interface Scene {
  id: string; name: string; nat: string; /** first of January of this year */ from: number; /** the Games that decide it */ last: number;
  story: string; learn: string; money: number; trust: number; fame: number;
  /** a building, where it stands, and its level */ put: Array<[BuildingId, number, number, number?]>; crew: Hand[]; coach: Array<{ ev: string; q: number; age?: number }>;
  /** buildings whose spot does not matter */ more?: Array<[BuildingId, number]>; /** how much ground there is, 0 to 3 */ land?: number;
  /** other people on campus: how many in each sport, and how good */ fill?: { per: number; lift: number };
  /** years behind the world in research; later challenges only */ behind?: number;
  /** the committee never pays for more people than this, nor for more sports than `max` */ most?: number; /** how much stronger the rest of the world is, in rating points */ foes?: number; /** travel costs this many times more */ travel?: number; /** the state grant shrinks or grows: year and share */ state?: Array<[number, number]>;
  /** how hard it is, for the list */ step: 1 | 2 | 3; /** a short scenario: fixed limits, no agreements and no committee meetings */ quick?: boolean; /** which shelf of the campaign; long stories have none */ kind?: 'real' | 'dream'; /** coaches allowed, if not the usual number */ desks?: number; /** the player chooses the country and starts from an empty field */ any?: boolean;
  /** the agreement; leave the sports out to let the player choose */ places: number; max: number; sports?: SportId[];
  /** a backer from day one, coins a month until the first Games */ patron?: number;
  goals: Target[]; tip: string;
}
const LONG: Scene[] = [
  { id: 'first-medal', name: 'The First Medal', step: 1, nat: 'GRE', from: 1893, last: 1896, money: 190, trust: 55, fame: 8, places: 5, max: 2, sports: ['weightlifting', 'wrestling'],
    story: 'The Games are coming home to Athens. You have a strength hall, a coach and three promising people.', learn: 'Train, choose one big investment, pay for the trip',
    put: [['hq', 13, 11], ['gym', 8, 11]], crew: [{ ev: 'wltwo', age: 21, now: -10, top: 1 }, { ev: 'wlone', age: 18, now: -14, top: 2 }, { ev: 'wrest', age: 23, now: -9, top: -1 }], coach: [{ ev: 'wltwo', q: 2 }],
    goals: [{ grade: 1, ask: { k: 'medals', n: 1, sports: ['weightlifting', 'wrestling'] }, text: 'Win a medal in weightlifting or wrestling' }, { grade: 2, ask: { k: 'events', n: 3 }, text: 'Compete in all three of your events' }, { grade: 3, ask: { k: 'medals', n: 1, gold: true }, text: 'Win a gold medal' }],
    tip: 'A bigger hall, a residence or a canteen: you can afford one of them early. Pick the one your three people need.' },
  { id: 'against-odds', name: 'Against the Odds', step: 1, nat: 'ESP', from: 1893, last: 1896, money: 300, trust: 45, fame: 4, places: 4, max: 2, patron: 3,
    story: 'Little money and no tradition. One good tennis player would join tomorrow, if only you had a court.', learn: 'Choose your sports, scout well, do not overbuild',
    put: [['hq', 13, 11], ['gym', 8, 11]], crew: [{ ev: 'tennis', age: 22, now: -7, top: 2, waits: true }], coach: [],
    goals: [{ grade: 1, ask: { k: 'medals', n: 1 }, text: 'Win any medal' }, { grade: 2, ask: { k: 'events', n: 2 }, text: 'Compete in two different events' }, { grade: 3, ask: { k: 'cash', n: 80 }, text: 'Have 80 coins left after the Games' }],
    tip: 'Courts cost less than a track. A second sport in the strength hall costs nothing to open.' },
  { id: 'nation-of-swords', name: 'A Nation of Swords', step: 1, nat: 'HUN', from: 1897, last: 1908, money: 150, trust: 55, fame: 12, places: 5, max: 2, sports: ['fencing'],
    story: 'Your best fencer is 33 and nobody stands behind them. Three Games to build something that lasts.', learn: 'Specialize, and raise the next champion in time',
    put: [['hq', 13, 11], ['gym', 8, 11], ['combat', 4, 11]], crew: [{ ev: 'foil', age: 33, now: -6, top: -4 }, { ev: 'foil', age: 19, now: -19, top: -8 }], coach: [{ ev: 'foil', q: 2 }],
    goals: [{ grade: 1, ask: { k: 'medals', n: 3, sports: ['fencing'] }, text: 'Win three fencing medals by 1908' }, { grade: 2, ask: { k: 'medals', n: 1, sports: ['fencing'], gold: true }, text: 'One of them gold' }, { grade: 3, ask: { k: 'grown', n: 1 }, text: 'Someone who joined at 18 or younger wins a medal' }],
    tip: 'Hold trials for schools early. A fencer of 16 today is at their best in 1908.' },
  { id: 'across-the-ocean', foes: 2, most: 6, name: 'Across the Ocean', step: 2, nat: 'AUS', from: 1901, last: 1908, money: 120, trust: 55, fame: 8, places: 5, max: 2, travel: 2.5, sports: ['swimming'],
    story: 'Your swimmers are good enough. But every Games is five weeks away by ship, and the tickets cost double.', learn: 'Save for every trip, and send only who is ready',
    put: [['hq', 13, 11], ['gym', 8, 11], ['pool', 8, 7]], crew: [{ ev: 'sw100', age: 19, now: -9, top: 3 }, { ev: 'sw100', age: 17, now: -17, top: 1 }, { ev: 'sw1200', age: 21, now: -8, top: 1 }], coach: [{ ev: 'sw100', q: 2 }],
    goals: [{ grade: 1, ask: { k: 'medals', n: 5 }, text: 'Win five medals by 1908' }, { grade: 2, ask: { k: 'cash', n: 150 }, text: 'Have 150 coins left after the last trip' }, { grade: 3, ask: { k: 'medals', n: 2, gold: true }, text: 'Win two gold medals' }],
    tip: 'Keep the money for the ship aside a year before, on the Money page. Then nothing else can spend it.' },
  { id: 'rebuild', foes: 3, most: 13, name: 'Rebuild the Institution', step: 2, nat: 'POL', from: 1949, last: 1956, money: 400, trust: 50, fame: 14, places: 11, max: 4, sports: ['athletics', 'boxing', 'weightlifting'], land: 1, behind: 12,
    story: 'The war is over. The halls are thirty years old, your champion is hurt, and two young people have no idea how good they are.', learn: 'Repair or replace, and in which order',
    put: [['hq', 16, 15, 1], ['track', 8, 9, 1], ['combat', 16, 10, 1], ['gym', 5, 10, 2], ['dorm', 21, 11, 1]], crew: [{ ev: 'boxhw', age: 28, now: -7, top: -2, hurt: 5 }, { ev: '100mw', age: 18, now: -17, top: 3 }, { ev: 'boxhw', age: 18, now: -18, top: 3 }, { ev: 'longw', age: 21, now: -14, top: -1 }, { ev: 'wltwo', age: 23, now: -13, top: -2 }], coach: [{ ev: 'boxhw', q: 2 }, { ev: '100mw', q: 2 }],
    goals: [{ grade: 1, ask: { k: 'medals', n: 4 }, text: 'Win four medals by 1956' }, { grade: 2, ask: { k: 'fresh', n: 1 }, text: 'Rebuild one venue to the 1956 standard' }, { grade: 3, ask: { k: 'spread', n: 3 }, text: 'Win medals in three different sports' }],
    tip: 'An old hall slows everybody in it down. Start with the one your best people use.' },
  { id: 'talent-factory', foes: 5.2, most: 19, name: 'The Talent Factory', step: 2, nat: 'JPN', from: 1957, last: 1964, money: 330, trust: 58, fame: 26, places: 16, max: 5, sports: ['gymnastics', 'swimming', 'wrestling'], land: 1, behind: 6,
    story: 'Good halls, good coaches, and hardly anybody under twenty. In seven years the Games come to Tokyo.', learn: 'Find them young, and give them time',
    put: [['hq', 16, 15, 2], ['pool', 9, 10, 3], ['gymhall', 16, 11, 3], ['gym', 5, 11, 3], ['dorm', 21, 12, 2]], more: [['canteen', 2], ['study', 1]], crew: [{ ev: 'gymm', age: 27, now: -6, top: -2 }, { ev: 'gymw', age: 24, now: -9, top: -3 }, { ev: 'sw1500', age: 23, now: -9, top: -2 }, { ev: 'wrest', age: 29, now: -7, top: -4 }], coach: [{ ev: 'gymm', q: 3, age: 64 }, { ev: 'sw1500', q: 3, age: 63 }, { ev: 'wrest', q: 2, age: 61 }],
    goals: [{ grade: 1, ask: { k: 'medals', n: 9 }, text: 'Win nine medals by 1964' }, { grade: 2, ask: { k: 'juniors', n: 12 }, text: 'Take in twelve people of 18 or younger' }, { grade: 3, ask: { k: 'grown', n: 7 }, text: 'Seven of them win a medal' }],
    tip: 'A gymnast or swimmer of 15 today is at their best in Tokyo. School trials now, not in 1962.' },
  { id: 'small-island', foes: 6.2, most: 9, name: 'Small Island, Big Dreams', step: 2, nat: 'JAM', from: 2001, last: 2008, money: 130, trust: 55, fame: 20, places: 9, max: 2, sports: ['athletics'], land: 0, behind: 10,
    story: 'Everybody here can run. There is one old track, one house with a few beds, and almost no money.', learn: 'Do one thing better than anybody else',
    put: [['hq', 13, 11, 2], ['track', 4, 6, 3], ['gym', 11, 7, 2], ['dorm', 15, 7, 2]], crew: [{ ev: '100m', age: 19, now: -12, top: 2 }, { ev: '100mw', age: 20, now: -11, top: 2 }, { ev: '100m', age: 16, now: -22, top: 4 }, { ev: '400m', age: 23, now: -10, top: 0 }], coach: [{ ev: '100m', q: 3 }],
    goals: [{ grade: 1, ask: { k: 'medals', n: 2, evs: ['100m', '100mw', '400m'] }, text: 'Win two medals in the 100 and 400 metres' }, { grade: 2, ask: { k: 'both', evs: ['100m', '100mw', '400m'] }, text: 'One by a man and one by a woman' }, { grade: 3, ask: { k: 'medals', n: 1, evs: ['100m', '100mw', '400m'], gold: true }, text: 'One of them gold' }],
    tip: 'A sprint straight beside the track helps all of your people at once.' },
  { id: 'science-race', foes: 5.2, most: 17, name: 'The Science Race', step: 3, nat: 'FRA', from: 1969, last: 1976, money: 280, trust: 52, fame: 28, places: 15, max: 4, sports: ['fencing', 'cycling', 'swimming'], land: 2, behind: 16,
    story: 'Other countries now bring doctors and laboratories. You bring good people and a stopwatch.', learn: 'Which discovery pays for itself in time',
    put: [['hq', 20, 20, 2], ['combat', 17, 13, 3], ['velodrome', 10, 13, 3], ['pool', 23, 14, 2], ['gym', 7, 14, 3], ['dorm', 28, 14, 3], ['study', 24, 20, 1]], more: [['canteen', 2]], crew: [{ ev: 'foil', age: 24, now: -9, top: 0 }, { ev: 'foilw', age: 20, now: -14, top: 2 }, { ev: 'road', age: 22, now: -11, top: 1 }, { ev: 'road', age: 18, now: -20, top: 2 }, { ev: 'sw100', age: 18, now: -15, top: 1 }], coach: [{ ev: 'foil', q: 3 }, { ev: 'road', q: 3 }, { ev: 'sw100', q: 2 }],
    goals: [{ grade: 1, ask: { k: 'medals', n: 9 }, text: 'Win nine medals by 1976' }, { grade: 2, ask: { k: 'finds', n: 4 }, text: 'Finish four research projects' }, { grade: 3, ask: { k: 'spread', n: 4 }, text: 'Win medals in four different sports' }],
    tip: 'Ideas others already use are cheap and quick. A laboratory lets you study two at once.' },
  { id: 'commercial', foes: 2.6, most: 25, name: 'The Commercial Revolution', step: 3, nat: 'GBR', from: 1977, last: 1988, money: 300, trust: 55, fame: 40, places: 22, max: 6, sports: ['rowing', 'cycling', 'athletics', 'boxing', 'swimming'], land: 2, behind: 6, fill: { per: 2, lift: 1.5 }, state: [[1977, 1], [1980, 0.8], [1988, 0.35]],
    story: 'The halls are among the best in the world. But the state will pay less every year, down to a third.', learn: 'Earn your own money before you need it',
    put: [['hq', 20, 20, 3], ['track', 8, 8, 3], ['boathouse', -1, -1, 3], ['combat', 18, 13, 3], ['velodrome', 10, 14, 3], ['pool', 23, 13, 3], ['gym', 6, 14, 3], ['dorm', 28, 13, 3], ['dorm', 31, 13, 3]], more: [['canteen', 3], ['clinic', 2], ['study', 2]], crew: [{ ev: '1500m', age: 22, now: -7, top: 2 }, { ev: 'boxhw', age: 21, now: -10, top: 1 }], coach: [{ ev: 'road', q: 3 }, { ev: '1500m', q: 3 }, { ev: 'sculls', q: 3 }, { ev: 'boxhw', q: 2 }],
    goals: [{ grade: 1, ask: { k: 'medals', n: 23 }, text: 'Win 23 medals by 1988' }, { grade: 2, ask: { k: 'income', n: 120 }, text: 'Earn 120 coins a month without the state' }, { grade: 3, ask: { k: 'more' }, text: 'Win more medals in 1988 than in 1980' }],
    tip: 'Backers want results, a press office wants fame. Television pays from the 1980s, if you have done the research.' },
  { id: 'barcelona', foes: 1.5, most: 26, name: 'Road to Barcelona', step: 3, nat: 'ESP', from: 1985, last: 1992, money: 750, trust: 60, fame: 24, places: 22, max: 7, sports: ['athletics', 'judo', 'cycling', 'tennis'], land: 2, behind: 8,
    story: 'The Games are coming home, the state has opened its purse, and your campus is not ready. Neither are the athletes.', learn: 'Turn money into medals before the date arrives',
    put: [['hq', 20, 20, 2], ['track', 8, 9, 3], ['gym', 6, 14, 2], ['combat', 18, 13, 2], ['dorm', 26, 14, 2]], more: [['study', 1]], crew: [{ ev: '1500m', age: 19, now: -14, top: 3 }, { ev: 'judom', age: 20, now: -16, top: 0 }, { ev: 'road', age: 20, now: -14, top: 3, waits: true }, { ev: 'tennis', age: 17, now: -20, top: 3, waits: true }, { ev: 'tennisw', age: 17, now: -18, top: 4, waits: true }], coach: [{ ev: '1500m', q: 3 }, { ev: 'judom', q: 2 }],
    goals: [{ grade: 1, ask: { k: 'medals', n: 7, at: 1992 }, text: 'Win seven medals at the home Games' }, { grade: 2, ask: { k: 'spread', n: 4, at: 1992 }, text: 'In four different sports' }, { grade: 3, ask: { k: 'cash', n: 1000 }, text: 'Have 1,000 coins left after the Games' }],
    tip: 'Money first: venues take months, and people take years. Whoever joins after 1989 comes too late.' },
  { id: 'powerhouse', foes: 8.2, most: 48, name: 'The Powerhouse', step: 3, nat: 'USA', from: 1997, last: 2008, money: 900, trust: 62, fame: 70, places: 46, max: 11, sports: ['athletics', 'swimming', 'boxing', 'tennis', 'wrestling', 'weightlifting', 'cycling', 'gymnastics'], land: 3, behind: 6, fill: { per: 4, lift: 3 },
    story: 'Eight sports, thirty athletes, and a country that only counts gold. Everybody is out to beat you.', learn: 'Hand sports to their coaches, and choose your battles',
    put: [['hq', 25, 25, 4], ['track', 12, 12, 4], ['gym', 9, 17, 4], ['pool', 19, 17, 4], ['combat', 24, 18, 4], ['velodrome', 12, 18, 3], ['gymhall', 28, 18, 4], ['tennis', 24, 13, 4], ['dorm', 32, 18, 4], ['dorm', 35, 18, 4], ['dorm', 32, 14, 3], ['canteen', 29, 14, 4]], more: [['clinic', 3], ['lab', 3], ['study', 3], ['press', 3]], crew: [{ ev: '100m', age: 23, now: -4, top: 2 }, { ev: 'sw400w', age: 18, now: -7, top: 4 }], coach: [{ ev: '100m', q: 4 }, { ev: 'sw100', q: 4 }, { ev: 'boxhw', q: 3 }, { ev: 'gymw', q: 4 }, { ev: 'wrest', q: 3 }, { ev: 'tennis', q: 3 }, { ev: 'road', q: 3 }],
    goals: [{ grade: 1, ask: { k: 'table', top: 1, n: 2 }, text: 'Finish first in the medal table twice' }, { grade: 2, ask: { k: 'spread', n: 9 }, text: 'Win medals in nine different sports' }, { grade: 3, ask: { k: 'table', top: 1, n: 3 }, text: 'Finish first at all three Games' }],
    tip: 'You cannot train everybody yourself. Give the strong sports to their coaches and look after the weak ones.' },
  { id: 'legacy', name: 'Your Legacy', step: 3, nat: 'ITA', any: true, from: 1893, last: 2024, money: 0, trust: 0, fame: 0, places: 0, max: 0,
    story: 'Your country, an empty field, and thirty Olympic Games. What will people say about you in 2024?', learn: 'One campus through every age',
    put: [], crew: [], coach: [],
    goals: [{ grade: 1, ask: { k: 'medals', n: 200 }, text: 'Win 200 Olympic medals' }, { grade: 2, ask: { k: 'spread', n: 10 }, text: 'Win medals in ten different sports' }, { grade: 3, ask: { k: 'table', top: 1, n: 10 }, text: 'Finish first in the medal table ten times' }],
    tip: 'There is no hurry. What you build before the first war still decides who wins after the second.' },
];
export const SCENES: Scene[] = [...QUICK, ...LONG];
/** The campaigns, in the order they open: one map each. Levels go from easy to hard and stand on the map as a building at their own spot [longitude, latitude]. */
export type Region = 'europe' | 'americas' | 'world';
export interface Stop { id: string; b: BuildingId; at: [number, number]; /** where its pin floats, in pixels from the building */ pin: [number, number] }
const way = (t: string): Stop[] => t.trim().split(/\s+/).map((x) => { const [id, b, x0, y0, dx = '0', dy = '-50'] = x.split(':'); return { id, b: b as BuildingId, at: [+x0, +y0], pin: [+dx, +dy] }; });
export const CAMPAIGNS: Array<{ v: Region; name: string; stops: Stop[] }> = [
  { v: 'europe', name: 'Europe', stops: way(`first-medal:gym:22:39.6 women-1924:combat:12.6:42.6 flying-finns:track:26:62.6 barcelona:pitch:1.2:41.6 the-wall:wall:8.2:46.8 poland-first:stables:19.5:52
    no-coach:hq:32.6:39.4 science-race:lab:2.6:47.4 old-hand:range:15.4:60 golden-hungary:pool:19.4:47.2 open-judo:dorm:5.6:52.4 commercial:press:-1.6:52.4`) },
  { v: 'americas', name: 'The Americas', stops: way(`boston-boys:track:-74:42.4:62:-34 jamaica-first:gym:-77.3:18.1:84:-24 no-grant:stables:-64:-33 havana-foil:hq:-79.5:22:-70:92 canada-combat:combat:-79:49.5:-20:-54 mexico-home:velodrome:-102:23
    canada-1928:pitch:-108:54 brazil-rio:pool:-46:-18 small-island:track:-77.3:18.1:168:10 island-oars:boathouse:-77.3:18.1:170:-78 heavyweight:combat:-79.5:22:-10:-60 powerhouse:stand:-108:38`) },
  { v: 'world', name: 'Rest of the world', stops: way(`barefoot:track:39.5:9.5:24:-56 schools-out:pool:147:-33 kenya-first:gym:37.8:0.6:30:44 korea-first:combat:127.6:36.6 across-the-ocean:academy:122:-27 china-gold:range:106:33
    south-return:stand:24:-30 the-double:pitch:8:9.6 talent-factory:gymhall:138.6:36.6 indias-women:dorm:78:22 kenya-pool:pool:37.8:0.6:112:-8 the-neighbours:boathouse:172:-42.6`) },
];
export const sceneOf = (id: string) => SCENES.find((s) => s.id === id);
export const campaignOf = (id: string) => CAMPAIGNS.find((c) => c.stops.some((x) => x.id === id));
