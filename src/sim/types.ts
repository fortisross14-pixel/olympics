import type { BuildingId, SportId } from '../data/sports';
import type { BlockId, Three } from '../data/training';
import type { Gifts } from '../data/gifts';
import type { Craft } from '../data/coaching';
import type { Job } from '../data/trials';
import type { Nat } from '../data/nationals';
import type { Contest } from './contest';
import type { PowerId, TalentId } from '../data/powers';

export type Load = 1 | 2 | 3 | 4;
export type Comp = 0 | 1 | 2;

export interface LogLine { y: number; what: string; ev: string; place: number; mark?: string; /** competition level */ k?: MeetKind | 'games' }
export type MeetKind = 'spring' | 'nat' | 'qual' | 'major' | 'tour';
/** Best result in one event: the mark in its own unit, as text, and the year. */
export interface Best { r: number; mark: string; y: number }
export interface Athlete {
  id: number; seed: number; name: string; sex: 'M' | 'W'; sport: SportId; ev: string;
  born: number; since: number;
  skill: number; pot: number; form: number; fat: number; nerve: number; mor: number; inj: number;
  /** strength, fitness, technique now, and how far each can go; skill and pot are their mix for the event */
  ab: Three; cap: Three;
  /** the monthly programme, how many months it has run, and whether the coach decides it */
  block: BlockId; bt: number; led?: boolean; /** the building they were put in, when there are several of a kind */ at?: number;
  /** what to be at their best for: 0 nothing, 1 the nationals, 2 the Games, 3 both */ aim: 0 | 1 | 2 | 3;
  /** the plan to go back to after a big day */ hold?: { block: BlockId; bt: number; load: Load };
  /** level when this programme began */ b0?: number;
  /** what they enjoy: gym, venue, technique, free time, competing */
  likes: number;
  /** far from home: needs a bed */ far?: boolean; /** studies: was promised that training never gets hard */ study?: boolean;
  load: Load; comp: Comp; lever: string;
  /** the sport's own gauge, 0..100 */
  g: number;
  trait: TraitId;
  /** talents chosen at breakthroughs, two on offer now, and the ability at which the next one comes */ tal?: TalentId[]; due?: [TalentId, TalentId]; nxt?: number;
  /** how far off our estimate of the potential may be */
  fog: number; /** half the width of that estimate, in rating points: the truth lies inside */ wide: number;
  medals: [number, number, number];
  games: number[];
  /** personal bests, by event */ bests: Record<string, Best>;
  /** best rating in the qualifying window, by event */ qs: Record<string, number>;
  /** top three at the national championships: the Games it counts for, by event */ tix: Record<string, number>; /** a place at the Games, by event */ inq: Record<string, number>;
  /** best rating this season, by event */ sb: Record<string, { v: number; y: number }>;
  /** who trains them */ coach?: number;
  /** a second event: undefined lets the coach choose, null means none */ second?: string | null;
  /** moments worth remembering */ story: Array<{ y: number; t: string }>;
  /** the best of each month: month, rating, 1 if in competition, programme (index), difficulty */ ms: Array<[number, number, 0 | 1, number, number]>;
  /** the rivals met most often: wins and losses against each */ vs: Array<{ id: number; n: string; c: string; w: number; l: number }>;
  /** football: average age, how well they know each other, and the selection policy */ squad?: { age: number; chem: number; pol: 'keep' | 'blend' | 'renew' };
  log: LogLine[];
  team?: boolean;
  partner?: number;
  diff?: number;
  horse?: { name: string; q: number; born: number; coat: number };
  legs?: [number, number, number];
  sty?: [number, number, number];
  up?: number;
  notes?: string;
}
export type TraitId = 'none' | 'tough' | 'glass' | 'bigday' | 'nervy' | 'worker' | 'lazy' | 'leader' | 'late' | 'natural';
export const TRAITS: Record<TraitId, { name: string; does: string }> = {
  none: { name: '', does: '' },
  tough: { name: 'Iron body', does: 'Half the injuries' },
  glass: { name: 'Fragile', does: 'Gets injured easily' },
  bigday: { name: 'Big-day player', does: 'Better at the Games' },
  nervy: { name: 'Nervous', does: 'Worse at the Games' },
  worker: { name: 'Hard worker', does: 'Learns 15% faster' },
  lazy: { name: 'Easy-going', does: 'Learns slower, tires less' },
  leader: { name: 'Leader', does: 'Lifts morale on campus' },
  late: { name: 'Late bloomer', does: 'Peaks three years later' },
  natural: { name: 'Natural', does: 'Always in form' },
};
/** Something a candidate insists on before joining. */
export interface Ask { k: 'coach' | 'venue' | 'clinic' | 'canteen'; n: number }
export interface Prospect { a: Athlete; fee: number; pitch: string; ask?: Ask; tested?: boolean; /** how they did at the trial, in rating points, how blurred that is on paper, and their place in the event */ day?: number; blur?: number; rank?: number; /** strengths and character are in the report */ deep?: 0 | 1 | 2 }
export interface Wanted { p: Prospect; until: number; told?: boolean }
export interface Study { id: string; left: number; total: number }
export type Role = 'scout' | 'medic' | 'manager';
export interface Coach { id: number; seed: number; name: string; sex: 'M' | 'W'; q: number; wage: number; born: number; ex?: string; /** the event they competed in for us */ was?: string; /** stars in speed, stamina, strength, technique and strategy */ sk: Craft; /** athletes they can look after, if not the usual number */ room?: number; /** before hiring: the strengths we have seen */ seen?: number[]; /** before hiring: the month they stop waiting */ till?: number }
export interface Rival { id: number; seed: number; name: string; nat: string; sex: 'M' | 'W'; born: number; peak: number; at: number; g: number; s: number; b: number; w?: number }
/** The yearly budget: four envelopes, each small, usual or big. */
export type Envelope = 'sport' | 'youth' | 'lab' | 'care';
export type Level = 0 | 1 | 2;
export type Plan = Record<Envelope, Level>;
export interface Building { /** how sound it is, 0 to 100 */ cond?: number; id: number; b: BuildingId; x: number; z: number; r: 0 | 1; lv: number; /** months until finished */ wip: number; /** upgrades spent on room and on equipment */ big?: number; fine?: number; /** what the works under way will add */ adds?: 'big' | 'fine'; /** when the works were ordered: builders take them in turn */ since?: number; who?: { seed: number; name: string; year: number; born: number; sex: 'M' | 'W'; ev?: string } }
export interface Podium { n: string; c: string; s: number; m?: string; me?: 1; b?: number }
export interface GamesResult { y: number; city: string; table: Record<string, [number, number, number]>; ev: Record<string, Podium[]>; off?: string; /** our entries, one line per entry */ mine?: OurEntry[] }
export interface OurEntry { ev: string; ids: number[]; n: string; place: number; mark?: string }
export interface Rec { m: string; v: number; n: string; c: string; y: number }
export interface Goal { kind: 'finish' | 'medals' | 'gold'; n: number; /** for 'finish': the place to reach */ place?: number; text: string }
export interface Legend { id: number; seed: number; name: string; sex: 'M' | 'W'; sport: SportId; ev: string; born: number; from: number; to: number; medals: [number, number, number]; log: LogLine[]; pb?: string; team?: boolean }

