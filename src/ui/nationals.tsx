import { useState } from 'react';
import { ADS, NAT_WAIT, NAT_WHEN, PLACE, seasonPull } from '../data/nationals';
import { SPORTS, eventLabel, eventOf, type SportId } from '../data/sports';
import { openSports } from '../sim/athletes';
import * as G from '../sim/game';
import type { Game, Modal } from '../sim/types';
import { yearOf } from '../sim/world';
import { act, ui } from '../store';
import { sfx } from '../audio';
import { AFace, Btn, Coin, Icon, Place, Seg, Switch } from './bits';
import { Card } from './card';
import { Side } from './side';

/** Your own championships, sport by sport: who already has a place, what is in the diary, what is missing. */
export const goal3 = (g: Game) => (g.next < 1924 ? `The top three in each event may go to ${g.next}.` : `The top three in each event go on to the qualifier for ${g.next}.`);
export function Nationals({ g }: { g: Game }) {
  const l = openSports(g).filter((s) => s !== 'football'), gaps = G.natGaps(g), late = G.weekNow(g) > G.natDeadline(g); if (!l.length) return null;
  const bill = gaps.reduce((n, s) => n + G.natCost(g, G.natDefault(g, s)), 0);
  return <section><h3>Your national championships</h3><p className="hint">You organise them, one sport at a time. {goal3(g)} Hold them before {G.dateOf(G.natDeadline(g))}.</p>
    <ul className="natl">{l.map((s) => { const n = G.natOf(g, s), all = g.athletes.filter((a) => a.sport === s && !a.team), free = s === 'tennis' && g.next >= 1924, no = G.unproven(g, s), yes = all.filter((a) => !no.includes(a)); return <li key={s} style={{ borderColor: SPORTS[s].color }}><span className="who"><b>{SPORTS[s].name}</b><small>{!all.length ? 'No athletes yet' : free ? 'Goes by world ranking' : yes.length === all.length ? 'Everybody has a place' : `${no.length} without a place`}</small></span>
      <span className="faces">{all.slice(0, 7).map((a) => <button type="button" key={a.id} className={no.includes(a) ? 'no3' : 'yes3'} title={`${a.name}: ${no.includes(a) ? 'needs a top three' : 'has a place'}`} onClick={() => ui({ panel: { k: 'athlete', id: a.id } })}><AFace g={g} a={a} s={38} />{!no.includes(a) && <i><Icon n="check" s={12} /></i>}</button>)}{all.length > 7 && <em>+{all.length - 7}</em>}</span>
      {n ? <Btn on={() => ui({ panel: { k: 'season', key: `nat-${n.id}` } })}><Icon n="season" s={18} /> {G.dateOf(n.due)}</Btn> : <Btn kind={gaps.includes(s) && !late ? 'main' : 'plain'} on={() => ui({ panel: { k: 'nationals', sport: s } })}>Organise</Btn>}</li>; })}</ul>
    {gaps.length > 1 && !late && <Btn off={g.money < bill} sound="coin" on={() => act((x) => { G.coachesHold(x, true); })}>Let the staff organise the {gaps.length} that are missing <Coin v={bill} /></Btn>}</section>;
}
/** Plan one championship: the events, the place, the publicity, the date. */
export function NationalsPanel({ g, sport }: { g: Game; sport?: SportId }) {
  const l: SportId[] = openSports(g).filter((s) => s !== 'football'), s = sport && (l as SportId[]).includes(sport) ? sport : G.natGaps(g)[0] ?? l[0];
  if (!s) return <Side title="National championships" back={{ k: 'season' }}><p className="lead">You need a venue first. Then you can invite the country to a championship.</p><Btn kind="main" on={() => ui({ panel: { k: 'build', tab: 'venue' } })}>Build one</Btn></Side>;
  return <Planner key={s} g={g} s={s} l={l} />;
}
function Planner({ g, s, l }: { g: Game; s: SportId; l: SportId[] }) {
  const y = yearOf(g), [q, setQ] = useState<G.NatSpec>(() => G.natDefault(g, s, 8)), evs = G.natEvents(g, s), now = G.weekNow(g), due = now + q.wait, why = G.natWhy(g, q), bill = G.natBill(g, q), cost = G.natCost(g, q), gate = G.natGate(g, q, due), late = due > G.natDeadline(g), upd = (p: Partial<G.NatSpec>) => setQ({ ...q, ...p });
  const mine = g.athletes.filter((a) => a.sport === s && !a.team && (q.evs.includes(a.ev) || q.evs.includes(G.secondOf(g, a)?.id ?? ''))), pull = seasonPull(Math.floor(due / 4) % 12);
  return <Side wide title={G.natName2(s)} back={{ k: 'season' }}>
    {l.length > 1 && <div className="chips" role="group" aria-label="Sport">{l.map((x) => <button type="button" key={x} className={x === s ? 'on' : ''} aria-pressed={x === s} onClick={() => { sfx.click(); ui({ panel: { k: 'nationals', sport: x } }); }}>{SPORTS[x].name}</button>)}</div>}
    <div className="cols planner"><div>
      <section><h3>Which events?</h3><div className="evchips">{evs.map((e) => { const on = q.evs.includes(e.id), n = g.athletes.filter((a) => a.ev === e.id || G.secondOf(g, a)?.id === e.id).length; return <button type="button" key={e.id} aria-pressed={on} className={on ? 'on' : ''} onClick={() => { sfx.click(); upd({ evs: on ? q.evs.filter((x) => x !== e.id) : [...q.evs, e.id] }); }}><b>{eventLabel(e, y + 1)}</b><small>{n ? `${n} of yours` : 'Club athletes only'}</small></button>; })}</div></section>
      <section><h3>Where?</h3><div className="whos">{PLACE.map((p, i) => <button type="button" key={p.name} className={`opt ${q.at === i ? 'on' : ''}`} aria-pressed={q.at === i} onClick={() => { sfx.click(); upd({ at: i as 0 | 1 }); }}><b>{p.name}</b><small>{p.does}</small></button>)}</div></section>
      <section><h3>How do people hear of it?</h3><Seg label="Publicity" v={q.ad} set={(v: 0 | 1 | 2) => upd({ ad: v })} opts={ADS.map((a, i) => ({ v: i as 0 | 1 | 2, l: a.name, h: a.does }))} /></section>
      <section><h3>When?</h3><Seg label="When" v={q.wait} set={(v: number) => upd({ wait: v })} opts={NAT_WAIT.map((w, i) => { const p = seasonPull(Math.floor((now + w) / 4) % 12); return { v: w as number, l: NAT_WHEN[i], h: p === 1 ? 'Sunny, full stands' : p > 0.5 ? 'Mild' : 'Cold, few come' }; })} /></section>
      <Switch on={q.watch} set={() => upd({ watch: !q.watch })} t="Be there on the day" s="You watch and call the tactics. Off: you only get the results." />
      <Switch on={q.yearly} set={() => upd({ yearly: !q.yearly })} t="Hold it every year" s="Same plan, paid on the day." />
    </div>
      <div className="billbox"><p className="num">{G.dateOf(due)}</p><ul>{bill.map(([n, c]) => <li key={n}><span>{n}</span><Coin v={c} /></li>)}<li className="sum"><span>Cost</span><Coin v={cost} /></li><li><span>Tickets, about</span><b className="good"><Coin v={gate} plus /></b></li></ul>
        {mine.length > 0 && <span className="faces">{mine.slice(0, 6).map((a) => <AFace key={a.id} g={g} a={a} s={36} />)}</span>}
        <p className={late ? 'no' : 'hint'}>{late ? `Too late for ${g.next}: places had to be won by ${G.dateOf(G.natDeadline(g))}.` : goal3(g)}{pull < 0.6 && !late ? ' Winter keeps people at home.' : ''}</p>
        <Btn kind="main" cls="wide big" sound="coin" off={!!why} on={() => { const e = act((x) => G.planNat(x, q)); if (!e) ui({ panel: { k: 'season' } }); }}>{why ?? 'Announce it'}</Btn></div></div>
  </Side>;
}
/** The day after: every podium, who won a place, and what it earned. */
export function NatResult({ g, m }: { g: Game; m: Extract<Modal, { k: 'nat' }> }) {
  const mine = m.rows.flatMap((r) => r.mine.map((o) => ({ ...o, ev: r.ev }))), won = [...new Set(mine.filter((o) => o.place <= 3).map((o) => o.id))].map((i) => g.athletes.find((a) => a.id === i)).filter((a) => !!a), lost = [...new Set(mine.map((o) => o.id))].map((i) => g.athletes.find((a) => a.id === i)).filter((a) => !!a && !won.includes(a)), to = g.next < 1924 ? `Going to ${g.next}` : 'On to the qualifier', free = m.sport === 'tennis' && g.next >= 1924;
  return <Card wide title={m.name} foot={<><span className="grow tfoot"><span><b><Coin v={m.gate} plus /></b><small>tickets</small></span><span><b><Coin v={m.cost} /></b><small>cost</small></span></span><Btn kind="main" on={() => act((x) => { x.modals.shift(); })}>Continue</Btn></>}>
    {mine.length > 0 && !free && <div className="went"><div className="in"><small>{to}</small>{won.length ? <span className="faces">{won.map((a) => <span key={a!.id}><AFace g={g} a={a!} s={56} /><b>{a!.name.split(' ').at(-1)}</b></span>)}</span> : <b>Nobody this time</b>}</div>{lost.length > 0 && <div><small>Not in the top three</small><span className="faces">{lost.map((a) => <span key={a!.id}><AFace g={g} a={a!} s={56} /><b>{a!.name.split(' ').at(-1)}</b></span>)}</span></div>}</div>}
    <ul className="podia">{m.rows.map((r) => <li key={r.ev}><h3>{eventLabel(eventOf(r.ev), m.y)}</h3><ol>{r.pod.slice(0, 3).map((p, i) => <li key={i} className={p.me ? 'me' : ''}><Place n={i + 1} /><span>{p.n}</span><small>{p.me ? 'yours' : 'club'}</small><b>{p.m ?? ''}</b></li>)}{r.mine.filter((o) => o.place > 3).map((o) => <li key={o.id} className="me"><Place n={o.place} /><span>{g.athletes.find((a) => a.id === o.id)?.name}</span><small>yours</small><b>{o.mark ?? ''}</b></li>)}</ol></li>)}</ul>
    {lost.length > 0 && !free && <p className="hint">You can hold these championships again before {G.dateOf(G.natDeadline(g))}.</p>}
  </Card>;
}
