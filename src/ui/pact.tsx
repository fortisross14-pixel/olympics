import { useState } from 'react';
import { BUILDINGS } from '../data/buildings';
import { hostOf } from '../data/methods';
import { SPORTS, eventsIn, type SportId } from '../data/sports';
import { homeOf } from '../sim/athletes';
import * as G from '../sim/game';
import type { Game, Modal } from '../sim/types';
import { act } from '../store';
import { sfx } from '../audio';
import { Btn, Coin, Flag, Icon } from './bits';
import { Card } from './card';

/** The agreement with the Olympic committee, at the table and later in the office. */
const NAME = ['Careful', 'Fair', 'Bold'] as const;
const n1 = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
/** What a sport would need from us: the venue, and whether it stands. */
function Venue({ g, s }: { g: Game; s: SportId }) {
  const b = BUILDINGS[SPORTS[s].home], up = homeOf(g, s), wip = g.buildings.some((q) => q.b === SPORTS[s].home);
  return up ? <small className="good">{b.name} ready</small> : wip ? <small>{b.name} being built</small> : <small>{b.name}, <Coin v={G.placeCost(g, SPORTS[s].home)} /></small>;
}
const people = (g: Game, s: SportId) => g.athletes.filter((a) => a.sport === s).length;
export function Agreement({ g, m }: { g: Game; m: Extract<Modal, { k: 'cycle' }> }) {
  const h = hostOf(m.year), offers = m.offers ?? [], ok = G.pactSports(g), [k, setK] = useState<0 | 1 | 2>(1), o = offers[k];
  const [pick, setPick] = useState<SportId[]>(() => ok.filter((s) => people(g, s) || (g.t > 0 && homeOf(g, s))).slice(0, offers[1]?.sports ?? 0)), [err, setErr] = useState('');
  if (!o) return <Card title={`${h.city} ${m.year}`} foot={<Btn kind="main" on={() => act((x) => { x.modals.shift(); })}>Begin</Btn>}><p className="lead">{m.goal.text}</p></Card>;
  const evs = eventsIn(m.year), over = pick.length - o.sports, gone = g.athletes.filter((a) => !pick.includes(a.sport)), full = G.peopleOf(g) - gone.length - o.places;
  const flip = (s: SportId) => { sfx.click(); setErr(''); setPick(pick.includes(s) ? pick.filter((x) => x !== s) : pick.length < o.sports ? [...pick, s] : ((out) => [...pick.filter((x) => x !== out), s])([...pick].sort((a, b) => people(g, a) - people(g, b))[0])); };
  return <Card wide title={<><Flag c={h.nat} w={44} /> The agreement for {h.city} {m.year}</>} foot={<><span className="grow">{err || over > 0 ? <em className="no">{err || `One agreement, ${n1(o.sports, 'sport')}: take ${over} away`}</em> : gone.length ? <em className="no">{n1(gone.length, 'athlete')} will go home</em> : full > 0 ? <span className="hint">You keep everybody, but sign nobody new until {full} have left.</span> : <span className="hint">{h.note}</span>}</span><Btn kind="main" cls="big" sound="good" off={!pick.length || over > 0} on={() => { const e = act((x) => G.signPact(x, k, pick)); if (e) setErr(e); }}>{pick.length ? 'Shake hands' : 'Choose a sport'}</Btn></>}>
    <p className="sub">How ambitious do you want to be? More places come with a harder target.</p>
    <div className="three offers" role="radiogroup" aria-label="Agreement">{offers.map((q) => <button type="button" key={q.k} role="radio" aria-checked={k === q.k} className={`opt ${k === q.k ? 'on' : ''}`} onClick={() => { sfx.click(); setErr(''); setK(q.k); }}><small>{NAME[q.k]}</small><b className="big">{n1(q.places, 'athlete')}</b><b>in {n1(q.sports, 'sport')}</b><span className="aim"><Icon n="star" s={18} /> {q.goal.text}</span><small>Met: <Coin v={q.prize} plus /> and trust +{G.TRUST.met[q.k]}</small><small>Missed: trust −{-G.TRUST.miss[q.k]}</small>{q.cash > 0 && <small className="good"><Coin v={q.cash} plus /> right away</small>}</button>)}</div>
    {(m.lines?.length ?? 0) > 1 && <p className="why3">{m.lines!.map(([t, v], i) => <span key={t}>{t} <b>{i && v > 0 ? '+' : v < 0 ? '−' : ''}{Math.abs(v)}</b></span>)}</p>}
    <h3>Which sports? <small>{pick.length} of {o.sports}</small></h3>
    <div className="evchips sportsel">{ok.map((s) => { const on = pick.includes(s), n = people(g, s), e = evs.filter((x) => x.sport === s).length; return <button type="button" key={s} aria-pressed={on} className={on ? 'on' : ''} onClick={() => flip(s)}><b>{SPORTS[s].name}</b><small>{n1(e, 'event')}{n ? `, ${n1(n, 'athlete')} here` : ''}</small><Venue g={g} s={s} /></button>; })}</div>
  </Card>;
}
/** The same agreement during the four years: what is used, what is left, and one favour of each kind. */
export function PactBox({ g }: { g: Game }) {
  const p = g.pact, [err, setErr] = useState(''), more = G.pactSports(g).filter((s) => !p.sports.includes(s)), room = p.max - p.sports.length;
  const used: Array<[string, number, number]> = [['Athletes', G.peopleOf(g), p.places], ['Sports', p.sports.length, p.max], ['Coaches', g.coaches.length, p.coaches]];
  const ask = (k: 'place' | 'sport', t: string) => { const w = G.askWhy(g, k); return <Btn off={!!w} title={w ?? undefined} sound="good" on={() => setErr(act((x) => G.askMore(x, k)) ?? '')}>{w ?? <>{t} <small>trust −{G.askCost(g, k)}</small></>}</Btn>; };
  return <section className="pact"><h3>{G.inShort(g) ? 'Limits of this scenario' : 'Agreement with the committee'}</h3><div className="used">{used.map(([t, n, of]) => <span key={t} className={n >= of ? 'full' : ''}><b>{n}<small> of {of}</small></b><small>{t}</small></span>)}</div>
    <p className="hint">{p.sports.map((s) => SPORTS[s].name).join(', ')}.{!G.inShort(g) && ` The next agreement depends on ${g.next}.${G.awe(g) < 0.6 ? ' With a team this big, one medal earns less trust.' : ''}`}</p>
    {room > 0 && more.length > 0 && <><p><b>Room for {room === 1 ? 'one more sport' : `${room} more sports`}</b></p><div className="chips">{more.map((s) => <button type="button" key={s} onClick={() => { sfx.click(); setErr(act((x) => G.addSport(x, s)) ?? ''); }}>{SPORTS[s].name}</button>)}</div></>}
    {!G.inShort(g) && <div className="picks">{ask('place', `Ask for ${n1(G.extraPlaces(g), 'more place')}`)}{ask('sport', 'Ask for another sport')}</div>}{err && <p className="note bad" role="alert">{err}</p>}</section>;
}
