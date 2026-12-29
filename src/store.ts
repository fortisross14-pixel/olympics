import type { PowerId } from './data/powers';
import { useSyncExternalStore } from 'react';
import { newGame, week, type Setup } from './sim/game';
import { readSave } from './sim/valid';
import { copyNow, holds, keepYear, own, slots, store, storeNow, taken, wake, type Slot } from './save';
import { giftsFor, type Gifts } from './data/gifts';
import { sceneOf } from './data/scenes';
import type { Game } from './sim/types';
import type { BuildingId, SportId } from './data/sports';

/** The game object is changed in place; `bump` tells the screen to look again. */
export type Panel = null | { k: 'office'; tab?: 'pact' } | { k: 'nationals'; sport?: SportId } | { k: 'build'; tab?: 'venue' | 'wing' | 'support' | 'looks' } | { k: 'season'; key?: string } | { k: 'squad'; sport?: SportId } | { k: 'athlete'; id: number; tab?: 'overview' | 'training' | 'marks' | 'career' } | { k: 'coaches'; id?: number; tab?: 'ours' | 'hire' | 'staff' } | { k: 'sports' } | { k: 'sport'; id: SportId } | { k: 'money'; tab?: 'budget' | 'backers' | 'programmes' } | { k: 'world'; tab?: 'rank' | 'nations' | 'games' | 'heroes' | 'marks'; ev?: string } | { k: 'building'; id: number } | { k: 'trials'; sport?: SportId } | { k: 'research'; id?: string } | { k: 'powers'; id?: PowerId };
/** What the last person put down will gain there, shown over the building for a moment. */
export interface Hit { n: number; b: number; who: number; /** null: they rest */ up: number | null; stars: 0 | 1 | 2 | 3; note: string; color: string }
export interface Placing { b: BuildingId; move?: number; ok: boolean; why: string | null; helps: string[] }
/** What the finger paints on the grounds. */
export type Brush = 0 | 1 | 'wipe' | BuildingId;
export interface UI { hit?: Hit | null; screen: 'start' | 'play'; panel: Panel; speed: 0 | 1 | 2 | 3; last: 1 | 2 | 3; placing: Placing | null; brush: Brush | null; menu: boolean; /** the question asked of the map */ lens: 'road' | 'room' | 'care' | 'works' | 'wear' | null; follow?: number; slot: Slot; /** the last save did not work */ unsaved: boolean; /** when the game was last safely stored */ savedAt: number; /** played by finger */ touch: boolean; /** this game was opened in another window */ away: boolean; /** an athlete hanging from the finger, and the building underneath */ carry: { id: number; over: number } | null; /** the campaign level we just came from, and what it opened */ level?: string; opened?: string[]; /** just put somewhere: choose the work */ work: { id: number; b: number } | null }
export const S: { g: Game | null; ui: UI; v: number } = { g: null, v: 0, ui: { screen: 'start', panel: null, speed: 0, last: 2, placing: null, brush: null, menu: false, lens: null, slot: 1, unsaved: false, savedAt: 0, away: false, carry: null, work: null, touch: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches } };
const subs = new Set<() => void>();
export function bump(): void { S.v++; subs.forEach((f) => f()); }
export function useStore(): typeof S { useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => S.v); return S; }
export function ui(p: Partial<UI>): void { Object.assign(S.ui, p); bump(); }
export const setSpeed = (n: 0 | 1 | 2 | 3) => ui(n ? { speed: n, last: n } : { speed: 0 });
/** Run an action on the game; returns its complaint, if any. */
export function act<T>(f: (g: Game) => T): T { const r = f(S.g!); saveSoon(); bump(); return r; }

