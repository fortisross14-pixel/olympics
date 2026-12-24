import { useEffect, useState, type ReactNode } from 'react';
import { CARDS } from '../data/cards';
import { country } from '../data/countries';
import { hostOf, methodOf } from '../data/methods';
import { SPORTS, eventLabel, eventOf, eventsIn, goldLevel } from '../data/sports';
import { ageOf, beds, stipend } from '../sim/athletes';
import { canEnter } from '../sim/contest';
import * as G from '../sim/game';
import type { Fx, Game, Modal, Prospect } from '../sim/types';
import { yearOf } from '../sim/world';
import { act, setSpeed, ui } from '../store';
import { sfx } from '../audio';
import { AFace, Btn, Coin, Face, Flag, GoldBar, Icon, tint, Medals, Place, faceOf, outlook } from './bits';
import { Table, ord } from './panels';

const shift = () => act((g) => { g.modals.shift(); });
export function Card({ title, children, foot, wide, tone }: { title: ReactNode; children?: ReactNode; foot: ReactNode; wide?: boolean; tone?: string }) {
  return <div className="veil"><div className={`modal ${wide ? 'wide' : ''} ${tone ?? ''}`} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : 'Decision'}><h2>{title}</h2><div className="mbody">{children}</div><footer>{foot}</footer></div></div>;
}
export function ModalView({ g }: { g: Game }) {
  const m = g.modals[0];
  useEffect(() => { if (!m) return; if (m.k === 'news') m.tone === 'good' ? sfx.good() : sfx.bad(); else if (m.k !== 'select') sfx.open(); const t = setTimeout(() => (document.querySelector('.modal .btn.main:not(:disabled)') as HTMLElement | null)?.focus({ preventScroll: true }), 60); return () => clearTimeout(t); }, [m]);
  if (!m) return null;
  switch (m.k) {
    case 'welcome': return <Welcome g={g} />;
    case 'cycle': return <Cycle g={g} m={m} />;
    case 'news': return <Card title={m.title} tone={m.tone} foot={<Btn kind="main" on={shift}>Continue</Btn>}><p className="lead">{m.text}</p></Card>;
    case 'scout': return <Scout g={g} list={m.list} />;
    case 'card': return <Choice key={m.id + g.t} g={g} m={m} />;
    case 'meet': return <Card wide title={m.name} foot={<><span className="grow">{m.money > 0 && <>Prize money <Coin v={m.money} plus /></>}</span><Btn kind="main" on={shift}>Continue</Btn></>}><ul className="meet">{m.lines.map((l) => { const a = g.athletes.find((x) => x.id === l.id); return <li key={l.id} className={l.place <= 3 ? 'hot' : ''}><Place n={l.place} />{a && <AFace g={g} a={a} s={46} />}<span className="who"><b>{a?.name}</b><small>{eventLabel(eventOf(l.ev), yearOf(g))}</small></span><span className="r">{l.mark && <b>{l.mark}</b>}{l.pb && <em className="tag good">Personal best</em>}</span><small className="win">{l.place === 1 ? 'Winner' : <><Flag c={l.nat} w={18} /> {l.win} won</>}</small></li>; })}</ul></Card>;
    case 'qualify': return <Qualify g={g} m={m} />;
    case 'select': return <Select g={g} />;
    case 'retire': return <Retire g={g} ids={m.ids} />;
    case 'review': return <Review g={g} y={m.y} />;
    case 'method': return <Method g={g} ids={m.ids} />;
    case 'end': return <End g={g} />;
  }
}
function Welcome({ g }: { g: Game }) {
  const c = country(g.nat), l = g.athletes.filter((a) => !a.team);
  return <Card wide title="1893" foot={<Btn kind="main" on={shift}>Take the keys</Btn>}><p className="lead">A French baron wants to bring back the Olympic Games. {c.name} has given you a running track, a small gym, four promising athletes and three years.</p>
    <ul className="four">{l.map((a) => <li key={a.id}><Face f={faceOf(g, a)} s={128} bg={tint(a.sport)} /><b>{a.name}</b><small>{eventOf(a.ev).name}, {ageOf(g, a)}</small></li>)}</ul></Card>;
}
function Cycle({ g, m }: { g: Game; m: Extract<Modal, { k: 'cycle' }> }) {
  const h = hostOf(m.year), n = eventsIn(m.year).length;
  return <Card title={<><Flag c={h.nat} w={44} /> {h.city} {m.year}</>} foot={<Btn kind="main" on={shift}>{m.year === 1896 ? 'Start building' : 'Four years. Go.'}</Btn>}><p className="lead">{h.note}</p><div className="target"><small>The committee expects</small><b>{m.goal.text}</b></div><p className="hint">{n} events on the programme. Meet the target and the grant grows; miss it and it shrinks.</p></Card>;
}
function Scout({ g, list }: { g: Game; list: Prospect[] }) {
  const y = yearOf(g), full = G.people(g) >= beds(g), Gd = goldLevel(y + 5), [drop, setDrop] = useState(false), many = list.length === 1;
  const hope = (p: Prospect) => { const v = p.a.pot + p.a.fog - Gd; return v > 2 ? ['Future champion', 'gold'] : v > -4 ? ['Medal material', 'good'] : v > -9 ? ['Could surprise', 'mid'] : ['Squad filler', 'low']; };
  return <Card wide title={many ? 'A newcomer at the gate' : `Spring trials, ${y}`} foot={<><span className="grow beds"><Icon n="bed" s={18} /> {Math.max(0, beds(g) - G.people(g))} free of {beds(g)} beds &nbsp; <Coin v={g.money} /></span>{full && <Btn on={() => setDrop(!drop)}>{drop ? 'Back to the trials' : 'Make room'}</Btn>}<Btn kind="main" on={shift}>{list.length ? 'Done' : 'Continue'}</Btn></>}>
    {drop && full ? <><p className="hint">Release someone to free a bed.</p><ul className="rows">{[...g.athletes].filter((a) => !a.team).sort((a, b) => outlook(g, a).d - outlook(g, b).d).slice(0, 8).map((a) => <li key={a.id}><div className="row"><AFace g={g} a={a} s={48} /><span className="who"><b>{a.name}</b><small>{eventLabel(eventOf(a.ev), y)}, {ageOf(g, a)}</small><GoldBar g={g} a={a} /></span><Medals m={a.medals} /><Btn on={() => { act((x) => G.leave(x, x.athletes.find((q) => q.id === a.id)!)); setDrop(false); }}>Release</Btn></div></li>)}</ul></>
      : list.length ? <ul className="trial">{list.map((p) => { const [t, c] = hope(p), same = g.athletes.filter((a) => a.ev === p.a.ev).length, why = full ? 'No free bed' : g.money < p.fee ? 'Too expensive' : null; return <li key={p.a.id}><Face f={faceOf(g, p.a)} s={136} bg={tint(p.a.sport)} /><b>{p.a.name}</b><small>{eventLabel(eventOf(p.a.ev), y)}, {ageOf(g, p.a)}</small><em className={c}>{t}</em><GoldBar g={g} a={p.a} /><p>{p.pitch}{same ? ` You already have ${same === 1 ? 'one' : same} here.` : ''}</p><small><Coin v={stipend(g, p.a)} /> a month</small><Btn kind="main" sound="coin" off={!!why} on={() => act((x) => G.sign(x, p))}>{why ?? <>Sign <Coin v={p.fee} /></>}</Btn></li>; })}</ul> : <p className="lead">That is everyone this year.</p>}
  </Card>;
}
const effects = (g: Game, f: Fx): ReactNode[] => {
  const o: ReactNode[] = [], s = (v: number | undefined, n: string, k: string) => { if (v) o.push(<em key={k} className={`tag ${v > 0 === (k !== 'fat') ? 'good' : 'bad'}`}>{n} {v > 0 ? 'up' : 'down'}</em>); };
  if (f.money) o.push(<em key="m" className={`tag ${f.money > 0 ? 'good' : 'bad'}`}><Coin v={G.cardMoney(g, f.money)} plus /></em>);
  s(f.trust, 'Trust', 't'); s(f.fame, 'Fame', 'f'); s(f.morale, 'Morale', 'mo'); s(f.form, 'Form', 'fo'); s(f.skill, 'Ability', 'sk'); s(f.nerve, 'Nerve', 'ne'); s(f.fat, 'Fatigue', 'fat'); s(f.pot, 'Young talent', 'pot');
  if (f.injury) o.push(<em key="i" className="tag bad">Out {f.injury} mo</em>); if (f.ban) o.push(<em key="b" className="tag bad">Unavailable {f.ban} mo</em>); if (f.leave) o.push(<em key="l" className="tag bad">Leaves</em>); if (f.prospect) o.push(<em key="p" className="tag good">New prospect</em>); if (f.skip) o.push(<em key="s" className="tag bad">Miss the Games</em>); if (f.risk) o.push(<em key="r" className="tag warn">Risky</em>);
  return o;
};
function Choice({ g, m }: { g: Game; m: Extract<Modal, { k: 'card' }> }) {
  const c = CARDS.find((x) => x.id === m.id)!, a = g.athletes.find((x) => x.id === m.ath), n = (s: string) => s.replaceAll('{n}', name), [name] = useState(a?.name ?? 'your athlete'), [who] = useState(a), [done, setDone] = useState<string | null>(null);
  const go = (k: 'a' | 'b') => { const ch = c[k]; act((x) => { const card = x.modals.shift()!; const r = G.applyFx(x, ch.fx, x.athletes.find((q) => q.id === m.ath)); x.modals.unshift(card); setDone(r ?? ch.result); }); };
  return <Card title={c.title} foot={done ? <Btn kind="main" on={shift}>Continue</Btn> : <div className="two">{(['a', 'b'] as const).map((k) => <button type="button" key={k} className="opt" onClick={() => { sfx.click(); go(k); }}><b>{c[k].label}</b><span>{effects(g, c[k].fx)}</span></button>)}</div>}><div className="cardrow">{who && <AFace g={g} a={who} s={112} />}<p className="lead">{done ? n(done) : n(c.text)}</p></div></Card>;
}
function Qualify({ g, m }: { g: Game; m: Extract<Modal, { k: 'qualify' }> }) {
  const l = m.lines.filter((x) => g.athletes.some((a) => a.id === x.id)), k = l.filter((x) => x.ok).length;
  return <Card wide title={`${k} of ${l.length} qualified`} foot={<Btn kind="main" on={shift}>Continue</Btn>}><p className="hint">Three months to go. Anyone short of the mark can still make it by competing before July.</p><ul className="meet">{l.sort((a, b) => Number(b.ok) - Number(a.ok)).map((x) => { const a = g.athletes.find((q) => q.id === x.id)!; return <li key={x.id}><span className={`ok ${x.ok ? 'yes' : ''}`}><Icon n={x.ok ? 'check' : 'close'} s={18} /></span><AFace g={g} a={a} s={40} /><span className="who"><b>{a.name}</b><small>{eventLabel(eventOf(a.ev), g.next)}</small></span><small>{x.why}</small></li>; })}</ul></Card>;
}
function Select({ g }: { g: Game }) {
  const y = g.next, evs = eventsIn(y), [en, setEn] = useState<Record<string, number[]>>(() => {
    // the best athletes the travel budget allows
    const all = G.suggest(g, y), one = G.travelCost(g, y), ids = [...new Set(all.flatMap((e) => e.ids))].sort((a, b) => outlook(g, g.athletes.find((q) => q.id === b)!).d - outlook(g, g.athletes.find((q) => q.id === a)!).d).slice(0, Math.max(1, Math.floor(g.money / one)));
    return Object.fromEntries(all.map((e) => [e.ev, e.ids.filter((i) => ids.includes(i))]));
  }), h = hostOf(y);
  const can = evs.map((e) => ({ e, l: g.athletes.filter((a) => canEnter(g, a, e, y) && (a.ev === e.id || en[e.id]?.includes(a.id) || (outlook(g, a).d > -12 && SPORTS[a.sport].id !== 'rowing' && eventOf(a.ev).fam === e.fam))) })).filter((x) => x.l.length);
  const who = [...new Set(Object.values(en).flat())], cost = who.length * G.travelCost(g, y), out = g.athletes.filter((a) => evs.some((e) => e.sport === a.sport && (e.sex === 'X' || e.sex === a.sex)) && !evs.some((e) => canEnter(g, a, e, y)));
  const toggle = (e: string, id: number, max: number) => setEn((x) => { const l = x[e] ?? [], a = g.athletes.find((q) => q.id === id)!; if (l.includes(id)) return { ...x, [e]: l.filter((i) => i !== id) }; const n = l.filter((i) => i !== a.partner); return { ...x, [e]: [...(n.length >= max ? n.slice(1) : n), id] }; });
  const over = cost > Math.max(g.money, G.travelCost(g, y));
  return <Card wide title={<><Flag c={h.nat} w={40} /> Pick the team for {h.city}</>} foot={<><span className="grow">{who.length} athlete{who.length === 1 ? '' : 's'}, travel <Coin v={cost} />{over && <span className="no"> More than you have</span>}</span><Btn kind="main" off={over} sound="open" on={() => { act((x) => { x.modals.shift(); G.openGames(x, Object.entries(en).map(([ev, ids]) => ({ ev, ids }))); }); ui({ panel: null }); setSpeed(0); }}>{who.length ? 'Travel to the Games' : 'Send nobody'}</Btn></>}>
    {!can.length && <p className="lead">Nobody is fit and qualified this time. The Games go on without you.</p>}
    <ul className="team">{can.map(({ e, l }) => <li key={e.id}><span className="who"><b>{eventLabel(e, y)}</b><small>{G.perEvent(e) > 1 ? 'Up to two' : 'One entry'}</small></span><div>{l.sort((a, b) => outlook(g, b).d - outlook(g, a).d).map((a) => { const on = !!en[e.id]?.includes(a.id), o = outlook(g, a), mate = g.athletes.find((q) => q.id === a.partner), n = Object.values(en).filter((q) => q.includes(a.id)).length; if (mate && a.id > mate.id && l.includes(mate)) return null; return <button type="button" key={a.id} aria-pressed={on || !!(mate && en[e.id]?.includes(mate.id))} className={`pick ${on || (mate && en[e.id]?.includes(mate.id)) ? 'on' : ''}`} onClick={() => { sfx.click(); if (mate && en[e.id]?.includes(mate.id)) toggle(e.id, mate.id, 1); else toggle(e.id, a.id, G.perEvent(e)); }}><AFace g={g} a={a} s={46} /><span><b>{a.name}{mate ? ` and ${mate.name}` : ''}</b><small className={o.c}>{a.ev === e.id ? o.t : 'Second event'}{n > 1 && on ? ', doubling up' : ''}</small></span><i><Icon n="check" s={16} /></i></button>; })}</div></li>)}</ul>
    {out.length > 0 && <p className="hint">Not available: {out.map((a) => `${a.name} (${a.inj > 0 ? 'injured' : a.up && a.up > g.t ? 'unavailable' : a.sport === 'rowing' && !a.partner ? 'no partner' : 'not qualified'})`).join(', ')}.</p>}
  </Card>;
}
function Retire({ g, ids }: { g: Game; ids: number[] }) {
  const l = ids.map((i) => g.athletes.find((a) => a.id === i)).filter((a) => !!a), a = l[0];
  useEffect(() => { if (!a) shift(); }, [a]); if (!a) return null;
  const q = G.coachQ(g, a), c = g.coaches[a.sport], best = a.log.filter((x) => x.what.includes('Games')).sort((x, y) => x.place - y.place)[0];
  const go = (coach: boolean) => act((x) => { G.retireAs(x, a.id, coach); });
  return <Card title={`${a.name} retires`} foot={<><Btn on={() => go(false)}>Say goodbye</Btn><Btn kind={!c || c.q < q ? 'main' : 'plain'} on={() => go(true)}>Keep as {SPORTS[a.sport].name.toLowerCase()} coach</Btn></>}><div className="cardrow"><AFace g={g} a={a} s={132} /><div><p className="lead">{ageOf(g, a)} years old. {best ? `Best at the Games: ${ord(best.place)} in ${best.y}.` : a.games.length ? `Games: ${a.games.join(', ')}.` : 'Never made it to the Games.'}</p><Medals m={a.medals} /><p className="hint">Would coach at {q} out of 5. {c ? `${c.name}, the current coach, is ${c.q} out of 5 and would leave.` : 'You have no coach for this sport.'}</p></div></div></Card>;
}
function Method({ g, ids }: { g: Game; ids: string[] }) {
  void g; return <Card wide title="What did we learn?" foot={<span className="hint">Pick one. It stays with you for good.</span>}><div className="three">{ids.map((i) => { const m = methodOf(i); return <button type="button" key={i} className="opt" onClick={() => { sfx.good(); act((x) => { x.methods.push(i); x.modals.shift(); }); }}><b>{m.name}</b><p>{m.does}</p></button>; })}</div></Card>;
}
export function Review({ g, y }: { g: Game; y: number }) {
  const h = g.history.find((x) => x.y === y)!, m = h.table[g.nat] ?? [0, 0, 0], n = m[0] + m[1] + m[2], pos = G.tableOf(h.table).findIndex((x) => x[0] === g.nat) + 1, first = !g.history.some((x) => x.y < y && x.table[g.nat]);
  const mine = Object.entries(h.ev).flatMap(([e, p]) => p.map((x, i) => ({ e, x, i })).filter((q) => q.x.me)).sort((a, b) => a.i - b.i);
  const head = n && first ? 'Our first Olympic medal' : m[0] ? `${m[0] === 1 ? 'Gold' : `${G.words(m[0]).replace(/^./, (c) => c.toUpperCase())} golds`} in ${h.city}` : n ? `Home with ${G.words(n)} medal${n > 1 ? 's' : ''}` : 'Home without a medal';
  return <Card wide title={head} foot={<Btn kind="main" on={shift}>{y === 1896 ? 'Back to work' : 'Start the next four years'}</Btn>}><div className="review"><Table t={h.table} nat={g.nat} n={8} /><div>{mine.length ? <ul className="meet">{mine.slice(0, 7).map(({ e, x, i }) => <li key={e + i}><Place n={i + 1} /><Face f={{ seed: x.s, sex: eventOf(e).sex === 'W' ? 'W' : 'M', nat: g.nat, age: y - (x.b ?? y - 25), year: y, sport: eventOf(e).sport }} s={46} bg={tint(eventOf(e).sport)} /><span className="who"><b>{x.n}</b><small>{eventLabel(eventOf(e), y)}</small></span><b>{x.m ?? ''}</b></li>)}</ul> : <p className="lead">The athletes learned a lot. So did you.</p>}<p className="hint">{pos ? `${ord(pos)} of ${Object.keys(h.table).length} nations with medals. ` : ''}The committee’s trust is now {Math.round(g.trust)} out of 100.</p></div></div></Card>;
}
function End({ g }: { g: Game }) {
  const t = G.totals(g), ch = G.champions(g)[0];
  return <Card wide title="A century and a third" foot={<><Btn on={shift}>Keep playing</Btn><Btn kind="main" on={() => { shift(); ui({ panel: { k: 'records' } }); }}>See the Hall of Fame</Btn></>}><p className="lead">You were handed a running track and four athletes. {country(g.nat).name} has {t[0] + t[1] + t[2]} Olympic medals to show for it, {t[0]} of them gold.</p>{ch && <p className="hint">The greatest of them all: {ch.name}, {eventLabel(eventOf(ch.ev), 2024).toLowerCase()}.</p>}<p className="num">{G.legacy(g)} <small>legacy points</small></p></Card>;
}
