import { useState, type ReactNode } from 'react';
import { TIERS } from '../data/care';
import { natName } from '../data/countries';
import { LEARN, POWERS, SECOND, power, type PowerId } from '../data/powers';
import { SPORTS, eventLabel, eventOf } from '../data/sports';
import { ageOf } from '../sim/athletes';
import * as P from '../sim/powers';
import type { Game } from '../sim/types';
import { yearOf } from '../sim/world';
import { S, act, ui } from '../store';
import { sfx } from '../audio';
import { AFace, Btn, Coin, Face, Flag, Icon, Seg, tint } from './bits';
import { Side } from './side';

const Fame = ({ n }: { n: number }) => <span className="famed"><Icon n="star" s={18} />{n}</span>;
/** What trust and fame buy: two new things at every step. */
export function PowersPanel({ g, id }: { g: Game; id?: PowerId }) {
  const sel = id && P.can(g, id) ? id : undefined;
  return <Side wide title="Powers" back={sel ? { k: 'powers' } : undefined} tools={<span className="tool stand2"><span><small>Trust</small><b>{Math.round(g.trust)}</b></span><span><small>Fame</small><b>{Math.round(g.fame)}</b></span></span>}>
    {sel ? <Use g={g} id={sel} /> : <><p className="hint">Trust learns a power, for good. Fame pays each time you use it, and every use before the next Games costs more.</p>
      <ol className="rows">{([2, 3, 4, 5] as const).map((t) => { const open = g.tier >= t, l = POWERS.filter((p) => p.tier === t), one = l.some((p) => P.can(g, p.id)); return <li key={t} className={open ? '' : 'shut'}><h3>{TIERS[t - 1].name}{!open ? <small>Not there yet</small> : !one ? <small>Choose one now, the other later for {SECOND} more</small> : null}</h3><div className="two">{l.map((p) => { const own = P.can(g, p.id), why = own ? P.useWhy(g, p.id) : P.learnWhy(g, p.id); return <article key={p.id} className={`power ${own ? 'own' : ''}`}><i><Icon n={p.icon} s={30} /></i><div><b>{p.name}</b><p>{p.does}</p>
        {own ? <footer><Btn kind="main" off={!!why && !!P.useWhy(g, p.id, 'trust')} on={() => ui({ panel: { k: 'powers', id: p.id } })}>Use it <Fame n={P.fameCost(g, p.id)} /></Btn>{why && P.useWhy(g, p.id, 'trust') && <small>{why}</small>}</footer> : open ? <footer><Btn off={!!why} sound="good" on={() => act((x) => P.learn(x, p.id))}>Learn, trust −{P.learnCost(g, p.id)}</Btn>{why && <small>{why}</small>}</footer> : <footer><small>Trust {LEARN[p.tier]} to learn</small></footer>}</div></article>; })}</div></li>; })}</ol></>}</Side>;
}
/** One power: on whom, or where. */
function Use({ g, id }: { g: Game; id: PowerId }) {
  const p = power(id), [err, setErr] = useState(''), [by, setBy] = useState<P.Pay>(P.useWhy(g, id) && !P.useWhy(g, id, 'trust') ? 'trust' : 'fame'), why = P.useWhy(g, id, by), y = yearOf(g), done = (f: (x: Game) => string | null, go: typeof S.ui.panel = { k: 'powers' }) => { const e = act(f); if (e) { sfx.bad(); setErr(e); } else { sfx.star(); ui({ panel: go }); } };
  const row = (key: string | number, face: ReactNode, t: string, s: ReactNode, on: () => void) => <li key={key}><button type="button" disabled={!!why} onClick={on}>{face}<span className="who"><b>{t}</b><small>{s}</small></span><Icon n="up" s={18} /></button></li>, dot = (s: string) => <i className="sportdot" style={{ background: s }} />;
  const l: ReactNode[] = id === 'champion' ? P.champions(g).map((s) => row(s, dot(SPORTS[s].color), SPORTS[s].name, `${g.athletes.filter((a) => a.sport === s && !a.team).length} of yours would train beside them`, () => done((x) => P.invite(x, s, by))))
    : id === 'school' ? P.schoolEvents(g).map((e) => row(e.id, dot(SPORTS[e.sport].color), eventLabel(e, g.next), SPORTS[e.sport].name, () => done((x) => P.askSchool(x, e.id, by), null)))
      : id === 'camp' ? P.campers(g).slice(0, 12).map((a) => row(a.id, <AFace g={g} a={a} s={44} />, a.name, `${eventLabel(eventOf(a.ev), g.next)}, ${ageOf(g, a)}`, () => done((x) => P.sendAway(x, a.id, by))))
        : id === 'switch' ? P.movers(g).map((a) => ({ a, m: P.moves(g, a)[0] })).sort((p, q) => q.m.pot - Math.max(q.a.pot, q.a.skill) - p.m.pot + Math.max(p.a.pot, p.a.skill)).slice(0, 14).map(({ a, m }) => { return row(a.id, <AFace g={g} a={a} s={44} />, `${a.name} to ${eventLabel(eventOf(m.ev), g.next).toLowerCase()}`, `Now ${Math.round(a.skill)} of ${Math.round(Math.max(a.pot, a.skill))}. There ${Math.round(m.now)} of ${Math.round(m.pot)}`, () => done((x) => P.changeSport(x, a.id, m.ev, by), { k: 'athlete', id: a.id })); })
          : id === 'visit' ? P.visits(g).slice(0, 10).map((m) => row(m.id, <Icon n="research" s={26} />, m.name, m.does, () => done((x) => P.visitLab(x, m.id, by), { k: 'research' })))
            : id === 'host' ? P.halls(g).map((s) => { const [lo, hi] = P.gala(g, s); return row(s, dot(SPORTS[s].color), SPORTS[s].name, <>Brings <Coin v={lo} /> to <Coin v={hi} /></>, () => done((x) => P.holdGala(x, s, by))); })
              : id === 'home' ? P.roots(g).map(({ ev, q, v }) => row(q.id, <Face f={{ seed: q.seed, sex: q.sex, nat: q.nat, age: y - Math.floor(q.born), year: y, sport: eventOf(ev).sport, ev }} s={44} bg={tint(eventOf(ev).sport)} />, q.name, <><Flag c={q.nat} w={20} /> {eventLabel(eventOf(ev), g.next)}, level {Math.round(v)}. {natName(q.nat, y)} loses them</>, () => done((x) => P.callHome(x, ev, by), null))) : [];
  return <div className="use"><p className="lead">{p.does}</p>{id !== 'again' && <Seg label="Pay with" v={by} set={(v: P.Pay) => { setErr(''); setBy(v); }} opts={[{ v: 'fame', l: `Fame −${P.fameCost(g, id)}`, h: `You have ${Math.round(g.fame)}` }, { v: 'trust', l: `Trust −${P.trustCost(g)}`, h: `You have ${Math.round(g.trust)}` }]} />}{(why || err) && <p className="note bad">{err || why}</p>}{id === 'again' ? <p className="hint">You find the button at the Games, after an event you lost.</p> : <ul className="best">{l}</ul>}</div>;
}
/** The two new powers, on the card of a new step. */
export function NewPowers({ g, n }: { g: Game; n: number }) {
  const l = POWERS.filter((p) => p.tier === n); if (!l.length) return null;
  return <><h3>Choose a new power</h3><div className="two">{l.map((p) => { const own = P.can(g, p.id), why = P.learnWhy(g, p.id); return <article key={p.id} className={`power ${own ? 'own' : ''}`}><i><Icon n={p.icon} s={30} /></i><div><b>{p.name}</b><p>{p.does}</p><footer>{own ? <small><Icon n="check" s={16} /> Yours</small> : <><Btn off={!!why} sound="good" on={() => act((x) => P.learn(x, p.id))}>Learn, trust −{P.learnCost(g, p.id)}</Btn>{why && <small>{why}</small>}</>}</footer></div></article>; })}</div></>;
}
