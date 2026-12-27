import url from '../assets/people.bin?url';
import { eventOf, type SportId } from '../data/sports';
import { hash } from '../sim/rng';
import { useMaker, type Rig, type Wear } from './body';
import type { FaceData } from './face';
import { buildFigure, dress, type BodyData } from './figure';
import type { Look } from './look';

/** The sculpted people: eight bodies and eighteen heads in one file (made by tools/pack-people.mjs), dressed and coloured here. */
type Part = ['i16' | 'u16' | 'u8', number, number, number];
type Lists<K extends string> = Record<K, Part>;
type BodyEntry = Omit<BodyData, 'pos' | 'idx' | 'mid' | 'low' | 'k' | 'w' | 'arm' | 'leg'> & { L: Lists<'pos' | 'idx' | 'mid' | 'low' | 'k' | 'w' | 'arm' | 'leg'> };
type FaceEntry = Pick<FaceData, 'eyes' | 'marks'> & { na: number; ne: number; L: Lists<'pos' | 'idx' | 'low' | 'ao' | 'skull'> };
let buf: ArrayBuffer | null = null, base = 0, head: { bodies: Record<string, BodyEntry>; faces: Record<string, FaceEntry> } | null = null;
const read = ([t, at, n, by]: Part): number[] => { const a = t === 'i16' ? new Int16Array(buf!, base + at, n) : t === 'u16' ? new Uint16Array(buf!, base + at, n) : new Uint8Array(buf!, base + at, n), o = new Array<number>(n); for (let i = 0; i < n; i++) o[i] = a[i] / by; return o; };
const bodies = new Map<string, BodyData>(), faces = new Map<string, FaceData>();
function body(n: string): BodyData { let d = bodies.get(n); if (!d) { const { L, ...r } = head!.bodies[n]; bodies.set(n, (d = { ...r, pos: read(L.pos), idx: read(L.idx), mid: read(L.mid), low: read(L.low), k: read(L.k), w: read(L.w), arm: read(L.arm), leg: read(L.leg) } as BodyData)); } return d; }
function face(n: string): FaceData { let d = faces.get(n); if (!d) { const { L, na, ne, ...r } = head!.faces[n]; faces.set(n, (d = { ...r, pos: read(L.pos), idx: read(L.idx), low: read(L.low), ao: read(L.ao), skull: { na, ne, r: read(L.skull) } })); } return d; }

