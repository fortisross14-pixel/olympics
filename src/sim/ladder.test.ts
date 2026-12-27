import { expect, test } from 'vitest';
import { CAMPAIGNS, SCENES, sceneOf } from '../data/scenes';
import { campOpen, lockOf, newsOf, nextUp, openLevels, starsOf, type Stars } from './ladder';

const E = CAMPAIGNS[0].stops.map((s) => s.id), win = (c: number, n: number, s = 1): Stars => Object.fromEntries(CAMPAIGNS[c].stops.slice(0, n).map((x) => [x.id, s]));
test('three campaigns of twelve different levels, all of them real', () => {
  const all = CAMPAIGNS.flatMap((c) => c.stops.map((s) => s.id)); expect(CAMPAIGNS.map((c) => c.stops.length)).toEqual([12, 12, 12]); expect(new Set(all).size).toBe(36); for (const id of all) expect(sceneOf(id), id).toBeTruthy(); expect(SCENES.length).toBeGreaterThanOrEqual(36);
});
test('two levels at first, and every win opens one more', () => {
  expect(openLevels({})).toEqual(E.slice(0, 2)); expect(openLevels(win(0, 1))).toEqual(E.slice(0, 3)); expect(openLevels(win(0, 2))).toEqual(E.slice(0, 4)); expect(openLevels({ [E[1]]: 1 })).toEqual(E.slice(0, 3));
});
test('level 6 asks for seven stars, level 12 for fifteen, and nothing slips past them', () => {
  expect(lockOf(win(0, 5), 0, 5)).toMatchObject({ k: 'stars', have: 5, of: 7 }); expect(lockOf(win(0, 5), 0, 6)).not.toBeNull(); expect(lockOf({ ...win(0, 5), [E[0]]: 3 }, 0, 5)).toBeNull();
  // without the five wins it is the wins that are missing, however many stars there are
  expect(lockOf(win(0, 3, 3), 0, 5)).toMatchObject({ k: 'wins', n: 1 }); expect(lockOf(win(0, 4, 3), 0, 5)).toBeNull();
  expect(lockOf(win(0, 11), 0, 11)).toMatchObject({ k: 'stars', have: 11, of: 15 }); expect(lockOf({ ...win(0, 11), [E[0]]: 3, [E[1]]: 3 }, 0, 11)).toBeNull();
});
test('the next campaign opens with level 6 of the ones before', () => {
  expect([0, 1, 2].map((c) => campOpen({}, c))).toEqual([true, false, false]); expect(campOpen(win(0, 5, 3), 1)).toBe(false); expect([0, 1, 2].map((c) => campOpen(win(0, 6), c))).toEqual([true, true, false]); expect(campOpen({ ...win(0, 6), ...win(1, 6) }, 2)).toBe(true); expect(lockOf(win(0, 5, 3), 1, 0)).toEqual({ k: 'camp' });
  expect(newsOf(win(0, 5, 2), win(0, 6, 2)).join('|')).toMatch(/Level 8 is open.*The Americas/);
});
test('nobody can get stuck: with every open level won three times over there is always a next one', () => {
  let got: Stars = {}; for (let i = 0; i < 36; i++) { const next = openLevels(got).find((id) => !got[id]); expect(next, `after ${i}`).toBeTruthy(); got = { ...got, [next!]: 3 }; } expect(CAMPAIGNS.map((_, c) => starsOf(got, c))).toEqual([36, 36, 36]); expect(nextUp(got, 0)).toBe(0); expect(nextUp({}, 0)).toBe(0);
});
