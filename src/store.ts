import { useSyncExternalStore } from 'react';
import { VERSION, month, newGame } from './sim/game';
import type { Game } from './sim/types';
import type { BuildingId, SportId } from './data/sports';

/** The game object is changed in place; `bump` tells the screen to look again. */
export type Panel = null | { k: 'build' } | { k: 'squad' } | { k: 'athlete'; id: number } | { k: 'sports' } | { k: 'sport'; id: SportId } | { k: 'money' } | { k: 'records' } | { k: 'building'; id: number };
export interface Placing { b: BuildingId; move?: number; ok: boolean; why: string | null; helps: string[]; sx: number; sy: number }
export interface UI { screen: 'start' | 'play'; panel: Panel; speed: 0 | 1 | 2 | 3; last: 1 | 2 | 3; placing: Placing | null; menu: boolean; follow?: number }
export const S: { g: Game | null; ui: UI; v: number } = { g: null, v: 0, ui: { screen: 'start', panel: null, speed: 0, last: 2, placing: null, menu: false } };
const subs = new Set<() => void>();
export function bump(): void { S.v++; subs.forEach((f) => f()); }
export function useStore(): typeof S { useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => S.v); return S; }
export function ui(p: Partial<UI>): void { Object.assign(S.ui, p); bump(); }
export const setSpeed = (n: 0 | 1 | 2 | 3) => ui(n ? { speed: n, last: n } : { speed: 0 });
/** Run an action on the game; returns its complaint, if any. */
export function act<T>(f: (g: Game) => T): T { const r = f(S.g!); saveSoon(); bump(); return r; }

const KEY = 'world-of-sport-save';
let timer = 0;
export function saveSoon(): void { if (!timer) timer = window.setTimeout(saveNow, 1200); }
export function saveNow(): boolean { clearTimeout(timer); timer = 0; if (!S.g || S.ui.screen !== 'play') return false; try { localStorage.setItem(KEY, JSON.stringify(S.g)); return true; } catch { return false; } }
export function readSave(text?: string): Game | null { try { const g = JSON.parse(text ?? localStorage.getItem(KEY) ?? 'null') as Game | null; return g && g.v === VERSION && Array.isArray(g.athletes) && Array.isArray(g.buildings) && typeof g.nat === 'string' && typeof g.t === 'number' ? g : null; } catch { return null; } }
export function begin(g: Game): void { S.g = g; Object.assign(S.ui, { screen: 'play', panel: null, speed: 0, placing: null, menu: false }); saveSoon(); bump(); }
export const fresh = (nat: string) => newGame(nat);
/** Seconds per month at each speed. */
export const PACE = [0, 5, 2.2, 0.55];
let acc = 0;
export function tick(dt: number): void {
  const g = S.g; if (!g || S.ui.screen !== 'play' || !S.ui.speed || g.modals.length || g.games || S.ui.placing || S.ui.menu) return;
  acc += dt; if (acc < PACE[S.ui.speed]) return; acc = 0; month(g); saveSoon(); bump();
}
export const running = () => !!(S.g && S.ui.speed && !S.g.modals.length && !S.g.games && !S.ui.placing && !S.ui.menu);
export const monthPart = () => (running() ? Math.min(1, acc / PACE[S.ui.speed]) : 0);
