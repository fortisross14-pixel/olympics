import { useState } from 'react';
import { natName } from '../data/countries';
import { gamesT, hostOf } from '../data/methods';
import { GROUPS, MEETS } from '../data/season';
import { eventLabel, eventOf } from '../data/sports';
import * as G from '../sim/game';
import type { Game, MeetPlan } from '../sim/types';
import { MONTHS, yearOf } from '../sim/world';
import { act, ui } from '../store';
import { sfx } from '../audio';
import { AFace, Btn, Coin, Flag, Icon, Seg, Switch, outlook } from './bits';
import { Side } from './side';
import { Nationals, goal3 } from './nationals';

const NAMES: Array<[Exclude<MeetPlan, number[]>, string]> = [['none', 'Nobody'], ['need', 'To qualify'], ['best', 'Contenders'], ['all', 'Everyone']];
/** Why this meeting matters this year. */
const why = (g: Game, m: ReturnType<typeof G.upcoming>[0]) => (m.own && m.own.due <= G.natDeadline(g) ? goal3(g) : m.own ? `Counts for the Games after ${g.next}` : m.kind === 'major' && m.y === g.next - 1 && m.y >= 1923 ? `Top four are in for ${g.next}` : MEETS[m.kind].why);
/** Who stands where on the way to the Games, sport by sport. */
function Road({ g }: { g: Game }) {
  const old = g.next < 1924, l = g.athletes.filter((a) => !a.team && a.sport !== 'tennis'); if (!l.length) return null;
  return <div className="road3">{(['Need your nationals', 'Go to the qualifier', `In for ${g.next}`] as const).map((t, i) => { if (old && i === 1) return null; const q = l.filter((a) => G.stage(g, a) === i); return <div key={t} className={`s${i}`}><b>{q.length}</b><span className="who"><b>{t}</b><small>{i === 0 ? 'Top three in their event' : i === 1 ? 'Top four, or the standard' : 'Keep them healthy'}</small></span><span className="faces">{q.slice(0, 6).map((a) => <button type="button" key={a.id} title={a.name} onClick={() => ui({ panel: { k: 'athlete', id: a.id } })}><AFace g={g} a={a} s={34} /></button>)}{q.length > 6 && <em>+{q.length - 6}</em>}</span></div>; })}</div>;
}
export function SeasonPanel({ g, at }: { g: Game; at?: string }) {
  const ms = G.upcoming(g, 12), [open, setOpen] = useState<string | null>(at ?? ms[0]?.key ?? null), y = yearOf(g), h = hostOf(g.next), GT = gamesT(g.next);
  const row = (m: (typeof ms)[0]) => {
    const inG = m.grp ? GROUPS.find((q) => q.id === m.grp)!.sports : null, p = G.planOf(g, m), who = G.goers(g, m), cost = G.meetCost(g, m, who.map((a) => a.id)), D = MEETS[m.kind], on = open === m.key, own = Array.isArray(p), able = g.athletes.filter((a) => G.canGo(g, a, m)).sort((a, b) => outlook(g, b).d - outlook(g, a).d), toggle = (id: number) => { sfx.click(); act((x) => { const cur = Array.isArray(p) ? p : who.map((a) => a.id); G.setPlan(x, m, cur.includes(id) ? cur.filter((i) => i !== id) : [...cur, id]); }); };
    return <li key={m.key} className={on ? 'open' : ''}><button type="button" className="mhead" aria-expanded={on} onClick={() => { sfx.click(); setOpen(on ? null : m.key); }}><time>{MONTHS[m.t % 12].slice(0, 3)}<small>{m.y}</small></time><Flag c={m.nat} w={30} /><span className="who"><b>{m.name}</b><small>{why(g, m)}</small></span>{who.length ? <span className="going"><span className="faces">{who.slice(0, 5).map((a) => <AFace key={a.id} g={g} a={a} s={32} />)}</span><b>{who.length}</b></span> : <em className="low">Nobody goes</em>}<span className="cost">{m.kind === 'tour' && who.length ? <em className="good"><Coin v={G.tourPay(g, who.length)} plus /></em> : m.own ? <em className="tag good">Yours</em> : <Coin v={cost} />}</span></button>
      {on && <div className="mbox"><Seg label={`Who goes to the ${m.name}`} v={own ? 'own' : (p as string)} set={(v) => act((x) => G.setPlan(x, m, v === 'own' ? who.map((a) => a.id) : (v as MeetPlan)))} opts={[...NAMES.filter(([k]) => k !== 'need' || (m.y >= 1923 && m.kind !== 'nat' && m.kind !== 'tour')).filter(([k]) => !((m.kind === 'tour' || m.own) && k === 'best')).map(([v, l]) => ({ v: v as string, l })), { v: 'own', l: 'Pick names' }]} />
        {own ? <div className="team"><div className="pickers">{able.map((a) => { const o = who.includes(a); return <button type="button" key={a.id} aria-pressed={o} className={`pick ${o ? 'on' : ''}`} onClick={() => toggle(a.id)}><AFace g={g} a={a} s={40} /><span><b>{a.name}</b><small>{a.fat > 55 ? 'Tired' : eventLabel(eventOf(a.ev), y)}</small></span><i><Icon n="check" s={16} /></i></button>; })}{!able.length && <p className="hint">{inG && !g.athletes.some((a) => inG.includes(a.sport)) ? 'You have nobody in these sports.' : 'Nobody can go.'}</p>}</div></div> : <p className="hint">This is a standing order: it holds for every {m.kind === 'nat' ? 'national championship of yours' : m.kind === 'spring' ? 'spring meeting' : m.kind === 'major' ? 'autumn championship' : m.kind === 'qual' ? 'qualifier' : 'tour'}.</p>}
        <p className="facts">{m.kind !== 'tour' && !m.own && <em className="tag"><Coin v={G.headCost(g, m.kind)} /> each</em>}<em className={`tag ${D.tired > 12 ? 'bad' : 'warn'}`}>Fatigue +{D.tired}</em><em className="tag good">Nerve +{D.nerve}</em>{D.prize[0] > 0 && <em className="tag good">Prize money</em>}</p>
        {m.kind !== 'tour' && !m.own && <Switch on={G.watching(g, m.kind)} set={() => act((x) => { x.watch[m.kind] = !G.watching(g, m.kind); })} t="Be there and call the tactics" s="Off: the coaches handle it and send the results." />}
        {m.own && <><p className="hint">{m.own.evs.map((e) => eventLabel(eventOf(e), y)).join(', ')}. Tickets should bring about <Coin v={G.natGate(g, m.own, m.own.due)} />.</p><Switch on={m.own.watch} set={() => act((x) => { const n = x.nats.find((q) => q.id === m.own!.id); if (n) n.watch = !n.watch; })} t="Be there on the day" s="You watch and call the tactics." /><Switch on={m.own.yearly} set={() => act((x) => { const n = x.nats.find((q) => q.id === m.own!.id); if (n) n.yearly = !n.yearly; })} t="Hold it every year" s="Same plan, paid on the day." /><Btn kind="quiet" on={() => act((x) => G.dropNat(x, m.own!.id))}>Call it off, half the money back</Btn></>}
      </div>}</li>;
  };
  let shown = false; const games = <li key="games" className="olym"><time>{MONTHS[GT % 12].slice(0, 3)}<small>{Math.floor(GT / 12) + 1893}</small></time><Flag c={h.nat} w={30} /><span className="who"><b>{h.city}, the {g.next} Games</b><small>{g.goal?.text}</small></span></li>;
  return <Side wide title="Season"><Road g={g} /><Nationals g={g} /><h3>Calendar</h3><ul className="meets">{ms.flatMap((m) => { const o = []; if (!shown && m.t > GT) { shown = true; o.push(games); } o.push(row(m)); return o; })}{!shown && games}</ul>
    {g.circuit.length > 0 && <section><h3>Recent winners</h3><ul className="wins">{[...g.circuit].reverse().slice(0, 8).map((c) => { const mine = Object.entries(c.pod).filter(([, p]) => p[0]?.me); return <li key={c.key}><b>{c.name} {c.y}</b><small>{mine.length ? mine.slice(0, 5).map(([e, p]) => `${p[0].n}, ${eventLabel(eventOf(e), c.y).toLowerCase()}`).join('; ') + (mine.length > 5 ? ` and ${mine.length - 5} more` : '') : `No wins for ${natName(g.nat, c.y)}`}</small></li>; })}</ul></section>}
  </Side>;
}