/** What kind of body an event asks for: how often each one is seen. */
export type Build = 'thin' | 'normal' | 'strong' | 'heavy';
const BUILDS: Record<string, Partial<Record<Build, number>>> = {
  sprint: { normal: 5, strong: 4, thin: 1 }, distance: { thin: 1 }, throw: { heavy: 3, strong: 1 }, swim: { strong: 3, normal: 3 }, lift: { heavy: 3, strong: 1 }, wrest: { strong: 3, heavy: 2 }, fence: { thin: 2, normal: 3 }, tennis: { normal: 3, thin: 2 },
  shoot: { normal: 3, thin: 1, heavy: 2 }, row: { strong: 3, normal: 2 }, bike: { thin: 3, normal: 2 }, track: { strong: 3, normal: 1 }, box: { strong: 4, heavy: 1 }, bow: { normal: 3, heavy: 1, thin: 1 }, foot: { normal: 3, thin: 2, strong: 1 }, horse: { thin: 2, normal: 2 }, gym: { strong: 2, normal: 1 }, judo: { heavy: 2, strong: 2, normal: 1 }, tri: { thin: 3, normal: 2 }, climb: { thin: 3, strong: 1 },
};
const ANY: Partial<Record<Build, number>> = { normal: 4, thin: 2, strong: 2, heavy: 2 }, SMALL: Partial<Record<Build, number>> = { thin: 2, normal: 2 };
const FAM: Partial<Record<SportId, string>> = { athletics: 'sprint', swimming: 'swim', weightlifting: 'lift', wrestling: 'wrest', fencing: 'fence', tennis: 'tennis', shooting: 'shoot', gymnastics: 'gym', cycling: 'bike', rowing: 'row', boxing: 'box', archery: 'bow', football: 'foot', equestrian: 'horse', judo: 'judo', triathlon: 'tri', climbing: 'climb' };
const choose = <T extends string>(w: Partial<Record<T, number>>, h: number): T => { const l = Object.entries(w) as Array<[T, number]>; let r = (h % 1000) / 1000 * l.reduce((s, [, v]) => s + v, 0); for (const [k, v] of l) if ((r -= v) < 0) return k; return l[0][0]; };
/** Settled by the person and the event alone, so somebody keeps the same body and face for their whole career. */
export function buildFor(seed: number, sex: 'M' | 'W', sport?: SportId, ev?: string): Build {
  const fam = ev ? eventOf(ev)?.fam : sport && FAM[sport]; return choose(!fam ? ANY : fam === 'gym' && sex === 'W' ? SMALL : BUILDS[fam] ?? ANY, hash('build' + seed));
}
const BODY = { M: { thin: 'man_thin', normal: 'man_normal', strong: 'man_muscular', heavy: 'man_heavy' }, W: { thin: 'woman_thin', normal: 'woman_normal', strong: 'woman_curvy', heavy: 'woman_heavy' } } as const;
const lean = { man_1: 3, man_4: 2, man_5: 3, man_7: 2 }, slim = { woman_1: 2, woman_2: 3, woman_5: 2, woman_6: 3, woman_7: 2 };
const FACES: Record<'M' | 'W', Record<Build, Record<string, number>>> = {
  M: { thin: { ...lean, man_6: 2 }, normal: { ...lean, man_7: 4, man_8: 1 }, strong: { man_7: 3, man_8: 3, man_2: 3, man_5: 1 }, heavy: { man_3: 3, man_9: 3, man_2: 2, man_8: 1 } },
  W: { thin: slim, normal: slim, strong: { ...slim, woman_7: 1, woman_8: 2 }, heavy: { woman_3: 3, woman_8: 3, woman_6: 1, woman_9: 1 } },
};
/** Coaches and visitors who never competed can be any age, so the two oldest faces are theirs. */
const OLDER = { M: { man_4: 2, man_9: 2 }, W: { woman_4: 3, woman_9: 3 } } as const;
export const modelsFor = (k: Look): [string, string] => { const b = k.build ?? 'normal'; return [BODY[k.sex][b], choose<string>(k.idle ? { ...FACES[k.sex][b], ...OLDER[k.sex] } : FACES[k.sex][b], hash('face' + k.seed))]; };

let done = false; const waiting: Array<() => void> = [];
/** Runs once the people can be drawn, or once it is clear that they cannot and the simple figures stand in. */
export function whenPeople(f: () => void): () => void { if (done) { f(); return () => {}; } waiting.push(f); return () => { const i = waiting.indexOf(f); if (i >= 0) waiting.splice(i, 1); }; }
export const peopleReady = (): boolean => done;
function make(k: Look, wear: Wear, detail: 0 | 1 | 2): Rig { const [b, f] = modelsFor(k), d = body(b); return buildFigure(d, k, dress(d, wear), detail, face(f)); }
let asked = false;
export function loadPeople(): void {
  if (asked) return; asked = true;
  const go = async (n: number): Promise<void> => {
    try { const r = await fetch(url); if (!r.ok) throw new Error(`answer ${r.status}`); const b = await r.arrayBuffer(), len = new DataView(b).getUint32(0, true); head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, len))); buf = b; base = 4 + len; useMaker(make); }
    catch (e) { if (n < 3) { await new Promise((ok) => setTimeout(ok, 700 * (n + 1))); return go(n + 1); } console.warn('The sculpted people did not load:', e); }
  };
  void go(0).then(() => { done = true; for (const f of waiting.splice(0)) f(); });
}
