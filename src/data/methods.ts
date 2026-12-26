import type { SportId } from './sports';
export type Branch = 'build' | 'body' | 'train' | 'mind' | 'talent' | 'money' | 'sport';
export const BRANCHES: Array<[Branch, string]> = [['build', 'Buildings'], ['body', 'Body'], ['train', 'Training'], ['mind', 'Mind'], ['talent', 'Talent'], ['money', 'Money'], ['sport', 'Sports']];
/** Research projects. `from` is only the year the rest of the world gets there: earlier costs more, later costs less. */
export interface Method {
  id: string; name: string; from: number; to?: number; does: string; branch: Branch; /** 1 small, 3 large */ size: number; after?: string; /** building level this opens */ plan?: number;
  growth?: number; sports?: SportId[]; fatigue?: number; injury?: number; form?: number; nerve?: number; money?: number; prospects?: number; career?: number; gauge?: number; travel?: number; upkeep?: number; pot?: number;
}
export const METHODS: Method[] = [
  { id: 'plans2', name: 'Brick and concrete', from: 1908, branch: 'build', size: 2, plan: 2, does: 'Buildings can go up to level 2.' },
  { id: 'plans3', name: 'Steel and glass', from: 1936, branch: 'build', size: 3, plan: 3, after: 'plans2', does: 'Buildings can go up to level 3.' },
  { id: 'plans4', name: 'All-weather surfaces', from: 1968, branch: 'build', size: 4, plan: 4, after: 'plans3', does: 'Buildings can go up to level 4.' },
  { id: 'plans5', name: 'Smart buildings', from: 1996, branch: 'build', size: 5, plan: 5, after: 'plans4', does: 'Buildings can go up to level 5.' },
  { id: 'scouting', name: 'Talent scouts', from: 1897, branch: 'talent', size: 1, does: 'Opens the scouting office and scouting trips.' },
  { id: 'sportsmed', name: 'Sports medicine', from: 1900, branch: 'body', size: 1, does: 'Opens the medical clinic.' },
  { id: 'pressoffice', name: 'Press relations', from: 1920, branch: 'money', size: 2, does: 'Opens the press and sponsors office.' },
  { id: 'science', name: 'Sports science', from: 1956, branch: 'train', size: 3, after: 'diary', does: 'Opens the science lab, and a second research project at a time.' },
  { id: 'massage', name: 'Massage and hot baths', from: 1896, branch: 'body', size: 1, does: 'Everyone recovers faster.', fatigue: -5 },
  { id: 'cinder', name: 'Cinder and spikes', from: 1900, branch: 'sport', size: 1, does: 'Athletics progress +15%.', growth: 0.15, sports: ['athletics'] },
  { id: 'club', name: 'Village club network', from: 1898, branch: 'talent', size: 1, does: 'One more candidate at every trial.', prospects: 1 },
  { id: 'salle', name: 'Masters of arms', from: 1902, branch: 'sport', size: 1, does: 'Fencing and combat sports progress +15%.', growth: 0.15, sports: ['fencing', 'boxing', 'wrestling', 'judo'] },
  { id: 'patrons', name: 'Gentlemen patrons', from: 1893, to: 1968, branch: 'money', size: 1, does: 'Four more coins every month.', money: 4 },
  { id: 'crawl', name: 'The crawl stroke', from: 1906, branch: 'sport', size: 1, does: 'Swimming progress +20%.', growth: 0.2, sports: ['swimming', 'triathlon'] },
  { id: 'marksman', name: 'Breathing drills', from: 1910, branch: 'sport', size: 1, does: 'Shooting and archery progress +20%.', growth: 0.2, sports: ['shooting', 'archery'] },
  { id: 'rail', name: 'Railway passes', from: 1904, branch: 'money', size: 1, does: 'Travel costs a third less.', travel: -0.33 },
  { id: 'interval', name: 'Interval training', from: 1932, branch: 'train', size: 2, after: 'diary', does: 'Everyone progresses 7% faster.', growth: 0.07 },
  { id: 'warmup', name: 'Proper warm-ups', from: 1916, branch: 'body', size: 1, after: 'massage', does: 'A quarter fewer injuries.', injury: -0.25 },
  { id: 'diary', name: 'Training diaries', from: 1912, branch: 'train', size: 1, does: 'Every sport gauge moves 15% faster.', gauge: 0.15 },
  { id: 'camps', name: 'Olympic camps', from: 1924, branch: 'mind', size: 1, does: 'Nerve grows 30% faster.', nerve: 0.3 },
  { id: 'schools', name: 'School sports day', from: 1922, branch: 'talent', size: 2, after: 'club', does: 'Candidates arrive with more potential.', pot: 1 },
  { id: 'fibre', name: 'New boats and frames', from: 1954, branch: 'sport', size: 1, does: 'Rowing and cycling progress +20%.', growth: 0.2, sports: ['rowing', 'cycling'] },
  { id: 'altitude', name: 'Altitude camps', from: 1966, branch: 'train', size: 2, after: 'interval', does: 'Athletics, cycling, rowing and triathlon progress +15%.', growth: 0.15, sports: ['athletics', 'cycling', 'rowing', 'triathlon'] },
  { id: 'nutrition', name: 'Sports nutrition', from: 1968, branch: 'body', size: 2, after: 'physio', does: 'Fatigue down, form up.', fatigue: -4, form: 3 },
  { id: 'psych', name: 'Sports psychology', from: 1974, branch: 'mind', size: 2, after: 'camps', does: 'Everyone peaks better under pressure.', form: 5, nerve: 0.2 },
  { id: 'video', name: 'Video analysis', from: 1978, branch: 'train', size: 2, after: 'interval', does: 'Everyone progresses 8% faster.', growth: 0.08 },
  { id: 'physio', name: 'Physiotherapy team', from: 1960, branch: 'body', size: 2, after: 'sportsmed', does: 'A third fewer injuries.', injury: -0.33 },
  { id: 'veteran', name: 'Long careers', from: 1984, branch: 'body', size: 2, after: 'physio', does: 'Athletes decline two years later.', career: 2 },
  { id: 'tv', name: 'Television rights', from: 1976, branch: 'money', size: 3, does: 'Fifteen more coins every month.', money: 15 },
  { id: 'cryo', name: 'Recovery suite', from: 2000, branch: 'body', size: 3, after: 'nutrition', does: 'Everyone recovers much faster.', fatigue: -7 },
  { id: 'data', name: 'Wearable sensors', from: 2008, branch: 'train', size: 3, after: 'video', does: 'Everyone progresses 10% faster.', growth: 0.1 },
  { id: 'talentid', name: 'Talent identification', from: 1988, branch: 'talent', size: 2, after: 'schools', does: 'Candidates arrive with more potential.', pot: 1.5 },
  { id: 'apparatus', name: 'Sprung floors and foam pits', from: 1962, branch: 'sport', size: 1, does: 'Gymnastics and climbing progress +20%.', growth: 0.2, sports: ['gymnastics', 'climbing'] },
  { id: 'saddle', name: 'Riding academy', from: 1914, branch: 'sport', size: 1, does: 'Equestrian and tennis progress +20%.', growth: 0.2, sports: ['equestrian', 'tennis'] },
  { id: 'platform', name: 'Barbell school', from: 1926, branch: 'sport', size: 1, does: 'Weightlifting progress +20%.', growth: 0.2, sports: ['weightlifting'] },
  { id: 'streaming', name: 'Streaming deals', from: 2012, branch: 'money', size: 3, after: 'tv', does: 'Thirty more coins every month.', money: 30 },
  { id: 'heritage', name: 'Protected heritage', from: 1948, branch: 'money', size: 2, does: 'Buildings cost a fifth less to run.', upkeep: -0.2 },
];
const BY = new Map(METHODS.map((m) => [m.id, m]));
export const methodOf = (id: string) => BY.get(id)!;

