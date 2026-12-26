/// <reference types="vite/client" />
import { expect, test } from 'vitest';
import { botPlay } from './bot';
import old from './fixtures/v4-1894.json?raw';
import { readSave } from './valid';

test('a game saved before the committee agreement opens and plays on', () => {
  const r = readSave(old); if (!r.ok) throw new Error(r.why); const g = r.g;
  expect(r.from).toBe(4); expect(g.pact.places).toBeGreaterThanOrEqual(g.athletes.filter((a) => !a.team).length); for (const a of g.athletes) expect(g.pact.sports).toContain(a.sport);
  botPlay(g, { venues: [], smart: true } as unknown as Parameters<typeof botPlay>[1], 1897); expect(g.history.length).toBe(1); expect(readSave(JSON.stringify(g)).ok).toBe(true);
});
