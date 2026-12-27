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
    if (s.sports) { expect(g.athletes.length).toBeLessThanOrEqual(g.pact.places); expect(g.coaches.length).toBeLessThanOrEqual(g.pact.coaches); expect(g.athletes.filter((a) => a.coach === undefined)).toEqual([]); }
    for (const b of g.buildings) { const p = G.sizeOf(b), at = `${s.id} ${b.b}`; expect(b.x + p.w <= G.landOf(g).w && b.z + p.d <= G.landOf(g).d, at).toBe(true); expect(b.lv, at).toBeLessThanOrEqual(BUILDINGS[b.b].max); expect(G.linked(g, b), at).toBe(true); for (const o of g.buildings) if (o.id > b.id) { const q = G.sizeOf(o); expect(b.x < o.x + q.w && b.x + p.w > o.x && b.z < o.z + q.d && b.z + p.d > o.z, `${at} on ${o.b}`).toBe(false); } }
    for (const h of s.crew) expect(eventOf(h.ev).from).toBeLessThanOrEqual(s.last); for (const x of s.sports ?? []) expect(SPORTS[x]).toBeTruthy();
    expect(G.gradeOf(G.sceneLines(g))).toBe(0); expect(readSave(JSON.stringify(g)).ok).toBe(true);
  }
});
test('the legacy can be played with any country', () => { const g = start('legacy', 3, 'KEN'); expect(g.nat).toBe('KEN'); expect(g.athletes).toEqual([]); expect(g.modals.some((m) => m.k === 'cycle')).toBe(true); expect(G.sceneLines(g).map((l) => l.of)).toEqual([200, 10, 10]); });
passes('first-medal', { N: 40, least: 0.75 });
passes('against-odds', { N: 40, least: 0.35, venues: ['tennis', 'gym'], first: ['tennis'] });
passes('nation-of-swords', { N: 40, least: 0.4 });
passes('across-the-ocean', { N: 16, least: 0.6 });