let timer = 0, due = 0, yearKept = 0, kept = '', sure = false;
const playing = () => !!S.g && S.ui.screen === 'play';
export function saveSoon(ms = 350): void { const at = Date.now() + ms; if (timer && due <= at) return; clearTimeout(timer); due = at; timer = window.setTimeout(() => void saveNow(), ms); }
export async function saveNow(): Promise<boolean> {
  clearTimeout(timer); timer = 0; if (!playing()) return false;
  const g = S.g, slot = S.ui.slot, json = JSON.stringify(g), k = await store(slot, json); if (S.g !== g || !playing()) return k === 'ok';
  if (k === 'taken') { if (sure) { stepBack(); return false; } return moveOver(); }
  const ok = k === 'ok'; if (ok) { kept = json; sure = true; S.ui.savedAt = Date.now(); const y = Math.floor(g!.t / 12); if (y !== yearKept) { yearKept = y; void keepYear(slot, json); } }
  if (ok === S.ui.unsaved) ui({ unsaved: !ok }); if (!ok) saveSoon(4000); return ok;
}
/** A new game was about to land on one that only turned up later: it takes the next free slot instead. */
async function moveOver(): Promise<boolean> {
  const l = await findSaves(), n = l.findIndex((x) => !x) + 1; if (!n) { ui({ unsaved: true }); return false; }
  own(n as Slot, 0); S.ui.slot = n as Slot; return saveNow();
}
/** Save, then read it back and compare: for the player who wants to be certain. */
export async function saveChecked(): Promise<boolean> { const ok = await saveNow(); if (!ok || !S.g) return false; const good = await holds(S.ui.slot, kept); if (!good) ui({ unsaved: true }); return good; }
/** Called while the page is closing or going to sleep, when nothing slow may run. A game that has not changed is left alone. */
export function saveClosing(): void { clearTimeout(timer); timer = 0; if (!playing()) return; const json = JSON.stringify(S.g); if (json !== kept) storeNow(S.ui.slot, json); else copyNow(); }
/** The tablet is back: start on a new connection, and step back if the game went on in another window. */
export async function waking(): Promise<void> { wake(); if (!playing()) return; const g = S.g; if (await taken(S.ui.slot)) { if (S.g === g && playing()) stepBack(); } else if (JSON.stringify(S.g) !== kept) saveSoon(); }
function stepBack(): void { clearTimeout(timer); timer = 0; ui({ screen: 'start', menu: false, speed: 0, panel: null, placing: null, brush: null, away: true }); }
export const findSaves = () => slots<Game>(readSave);
export { readSave };
/** The installed game and a browser tab share their saves. The window that opened a game last keeps it; the other steps back without saving over it. */
const me = Math.random(), line = typeof BroadcastChannel === 'function' && typeof window === 'object' ? new BroadcastChannel('world-of-sport') : null;
if (line) line.onmessage = (e: MessageEvent<{ from: number; slot: Slot }>) => { if (e.data.from === me || !playing() || e.data.slot !== S.ui.slot) return; stepBack(); };
/** Play this game in this slot. `from` is when the copy it came from was saved, 0 for a new one; leave it out to go on in the slot already open. */
export function begin(g: Game, slot: Slot = S.ui.slot, from?: number): void { line?.postMessage({ from: me, slot }); if (from !== undefined) { own(slot, from); sure = from > 0; } kept = ''; S.g = g; yearKept = -1; Object.assign(S.ui, { screen: 'play', panel: null, speed: 0, placing: null, brush: null, menu: false, slot, unsaved: false, away: false }); saveSoon(); bump(); }
export const freshScene = (id: string, nat?: string, gifts?: Gifts) => { const s = sceneOf(id)!, n = (s.any && nat) || s.nat; return newGame(n, undefined, gifts ?? giftsFor(n), { from: s.from, scene: s }); };
export const fresh = (nat: string, gifts?: Gifts, setup?: Setup) => newGame(nat, undefined, gifts, setup);
/** Seconds per month at each speed. */
export const PACE = [0, 5, 2.2, 0.55];
let acc = 0;
export function tick(dt: number): void {
  const g = S.g; if (!g || S.ui.screen !== 'play' || !S.ui.speed || g.modals.length || g.games || S.ui.placing || S.ui.brush !== null || S.ui.menu) return;
  const one = PACE[S.ui.speed] / 4; acc += dt; if (acc < one) return; acc = Math.min(acc - one, one); week(g); saveSoon(1200); bump();
}
/** Straight to the next thing that needs a decision, a year at most. */
export function skipAhead(): void { const g = S.g; if (!g || g.modals.length || g.games) return; acc = 0; const busy = () => g.buildings.filter((b) => b.wip > 0).length + g.study.length + g.jobs.length, was = busy(); for (let i = 0; i < 48 && !g.modals.length && !g.games && busy() >= was; i++) week(g); S.ui.speed = 0; saveSoon(); bump(); }
export const running = () => !!(S.g && S.ui.speed && !S.g.modals.length && !S.g.games && !S.ui.placing && S.ui.brush === null && !S.ui.menu);
export const monthPart = () => ((S.g?.wk ?? 0) + (running() ? Math.min(1, (acc / PACE[S.ui.speed]) * 4) : 0)) / 4;
