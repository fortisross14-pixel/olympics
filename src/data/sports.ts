/**
 * The sports, their events through history, and what makes each one different.
 * Ratings run 0–100 and are relative to the world of the day: about `goldLevel(year)` wins gold.
 */
export type SportId = 'athletics' | 'swimming' | 'weightlifting' | 'wrestling' | 'fencing' | 'tennis' | 'shooting' | 'gymnastics' | 'cycling' | 'rowing' | 'boxing' | 'archery' | 'football' | 'equestrian' | 'judo' | 'triathlon' | 'climbing';
export type Kind = 'race' | 'series' | 'sum' | 'lift' | 'duel';
export type Sex = 'M' | 'W' | 'X';

export interface EventDef {
  id: string; sport: SportId; name: string; sex: Sex; from: number; to?: number; kind: Kind;
  /** typical winning mark through the years */
  gold?: Array<[number, number]>;
  /** relative change of the mark per rating point; sign says whether bigger is better */
  k?: number; unit?: 's' | 'm' | 'kg' | 'pts' | 'time';
  /** events an athlete can double up in share a family */
  fam: string;
}
const ev = (id: string, sport: SportId, name: string, sex: Sex, from: number, kind: Kind, fam: string, unit?: EventDef['unit'], k?: number, gold?: Array<[number, number]>, to?: number): EventDef => ({ id, sport, name, sex, from, kind, fam, unit, k, gold, to });

