import { useState } from 'react';
import * as G from '../sim/game';
import type { Game, Modal, Motion } from '../sim/types';
import { MONTHS, monthOf, yearOf } from '../sim/world';
import { act } from '../store';
import { sfx } from '../audio';
import { Btn, Coin, Face, Icon } from './bits';
import { Card } from './card';

/** The committee meeting: up to three proposals, and one of them can be backed. */
function Price({ m }: { m: Motion }) {
  if (m.gain) return <><Coin v={m.gain} plus /> <small>now</small></>;
  if (m.per < 0) return <><Coin v={-m.per} plus /> <small>a month</small></>;
  if (!m.cost && !m.per) return <>Free</>;
  return <>{m.cost > 0 && <><Coin v={m.cost} /> <small>now</small></>}{m.cost > 0 && m.per > 0 && <small> and </small>}{m.per > 0 && <><span className="coin"><i aria-hidden="true" />{m.per < 10 ? m.per : Math.round(m.per)}</span> <small>a month</small></>}</>;
}
export function Meeting({ g, m }: { g: Game; m: Extract<Modal, { k: 'board' }> }) {
  const [i, setI] = useState<number | null>(null), q = i === null ? null : m.list[i], why = q && G.motionWhy(g, q), [err, setErr] = useState('');
  return <Card wide title={`Committee meeting, ${MONTHS[monthOf(g)]} ${yearOf(g)}`} foot={<><span className="grow">{err || why ? <em className="no">{err || why}</em> : <span className="hint">You have <Coin v={g.money} /></span>}</span><Btn on={() => act((x) => G.closeBoard(x))}>None of these</Btn><Btn kind="main" cls="big" sound="good" off={!q || !!why} on={() => { const e = act((x) => G.backMotion(x, i!)); if (e) setErr(e); }}>{q ? 'Back this one' : 'Choose one'}</Btn></>}>
    <p className="sub">There is time and money for one of these.</p>
    <div className={`motions n${m.list.length}`} role="radiogroup" aria-label="Proposals">{m.list.map((x, n) => { if (!G.stands(g, x)) return null; const t = G.saying(g, x), who = G.member(g, x.seat), s = G.SEATS[x.seat]; return <button type="button" key={x.id} role="radio" aria-checked={i === n} className={`motion ${i === n ? 'on' : ''}`} onClick={() => { sfx.click(); setErr(''); setI(n); }}>
      <span className="chair" style={{ borderColor: s.color }}><Face f={{ seed: who.seed, sex: who.sex, nat: g.nat, age: who.age, year: yearOf(g), outfit: 'suit' }} s={76} bg={`color-mix(in srgb, ${s.color} 30%, #f0efe6)`} /><span><b>{who.name}</b><small>{s.name}</small></span></span>
      <span className="fact">{t.fact}</span><b className="what">{t.title}</b>
      <span className="pro"><Icon n="check" s={20} />{t.gets}</span>{t.but && <span className="con"><Icon n="clock" s={20} />{t.but}</span>}<span className="price"><Price m={x} /></span></button>; })}</div></Card>;
}
/** What has been decided and is still running, on the committee's page. */
export function Running({ g }: { g: Game }) {
  if (!g.board.on.length) return null;
  return <section><h3>Decisions under way</h3><ul className="running">{g.board.on.map((d) => { const p = G.isPromise(d), left = d.until - g.t; return <li key={d.uid}><span className="who"><b>{G.deedName(d)}</b><small>until {G.when(d.until)}{d.per > 0 ? <>, <Coin v={d.per} /> a month</> : null}</small></span>{p && <em className={`tag ${left <= 6 ? 'bad' : 'warn'}`}>{d.got} of {d.n}</em>}</li>; })}</ul></section>;
}
