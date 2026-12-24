import { useState } from 'react';
import { BUILDINGS } from '../data/buildings';
import { SPORTS, eventLabel, eventOf, goldLevel, type EventDef, type SportId } from '../data/sports';
import { GIFTS } from '../data/gifts';
import { REGIONS, TRIALS, TRIAL_LIST, type Aim, type RegionId, type TrialId } from '../data/trials';
import { ageOf, appeal, askMet, askText, beds, boarders, dayRating, drained, openSports, placesOf, stipend, trialEvents, trialKey } from '../sim/athletes';
import * as G from '../sim/game';
import type { Game, Prospect } from '../sim/types';
import { MONTHS, fmt, markValue, monthOf, yearOf } from '../sim/world';
import { act, setSpeed, ui } from '../store';
import { sfx } from '../audio';
import { AFace, Btn, Coin, Face, GoldBar, Icon, Medals, Place, faceOf, outlook, tint } from './bits';
import { Side } from './side';
import { Card } from './card';
import { Abilities } from './training';

const hope = (g: Game, p: Prospect) => { const v = p.a.pot + p.a.fog - goldLevel(yearOf(g) + 5); return v > 1 ? ['Future champion', 'gold'] : v > -4 ? ['Medal material', 'good'] : v > -9 ? ['Could surprise', 'mid'] : ['Squad filler', 'low']; };
const Beds = ({ g }: { g: Game }) => <><Icon n="bed" s={18} /> {Math.max(0, beds(g) - boarders(g))} free of {beds(g)}</>;
/** What a candidate needs before joining, as short tags. */
function Needs({ g, p }: { g: Game; p: Prospect }) {
  const w = G.signWhy(g, p), full = w?.k === 'place' || w?.k === 'venue' ? w.t : null;
  return <span className="needs"><em className={`tag ${!p.a.far ? '' : boarders(g) < beds(g) ? 'good' : 'warn'}`}><Icon n={p.a.far ? 'bed' : 'home'} s={14} />{p.a.far ? 'From far, needs a bed' : 'Lives nearby'}</em>{p.ask && <em className={`tag ${askMet(g, p.a, p.ask) ? 'good' : 'warn'}`}>{askText(p.a, p.ask)}</em>}<em className="tag"><Coin v={stipend(g, p.a)} /> a month</em>{p.a.study && <em className="tag">Studies: 5 free half-days</em>}{full && <em className="tag bad">{full}</em>}</span>;
}

