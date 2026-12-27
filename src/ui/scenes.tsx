import { useState } from 'react';
import { CAMPAIGNS } from '../data/scenes';
import * as G from '../sim/game';
import { newsOf, openLevels, starsOf, type Stars } from '../sim/ladder';
import type { Game } from '../sim/types';
import { S, act, begin, bump, freshScene, saveNow, ui } from '../store';
import { keepStars, stars } from '../progress';
import { sfx } from '../audio';
import { Btn, Flag, Icon } from './bits';
import { Card } from './card';

/** Stars won out of three. */
export const Rate = ({ n, s = 20 }: { n: number; s?: number }) => <span className="rate" role="img" aria-label={`${n} of 3 stars`}>{[1, 2, 3].map((i) => <Icon key={i} n={i <= n ? 'star' : 'star0'} s={s} />)}</span>;
/** One line about the campaign, for the first screen. */
const LEVELS = CAMPAIGNS.reduce((n, c) => n + c.stops.length, 0);
export const campaignLine = (got: Stars) => { const n = CAMPAIGNS.reduce((a, _, c) => a + starsOf(got, c), 0); return n ? `${n} of ${LEVELS * 3} stars` : `${LEVELS} levels on three maps`; };
/** Conditions with how far they have come. */
export const Lines = ({ g }: { g: Game }) => <ul className="goals3">{G.sceneLines(g).map((l) => <li key={l.grade} className={l.ok && !l.late ? 'did' : ''}><Icon n={l.ok && !l.late ? 'star' : 'star0'} s={24} /><span>{l.text}</span><b>{l.late ? (l.of ? `now ${l.got.toLocaleString('en-GB')}` : l.ok ? 'so far' : 'taken') : l.ok ? <Icon n="check" s={18} /> : l.of > 1 ? `${l.got.toLocaleString('en-GB')} of ${l.of.toLocaleString('en-GB')}` : ''}</b></li>)}</ul>;
export function Brief({ g }: { g: Game }) {
  const s = G.sceneNow(g)!; return <Card title={<><Flag c={g.nat} w={44} /> {s.name}</>} foot={<Btn kind="main" cls="big" on={() => act((x) => { x.modals.shift(); })}>Take the keys</Btn>}><p className="lead">{s.story}</p><Lines g={g} /><p className="hint">{s.tip}</p></Card>;
}
/** The end of a level: the stars, what they open, and the way back to the map. */
export function SceneEnd({ g }: { g: Game }) {
  const s = G.sceneNow(g)!, n = g.sc!.grade ?? 0, [news] = useState(() => { const was = { ...stars() }; if (n) keepStars(s.id, n); const old = new Set(openLevels(was)); if (n > (was[s.id] ?? 0)) S.ui.opened = openLevels(stars()).filter((x) => !old.has(x)); return newsOf(was, stars()); });
  const map = () => { void saveNow().then((ok) => { sfx.open(); if (ok) ui({ screen: 'start', menu: false, speed: 0, panel: null, level: s.id }); }); };
  return <Card title={n ? s.name : 'Not this time'} foot={<><Btn on={() => act((x) => { x.modals.shift(); })}>{n ? 'Stay on this campus' : 'Play on anyway'}</Btn><Btn on={() => { sfx.fanfare(); begin(freshScene(s.id, g.nat)); bump(); }}>Try again</Btn><Btn kind="main" cls="big" sound={null} on={map}>To the map</Btn></>}>
    <div className="endrow"><Rate n={n} s={62} /><div><Lines g={g} /><p className="lead">{G.sceneWhy(g)}</p></div></div>{news.length > 0 && <ul className="opens">{news.map((t) => <li key={t}><Icon n="unlock" s={22} />{t}</li>)}</ul>}<p className="hint">Trying again starts over in slot {S.ui.slot}.</p></Card>;
}