export const EVENTS: EventDef[] = [
  // Athens 1896: twelve events, men only
  ev('100m', 'athletics', '100 metres', 'M', 1896, 'race', 'sprint', 's', -0.0021, [[1896, 11.9], [1912, 10.8], [1936, 10.32], [1968, 9.97], [1996, 9.84], [2024, 9.79]]),
  ev('1500m', 'athletics', '1,500 metres', 'M', 1896, 'race', 'distance', 'time', -0.0027, [[1896, 273], [1912, 237], [1936, 228], [1968, 215], [2024, 208]]),
  ev('longjump', 'athletics', 'Long jump', 'M', 1896, 'series', 'sprint', 'm', 0.0056, [[1896, 6.35], [1912, 7.55], [1936, 8.02], [1980, 8.5], [2024, 8.52]]),
  ev('discus', 'athletics', 'Discus throw', 'M', 1896, 'series', 'throw', 'm', 0.0085, [[1896, 29.3], [1912, 45], [1936, 50.5], [1968, 64.5], [2000, 69.3], [2024, 70]]),
  ev('sw100', 'swimming', '100 m freestyle', 'M', 1896, 'race', 'swim', 'time', -0.0034, [[1896, 82], [1912, 63.4], [1936, 57.6], [1968, 52.2], [1996, 48.7], [2024, 46.6]]),
  ev('sw1200', 'swimming', '1,200 m freestyle', 'M', 1896, 'race', 'swim', 'time', -0.0038, [[1896, 1102], [1904, 1010]], 1905),
  ev('wlone', 'weightlifting', 'One-hand lift', 'M', 1896, 'lift', 'lift', 'kg', 0.0072, [[1896, 71], [1924, 92]], 1927),
  ev('wltwo', 'weightlifting', 'Two-hand lift', 'M', 1896, 'lift', 'lift', 'kg', 0.0072, [[1896, 111], [1924, 140], [1960, 202], [1980, 240], [2004, 262], [2024, 266]]),
  ev('wrest', 'wrestling', 'Wrestling', 'M', 1896, 'duel', 'wrest'),
  ev('foil', 'fencing', 'Foil', 'M', 1896, 'duel', 'fence'),
  ev('tennis', 'tennis', 'Singles', 'M', 1896, 'duel', 'tennis'),
  ev('rifle', 'shooting', 'Rifle', 'M', 1896, 'sum', 'shoot', 'pts', 0.0042, [[1896, 252], [1912, 272], [1960, 289], [2024, 297]]),
  // 1900–1912: the programme fills out to twenty
  ev('sculls', 'rowing', 'Coxless pair', 'M', 1900, 'race', 'row', 'time', -0.0026, [[1900, 470], [1936, 434], [1980, 404], [2024, 383]]),
  ev('road', 'cycling', 'Road race', 'M', 1900, 'race', 'bike', 'time', -0.0026, [[1900, 21600], [1936, 9240], [1968, 16860], [1996, 17630], [2024, 22774]]),
  ev('boxhw', 'boxing', 'Heavyweight', 'M', 1904, 'duel', 'box'),
  ev('bowm', 'archery', 'Individual', 'M', 1904, 'sum', 'bow', 'pts', 0.0062, [[1904, 262], [1972, 318], [1996, 334], [2024, 345]]),
  ev('sw1500', 'swimming', '1,500 m freestyle', 'M', 1908, 'race', 'swim', 'time', -0.0034, [[1908, 1368], [1936, 1160], [1968, 1000], [1980, 899], [2008, 880], [2024, 871]]),
  ev('marathon', 'athletics', 'Marathon', 'M', 1908, 'race', 'distance', 'time', -0.0034, [[1908, 10400], [1936, 8960], [1968, 8420], [1988, 7830], [2024, 7586]]),
  ev('footm', 'football', 'Football', 'M', 1908, 'duel', 'foot'),
  ev('jumping', 'equestrian', 'Show jumping', 'X', 1912, 'sum', 'horse', 'pts', 0.0085, [[1912, 186], [1960, 192], [2024, 196]]),
  ev('gymm', 'gymnastics', 'All-around', 'M', 1912, 'sum', 'gym', 'pts', 0.0066, [[1912, 27.2], [1960, 28.7], [1996, 29.3], [2024, 44.2]]),
  // 1924–1936: the women arrive
  ev('sw100w', 'swimming', '100 m freestyle', 'W', 1924, 'race', 'swim', 'time', -0.0034, [[1924, 72.4], [1936, 65.9], [1968, 60], [1980, 54.8], [2024, 52.2]]),
  ev('foilw', 'fencing', 'Foil', 'W', 1924, 'duel', 'fence'),
  ev('tennisw', 'tennis', 'Singles', 'W', 1924, 'duel', 'tennis'),
  ev('100mw', 'athletics', '100 metres', 'W', 1928, 'race', 'sprint', 's', -0.0022, [[1928, 12.2], [1960, 11.2], [1988, 10.78], [2024, 10.72]]),
  ev('highw', 'athletics', 'High jump', 'W', 1928, 'series', 'sprint', 'm', 0.0045, [[1928, 1.59], [1960, 1.83], [1980, 1.97], [2024, 2.02]]),
  ev('gymw', 'gymnastics', 'All-around', 'W', 1928, 'sum', 'gym', 'pts', 0.0066, [[1928, 27], [1960, 28.8], [1996, 29.4], [2024, 44.6]]),
  ev('javw', 'athletics', 'Javelin throw', 'W', 1932, 'series', 'throw', 'm', 0.0088, [[1932, 43.7], [1960, 55.8], [1980, 68], [2024, 67.2]]),
  ev('sw400w', 'swimming', '400 m freestyle', 'W', 1932, 'race', 'swim', 'time', -0.0032, [[1932, 328], [1960, 290], [1980, 248.8], [2024, 236.5]]),
  // after the war
  ev('400m', 'athletics', '400 metres', 'M', 1948, 'race', 'sprint', 's', -0.0023, [[1948, 46.2], [1968, 44.1], [2024, 43.4]]),
  ev('longw', 'athletics', 'Long jump', 'W', 1948, 'series', 'sprint', 'm', 0.0056, [[1948, 5.75], [1980, 7.02], [2024, 7.1]]),
  ev('dressage', 'equestrian', 'Dressage', 'X', 1952, 'sum', 'horse', 'pts', 0.0085, [[1952, 168], [2024, 180]]),
  ev('pistol', 'shooting', 'Pistol', 'M', 1960, 'sum', 'shoot', 'pts', 0.0042, [[1960, 281], [2024, 291]]),
  ev('judom', 'judo', 'Open category', 'M', 1964, 'duel', 'judo'),
  ev('1500mw', 'athletics', '1,500 metres', 'W', 1972, 'race', 'distance', 'time', -0.0027, [[1972, 242], [1980, 236], [2024, 231]]),
  ev('boww', 'archery', 'Individual', 'W', 1972, 'sum', 'bow', 'pts', 0.0062, [[1972, 312], [1996, 332], [2024, 344]]),
  ev('scullsw', 'rowing', 'Coxless pair', 'W', 1976, 'race', 'row', 'time', -0.0026, [[1976, 452], [2024, 418]]),
  ev('sabre', 'fencing', 'Sabre', 'M', 1976, 'duel', 'fence'),
  // 1984–1996: open, professional, global
  ev('roadw', 'cycling', 'Road race', 'W', 1984, 'race', 'bike', 'time', -0.0026, [[1984, 7871], [2024, 14363]]),
  ev('marathonw', 'athletics', 'Marathon', 'W', 1984, 'race', 'distance', 'time', -0.0034, [[1984, 8692], [2024, 8575]]),
  ev('riflew', 'shooting', 'Rifle', 'W', 1984, 'sum', 'shoot', 'pts', 0.0042, [[1984, 288], [2024, 297]]),
  ev('fly', 'swimming', '200 m butterfly', 'M', 1984, 'race', 'swim', 'time', -0.0032, [[1984, 117], [2024, 111.3]]),
  ev('sprintm', 'cycling', 'Track sprint', 'M', 1988, 'duel', 'track'),
  ev('sprintw', 'cycling', 'Track sprint', 'W', 1988, 'duel', 'track'),
  ev('judow', 'judo', 'Open category', 'W', 1992, 'duel', 'judo'),
  ev('rings', 'gymnastics', 'Rings', 'M', 1992, 'sum', 'gym', 'pts', 0.0066, [[1992, 29.5], [2024, 45.4]]),
  ev('floor', 'gymnastics', 'Floor', 'W', 1992, 'sum', 'gym', 'pts', 0.0066, [[1992, 29.6], [2024, 43.6]]),
  ev('footw', 'football', 'Football', 'W', 1996, 'duel', 'foot'),
  ev('sabrew', 'fencing', 'Sabre', 'W', 1996, 'duel', 'fence'),
  // 2000 onwards
  ev('trim', 'triathlon', 'Triathlon', 'M', 2000, 'race', 'tri', 'time', -0.0026, [[2000, 6504], [2024, 6213]]),
  ev('triw', 'triathlon', 'Triathlon', 'W', 2000, 'race', 'tri', 'time', -0.0026, [[2000, 7240], [2024, 6895]]),
  ev('wlw', 'weightlifting', 'Two-hand lift', 'W', 2000, 'lift', 'lift', 'kg', 0.0072, [[2000, 165], [2024, 173]]),
  ev('polew', 'athletics', 'Pole vault', 'W', 2000, 'series', 'sprint', 'm', 0.0056, [[2000, 4.6], [2024, 4.92]]),
  ev('hammerw', 'athletics', 'Hammer throw', 'W', 2000, 'series', 'throw', 'm', 0.0085, [[2000, 71.2], [2024, 77]]),
  ev('wrestw', 'wrestling', 'Wrestling', 'W', 2004, 'duel', 'wrest'),
  ev('boxw', 'boxing', 'Lightweight', 'W', 2012, 'duel', 'box'),
  ev('climbm', 'climbing', 'Boulder and lead', 'M', 2020, 'sum', 'climb', 'pts', 0.0085, [[2020, 158], [2024, 165]]),
  ev('climbw', 'climbing', 'Boulder and lead', 'W', 2020, 'sum', 'climb', 'pts', 0.0085, [[2020, 160], [2024, 168]]),
];
const evById = new Map(EVENTS.map((e) => [e.id, e]));
export const eventOf = (id: string): EventDef => evById.get(id)!;
export const eventsIn = (year: number): EventDef[] => EVENTS.filter((e) => e.from <= year && (!e.to || year <= e.to));
/** Events you can train for: on the programme now or by the next Games. */
export const eventsSoon = (year: number): EventDef[] => { const g = nextGames(year); return EVENTS.filter((e) => e.from <= g && (!e.to || g <= e.to)); };
export const nextGames = (year: number): number => 1896 + Math.max(0, Math.ceil((year - 1896) / 4)) * 4;
export const sexWord = (e: EventDef): string => (e.sex === 'W' ? "women's" : e.sex === 'M' ? "men's" : 'open');
/** "Women's 100 metres"; the sex is only named once women compete. */
export function eventLabel(e: EventDef, year: number): string {
  const solo = ['wrestling', 'fencing', 'tennis', 'shooting', 'rowing', 'cycling', 'boxing', 'archery', 'gymnastics', 'judo'].includes(e.sport) && e.name !== 'Wrestling';
  const base = solo ? `${SPORTS[e.sport].name} ${e.name.toLowerCase()}` : e.name;
  if (year < 1924 || e.sex === 'X') return base;
  return `${e.sex === 'W' ? "Women's" : "Men's"} ${base.charAt(0).toLowerCase()}${base.slice(1)}`;
}