export interface CardChoice { label: string; result: string; fx: Fx }
export interface Fx { money?: number; trust?: number; morale?: number; skill?: number; injury?: number; nerve?: number; fat?: number; prospect?: number; ban?: number; leave?: boolean; monthly?: number; form?: number; fame?: number; risk?: [number, Fx, string]; skip?: boolean; pot?: number }
/** A challenge under way: who came as a youngster, and once it is over the grade and how each condition ended. */
export interface SceneState { id: string; young: number[]; /** discoveries at the start */ know?: number; end?: Array<{ got: number; of: number; ok: boolean }>; grade?: 0 | 1 | 2 | 3; y?: number }
/** The agreement with the committee for one cycle. */
export interface Pact { k: 0 | 1 | 2; places: number; /** how many sports it covers */ max: number; sports: SportId[]; coaches: number; /** favours already asked for */ asked: Array<'place' | 'sport'>; /** was the target met? */ met?: boolean }
/** One of the three agreements on the table. */
export interface Offer { k: 0 | 1 | 2; places: number; sports: number; goal: Goal; cash: number; /** paid if the target is met */ prize: number }
/** One event of a national championship, for the report. */
export interface NatRow { ev: string; pod: Podium[]; mine: Array<{ id: number; place: number; mark?: string; pb?: boolean }> }
/** The committee table: proposals, and the decisions that are running. */
export type Seat = 'money' | 'works' | 'care' | 'youth' | 'sport';
export type MotionId = 'rooms' | 'hall' | 'works' | 'masseur' | 'home' | 'guest' | 'camp' | 'watch' | 'heir' | 'school' | 'women' | 'pledge' | 'titles' | 'sundays' | 'fund' | 'host' | 'visit' | 'dinner';
export interface Motion { id: MotionId; seat: Seat; /** coins now */ cost: number; /** coins a month; below zero it brings money in */ per: number; months: number; /** beds, places, or what has to be done */ n: number; /** coins received now */ gain?: number; /** paid with fame */ free?: 1; s?: SportId; ev?: string; /** an athlete, and another one */ a?: number; o?: number; /** a building */ b?: number; /** a research project */ m?: string }
export interface Deed extends Motion { uid: number; from: number; until: number; got: number }
export interface Board { on: Deed[]; /** what was proposed at the last two meetings */ last: MotionId[][] }
export type Modal =
  | { k: 'board'; list: Motion[] }
  | { k: 'welcome' }
  | { k: 'cycle'; goal: Goal; year: number; offers?: Offer[]; lines?: Array<[string, number]> }
  | { k: 'nat'; name: string; y: number; rows: NatRow[]; gate: number; cost: number; sport: SportId }
  | { k: 'crisis' }
  | { k: 'news'; title: string; text: string; tone?: 'war' | 'good' }
  | { k: 'scout'; list: Prospect[]; title: string; from?: string; /** the trial day itself, still to be watched */ show?: { evs: string[]; date: string; who: string } }
  | { k: 'talks'; ids: number[]; date: string }
  | { k: 'tier'; n: number }
  | { k: 'year'; y: number; best?: { id: number; from: number; to: number }; flat?: number; net: number; people: number; /** idle coins the state took back */ back?: number }
  | { k: 'card'; id: string; ath?: number; done?: string }
  | { k: 'meet'; name: string; lines: MeetLine[]; money: number; host?: number; /** what the first places were worth */ kind?: MeetKind; cup?: boolean }
  | { k: 'qualify'; lines: Array<{ id: number; ev?: string; ok: boolean; why: string }> }
  | { k: 'select' }
  | { k: 'retire'; ids: number[] }
  | { k: 'review'; y: number; /** how much trust the Games brought or cost */ trust?: number; duel?: Duel & { us: number; them: number; fame: number; trust: number; /** the sport they turn to, and the one they leave */ to?: SportId; from?: SportId } }
  | { k: 'duel'; list: Array<Duel & { pts: number }> }
  | { k: 'method'; ids: string[] }
  | { k: 'end' }
  | { k: 'scene' };
