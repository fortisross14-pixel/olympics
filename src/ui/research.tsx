import { useState } from 'react';
import { BRANCHES, methodOf, type Branch, type Method } from '../data/methods';
import * as G from '../sim/game';
import type { Game } from '../sim/types';
import { act, ui } from '../store';
import { Btn, Coin } from './bits';
import { Side } from './side';

/** "30 years early: 3.4 times the price" */
export function timing(g: Game, m: Method): { t: string; c: 'good' | 'warn' | 'bad' | '' } {
  const k = G.aheadBy(g, m), f = G.studyPrice(g, m).factor, yrs = `${Math.abs(k)} year${Math.abs(k) === 1 ? '' : 's'}`;
  return k > 0 ? { t: `${yrs} early: ${f < 1.95 ? `${Math.round((f - 1) * 100)}% dearer` : `${f.toFixed(1)} times the price`}`, c: f > 2 ? 'bad' : 'warn' } : k < -1 ? { t: `Known for ${yrs}: ${Math.round((1 - f) * 100)}% off`, c: 'good' } : { t: 'The usual price today', c: '' };
}
export function ResearchPanel({ g, id }: { g: Game; id?: string }) {
  const [b, setB] = useState<Branch | 'all'>(id ? methodOf(id).branch : 'all'), all = G.projects(g), slots = G.studySlots(g);
  const l = all.filter((m) => (b === 'all' || m.branch === b) && !g.study.some((x) => x.id === m.id)).sort((x, y) => Number(y.id === id) - Number(x.id === id) || Number(g.ideas.includes(y.id)) - Number(g.ideas.includes(x.id)) || Number(!!(x.after && !G.known(g, x.after))) - Number(!!(y.after && !G.known(g, y.after))) || x.from - y.from);
  if (!G.canStudy(g)) { const w = G.whyNot(g, 'study'), soon = [...all].sort((x, y) => x.from - y.from).slice(0, 5), up = g.buildings.find((q) => q.b === 'study'); return <Side title="Research"><p className="lead">{up ? 'The research office is being built.' : 'Somebody has to do the thinking. Open a small research office first.'}</p>{!up && <Btn kind="main" cls="big" off={!!w} on={() => ui({ placing: { b: 'study', ok: false, why: null, helps: [] }, panel: null })}>{w && w !== 'Not enough money' ? w : <>Build the office <Coin v={G.placeCost(g, 'study')} /></>}</Btn>}<h3>What people are talking about</h3><ul className="studies">{soon.map((m) => <li key={m.id}><span className="yr">{m.from}</span><div><b>{m.name}</b><small>{m.does}</small></div></li>)}</ul></Side>; }
  return <Side title="Research" tools={<span className="tool">{g.study.length} of {slots} running</span>}>
    {g.study.map((x) => { const m = methodOf(x.id); return <div key={x.id} className="note good job"><b>{m.name}</b><span>{x.left} month{x.left > 1 ? 's' : ''} to go</span><i><b style={{ width: `${((x.total - x.left + 0.2) / x.total) * 100}%` }} /></i></div>; })}
    {!g.study.length && <p className="hint">The year is when the rest of the world gets there. Go earlier for a head start, or wait and copy cheaply. After twenty years it is common knowledge and free.</p>}
    <div className="chips" role="group" aria-label="Kind of research">{([['all', 'All'], ...BRANCHES] as Array<[Branch | 'all', string]>).filter(([k]) => k === 'all' || all.some((m) => m.branch === k)).map(([k, n]) => <button type="button" key={k} className={b === k ? 'on' : ''} aria-pressed={b === k} onClick={() => setB(k)}>{n}</button>)}</div>
    <ul className="studies">{l.map((m) => { const q = G.studyPrice(g, m), why = G.studyWhy(g, m), T = timing(g, m); return <li key={m.id} className={m.id === id ? 'hot' : ''}><span className={`yr ${T.c}`}>{m.from}</span><div><b>{m.name}</b><small>{m.does}</small><span className="needs"><em className={`tag ${T.c}`}>{T.t}</em>{q.idea && <em className="tag good">Idea from the Games: half price</em>}</span></div>
      <footer><small>{q.months} month{q.months > 1 ? 's' : ''}</small><Btn off={!!why} sound="coin" on={() => act((x) => G.startStudy(x, m.id))}>{why && why !== 'Not enough money' ? why : <>Start <Coin v={q.cost} /></>}</Btn></footer></li>; })}</ul>
    {!l.length && <p className="lead">Nothing left here for now.</p>}
    {g.methods.length > 0 && <section><h3>What we know</h3><ul className="near on">{g.methods.map((k) => { const m = methodOf(k); return <li key={k} className="on"><b>{m.name}.</b> {m.does}</li>; })}</ul></section>}
  </Side>;
}
