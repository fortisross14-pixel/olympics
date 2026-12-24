import { useState } from 'react';
import { natName } from '../data/countries';
import { gamesT, hostOf } from '../data/methods';
import { MEETS } from '../data/season';
import { eventLabel, eventOf } from '../data/sports';
import * as G from '../sim/game';
import type { Game, MeetPlan } from '../sim/types';
import { MONTHS, yearOf } from '../sim/world';
import { act } from '../store';
import { sfx } from '../audio';
import { AFace, Coin, Flag, Icon, Seg, Switch, outlook } from './bits';
import { Side } from './side';

const NAMES: Array<[Exclude<MeetPlan, number[]>, string]> = [['none', 'Nobody'], ['need', 'To qualify'], ['best', 'Contenders'], ['all', 'Everyone']];
export function SeasonPanel({ g, at }: { g: Game; at?: string }) {
  const ms = G.upcoming(g, 8), [open, setOpen] = useState<string | null>(at ?? ms[0]?.key ?? null), y = yearOf(g), h = hostOf(g.next), GT = gamesT(g.next);
  const row = (m: (typeof ms)[0]) => {
    const p = G.planOf(g, m), who = G.goers(g, m), cost = G.meetCost(g, m, who.map((a) => a.id)), D = MEETS[m.kind], on = open === m.key, own = Array.isArray(p), able = g.athletes.filter((a) => G.canGo(g, a, m)).sort((a, b) => outlook(g, b).d - outlook(g, a).d), toggle = (id: number) => { sfx.click(); act((x) => { const cur = Array.isArray(p) ? p : who.map((a) => a.id); G.setPlan(x, m, cur.includes(id) ? cur.filter((i) => i !== id) : [...cur, id]); }); };
    return <li key={m.key} className={on ? 'open' : ''}><button type="button" className="mhead" aria-expanded={on} onClick={() => { sfx.click(); setOpen(on ? null : m.key); }}><time>{MONTHS[m.t % 12].slice(0, 3)}<small>{m.y}</small></time><Flag c={m.nat} w={30} /><span className="who"><b>{m.name}</b><small>{D.why}</small></span>{who.length ? <span className="going"><span className="faces">{who.slice(0, 5).map((a) => <AFace key={a.id} g={g} a={a} s={32} />)}</span><b>{who.length}</b></span> : <em className="low">Nobody goes</em>}<span className="cost">{m.kind === 'tour' && who.length ? <em className="good"><Coin v={G.tourPay(g, who.length)} plus /></em> : <Coin v={cost} />}</span></button>
      {on && <div className="mbox"><Seg label={`Who goes to the ${m.name}`} v={own ? 'own' : (p as string)} set={(v) => act((x) => G.setPlan(x, m, v === 'own' ? who.map((a) => a.id) : (v as MeetPlan)))} opts={[...NAMES.filter(([k]) => k !== 'need' || (m.y >= 1923 && m.kind !== 'nat' && m.kind !== 'tour')).filter(([k]) => !(m.kind === 'tour' && k === 'best')).map(([v, l]) => ({ v: v as string, l })), { v: 'own', l: 'Pick names' }]} />
        {own ? <div className="team"><div className="pickers">{able.map((a) => { const o = who.includes(a); return <button type="button" key={a.id} aria-pressed={o} className={`pick ${o ? 'on' : ''}`} onClick={() => toggle(a.id)}><AFace g={g} a={a} s={40} /><span><b>{a.name}</b><small>{a.fat > 55 ? 'Tired' : eventLabel(eventOf(a.ev), y)}</small></span><i><Icon n="check" s={16} /></i></button>; })}{!able.length && <p className="hint">Nobody can go.</p>}</div></div> : <p className="hint">This is a standing order: it holds for every {m.kind === 'nat' ? 'national championship' : m.kind === 'spring' ? 'spring meeting' : m.kind === 'major' ? 'autumn championship' : m.kind === 'qual' ? 'qualifier' : 'tour'}.</p>}
        <p className="facts">{m.kind !== 'tour' && <em className="tag"><Coin v={G.headCost(g, m.kind)} /> each</em>}<em className={`tag ${D.tired > 12 ? 'bad' : 'warn'}`}>Fatigue +{D.tired}</em><em className="tag good">Nerve +{D.nerve}</em>{D.prize[0] > 0 && <em className="tag good">Prize money</em>}</p>
        {m.kind !== 'tour' && <Switch on={G.watching(g, m.kind)} set={() => act((x) => { x.watch[m.kind] = !G.watching(g, m.kind); })} t="Be there and call the tactics" s="Off: the coaches handle it and send the results." />}
        {m.kind === 'nat' && <Switch on={g.host} set={() => act((x) => { x.host = !x.host; })} t="Host it here" s={<>Costs <Coin v={G.hostCost(g)} />, tickets bring about <Coin v={G.hostPay(g)} />. Everyone gets a little tired.</>} />}
      </div>}</li>;
  };
  let shown = false; const games = <li key="games" className="olym"><time>{MONTHS[GT % 12].slice(0, 3)}<small>{Math.floor(GT / 12) + 1893}</small></time><Flag c={h.nat} w={30} /><span className="who"><b>{h.city}, the {g.next} Games</b><small>{g.goal?.text}</small></span></li>;
  return <Side wide title="Season"><ul className="meets">{ms.flatMap((m) => { const o = []; if (!shown && m.t > GT) { shown = true; o.push(games); } o.push(row(m)); return o; })}{!shown && games}</ul>
    {g.circuit.length > 0 && <section><h3>Recent winners</h3><ul className="wins">{[...g.circuit].reverse().slice(0, 8).map((c) => { const mine = Object.entries(c.pod).filter(([, p]) => p[0]?.me); return <li key={c.key}><b>{c.name} {c.y}</b><small>{mine.length ? mine.slice(0, 5).map(([e, p]) => `${p[0].n}, ${eventLabel(eventOf(e), c.y).toLowerCase()}`).join('; ') + (mine.length > 5 ? ` and ${mine.length - 5} more` : '') : `No wins for ${natName(g.nat, c.y)}`}</small></li>; })}</ul></section>}
  </Side>;
}
