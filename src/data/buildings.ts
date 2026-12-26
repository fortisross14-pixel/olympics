import type { BuildingId, EventDef, SportId } from './sports';

export interface BuildingDef {
  id: BuildingId; name: string; group: 'venue' | 'wing' | 'support' | 'looks';
  w: number; d: number; cost: number; upkeep: number; from: number; max: number;
  does: string; sports?: SportId[]; lake?: boolean; many?: boolean;
  /** how much it does for the grounds */ charm?: number; /** painted with a finger, one tile at a time */ brush?: boolean;
  /** an annex: works only beside one of these */ joins?: BuildingId[]; /** whose training it helps */ helps?: (e: EventDef) => boolean; /** how many athletes it can look after, by level */ serves?: number[];
  /** research that opens it */ tech?: string; /** building that must stand first */ after?: BuildingId; /** athletes it can train at level 1, and extra per level */ room?: [number, number];
}
const b = (id: BuildingId, name: string, group: BuildingDef['group'], w: number, d: number, cost: number, upkeep: number, from: number, does: string, o: Partial<BuildingDef> = {}): BuildingDef => ({ id, name, group, w, d, cost, upkeep, from, max: group === 'looks' || group === 'wing' ? 1 : 5, many: group === 'venue' && !!o.room, does, ...o });