export interface Lever { id: string; label: string; hint: string; cost?: number }
export interface Tactic { id: string; label: string; hint: string; /** change to the expected rating */ mean: number; /** multiplies the luck of the day */ luck: number; /** chance to fail outright */ fail: number }

export interface SportDef {
  id: SportId; name: string; color: string; from: number;
  /** building that opens the programme */
  home: BuildingId;
  /** in one line, how you win here */
  key: string;
  /** a little more, for the sport's page */
  how: string;
  /** the sport's own gauge */
  gauge: string; gaugeHint: string;
  levers: Lever[];
  tactics: Tactic[];
  peak: [number, number]; retire: number;
  /** luck of the day, in rating points */
  luck: number;
  /** how much being in form matters */
  form: number;
  injury: number;
  /** extra ongoing body mass for the look */
  bulk: number;
  outfit: string;
}
export type BuildingId = 'throws' | 'jumps' | 'straight' | 'lanes' | 'piste' | 'ring' | 'mats' | 'stand' | 'academy' | 'hq' | 'track' | 'gym' | 'dorm' | 'pool' | 'combat' | 'tennis' | 'range' | 'boathouse' | 'velodrome' | 'gymhall' | 'stables' | 'pitch' | 'canteen' | 'clinic' | 'lab' | 'scouts' | 'press' | 'wall' | 'museum' | 'garden' | 'statue' | 'study' | 'tree' | 'hedge' | 'flowers' | 'bench' | 'lamp' | 'flags' | 'fountain' | 'pond';