/** Host cities. Wind matters for archery; crowd is just colour. */
export interface Host { city: string; nat: string; wind: number; heat: number; note: string }
export const HOSTS: Record<number, Host> = {
  1896: { city: 'Athens', nat: 'GRE', wind: 0.4, heat: 0.7, note: 'A marble stadium and eighty thousand people who have never seen anything like it.' },
  1900: { city: 'Paris', nat: 'FRA', wind: 0.4, heat: 0.5, note: 'Part of the World Fair, spread over five months. Nobody is quite sure when it ends.' },
  1904: { city: 'St Louis', nat: 'USA', wind: 0.5, heat: 0.9, note: 'A long crossing and a hot Missouri summer. Many nations stay at home.' },
  1908: { city: 'London', nat: 'GBR', wind: 0.6, heat: 0.3, note: 'The first purpose-built stadium, with the track, pool and mat all in one bowl.' },
  1912: { city: 'Stockholm', nat: 'SWE', wind: 0.3, heat: 0.5, note: 'Electric timing, sunshine and faultless organisation.' },
  1916: { city: 'Berlin', nat: 'GER', wind: 0.4, heat: 0.4, note: 'A huge new stadium in the Grunewald is ready three years early.' },
  1920: { city: 'Antwerp', nat: 'BEL', wind: 0.6, heat: 0.3, note: 'The Games return after the war. Everything is short except the welcome.' },
  1924: { city: 'Paris', nat: 'FRA', wind: 0.3, heat: 0.9, note: 'The first Olympic village: wooden cabins next to the stadium.' },
  1928: { city: 'Amsterdam', nat: 'NED', wind: 0.8, heat: 0.4, note: 'A flame burns above the stadium for the first time. The wind comes off the sea.' },
  1932: { city: 'Los Angeles', nat: 'USA', wind: 0.3, heat: 0.7, note: 'Few can afford the trip. Those who can find a vast coliseum.' },
  1936: { city: 'Berlin', nat: 'GER', wind: 0.4, heat: 0.4, note: 'The first live television, and a host with other things on its mind than sport.' },
  1940: { city: 'Helsinki', nat: 'FIN', wind: 0.5, heat: 0.3, note: 'Tokyo gave the Games back. Helsinki is building as fast as it can.' },
  1944: { city: 'London', nat: 'GBR', wind: 0.5, heat: 0.4, note: 'On paper, at least.' },
  1948: { city: 'London', nat: 'GBR', wind: 0.5, heat: 0.4, note: 'The austerity Games. Bring your own towel.' },
  1952: { city: 'Helsinki', nat: 'FIN', wind: 0.5, heat: 0.3, note: 'Cool, light evenings and a crowd that loves runners.' },
  1956: { city: 'Melbourne', nat: 'AUS', wind: 0.7, heat: 0.6, note: 'The far side of the world. Travel is expensive.' },
  1960: { city: 'Rome', nat: 'ITA', wind: 0.2, heat: 0.95, note: 'Ancient ruins by torchlight, brutal heat by day.' },
  1964: { city: 'Tokyo', nat: 'JPN', wind: 0.4, heat: 0.4, note: 'Beautiful halls, new rules, and judo on the programme.' },
  1968: { city: 'Mexico City', nat: 'MEX', wind: 0.3, heat: 0.5, note: 'Thin air. Sprinters fly, distance runners suffer.' },
  1972: { city: 'Munich', nat: 'GER', wind: 0.3, heat: 0.5, note: 'A tent of glass over a green valley.' },
  1976: { city: 'Montreal', nat: 'CAN', wind: 0.4, heat: 0.5, note: 'An unfinished tower and a perfect ten.' },
  1980: { city: 'Moscow', nat: 'RUS', wind: 0.4, heat: 0.4, note: 'Half the world is arguing about whether to come.' },
  1984: { city: 'Los Angeles', nat: 'USA', wind: 0.3, heat: 0.8, note: 'The first Games to make a profit.' },
  1988: { city: 'Seoul', nat: 'KOR', wind: 0.4, heat: 0.4, note: 'Professionals are welcome now.' },
  1992: { city: 'Barcelona', nat: 'ESP', wind: 0.3, heat: 0.9, note: 'A burning arrow and a city turned towards the sea.' },
  1996: { city: 'Atlanta', nat: 'USA', wind: 0.2, heat: 0.95, note: 'A hundred years on from Athens.' },
  2000: { city: 'Sydney', nat: 'AUS', wind: 0.75, heat: 0.4, note: 'Spring air, ocean wind and a noisy crowd.' },
  2004: { city: 'Athens', nat: 'GRE', wind: 0.6, heat: 0.95, note: 'Home again.' },
  2008: { city: 'Beijing', nat: 'CHN', wind: 0.2, heat: 0.8, note: 'A nest of steel and a cube of water.' },
  2012: { city: 'London', nat: 'GBR', wind: 0.5, heat: 0.3, note: 'The third time for London.' },
  2016: { city: 'Rio de Janeiro', nat: 'BRA', wind: 0.5, heat: 0.6, note: 'The first Games in South America.' },
  2020: { city: 'Tokyo', nat: 'JPN', wind: 0.4, heat: 0.95, note: 'Climbers join the programme.' },
  2024: { city: 'Paris', nat: 'FRA', wind: 0.3, heat: 0.7, note: 'A century after the last time.' },
};
/** Future or missing editions. */
const NEXT: Host[] = [
  { city: 'Los Angeles', nat: 'USA', wind: 0.3, heat: 0.7, note: 'Hollywood gets another sequel.' },
  { city: 'Brisbane', nat: 'AUS', wind: 0.5, heat: 0.4, note: 'Sunshine and swimmers.' },
  { city: 'Nairobi', nat: 'KEN', wind: 0.4, heat: 0.4, note: 'The first Games in Africa, at last.' },
  { city: 'Mumbai', nat: 'IND', wind: 0.5, heat: 0.9, note: 'A billion people in the same stand.' },
  { city: 'Istanbul', nat: 'TUR', wind: 0.6, heat: 0.7, note: 'Two continents, one stadium.' },
];
export const hostOf = (y: number): Host => HOSTS[y] ?? NEXT[Math.floor(Math.max(0, y - 2028) / 4) % NEXT.length];
/** Month each Games opened (0 = January). Tokyo 2020 was held a year late. */
const OPENS: Record<number, number> = { 1896: 3, 1904: 7, 1920: 7, 1928: 7, 1932: 7, 1936: 7, 1948: 7, 1956: 10, 1960: 8, 1964: 9, 1968: 9, 1972: 8, 1984: 7, 1988: 8, 1992: 7, 2000: 8, 2004: 7, 2008: 7, 2012: 7, 2016: 7, 2020: 18, 2024: 7 };
/** When a Games takes place, in months since January 1893. */
export const gamesT = (y: number): number => (y - 1893) * 12 + (OPENS[y] ?? 6);
/** Results count towards qualifying from January of the year before. */
export const windowT = (y: number): number => gamesT(y) - (gamesT(y) % 12) - 12;
export const CANCELLED: Record<number, string> = { 1916: 'the Great War', 1940: 'the war', 1944: 'the war' };
export const isWar = (y: number, m = 6) => (y + m / 12 >= 1914.6 && y + m / 12 < 1918.9) || (y + m / 12 >= 1939.7 && y + m / 12 < 1945.6);
