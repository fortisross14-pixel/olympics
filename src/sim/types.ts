import type { BuildingId, SportId } from '../data/sports';
import type { Three } from '../data/training';
import type { Gifts } from '../data/gifts';
import type { TrialRun } from '../data/trials';

export type Load = 0 | 1 | 2 | 3;
export type Comp = 0 | 1 | 2;

export interface LogLine { y: number; what: string; ev: string; place: number; mark?: string }
export interface Athlete {
  id: number; seed: number; name: string; sex: 'M' | 'W'; sport: SportId; ev: string;
  born: number; since: number;
  skill: number; pot: number; form: number; fat: number; nerve: number; mor: number; inj: number;
  /** strength, fitness, technique now, and how far each can go; skill and pot are their mix for the event */
  ab: Three; cap: Three;
  /** half-days a week in the gym, at the venue and on technique; the rest of the twelve are free */
  plan: Three;
  /** what they enjoy: gym, venue, technique, free time, competing */
  likes: number;
  /** far from home: needs a bed */ far?: boolean; /** studies: was promised five free half-days */ study?: boolean;
  load: Load; comp: Comp; lever: string;
  /** the sport's own gauge, 0..100 */
  g: number;
  trait: TraitId;
  /** how far off our estimate of the potential may be */
  fog: number;
  medals: [number, number, number];
  games: number[];
  pb?: { r: number; mark: string; y: number };
  /** best performance in the qualifying window */
  qr: number;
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
export interface Prospect { a: Athlete; fee: number; pitch: string; ask?: Ask; tested?: boolean; /** how they did at the trial, in rating points, and their place */ day?: number; rank?: number }
export interface Wanted { p: Prospect; until: number; told?: boolean }
export interface Study { id: string; left: number; total: number }
export interface Coach { id: number; seed: number; name: string; sex: 'M' | 'W'; q: number; wage: number; born: number; ex?: string; /** the ability they teach best */ sp?: number }
export interface Rival { id: number; seed: number; name: string; nat: string; sex: 'M' | 'W'; born: number; peak: number; at: number; g: number; s: number; b: number; w?: number }
export interface Building { id: number; b: BuildingId; x: number; z: number; r: 0 | 1; lv: number; /** months until finished */ wip: number; who?: { seed: number; name: string; year: number; born: number; sex: 'M' | 'W' } }
export interface Podium { n: string; c: string; s: number; m?: string; me?: 1; b?: number }
export interface GamesResult { y: number; city: string; table: Record<string, [number, number, number]>; ev: Record<string, Podium[]>; off?: string }
export interface Rec { m: string; v: number; n: string; c: string; y: number }
export interface Goal { kind: 'top8' | 'medals' | 'gold'; n: number; text: string }
export interface Legend { id: number; seed: number; name: string; sex: 'M' | 'W'; sport: SportId; ev: string; born: number; from: number; to: number; medals: [number, number, number]; log: LogLine[]; pb?: string; team?: boolean }

export interface CardChoice { label: string; result: string; fx: Fx }
export interface Fx { money?: number; trust?: number; morale?: number; skill?: number; injury?: number; nerve?: number; fat?: number; prospect?: number; ban?: number; leave?: boolean; monthly?: number; form?: number; fame?: number; risk?: [number, Fx, string]; skip?: boolean; pot?: number }
export type Modal =
  | { k: 'welcome' }
  | { k: 'cycle'; goal: Goal; year: number }
  | { k: 'news'; title: string; text: string; tone?: 'war' | 'good' }
  | { k: 'scout'; list: Prospect[]; title: string; from?: string }
  | { k: 'card'; id: string; ath?: number; done?: string }
  | { k: 'meet'; name: string; lines: MeetLine[]; money: number }
  | { k: 'qualify'; lines: Array<{ id: number; ok: boolean; why: string }> }
  | { k: 'select' }
  | { k: 'retire'; ids: number[] }
  | { k: 'review'; y: number }
  | { k: 'method'; ids: string[] }
  | { k: 'end' };
export interface MeetLine { id: number; ev: string; place: number; mark?: string; pb?: boolean; win: string; nat: string }
export interface Toast { id: number; text: string; tone: 'good' | 'bad' | 'info'; ath?: number }
export interface Sponsor { name: string; monthly: number; until: number }

export interface Game {
  v: number; seed: number; tick: number; nat: string;
  /** months since January 1893 */
  t: number;
  money: number; trust: number; fame: number;
  land: number; buildings: Building[]; athletes: Athlete[];
  coaches: Partial<Record<SportId, Coach>>; auto: Partial<Record<SportId, boolean>>;
  pool: Coach[];
  /** what the nation is naturally good at */ gifts: Gifts;
  /** research done */ methods: string[]; study: Study[]; /** ideas brought home from the Games: half price */ ideas: string[];
  trial: TrialRun | null; trialLog: Record<string, number>; wanted: Wanted[];
  monthly: Array<{ n: string; v: number; until: number }>;
  rivals: Record<string, Rival[]>;
  history: GamesResult[]; records: Record<string, Rec>; ours: Record<string, Rec>;
  legends: Legend[]; goal: Goal | null; next: number;
  modals: Modal[]; toasts: Toast[];
  games: null | GamesState;
  seen: string[]; book: Array<{ t: number; in: number; out: number }>;
  route: 0 | 1 | 2; skipGames?: number; ended?: boolean; tips: string[];
}
export interface GamesState { y: number; entries: Array<{ ev: string; ids: number[] }>; order: string[]; i: number; res: GamesResult; phase: 'open' | 'run' | 'close'; best: number }