export interface MeetLine { id: number; ev: string; place: number; mark?: string; pb?: boolean; win: string; nat: string; /** earned a start at the qualifier, or a place at the Games */ got?: 'tix' | 'in' }
export interface Toast { id: number; t: number; text: string; tone: 'good' | 'bad' | 'info'; ath?: number; /** a bigger story, for the front page */ head?: string }
/** What a backer asks for in return, counted per year except medals, which count at the next Games. */
export interface Need { k: 'abroad' | 'medal' | 'young' | 'title' | 'host'; n: number }
export interface Deal { id: number; name: string; who: string; monthly: number; months: number; need: Need; done: number; until: number; bonus: number }
export interface Loan { left: number; monthly: number }
/** A rival federation in a few numbers. */
export interface Nation { d: number; focus: SportId[]; since: number }
export type MeetPlan = 'all' | 'best' | 'need' | 'none' | number[];
export interface Winners { key: string; name: string; y: number; city: string; pod: Record<string, Podium[]> }

export interface Game {
  v: number; seed: number; tick: number; nat: string; plan: Plan; /** what the institution has become, 1 to 5 */ tier: number; board: Board; /** the challenge being played */ sc?: SceneState;
  /** months since January 1893 */
  t: number; /** week of the month, 0 to 3 */ wk: number;
  money: number; trust: number; fame: number;
  /** what the institution has learnt to do, how often that was used in this cycle, and a champion who trains here for a while */ powers: PowerId[]; uses: number; star?: Star;
  /** the country to beat at the next Games, and the ones beaten so far with the year */ duel?: Duel; beaten: Record<string, number>;
  land: number; buildings: Building[]; /** tiles: x + z * 64, plus 4096 when paved */ roads: number[]; athletes: Athlete[];
  coaches: Coach[]; auto: Partial<Record<SportId, boolean>>;
  pool: Coach[];
  /** what the nation is naturally good at */ gifts: Gifts;
  /** research done */ methods: string[]; study: Study[]; /** ideas brought home from the Games: half price */ ideas: string[];
  /** dates in the diary: trials and interviews */ jobs: Job[]; /** national championships in the diary, and the weeks of those already held */ nats: Nat[]; natLog: number[]; pact: Pact; /** kept aside for the trip to the Games: nothing else can spend it */ trip?: number; /** paid by the committee if the target is met */ purse: number; trialLog: Record<string, number>; wanted: Wanted[];
  /** state of the random numbers, saved so that a reload never changes what happens next */ rs: number;
  /** 1 relaxed, 2 normal, 3 demanding */ hard: 1 | 2 | 3; /** first year of this game */ from: number;
  /** the season: who goes where, by meeting; standing orders by kind; which ones to attend in person; hosting the nationals */
  plans: Record<string, MeetPlan>; habit: Partial<Record<MeetKind, MeetPlan>>; watch: Partial<Record<MeetKind, boolean>>;
  /** good people at clubs around the country, by event */ clubs: Record<string, Rival[]>; circuit: Winners[];
  deals: Deal[]; offers: Deal[]; loan: Loan | null; loans: number; /** month until which the state runs the books */ admin: number;
  /** long-term programmes: running or not, and how far they have come (0..1) */ progs: Record<string, { on: boolean; v: number }>;
  /** money given to each sport: 0 thrifty, 1 normal, 2 generous */ fund: Partial<Record<SportId, 0 | 1 | 2>>;
  staff: Partial<Record<Role, Coach>>; duty: Partial<Record<Role, boolean>>;
  nations: Record<string, Nation>; /** how hard the world is working to catch us, by sport */ chase: Partial<Record<SportId, number>>;
  years: Array<{ y: number; in: number; out: number; money: number; people: number; note?: string }>; /** last notice read */ read: number; recent: string[];
  monthly: Array<{ n: string; v: number; until: number }>;
  rivals: Record<string, Rival[]>;
  history: GamesResult[]; records: Record<string, Rec>; ours: Record<string, Rec>;
  legends: Legend[]; goal: Goal | null; next: number;
  modals: Modal[]; toasts: Toast[];
  games: null | GamesState;
  seen: string[]; book: Array<{ t: number; in: number; out: number }>;
  route: 0 | 1 | 2; skipGames?: number; ended?: boolean; tips: string[];
}
/** A champion from abroad, training here. */
export interface Star { sport: SportId; name: string; nat: string; seed: number; sex: 'M' | 'W'; born: number; until: number }
/** The country to beat: 1 a neighbour, 2 an equal, 3 a giant. */
export interface Duel { nat: string; w: 1 | 2 | 3; /** they are out for revenge */ back?: boolean }
export interface Entry { ev: string; ids: number[] }
/** The Games, or a smaller meeting run by the same rules (`meet` is set). */
export interface GamesState { y: number; name: string; city: string; host: string; meet?: { kind: MeetKind; key: string; weaker: number; /** our own championships: tickets, bill, place */ gate?: number; cost?: number; at?: 0 | 1; sport?: SportId; auto?: boolean }; entries: Entry[]; order: string[]; i: number; res: GamesResult; phase: 'open' | 'run' | 'close'; best: number;
  /** the second try has been used */ again?: boolean; /** the event being played, so that closing the page never replays or repeats a round */ live?: Contest; prize?: number; pbs?: string[] }
