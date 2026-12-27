import { expect, test } from 'vitest';
import { SCENES } from '../data/scenes';
import { BUILDINGS } from '../data/buildings';
import { SPORTS, eventOf } from '../data/sports';
import * as G from './game';
import { passes, start } from './scenes.check';
import { readSave } from './valid';

test('every challenge starts with what its card says', () => {
  for (const s of SCENES) {
    const g = start(s.id, 5); expect(g.sc!.id).toBe(s.id); expect(s.goals.length).toBe(3); expect(G.landOf(g)).toBeTruthy();
    if (!s.any) { const here = s.crew.filter((h) => !h.waits).length; if (s.fill) expect(g.athletes.length).toBeGreaterThan(here + 5); else expect(g.athletes.length).toBe(here); expect(g.wanted.length).toBe(s.crew.length - here); expect(g.coaches.length).toBe(s.coach.length); expect(g.buildings.length).toBe(s.put.length + (s.more?.length ?? 0)); }
    if (s.sports) { expect(g.athletes.length).toBeLessThanOrEqual(g.pact.places); expect(g.coaches.length).toBeLessThanOrEqual(g.pact.coaches); if (s.coach.length) expect(g.athletes.filter((a) => a.coach === undefined)).toEqual([]); }
    for (const b of g.buildings) { const p = G.sizeOf(b), at = `${s.id} ${b.b}`; expect(b.x + p.w <= G.landOf(g).w && b.z + p.d <= G.landOf(g).d, at).toBe(true); expect(b.lv, at).toBeLessThanOrEqual(BUILDINGS[b.b].max); expect(G.linked(g, b), at).toBe(true); for (const o of g.buildings) if (o.id > b.id) { const q = G.sizeOf(o); expect(b.x < o.x + q.w && b.x + p.w > o.x && b.z < o.z + q.d && b.z + p.d > o.z, `${at} on ${o.b}`).toBe(false); } }
    for (const h of s.crew) expect(eventOf(h.ev).from).toBeLessThanOrEqual(s.last); for (const x of s.sports ?? []) expect(SPORTS[x]).toBeTruthy();
    expect(G.gradeOf(G.sceneLines(g))).toBe(0); expect(readSave(JSON.stringify(g)).ok).toBe(true);
  }
});
test('goals about who won count the right people', () => {
  const g = start('old-hand', 5), s = G.sceneNow(g)!, a = g.athletes[0], b = g.athletes[1], mine = (ev: string, ids: number[], place: number) => ({ ev, ids, place, n: 'x' }) as never, put = (y: number, l: never[], table = {}) => g.history.push({ y, city: 'x', table, ev: {}, mine: l });
  put(1912, [mine('rifle', [a.id], 1), mine('100m', [b.id], 2), mine('longjump', [b.id], 3)], { SWE: [1, 1, 1], AUS: [1, 0, 5] });
  const n = (q: object) => G.sceneCount(g, s, { n: 1, ...q } as never).got;
  expect(n({ k: 'medals', old: 40 })).toBe(1); expect(n({ k: 'medals', young: 30 })).toBe(2); expect(n({ k: 'medals', sex: 'W' })).toBe(0); expect(n({ k: 'same' })).toBe(2); expect(n({ k: 'same', gold: true })).toBe(1);
  expect(n({ k: 'spread' })).toBe(2); expect(n({ k: 'spread', gold: true })).toBe(1); expect(n({ k: 'ahead', nat: 'AUS' })).toBe(1); expect(n({ k: 'ahead', nat: 'GBR' })).toBe(1);
});
test('the legacy can be played with any country', () => { const g = start('legacy', 3, 'KEN'); expect(g.nat).toBe('KEN'); expect(g.athletes).toEqual([]); expect(g.modals.some((m) => m.k === 'cycle')).toBe(true); expect(G.sceneLines(g).map((l) => l.of)).toEqual([200, 10, 10]); });
passes('first-medal', { N: 40, least: 0.75 });
passes('against-odds', { N: 40, least: 0.35, venues: ['tennis', 'gym'], first: ['tennis'] });
passes('nation-of-swords', { N: 40, least: 0.4 });
passes('across-the-ocean', { N: 16, least: 0.6 });
