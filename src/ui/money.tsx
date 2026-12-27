import { useState } from 'react';
import { FUND } from '../sim/athletes';
import { PROGRAMMES, needText, waysOf } from '../data/institution';
import { SPORTS } from '../data/sports';
import * as G from '../sim/game';
import type { Game } from '../sim/types';
import { MONTHS, yearOf } from '../sim/world';
import { act } from '../store';
import { Btn, Coin, Icon, Line, Seg } from './bits';
import { hostOf, isWar } from '../data/methods';
import { Side } from './side';
import { BudgetBox } from './budget';

export const until = (t: number) => `${MONTHS[t % 12].slice(0, 3)} ${1893 + Math.floor(t / 12)}`;
export function MoneyPanel({ g, tab }: { g: Game; tab?: 'budget' | 'backers' | 'programmes' }) {
  const [t, setT] = useState(tab ?? 'budget'), [err, setErr] = useState<string | null>(null), L = G.ledger(g), top = Math.max(...L.in.map((x) => x[1]), ...L.out.map((x) => x[1]), 1), sum = (l: Array<[string, number]>) => l.reduce((n, x) => n + x[1], 0), y = yearOf(g), slots = G.dealSlots(g);
  const row = ([n, v]: [string, number], c: string) => <li key={n}><span>{n}</span><i><b className={c} style={{ width: `${(Math.abs(v) / top) * 100}%` }} /></i><Coin v={v} /></li>;
  return <Side title="Money"><div className="purse"><p className="num"><Coin v={g.money} /></p><p className={L.net < 0 ? 'no' : 'good'}><Coin v={L.net} plus /> a month{L.net < 0 && g.money > 0 ? `, lasts ${Math.max(0, Math.floor(g.money / -L.net))} months` : ''}</p></div>
    {g.admin > g.t && <p className="note bad">The state runs the books until {until(g.admin)}. Nothing new can be started.</p>}
    {g.loan && <p className="note">State loan: <Coin v={g.loan.monthly} /> a month until {until(g.t + g.loan.left)}.</p>}
    {!isWar(yearOf(g), g.t % 12) && g.athletes.length > 0 && <div className={`tripbox ${g.trip ? 'on' : ''}`}><Icon n={g.trip ? 'lock' : 'season'} s={26} /><span className="who"><b>{g.trip ? <><Coin v={g.trip} /> kept for {hostOf(g.next).city}</> : <>The trip to {hostOf(g.next).city}: about <Coin v={G.tripNeed(g)} /></>}</b><small>{g.trip ? (g.trip < G.tripNeed(g) ? `Everybody would cost ${G.tripNeed(g)}` : 'Enough for everybody') : 'If all your athletes go'}</small></span>{g.trip ? <>{g.trip < G.tripNeed(g) && <Btn off={g.money < 1} on={() => setErr(act((x) => G.keepTrip(x)))}>Top up</Btn>}<Btn kind="quiet" on={() => setErr(act((x) => G.keepTrip(x, 0)))}>Take it back</Btn></> : <Btn kind="main" sound="coin" off={g.money < 1} on={() => setErr(act((x) => G.keepTrip(x)))}>Keep it aside</Btn>}</div>}
    <Seg label="Money" v={t} set={setT} opts={[{ v: 'budget', l: 'Budget' }, { v: 'backers', l: `Backers ${g.deals.length}/${slots}` }, { v: 'programmes', l: 'Programmes' }]} />
    {err && <p className="note bad" role="alert">{err}</p>}
    {t === 'budget' && <>{!G.inShort(g) && g.athletes.length > 0 && <BudgetBox g={g} />}<h3>Coming in <Coin v={sum(L.in)} /></h3><ul className="ledger">{L.in.map((x) => row(x, 'in'))}</ul><h3>Going out <Coin v={sum(L.out)} /></h3><ul className="ledger">{L.out.map((x) => row(x, 'out'))}</ul>
      <h3>By sport <small>different from the rest</small></h3><ul className="funds">{G.sportBook(g).map((b) => <li key={b.s}><span><b>{SPORTS[b.s].name}</b><small><Coin v={b.cost} /> for {b.n}</small></span><Seg label={`Funding for ${SPORTS[b.s].name}`} v={(g.fund[b.s] ?? g.plan.sport) as 0 | 1 | 2} set={(v) => act((x) => { if (v === x.plan.sport) delete x.fund[b.s]; else x.fund[b.s] = v; })} opts={[{ v: 0, l: 'Small', h: `${Math.round((FUND[0].gain - 1) * 100)}%` }, { v: 1, l: 'Usual' }, { v: 2, l: 'Big', h: `+${Math.round((FUND[2].gain - 1) * 100)}%` }]} /></li>)}</ul>
      {g.years.length > 1 && <><h3>Year by year</h3><div className="chart"><Line pts={g.years.map((q) => [q.y, q.money] as [number, number])} label="Money at the end of each year" /><span><b>{g.years[0].y}</b><b>{g.years.at(-1)!.y}</b></span></div></>}
      <p className="hint">{waysOf(g.nat).note}. Trust sets the grant; medals bring fame, and fame sells tickets.</p></>}
    {t === 'backers' && <><p className="hint">Backers pay every month and expect something back. They check each January.</p>
      {g.deals.map((d) => <div className="deal" key={d.id}><span><b>{d.name}</b><small>{needText(d.need)}</small></span><span className="r"><Coin v={d.monthly} plus /><small>until {until(d.until)}</small></span><em className={`tag ${d.need.k === 'medal' ? '' : d.done >= d.need.n ? 'good' : 'warn'}`}>{d.need.k === 'medal' ? <>Bonus <Coin v={d.bonus} /></> : d.need.k === 'young' ? `${g.athletes.filter((a) => !a.team && y - a.born < 21).length}/${d.need.n} now` : `${Math.min(d.done, d.need.n)}/${d.need.n} this year`}</em><Btn kind="quiet" on={() => act((x) => G.dropDeal(x, d.id))}>End it</Btn></div>)}
      <h3>Offers</h3>{g.offers.map((d) => <div className="deal offer" key={d.id}><span><b>{d.name}</b><small>{needText(d.need)}</small></span><span className="r"><Coin v={d.monthly} plus /><small>a month, {d.need.k === 'medal' ? 'until the Games' : `${d.months / 12} years`}</small></span>{d.bonus > 0 && <em className="tag good">Bonus <Coin v={d.bonus} /></em>}<Btn kind="main" off={g.deals.length >= slots} sound="coin" on={() => setErr(act((x) => G.takeOffer(x, d.id)))}>{g.deals.length >= slots ? 'No room' : 'Accept'}</Btn></div>)}{!g.offers.length && <p className="lead">New offers arrive in January.</p>}
      <p className="hint">{[!g.buildings.some((b) => b.b === 'press') && 'a press office', !g.staff.manager && 'a programme director'].filter(Boolean).length ? `One more backer each with ${[!g.buildings.some((b) => b.b === 'press') && 'a press office', !g.staff.manager && 'a programme director'].filter(Boolean).join(' and ')}.` : ''}</p></>}
    {t === 'programmes' && <><p className="hint">Paid every month. Slow to grow, slow to fade.</p><ul className="progs">{PROGRAMMES.map((p) => { const q = g.progs[p.id], soon = y < p.from; return <li key={p.id} className={q?.on ? 'on' : ''}><div><b>{p.name}</b><small>{p.does}</small></div><i><b style={{ width: `${(q?.v ?? 0) * 100}%` }} /></i><footer><small>{soon ? `From ${p.from}` : <><Coin v={G.progCost(g, p.id)} /> a month, full effect in {Math.round(p.months / 12)} year{p.months > 12 ? 's' : ''}</>}</small><Btn kind={q?.on ? 'plain' : 'main'} off={soon} on={() => setErr(act((x) => G.toggleProg(x, p.id)))}>{q?.on ? 'Stop' : 'Start'}</Btn></footer></li>; })}</ul></>}
  </Side>;
}