export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  hq: b('hq', 'Headquarters', 'support', 3, 2, 140, 0, 1893, 'Raises the state grant. Better offices bring better coaches.'),
  study: b('study', 'Research office', 'support', 2, 1, 55, 0.5, 1908, 'Two people, a desk and a stopwatch. Needed for any research; each level makes it faster.'),
  track: b('track', 'Running track', 'venue', 6, 4, 150, 1.5, 1893, 'Trains athletics.', { sports: ['athletics'], room: [6, 2] }),
  gym: b('gym', 'Strength hall', 'venue', 2, 2, 90, 1, 1893, 'Trains weightlifting and wrestling. Every athlete’s gym sessions happen here.', { sports: ['weightlifting', 'wrestling'], room: [4, 2] }),
  pool: b('pool', 'Swimming pool', 'venue', 4, 2, 170, 2, 1893, 'Trains swimming, and later triathlon.', { sports: ['swimming', 'triathlon'], room: [5, 2] }),
  combat: b('combat', 'Fencing and boxing hall', 'venue', 3, 2, 120, 1.2, 1893, 'Trains fencing, boxing and later judo.', { sports: ['fencing', 'boxing', 'judo'], room: [5, 3] }),
  tennis: b('tennis', 'Tennis courts', 'venue', 3, 2, 80, 1, 1893, 'Trains tennis.', { sports: ['tennis'], room: [3, 1] }),
  range: b('range', 'Shooting range', 'venue', 2, 3, 75, 0.8, 1893, 'Trains shooting and archery.', { sports: ['shooting', 'archery'], room: [4, 2] }),
  boathouse: b('boathouse', 'Boathouse', 'venue', 3, 2, 120, 1.2, 1897, 'Trains rowing. Must stand on the lake shore.', { sports: ['rowing'], room: [4, 2], lake: true }),
  velodrome: b('velodrome', 'Velodrome', 'venue', 5, 3, 190, 1.8, 1897, 'Trains cycling.', { sports: ['cycling'], room: [4, 2] }),
  gymhall: b('gymhall', 'Gymnastics hall', 'venue', 3, 2, 140, 1.4, 1908, 'Trains gymnastics.', { sports: ['gymnastics'], room: [4, 2] }),
  stables: b('stables', 'Stables', 'venue', 4, 3, 200, 2.5, 1908, 'Trains riders and keeps their horses.', { sports: ['equestrian'], room: [3, 1] }),
  pitch: b('pitch', 'Football pitch', 'venue', 5, 3, 160, 1.5, 1904, 'Founds the national football team.', { sports: ['football'] }),
  wall: b('wall', 'Climbing wall', 'venue', 2, 2, 260, 3, 2016, 'Trains climbing.', { sports: ['climbing'], room: [4, 1] }),
  throws: b('throws', 'Throwing field', 'wing', 2, 2, 55, 0.4, 1893, 'For discus, javelin and hammer.', { joins: ['track'], helps: (e) => e.fam === 'throw' }),
  jumps: b('jumps', 'Jumping pits', 'wing', 3, 1, 45, 0.3, 1893, 'For long jump, high jump and pole vault.', { joins: ['track'], helps: (e) => e.sport === 'athletics' && e.fam === 'sprint' && e.kind === 'series' }),
  straight: b('straight', 'Sprint straight', 'wing', 4, 1, 60, 0.4, 1908, 'For 100 to 400 metres.', { joins: ['track'], helps: (e) => e.sport === 'athletics' && e.fam === 'sprint' && e.kind === 'race' }),
  lanes: b('lanes', 'Training lanes', 'wing', 3, 1, 70, 0.8, 1908, 'A second, smaller pool for swimmers.', { joins: ['pool'], helps: (e) => e.sport === 'swimming' }),
  piste: b('piste', 'Fencing terrace', 'wing', 2, 1, 45, 0.3, 1893, 'Two more pistes, in the open air.', { joins: ['combat'], helps: (e) => e.sport === 'fencing' }),
  ring: b('ring', 'Boxing yard', 'wing', 2, 1, 45, 0.3, 1904, 'A ring and a row of heavy bags.', { joins: ['combat'], helps: (e) => e.sport === 'boxing' }),
  mats: b('mats', 'Mat pavilion', 'wing', 2, 1, 45, 0.3, 1893, 'For wrestling beside the strength hall, for judo beside the fencing hall.', { joins: ['gym', 'combat'], helps: (e) => e.sport === 'wrestling' || e.sport === 'judo' }),
  stand: b('stand', 'Grandstand', 'wing', 3, 1, 85, 0.5, 1893, 'National championships held here sell 40% more tickets.', { joins: ['track', 'pool', 'tennis', 'velodrome', 'pitch'] }),
  dorm: b('dorm', 'Residence', 'support', 2, 2, 80, 0.8, 1893, 'Four beds, and two more with each level. People from far away need one.', { many: true }),
  canteen: b('canteen', 'Canteen', 'support', 2, 2, 90, 1, 1893, 'Less fatigue, better free time. Works best next to the venues.', { many: true, after: 'dorm', serves: [10, 16, 24, 34, 46] }),
  clinic: b('clinic', 'Medical clinic', 'support', 2, 2, 130, 1.6, 1893, 'Fewer and shorter injuries. Works best next to the venues.', { many: true, tech: 'sportsmed', serves: [8, 14, 20, 28, 38] }),
  lab: b('lab', 'Sports science lab', 'support', 2, 2, 240, 3, 1893, 'Faster technique and faster research. Works best next to the venues.', { many: true, tech: 'science', serves: [6, 12, 18, 26, 36] }),
  academy: b('academy', 'Youth academy', 'support', 3, 2, 160, 1.6, 1900, 'School in the morning, sport in the afternoon. Athletes under 20 learn 12% faster.', { after: 'dorm' }),
  scouts: b('scouts', 'Scouting office', 'support', 2, 1, 90, 1, 1893, 'Better candidates, judged more accurately. Opens scouting trips.', { tech: 'scouting' }),
  press: b('press', 'Press and sponsors', 'support', 2, 2, 150, 1, 1893, 'Turns success into money. Sponsors come once the amateur rules go.', { tech: 'pressoffice' }),
  museum: b('museum', 'Hall of Fame', 'support', 3, 2, 180, 0.5, 1893, 'Visitors pay to see your medals. The more medals, the more they pay.'),
  garden: b('garden', 'Garden', 'looks', 1, 1, 12, 0, 1893, 'A bed of roses with a path.', { many: true, charm: 4 }),
  tree: b('tree', 'Trees', 'looks', 1, 1, 3, 0, 1893, 'Shade in summer.', { many: true, charm: 1.5, brush: true }),
  hedge: b('hedge', 'Hedge', 'looks', 1, 1, 2, 0, 1893, 'Keeps the wind out.', { many: true, charm: 0.8, brush: true }),
  flowers: b('flowers', 'Flowers', 'looks', 1, 1, 4, 0, 1893, 'Colour from March to October.', { many: true, charm: 2, brush: true }),
  bench: b('bench', 'Bench', 'looks', 1, 1, 4, 0, 1893, 'Somewhere to sit between sessions.', { many: true, charm: 1.6, brush: true }),
  lamp: b('lamp', 'Lamps', 'looks', 1, 1, 5, 0, 1893, 'Light for the evening run.', { many: true, charm: 1.4, brush: true }),
  flags: b('flags', 'Flags', 'looks', 1, 1, 6, 0, 1893, 'Your colours, high up.', { many: true, charm: 2, brush: true }),
  fountain: b('fountain', 'Fountain', 'looks', 2, 2, 48, 0, 1893, 'The place where everybody meets.', { many: true, charm: 9 }),
  pond: b('pond', 'Pond', 'looks', 2, 2, 30, 0, 1893, 'Ducks included.', { many: true, charm: 7 }),
  statue: b('statue', 'Champion statue', 'looks', 1, 1, 60, 0, 1896, 'A bronze of your greatest champion. Raises morale all over campus.', { many: true, charm: 5 }),
};
/** No campus has more than this of one kind of venue. */
export const MOST = 3;
export const BUILDING_LIST = Object.values(BUILDINGS);
/** Year each level can first be built, and the level the world expects by then. */
export const LEVEL_FROM = [0, 1893, 1908, 1936, 1968, 1996];
export const LEVEL_NAME = ['', 'Founders', 'Interwar', 'Post-war', 'Space age', 'Modern'];
export const standardLevel = (y: number): number => (y < 1920 ? 1 : y < 1952 ? 2 : y < 1980 ? 3 : y < 2006 ? 4 : 5);
export const upgradeCost = (id: BuildingId, level: number): number => Math.round((BUILDINGS[id].cost * [0, 1, 1.6, 2.9, 5, 8.5][level]) / 5) * 5;
/** Land sizes the campus can grow to, with prices. */
export const LAND = [{ w: 24, d: 16, cost: 0 }, { w: 32, d: 20, cost: 260 }, { w: 40, d: 25, cost: 900 }, { w: 50, d: 30, cost: 2400 }];
/** Roads are painted tile by tile. */
export const ROADS = [{ id: 'path', name: 'Gravel path', cost: 1, from: 1893 }, { id: 'road', name: 'Paved road', cost: 3, from: 1893 }] as const;
