import { useSyncExternalStore } from 'react';
import { newGame, week, type Setup } from './sim/game';
import { readSave } from './sim/valid';
import { keepYear, slots, store, storeNow, type Slot } from './save';
import type { Gifts } from './data/gifts';
import type { Game } from './sim/types';
import type { BuildingId, SportId } from './data/sports';

/** The game object is changed in place; `bump` tells the screen to look again. */
export type Panel = null | { k: 'office' } | { k: 'build'; tab?: 'venue' | 'support' | 'looks' } | { k: 'season'; key?: string } | { k: 'squad'; sport?: SportId } | { k: 'athlete'; id: number; tab?: 'overview' | 'training' | 'marks' | 'career' } | { k: 'coaches'; id?: number; tab?: 'ours' | 'hire' | 'staff' } | { k: 'sports' } | { k: 'sport'; id: SportId } | { k: 'money'; tab?: 'budget' | 'backers' | 'programmes' } | { k: 'world'; tab?: 'rank' | 'nations' | 'games' | 'heroes' | 'marks'; ev?: string } | { k: 'building'; id: number } | { k: 'trials'; sport?: SportId } | { k: 'research'; id?: string };
export interface Placing { b: BuildingId; move?: number; ok: boolean; why: string | null; helps: string[] }
/** What the finger paints on the grounds. */
export type Brush = 0 | 1 | 'wipe' | BuildingId;
export interface UI { screen: 'start' | 'play'; panel: Panel; speed: 0 | 1 | 2 | 3; last: 1 | 2 | 3; placing: Placing | null; brush: Brush | null; menu: boolean; follow?: number; slot: Slot; /** the last save did not work */ unsaved: boolean; /** played by finger */ touch: boolean; /** this game was opened in another window */ away: boolean }
export const S: { g: Game | null; ui: UI; v: number } = { g: null, v: 0, ui: { screen: 'start', panel: null, speed: 0, last: 2, placing: null, brush: null, menu: false, slot: 1, unsaved: false, away: false, touch: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches } };
const subs = new Set<() => void>();
export function bump(): void { S.v++; subs.forEach((f) => f()); }
export function useStore(): typeof S { useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => S.v); return S; }
export function ui(p: Partial<UI>): void { Object.assign(S.ui, p); bump(); }
export const setSpeed = (n: 0 | 1 | 2 | 3) => ui(n ? { speed: n, last: n } : { speed: 0 });
/** Run an action on the game; returns its complaint, if any. */
export function act<T>(f: (g: Game) => T): T { const r = f(S.g!); saveSoon(); bump(); return r; }

let timer = 0, yearKept = 0;
const playing = () => !!S.g && S.ui.screen === 'play';
export function saveSoon(): void { if (!timer) timer = window.setTimeout(() => void saveNow(), 350); }
export async function saveNow(): Promise<boolean> {
  clearTimeout(timer); timer = 0; if (!playing()) return false;
  const json = JSON.stringify(S.g), y = Math.floor(S.g!.t / 12); if (y !== yearKept) { yearKept = y; void keepYear(S.ui.slot, json); }
  const ok = await store(S.ui.slot, json); if (ok === S.ui.unsaved) ui({ unsaved: !ok }); return ok;
}
/** Called while the page is closing, when nothing slow may run. */
export function saveClosing(): void { clearTimeout(timer); timer = 0; if (playing()) storeNow(S.ui.slot, JSON.stringify(S.g)); }
export const findSaves = () => slots<Game>(readSave);
export { readSave };
/** The installed game and a browser tab share their saves. The window that opened a game last keeps it; the other steps back without saving over it. */
const me = Math.random(), line = typeof BroadcastChannel === 'function' && typeof window === 'object' ? new BroadcastChannel('world-of-sport') : null;
if (line) line.onmessage = (e: MessageEvent<{ from: number; slot: Slot }>) => { if (e.data.from === me || !playing() || e.data.slot !== S.ui.slot) return; clearTimeout(timer); timer = 0; ui({ screen: 'start', menu: false, speed: 0, panel: null, placing: null, brush: null, away: true }); };
export function begin(g: Game, slot: Slot = S.ui.slot): void { line?.postMessage({ from: me, slot }); S.g = g; yearKept = -1; Object.assign(S.ui, { screen: 'play', panel: null, speed: 0, placing: null, brush: null, menu: false, slot, unsaved: false, away: false }); saveSoon(); bump(); }
export const fresh = (nat: string, gifts?: Gifts, setup?: Setup) => newGame(nat, undefined, gifts, setup);
/** Seconds per month at each speed. */
export const PACE = [0, 5, 2.2, 0.55];
let acc = 0;
export function tick(dt: number): void {
  const g = S.g; if (!g || S.ui.screen !== 'play' || !S.ui.speed || g.modals.length || g.games || S.ui.placing || S.ui.brush !== null || S.ui.menu) return;
  const one = PACE[S.ui.speed] / 4; acc += dt; if (acc < one) return; acc = Math.min(acc - one, one); week(g); saveSoon(); bump();
}
/** Straight to the next thing that needs a decision, a year at most. */
export function skipAhead(): void { const g = S.g; if (!g || g.modals.length || g.games) return; acc = 0; const busy = () => g.buildings.filter((b) => b.wip > 0).length + g.study.length + g.jobs.length, was = busy(); for (let i = 0; i < 48 && !g.modals.length && !g.games && busy() >= was; i++) week(g); S.ui.speed = 0; saveSoon(); bump(); }
export const running = () => !!(S.g && S.ui.speed && !S.g.modals.length && !S.g.games && !S.ui.placing && S.ui.brush === null && !S.ui.menu);
export const monthPart = () => ((S.g?.wk ?? 0) + (running() ? Math.min(1, (acc / PACE[S.ui.speed]) * 4) : 0)) / 4;