export function TrialsPanel({ g, sport }: { g: Game; id?: TrialId; sport?: SportId }) {
  const T = g.trial, sports = openSports(g).filter((s) => s !== 'football' && trialEvents(g, { sport: s }).length), evs = trialEvents(g).sort((a, b) => sports.indexOf(a.sport) - sports.indexOf(b.sport)), [pick, setPick] = useState<string>((evs.find((e) => e.sport === (sport ?? 'athletics') && !g.athletes.some((a) => a.ev === e.id)) ?? evs.find((e) => e.sport === (sport ?? 'athletics')) ?? evs[0])?.id ?? ''), [reg, setReg] = useState<RegionId>('coast'), [open, setOpen] = useState<SportId | null>(null);
  return <Side title="Trials" tools={<span className="tool"><Beds g={g} /></span>}>
    {T && <div className="note good job"><b>{T.ev ? `${eventOf(T.ev).name}: ${TRIALS[T.k].name.toLowerCase()}` : T.region ? `Scouts in ${REGIONS[T.region].name.toLowerCase()}` : TRIALS[T.k].name}</b><span>Ready in {MONTHS[monthOf({ t: T.due } as Game)]}</span><i><b style={{ width: `${((g.t - T.from + 0.3) / (T.due - T.from)) * 100}%` }} /></i></div>}
    {g.wanted.length > 0 && <section><h3>Waiting to join</h3><ul className="rows">{g.wanted.map(({ p, until }) => { const why = G.signWhy(g, p); return <li key={p.a.id}><div className="row"><AFace g={g} a={p.a} s={50} /><span className="who"><b>{p.a.name}</b><small>{eventLabel(eventOf(p.a.ev), yearOf(g))}, {hope(g, p)[0].toLowerCase()}</small>{why && why.k !== 'money' ? <span className="no">{why.k === 'ask' ? askText(p.a, p.ask!) : why.t}</span> : <small>Until {MONTHS[until % 12].slice(0, 3)} {1893 + Math.floor(until / 12)}</small>}</span>{!why || why.k === 'money' ? <Btn kind="main" sound="coin" off={!!why} on={() => act((x) => G.sign(x, p))}>Sign <Coin v={p.fee} /></Btn> : <Btn kind="quiet" on={() => act((x) => G.dropWanted(x, p.a.id))}>Forget</Btn>}</div></li>; })}</ul></section>}
    {evs.length > 0 && <label className="field evpick">Event <select value={pick} onChange={(e) => setPick(e.target.value)}>{sports.map((x) => <optgroup key={x} label={SPORTS[x].name}>{evs.filter((e) => e.sport === x).map((e) => { const n = g.athletes.filter((a) => a.ev === e.id).length; return <option key={e.id} value={e.id}>{eventLabel(e, yearOf(g) + 1)}{n ? ` (${n} here)` : ''}</option>; })}</optgroup>)}</select></label>}
    <ul className="trialkinds">{TRIAL_LIST.map((d) => { const m: Aim = d.one ? { ev: pick } : d.id === 'trip' ? { region: reg } : {}, why = G.trialWhy(g, d.id, m), dry = drained(g, trialKey(d.id, m));
      return <li key={d.id}><div><b>{d.name}{d.one && pick ? `, ${eventOf(pick).name.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}` : ''}</b><small>{d.does}</small></div>
        {d.id === 'trip' && !why?.startsWith('Needs') && <select aria-label="Region" value={reg} onChange={(e) => setReg(e.target.value as RegionId)}>{(Object.keys(REGIONS) as RegionId[]).map((x) => <option key={x} value={x}>{REGIONS[x].name}: {REGIONS[x].does.toLowerCase()}</option>)}</select>}
        <footer><span><small>{d.months} month{d.months > 1 ? 's' : ''}{dry > 0.25 ? '' : `, about ${d.n} people`}</small>{dry > 0.25 && <em className="tag warn">Held recently: fewer faces</em>}</span>
          {why === 'Needs a residence' ? <Btn on={() => ui({ panel: { k: 'build', tab: 'support' } })}>Needs a residence</Btn> : <Btn off={!!why} sound="coin" on={() => { act((x) => G.holdTrial(x, d.id, m)); setSpeed(2); ui({ panel: null }); }}>{why && why !== 'Not enough money' ? why : <>Hold it <Coin v={G.trialCost(g, d.id)} /></>}</Btn>}</footer></li>; })}</ul>
    <section><h3>What draws people here</h3><ul className="pulls">{sports.map((x) => { const q = appeal(g, x), pl = placesOf(g, x); return <li key={x}><button type="button" aria-expanded={open === x} onClick={() => { sfx.click(); setOpen(open === x ? null : x); }}><span>{SPORTS[x].name}</span><i><b style={{ width: `${q.total}%`, background: SPORTS[x].color }} /></i><em>{q.total}</em></button>
      {open === x && <div>{q.parts.map((z) => <p key={z.n}><span>{z.n}</span><i><b style={{ width: `${(z.v / z.max) * 100}%` }} /></i><small>{Math.round(z.v)} of {z.max}</small></p>)}<small>{pl.used} of {pl.of} training places taken in the {BUILDINGS[SPORTS[x].home].name.toLowerCase()}. Natural talent: {GIFTS.filter((q) => q.sports.includes(x)).map((q) => `${q.name.toLowerCase()} ${g.gifts[q.id]}`).join(', ')} out of 5.</small></div>}</li>; })}</ul><p className="hint">A higher number brings more people, and better ones.</p></section>
  </Side>;
}

