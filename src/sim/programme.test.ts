import { expect, test } from 'vitest';
import { EVENTS, SPORTS, eventsIn } from '../data/sports';

test('the programme grows as designed', () => {
  const n = (y: number) => eventsIn(y).length;
  expect(n(1896)).toBe(12);
  expect(eventsIn(1920).every((e) => e.sex !== 'W')).toBe(true);
  expect(n(1920)).toBeGreaterThanOrEqual(18); expect(n(1920)).toBeLessThanOrEqual(20);
  expect(eventsIn(1932).filter((e) => e.sex === 'W').length).toBeGreaterThanOrEqual(5);
  expect(n(1980)).toBeGreaterThanOrEqual(30); expect(n(1980)).toBeLessThanOrEqual(40);
  expect(n(2000)).toBeGreaterThan(50);
  expect(new Set(eventsIn(1980).map((e) => e.sport)).size).toBeGreaterThanOrEqual(15);
  for (const e of EVENTS) expect(SPORTS[e.sport]).toBeTruthy();
});