const SAFE_BOLD = (safe: string, safeH: string, mid: string, midH: string, bold: string, boldH: string, fail = 0.12): Tactic[] => [
  { id: 'safe', label: safe, hint: safeH, mean: -1.6, luck: 0.55, fail: 0.01 },
  { id: 'even', label: mid, hint: midH, mean: 0, luck: 1, fail: 0.03 },
  { id: 'bold', label: bold, hint: boldH, mean: 1.9, luck: 1.5, fail },
];

export const SPORTS: Record<SportId, SportDef> = {
  athletics: { id: 'athletics', name: 'Athletics', color: '#c9482b', from: 1893, home: 'track', key: 'It is all about the mark', how: 'The clock does not lie. On the day an athlete runs or throws within a whisker of their best, so improve the best mark first. From 1924 you must reach the Olympic standard to enter.', gauge: 'Sharpness', gaugeHint: 'Racing keeps it up. It decides whether they match their best on the day.', levers: [], tactics: SAFE_BOLD('Settle in', 'Few mistakes', 'Race the plan', 'As trained', 'All out', 'Quicker, may blow up'), peak: [22, 29], retire: 35, luck: 1.15, form: 0.05, injury: 1.1, bulk: 0, outfit: 'track' },
  swimming: { id: 'swimming', name: 'Swimming', color: '#2a86bf', from: 1893, home: 'pool', key: 'Build the base, then taper', how: 'Hard months fill the base. Tired arms sink. Train hard for a year or two, then switch to Easy or Rest about two months before the Games.', gauge: 'Stamina base', gaugeHint: 'Grows with Hard training and fades with rest.', levers: [], tactics: SAFE_BOLD('Hold back', 'Strong finish', 'Even splits', 'As trained', 'Go out fast', 'Quicker, may fade', 0.08), peak: [18, 25], retire: 31, luck: 1.5, form: 0.05, injury: 0.7, bulk: 0.1, outfit: 'swim' },
  weightlifting: { id: 'weightlifting', name: 'Weightlifting', color: '#5d4a8a', from: 1893, home: 'gym', key: 'Pick the right weight', how: 'Three attempts, and only the best good lift counts. You call each weight. Miss all three and you go home with nothing.', gauge: 'Technique', gaugeHint: 'Steady training polishes it. Better technique means fewer missed lifts.', levers: [], tactics: [{ id: 'safe', label: 'Safe weight', hint: 'Almost sure', mean: -4, luck: 1, fail: 0 }, { id: 'even', label: 'Honest weight', hint: 'More likely than not', mean: -1, luck: 1, fail: 0 }, { id: 'bold', label: 'Big weight', hint: 'A real gamble', mean: 2.4, luck: 1, fail: 0 }], peak: [23, 31], retire: 37, luck: 1.6, form: 0.05, injury: 1.35, bulk: 0.45, outfit: 'lift' },
  wrestling: { id: 'wrestling', name: 'Wrestling', color: '#8a3b34', from: 1893, home: 'gym', key: 'You need sparring partners', how: 'Nobody improves alone. Keep other wrestlers, boxers or judoka on campus, or pay visiting partners.', gauge: 'Sparring', gaugeHint: 'Each combat athlete on campus adds to it.', levers: [{ id: 'none', label: 'Own room', hint: 'Spar with whoever lives here' }, { id: 'guests', label: 'Visiting partners', hint: 'Better sparring', cost: 6 }], tactics: [{ id: 'power', label: 'Overpower', hint: 'Beats patient, loses to quick', mean: 0, luck: 1, fail: 0 }, { id: 'quick', label: 'Shoot fast', hint: 'Beats power, loses to patient', mean: 0, luck: 1, fail: 0 }, { id: 'patient', label: 'Be patient', hint: 'Beats quick, loses to power', mean: 0, luck: 1, fail: 0 }], peak: [24, 31], retire: 37, luck: 4, form: 0.06, injury: 1.2, bulk: 0.35, outfit: 'lift' },
  fencing: { id: 'fencing', name: 'Fencing', color: '#4b5a68', from: 1893, home: 'combat', key: 'Know your rivals', how: 'Fencers get better into their thirties. Travelling to tournaments fills the book on every rival, which tells you which touch they will try.', gauge: 'Rival book', gaugeHint: 'Fills by competing and slowly goes out of date. Above 50 you can read opponents.', levers: [], tactics: [{ id: 'attack', label: 'Attack', hint: 'Beats counter', mean: 0, luck: 1, fail: 0 }, { id: 'parry', label: 'Parry', hint: 'Beats attack', mean: 0, luck: 1, fail: 0 }, { id: 'counter', label: 'Counter', hint: 'Beats parry', mean: 0, luck: 1, fail: 0 }], peak: [26, 36], retire: 43, luck: 4, form: 0.05, injury: 0.6, bulk: 0, outfit: 'fence' },
  tennis: { id: 'tennis', name: 'Tennis', color: '#4d9a4a', from: 1893, home: 'tennis', key: 'Keep the world ranking', how: 'Points come from the tour and fade after a year. A high ranking means a kind draw. From 1924 only the top 16 are invited. Legs go at 31.', gauge: 'World ranking', gaugeHint: 'Play the tour to climb. Every month off it costs places.', levers: [], tactics: [{ id: 'safe', label: 'Stay back', hint: 'Steady, few errors', mean: -0.8, luck: 0.7, fail: 0 }, { id: 'even', label: 'Mix it up', hint: 'As trained', mean: 0, luck: 1, fail: 0 }, { id: 'bold', label: 'Rush the net', hint: 'Wild swings', mean: 0.6, luck: 1.6, fail: 0 }], peak: [21, 29], retire: 34, luck: 3.4, form: 0.08, injury: 0.95, bulk: -0.05, outfit: 'whites' },
  shooting: { id: 'shooting', name: 'Shooting', color: '#6e6a3c', from: 1893, home: 'range', key: 'Nerves of steel', how: 'Training alone tops out fast. Nerve only comes from competing, and it keeps growing past forty. An old hand beats a talented kid.', gauge: 'Nerve', gaugeHint: 'Grows only in competition. Never fades.', levers: [], tactics: SAFE_BOLD('Take your time', 'Steady tens', 'Own rhythm', 'As trained', 'Chase the leader', 'Bigger swings', 0.02), peak: [28, 46], retire: 56, luck: 2.6, form: 0.02, injury: 0.15, bulk: 0.05, outfit: 'jacket' },
  gymnastics: { id: 'gymnastics', name: 'Gymnastics', color: '#c0569a', from: 1893, home: 'gymhall', key: 'Hard routine or clean routine', how: 'Harder routines score higher once mastered. Learning a new one takes most of a year, so stop learning well before the Games.', gauge: 'Mastery', gaugeHint: 'How clean the current routine is. Falls when you move up a level.', levers: [{ id: 'polish', label: 'Polish it', hint: 'Mastery rises fast' }, { id: 'learn', label: 'Learn a harder one', hint: 'Difficulty goes up a level at 85' }], tactics: SAFE_BOLD('Simplify', 'Lower score, few falls', 'Full routine', 'As trained', 'Add the big skill', 'May fall', 0.2), peak: [18, 26], retire: 31, luck: 2.2, form: 0.05, injury: 1.25, bulk: 0.05, outfit: 'gym' },
  cycling: { id: 'cycling', name: 'Cycling', color: '#d69a26', from: 1893, home: 'velodrome', key: 'The machine matters', how: 'A third of the speed is in the bike. Rivals keep improving theirs, so an untouched machine falls behind every month.', gauge: 'Machine', gaugeHint: 'Your bike against the best in the world.', levers: [{ id: 'keep', label: 'Ride what we have', hint: 'Slowly outdated' }, { id: 'tune', label: 'Workshop', hint: 'Slow, steady gains', cost: 4 }, { id: 'frame', label: 'New prototype', hint: 'Fast gains', cost: 12 }], tactics: SAFE_BOLD('Sit in', 'Save energy', 'Watch the moves', 'As trained', 'Attack early', 'Win big or blow up', 0.16), peak: [23, 32], retire: 38, luck: 2.6, form: 0.08, injury: 0.9, bulk: 0, outfit: 'track' },
  rowing: { id: 'rowing', name: 'Rowing', color: '#2d5f8f', from: 1893, home: 'boathouse', key: 'Two people, one rhythm', how: 'You enter a pair. Months in the same boat build rhythm. Swap a rower, or train them differently, and it starts to go.', gauge: 'Boat rhythm', gaugeHint: 'Grows while the same two row together at the same training load.', levers: [], tactics: SAFE_BOLD('Negative split', 'Finish strong', 'Even stroke', 'As trained', 'Lead from the start', 'May crack', 0.07), peak: [23, 32], retire: 38, luck: 1.8, form: 0.05, injury: 0.7, bulk: 0.2, outfit: 'track' },
  boxing: { id: 'boxing', name: 'Boxing', color: '#a8331f', from: 1893, home: 'combat', key: 'Save strength for the final', how: 'Every fight takes something that never fully returns. Fight often enough to stay sharp, and save the best for July.', gauge: 'Punch resistance', gaugeHint: 'Drops with every bout and heavy sparring. Rest brings a little back.', levers: [], tactics: [{ id: 'safe', label: 'Box from range', hint: 'Less damage, closer score', mean: -1, luck: 0.8, fail: 0 }, { id: 'even', label: 'Stand and trade', hint: 'As trained', mean: 0, luck: 1, fail: 0 }, { id: 'bold', label: 'Go for the knockout', hint: 'Wins early or gets hurt', mean: 1.6, luck: 1.5, fail: 0 }], peak: [21, 29], retire: 35, luck: 4.2, form: 0.07, injury: 1.1, bulk: 0.25, outfit: 'box' },
  archery: { id: 'archery', name: 'Archery', color: '#3f7f5f', from: 1900, home: 'range', key: 'Train for the host city wind', how: 'Check the host city. Windy Games reward archers who practised outside; calm ones reward pure technique.', gauge: 'Wind craft', gaugeHint: 'Counts for a lot at a windy venue and little at a calm one.', levers: [{ id: 'calm', label: 'Sheltered range', hint: 'Skill grows faster' }, { id: 'wind', label: 'Open field', hint: 'Wind craft grows' }], tactics: SAFE_BOLD('Wait for calm', 'Safer arrows', 'Own rhythm', 'As trained', 'Aim off into the wind', 'Brilliant or wide', 0.04), peak: [21, 36], retire: 46, luck: 2.8, form: 0.04, injury: 0.2, bulk: 0, outfit: 'track' },
  football: { id: 'football', name: 'Football', color: '#2f8a4e', from: 1904, home: 'pitch', key: 'Grow the grassroots', how: 'You do not recruit a team, you grow one. Money put into youth clubs today shows up in eight years, and golden generations come and go.', gauge: 'Youth system', gaugeHint: 'The level the national team slowly moves towards.', levers: [{ id: 'none', label: 'No youth clubs', hint: 'Slowly shrinks' }, { id: 'regional', label: 'Regional clubs', hint: 'Slow growth', cost: 6 }, { id: 'national', label: 'National league', hint: 'Fast growth', cost: 16 }], tactics: [{ id: 'safe', label: 'Defend deep', hint: 'Fewer goals either way', mean: 0, luck: 0.75, fail: 0 }, { id: 'even', label: 'Keep the ball', hint: 'As trained', mean: 0, luck: 1, fail: 0 }, { id: 'bold', label: 'All-out attack', hint: 'Anything can happen', mean: 0.4, luck: 1.5, fail: 0 }], peak: [20, 60], retire: 999, luck: 4.8, form: 0.03, injury: 0, bulk: 0, outfit: 'football' },
  equestrian: { id: 'equestrian', name: 'Equestrian', color: '#7a5230', from: 1908, home: 'stables', key: 'Half the medal is the horse', how: 'Buy a good horse, then give rider and horse time together. Horses are at their best from 9 to 15 years old. Riders can go on past fifty.', gauge: 'Partnership', gaugeHint: 'Grows every month with the same horse.', levers: [], tactics: SAFE_BOLD('Careful round', 'Clear but slow', 'Ride the plan', 'As trained', 'Cut the corners', 'Fast, may knock rails', 0.15), peak: [28, 46], retire: 58, luck: 3, form: 0.03, injury: 0.5, bulk: 0, outfit: 'ride' },
  judo: { id: 'judo', name: 'Judo', color: '#39404c', from: 1960, home: 'combat', key: 'Win the weigh-in', how: 'Cutting weight makes your judoka the biggest in the class, and the weakest if they overdo it. Cut from about three months out. Not longer.', gauge: 'Weight edge', gaugeHint: 'Rises while cutting. Cutting also piles on fatigue.', levers: [{ id: 'natural', label: 'Natural weight', hint: 'No strain' }, { id: 'cut', label: 'Cut weight', hint: 'Edge up, fatigue up' }], tactics: [{ id: 'safe', label: 'Fight for grips', hint: 'Slow and safe', mean: -0.8, luck: 0.75, fail: 0 }, { id: 'even', label: 'Wait for the opening', hint: 'As trained', mean: 0, luck: 1, fail: 0 }, { id: 'bold', label: 'Big throw', hint: 'Ippon, for someone', mean: 0.7, luck: 1.6, fail: 0 }], peak: [22, 30], retire: 36, luck: 4.4, form: 0.07, injury: 1.2, bulk: 0.25, outfit: 'judo' },
  triathlon: { id: 'triathlon', name: 'Triathlon', color: '#1f9aa0', from: 1996, home: 'pool', key: 'Fix the weakest leg', how: 'Swim, bike and run are trained separately, and the weakest one decides the race. Keep them level.', gauge: 'Weakest leg', gaugeHint: 'The lowest of swim, bike and run.', levers: [{ id: 'swim', label: 'Swim block', hint: 'Swim up' }, { id: 'bike', label: 'Bike block', hint: 'Bike up' }, { id: 'run', label: 'Run block', hint: 'Run up' }], tactics: SAFE_BOLD('Save the legs', 'Strong run', 'Stay with the pack', 'As trained', 'Break on the bike', 'May pay for it', 0.09), peak: [24, 32], retire: 37, luck: 2.2, form: 0.07, injury: 0.95, bulk: -0.05, outfit: 'wet' },
  climbing: { id: 'climbing', name: 'Climbing', color: '#e0632f', from: 2016, home: 'wall', key: 'Read the wall', how: 'Each Games sets its own style of route, announced the year before. Train that style, but not only that one.', gauge: 'Route fit', gaugeHint: 'How well training matches the announced style.', levers: [{ id: 'power', label: 'Power', hint: 'Big moves' }, { id: 'balance', label: 'Balance', hint: 'Slabs' }, { id: 'endure', label: 'Endurance', hint: 'Long routes' }], tactics: SAFE_BOLD('Climb static', 'Controlled', 'Own flow', 'As trained', 'Jump for it', 'Top or drop', 0.14), peak: [18, 27], retire: 34, luck: 3, form: 0.05, injury: 0.9, bulk: -0.1, outfit: 'track' },
};
export const SPORT_LIST = Object.values(SPORTS);
export const COMBAT: SportId[] = ['wrestling', 'boxing', 'judo'];

/** Rating that typically wins gold. The world was smaller in 1896. */
export const goldLevel = (year: number): number => {
  const p: Array<[number, number]> = [[1893, 62], [1908, 68], [1924, 74], [1936, 78], [1960, 82], [1980, 86], [2024, 89]];
  for (let i = 1; i < p.length; i++) if (year <= p[i][0]) { const [a, b] = p[i - 1], [c, d] = p[i]; return b + ((d - b) * (Math.max(year, a) - a)) / (c - a); }
  return 89;
};