/** Today's result and the best the scouts can imagine, in the language of the event. */
const inWords = (g: Game, e: EventDef, v: number) => (e.gold ? fmt(e, markValue(e, v, yearOf(g))) : `${Math.round(v)}`);
function Now({ g, p }: { g: Game; p: Prospect }) {
  const e = eventOf(p.a.ev), day = p.day ?? dayRating(g, p.a), best = Math.max(day + 0.6, p.a.pot + p.a.fog + (dayRating(g, p.a) - p.a.skill)), guess = Math.abs(p.a.fog) > 3.5 && !p.tested;
  return <div className="now2"><span><small>{e.gold ? 'Today' : 'Level today'}</small><b>{inWords(g, e, day)}</b></span><span><small>{guess ? 'Might reach' : 'Could reach'}</small><b className={hope(g, p)[1]}>{inWords(g, e, best)}{guess ? '?' : ''}</b></span></div>;
}
export function Scout({ g, list, title }: { g: Game; list: Prospect[]; title: string }) {
  const y = yearOf(g), [room, setRoom] = useState<Prospect | null>(null), why0 = room && G.signWhy(g, room), few = list.length <= 3, one = list.length > 1 && list.every((p) => p.rank), ev = one ? eventOf(list[0].a.ev) : null, target = ev && (ev.gold ? `About ${fmt(ev, markValue(ev, goldLevel(g.next), g.next))} wins in ${g.next}.` : `Level ${Math.round(goldLevel(g.next))} wins in ${g.next}.`);
  const done = () => act((x) => { x.modals.shift(); });
  if (room && why0 && (why0.k === 'bed' || why0.k === 'place')) {
    const l = g.athletes.filter((a) => !a.team && (why0.k === 'bed' ? a.far : SPORTS[a.sport].home === SPORTS[room.a.sport].home)).sort((a, b) => outlook(g, a).d - outlook(g, b).d).slice(0, 8);
    return <Card wide title={`Make room for ${room.a.name}`} foot={<Btn kind="main" on={() => setRoom(null)}>Back</Btn>}><p className="hint">Who should leave to free a {why0.k === 'bed' ? 'bed' : 'training place'}?</p><ul className="rows">{l.map((a) => <li key={a.id}><div className="row"><AFace g={g} a={a} s={48} /><span className="who"><b>{a.name}</b><small>{eventLabel(eventOf(a.ev), y)}, {ageOf(g, a)}</small><GoldBar g={g} a={a} /></span><Medals m={a.medals} /><Btn on={() => { act((x) => G.leave(x, x.athletes.find((q) => q.id === a.id)!)); setRoom(null); }}>Release</Btn></div></li>)}</ul></Card>;
  }
  return <Card wide title={title} foot={<><span className="grow beds"><Beds g={g} /> beds &nbsp; <Coin v={g.money} /></span><Btn kind="main" on={done}>{list.length ? 'That is all' : 'Continue'}</Btn></>}>
    {target && <p className="sub">{target} Older athletes are better today, younger ones have further to go.</p>}
    {list.length ? <ul className={`cands n${list.length} ${few ? 'few' : ''}`}>{list.map((p) => { const [t, c] = hope(g, p), why = G.signWhy(g, p), hold = why && why.k !== 'money', same = g.athletes.filter((a) => a.ev === p.a.ev).length; return <li key={p.a.id}>
      <div className="top2"><Face f={faceOf(g, p.a)} s={few ? 104 : 68} bg={tint(p.a.sport)} /><span className="who"><b>{p.a.name}</b><small><strong>{ageOf(g, p.a)} years old</strong>{one ? '' : `, ${eventLabel(eventOf(p.a.ev), y)}`}</small><em className={c}>{t}</em>{same > 0 && !one && <small>You have {same === 1 ? 'one' : same} already</small>}</span>{p.rank && <Place n={p.rank} />}</div><Now g={g} p={p} />
      {few && <p className="quote">{p.pitch}</p>}<Abilities g={g} a={p.a} small /><Needs g={g} p={p} />
      <div className="acts">{hold ? <Btn cls="grow" on={() => act((x) => G.shortlist(x, p))} off={g.wanted.length >= G.WANTED_MAX} title="They wait up to 18 months. Sign them once you have what they need.">Keep in touch</Btn> : <Btn kind="main" cls="grow" sound="coin" off={!!why} on={() => act((x) => G.sign(x, p))}>Sign <Coin v={p.fee} /></Btn>}
        {(why?.k === 'bed' || why?.k === 'place') && g.athletes.some((a) => !a.team) && <Btn on={() => setRoom(p)}>Make room</Btn>}
        {!p.tested && !hold && <Btn off={g.money < G.testCost(g)} title="A second look: how good can they really get?" on={() => act((x) => G.testAgain(x, x.modals[0].k === 'scout' ? x.modals[0].list.find((q) => q.a.id === p.a.id)! : p))}>Test <Coin v={G.testCost(g)} /></Btn>}</div>
</li>; })}</ul> : <p className="lead">Nobody left to see.</p>}
  </Card>;
}
