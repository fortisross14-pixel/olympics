import { GRADE, SCENES, sceneOf, type Scene } from '../data/scenes';
import * as G from '../sim/game';
import type { Game } from '../sim/types';
import { S, act, begin, bump, freshScene } from '../store';
import { sfx } from '../audio';
import { Btn, Flag, Icon } from './bits';
import { Card } from './card';

/** Best grade of every challenge. Kept outside the save slots, and rebuilt from any saved game that still remembers. */
const KEY = 'wos-challenges';
export function grades(games: Array<Game | null | undefined> = []): Record<string, number> {
  let o: Record<string, number> = {}; try { const x = JSON.parse(localStorage.getItem(KEY) ?? '{}'); if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) if (sceneOf(k) && typeof v === 'number') o[k] = v; } catch { o = {}; }
  for (const g of games) if (g?.sc?.grade) o[g.sc.id] = Math.max(o[g.sc.id] ?? 0, g.sc.grade); return o;
}
export function keepGrade(id: string, n: number): void { const o = grades(); if ((o[id] ?? 0) >= n) return; o[id] = n; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* the saved game still knows */ } }
export const Medal = ({ n, s = 34 }: { n: number; s?: number }) => <i className={`gmedal g${n}`} style={{ width: s, height: s }} aria-label={n ? `${GRADE[n]} earned` : 'Not finished yet'}>{n ? <Icon n="star" s={s * 0.56} /> : null}</i>;
/** The list on the first screen. */
export function Challenges({ got, go, off }: { got: Record<string, number>; go: (s: Scene) => void; off: boolean }) {
  return <ul className="scenes">{SCENES.map((s, i) => <li key={s.id}><button type="button" disabled={off} className={!Object.keys(got).length && !i ? 'hot' : ''} onClick={() => go(s)}><Flag c={s.nat} w={62} /><span className="who"><b>{s.name}</b><small>{s.from} to {s.last}. {s.learn}</small><em>{s.goals[0].text}</em></span><Medal n={got[s.id] ?? 0} /></button></li>)}</ul>;
}
/** Conditions with how far they have come. */
export const Lines = ({ g }: { g: Game }) => <ul className="goals3">{G.sceneLines(g).map((l) => <li key={l.grade} className={l.ok && !l.late ? 'did' : ''}><Medal n={l.grade} s={26} /><span>{l.text}</span><b>{l.late ? `now ${l.got}` : l.ok ? <Icon n="check" s={18} /> : l.of > 1 ? `${l.got} of ${l.of}` : ''}</b></li>)}</ul>;
export function Brief({ g }: { g: Game }) {
  const s = G.sceneNow(g)!; return <Card title={<><Flag c={s.nat} w={44} /> {s.name}</>} foot={<Btn kind="main" cls="big" on={() => act((x) => { x.modals.shift(); })}>Take the keys</Btn>}><p className="lead">{s.story}</p><Lines g={g} /><p className="hint">{s.tip}</p></Card>;
}
/** The end of a challenge. */
export function SceneEnd({ g }: { g: Game }) {
  const s = G.sceneNow(g)!, n = g.sc!.grade ?? 0, next = SCENES[SCENES.indexOf(s) + 1]; if (n) keepGrade(s.id, n);
  const start = (x: Scene) => { sfx.fanfare(); begin(freshScene(x.id)); bump(); };
  return <Card title={n ? `${GRADE[n]}: ${s.name}` : 'Not this time'} foot={<><Btn on={() => act((x) => { x.modals.shift(); })}>{n ? 'Keep playing this campus' : 'Play on anyway'}</Btn><Btn on={() => start(s)}>Try again</Btn>{n > 0 && next && <Btn kind="main" cls="big" on={() => start(next)}>Next: {next.name}</Btn>}</>}>
    <div className="endrow"><Medal n={n} s={108} /><div><Lines g={g} /><p className="lead">{G.sceneWhy(g)}</p></div></div><p className="hint">Trying again or going on uses this saved game, slot {S.ui.slot}.</p></Card>;
}
